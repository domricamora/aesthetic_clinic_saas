<?php

use App\Models\Branch;
use App\Models\ChatConversation;
use App\Models\Client;
use App\Models\ClinicSetting;
use App\Models\Employee;
use App\Models\Lead;
use App\Models\Package;
use App\Models\PayrollRun;
use App\Models\Payslip;
use App\Models\Post;
use App\Models\Product;
use App\Models\Sale;
use App\Models\Treatment;
use App\Models\User;
use Carbon\CarbonImmutable;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Routing\Route as RouteDefinition;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Str;

/*
 * Every page a link can point at opens: no dead link (404 / 405), no server
 * error, and no page an admin is turned away from. Run after a routing change.
 */

beforeEach(function () {
    $this->seed(DatabaseSeeder::class);
    CarbonImmutable::setTestNow(CarbonImmutable::parse('next monday 08:00'));
    // A website booking, so there is a lead, a client and an appointment to open.
    $this->post('/book', [
        'treatment_id' => Treatment::where('slug', 'hydra-facial')->value('id'),
        'branch_id' => Branch::where('slug', 'cebu')->value('id'),
        'date' => now()->toDateString(),
        'time' => '10:00',
        'first_name' => 'Ana',
        'phone' => '0917 123 4567',
        'email' => 'ana@example.com',
        'privacy_consent' => '1',
    ])->assertRedirect();

    // A chat, a sale and a pay run, so their pages have a row to open too.
    ClinicSetting::put('chat.enabled', '1');
    $this->postJson('/chat/'.Str::uuid(), ['body' => 'Are you open on Sunday?', 'name' => 'Bea Santos'])->assertCreated();

    $owner = User::where('email', 'owner@aestheticclinic.test')->firstOrFail();
    $this->actingAs($owner)->post('/admin/pos', [
        'branch_id' => Branch::where('slug', 'cebu')->value('id'),
        'items' => [['kind' => 'service', 'id' => Treatment::where('slug', 'hydra-facial')->value('id'), 'quantity' => 1]],
        'discount_type' => 'none',
        'method' => 'cash',
    ])->assertRedirect();
    $this->post('/admin/payroll', [
        'label' => 'Route sweep',
        'period_start' => now()->startOfMonth()->toDateString(),
        'period_end' => now()->endOfMonth()->toDateString(),
        'paid_on' => now()->endOfMonth()->toDateString(),
    ])->assertRedirect();
    auth()->logout();
});

/**
 * GET routes with each parameter filled from a real row; a route whose
 * parameter has no row is left out and named in $skipped.
 *
 * @param  list<string>  $skipped
 * @return array<string, string>
 */
function sweepRoutes(callable $keep, array &$skipped): array
{
    $values = [
        'post' => fn () => Post::withoutGlobalScopes()->value('id'),
        'conversation' => fn () => ChatConversation::withoutGlobalScopes()->value('id'),
        'client' => fn () => Client::withoutGlobalScopes()->value('id'),
        'employee' => fn () => Employee::withoutGlobalScopes()->value('id'),
        'lead' => fn () => Lead::withoutGlobalScopes()->value('id'),
        'payslip' => fn () => Payslip::withoutGlobalScopes()->value('id'),
        'run' => fn () => PayrollRun::withoutGlobalScopes()->value('id'),
        'product' => fn () => Product::withoutGlobalScopes()->value('id'),
        'sale' => fn () => Sale::withoutGlobalScopes()->value('id'),
        'branch' => fn () => Branch::withoutGlobalScopes()->where('is_active', true)->value('slug'),
    ];
    $slugs = [
        'treatments/{slug}' => fn () => Treatment::withoutGlobalScopes()->where('is_active', true)->value('slug'),
        'packages/{slug}' => fn () => Package::withoutGlobalScopes()->value('slug'),
        'blog/{slug}' => fn () => Post::withoutGlobalScopes()->whereNotNull('published_at')->value('slug'),
        'journal/{slug}' => fn () => Post::withoutGlobalScopes()->whereNotNull('published_at')->value('slug'),
        '{page}' => fn () => 'privacy-policy',
    ];

    $urls = [];
    foreach (Route::getRoutes() as $route) {
        /** @var RouteDefinition $route */
        if (! in_array('GET', $route->methods(), true) || ! $keep($route)) {
            continue;
        }

        $uri = $route->uri();
        foreach ($route->parameterNames() as $name) {
            $value = $name === 'slug' || $name === 'page' ? ($slugs[$uri] ?? null)?->__invoke() : ($values[$name] ?? null)?->__invoke();
            if ($value === null) {
                $skipped[] = $uri;

                continue 2;
            }
            $uri = str_replace(['{'.$name.'}', '{'.$name.'?}'], (string) $value, $uri);
        }
        $urls[$route->uri()] = '/'.ltrim($uri, '/');
    }

    return $urls;
}

/**
 * Where a browser goes from $from: a Location without a leading slash is
 * relative to the current folder, as Route::redirect('x', 'y') sends it.
 */
function followLocation(string $from, string $location): string
{
    if (preg_match('#^https?://#', $location)) {
        return $location;
    }
    $path = (string) parse_url($from, PHP_URL_PATH);

    return str_starts_with($location, '/') ? $location : substr($path, 0, (int) strrpos($path, '/') + 1).$location;
}

/**
 * Each URL, with its redirects followed, has to land on a page that opens.
 *
 * @return list<string>
 */
function sweep(object $test, array $urls): array
{
    $failures = [];
    foreach ($urls as $uri => $url) {
        $trail = [$url];
        $response = $test->get($url);
        while ($response->isRedirect() && count($trail) < 5) {
            $trail[] = followLocation(end($trail), $response->headers->get('Location'));
            $response = $test->get(end($trail));
        }
        if ($response->getStatusCode() !== 200) {
            $failures[] = $response->getStatusCode().' GET '.implode(' -> ', $trail)." ({$uri})";
        }
    }

    return $failures;
}

it('opens every staff page for the admin', function () {
    $skipped = [];
    $urls = sweepRoutes(function (RouteDefinition $route) {
        $uri = $route->uri();

        return ($uri === 'dashboard' || str_starts_with($uri, 'admin') || str_starts_with($uri, 'settings'))
            // A photo that was never taken, and a notification id, have no row to open.
            && ! in_array($uri, ['admin/hr/attendance/{attendance}/photo', 'admin/notifications/{id}'], true);
    }, $skipped);

    $this->actingAs(User::where('email', 'admin@aestheticclinic.test')->firstOrFail());
    // The security page asks for the password again first.
    session(['auth.password_confirmed_at' => time()]);

    expect(sweep($this, $urls))->toBe([])
        ->and($skipped)->toBe([]);
});

it('opens every public page for a visitor', function () {
    $skipped = [];
    $urls = sweepRoutes(function (RouteDefinition $route) {
        $uri = $route->uri();
        $middleware = $route->gatherMiddleware();

        return ! str_starts_with($uri, 'admin') && ! str_starts_with($uri, 'settings') && ! str_starts_with($uri, '_')
            && ! str_starts_with($uri, 'user/') && ! str_starts_with($uri, 'storage/') && ! str_starts_with($uri, 'email/')
            && ! in_array($uri, ['dashboard', 'chat/{token}', 'book/confirmed/{reference}', 'reset-password/{token}', 'my/reset-password/{token}'], true)
            && ! in_array('auth', $middleware, true);
    }, $skipped);

    expect(sweep($this, $urls))->toBe([])
        ->and($skipped)->toBe([]);
});

it('keeps every redirect inside the app when it is served from a sub-folder', function () {
    // Locally WAMP serves the app from /aesthetic/public, so a Location
    // that starts at the domain root lands outside it.
    $base = '/aesthetic/public';
    $server = ['SCRIPT_NAME' => "{$base}/index.php", 'SCRIPT_FILENAME' => public_path('index.php')];
    $skipped = [];
    $urls = sweepRoutes(fn (RouteDefinition $route) => ! str_starts_with($route->uri(), '_') && ! str_starts_with($route->uri(), 'storage/')
        && ! in_array($route->uri(), ['admin/hr/attendance/{attendance}/photo', 'admin/notifications/{id}'], true), $skipped);

    $outside = [];
    foreach ([null, User::where('email', 'admin@aestheticclinic.test')->firstOrFail()] as $user) {
        if ($user) {
            $this->actingAs($user);
        }
        foreach ($urls as $uri => $url) {
            $response = $this->call('GET', "http://localhost{$base}{$url}", [], [], [], $server);
            if (! $response->isRedirect()) {
                continue;
            }
            $to = followLocation("{$base}{$url}", $response->headers->get('Location'));
            if (! str_starts_with((string) parse_url($to, PHP_URL_PATH), $base.'/') && parse_url($to, PHP_URL_PATH) !== $base) {
                $outside[] = "GET {$url} -> {$to} ({$uri})";
            }
        }
    }

    expect($outside)->toBe([]);
});
