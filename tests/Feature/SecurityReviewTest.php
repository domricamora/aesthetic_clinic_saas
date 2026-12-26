<?php

use App\Actions\Pos\RingUpSale;
use App\Models\Branch;
use App\Models\Client;
use App\Models\Employee;
use App\Models\Lead;
use App\Models\Treatment;
use App\Models\User;
use App\Support\Csv;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Route;

// What the security review of 2026-10-28 found, one test per fix.

beforeEach(function () {
    $this->seed(DatabaseSeeder::class);
});

function reviewOwner(): User
{
    return User::where('email', 'owner@aestheticclinic.test')->firstOrFail();
}

function reviewAdministrator(): User
{
    $user = User::factory()->create(['organization_id' => reviewOwner()->organization_id]);
    $user->assignRole('Clinic Administrator');

    return $user;
}

it('never sends a secret or other server settings to the browser', function () {
    // Any key added to config/clinic.php stays off the page unless it is on the public list.
    config(['clinic.smtp_password' => 'never-in-a-page-1234']);

    $response = $this->get('/');

    $response->assertOk()->assertInertia(fn ($page) => $page
        ->where('clinic.name', config('clinic.name'))
        ->has('clinic.contact')
        ->missing('clinic.smtp_password')
        ->missing('clinic.demo_password')
        ->missing('clinic.mysqldump')
        ->missing('clinic.organization'));
    expect($response->getContent())->not->toContain('never-in-a-page-1234');
});

it('lets nobody give a role that can do more than they can', function () {
    $this->actingAs(reviewAdministrator())->post(route('admin.accounts.store'), [
        'name' => 'Second Owner', 'email' => 'second-owner@example.com', 'role' => 'Organization Owner', 'password' => 'a-long-first-password',
    ])->assertSessionHasErrors('role');

    expect(User::where('email', 'second-owner@example.com')->exists())->toBeFalse();

    // What they can do themselves, they can still hand out.
    $this->post(route('admin.accounts.store'), [
        'name' => 'Ana Cashier', 'email' => 'ana-cashier@example.com', 'role' => 'Cashier', 'password' => 'a-long-first-password',
    ])->assertSessionHasNoErrors();
});

it('keeps an administrator from taking over, demoting or switching off the owner', function () {
    $owner = reviewOwner();
    $password = $owner->password;

    $this->actingAs(reviewAdministrator())->patch(route('admin.accounts.update', $owner), [
        'name' => $owner->name, 'role' => 'Organization Owner', 'disabled' => false, 'password' => 'taken-over-password-1',
    ])->assertSessionHasErrors('role');
    $this->patch(route('admin.accounts.update', $owner), [
        'name' => $owner->name, 'role' => 'Receptionist', 'disabled' => true,
    ])->assertSessionHasErrors('role');

    $owner->refresh();
    expect($owner->password)->toBe($password)
        ->and($owner->disabled_at)->toBeNull()
        ->and($owner->hasRole('Organization Owner'))->toBeTrue();
});

it('opens a formula typed into a public form as text in the exports', function () {
    expect(Csv::cell('=HYPERLINK("https://x.example","Open")'))->toBe('\'=HYPERLINK("https://x.example","Open")')
        ->and(Csv::cell('@SUM(A1:A9)'))->toBe("'@SUM(A1:A9)")
        ->and(Csv::cell("\t=1+1"))->toBe("'\t=1+1")
        ->and(Csv::cell('-500.25'))->toBe('-500.25')
        ->and(Csv::cell('+639175550199'))->toBe('+639175550199')
        ->and(Csv::cell(-12.5))->toBe(-12.5)
        ->and(Csv::cell('Ana Reyes'))->toBe('Ana Reyes');

    Lead::create(['organization_id' => reviewOwner()->organization_id, 'first_name' => '=1+2', 'source' => 'website', 'stage' => 'new']);

    $csv = $this->actingAs(reviewOwner())->get(route('admin.leads.export'))->streamedContent();

    expect($csv)->toContain("'=1+2")->not->toContain(',=1+2');
});

it('counts kiosk PIN tries per person, however the number is typed and on whichever tablet', function () {
    $person = Employee::active()->whereNull('user_id')->orderBy('id')->firstOrFail();
    $person->forceFill(['kiosk_pin' => Hash::make('4321')])->save();

    $tries = [
        ['cebu', strtolower($person->employee_no)],
        ['bgc', strtoupper($person->employee_no)],
        ['makati', $person->employee_no],
        ['cebu', ucfirst(strtolower($person->employee_no))],
        ['bgc', strtolower($person->employee_no)],
    ];
    foreach ($tries as [$branch, $typed]) {
        $this->post("/kiosk/{$branch}", ['employee_no' => $typed, 'pin' => '0000'])->assertSessionHasErrors('pin');
    }

    $this->post('/kiosk/makati', ['employee_no' => $person->employee_no, 'pin' => '4321'])
        ->assertSessionHasErrors(['pin' => 'Too many tries. Wait 5 minutes or ask HR.']);
});

it('counts portal sign-in tries per client, however the mobile is written', function () {
    $client = Client::create(['first_name' => 'Ana', 'last_name' => 'Reyes', 'email' => 'ana@example.com', 'phone' => '0917 555 0199']);
    $client->forceFill(['password' => 'first-pass-1', 'portal_enabled_at' => now()])->save();

    foreach (['0917 555 0199', '09175550199', '+63 917 555 0199', '+639175550199', '0917-555-0199'] as $typed) {
        $this->post(route('portal.login.store'), ['login' => $typed, 'password' => 'nope'])->assertSessionHasErrors('login');
    }

    $this->post(route('portal.login.store'), ['login' => '(0917) 555 0199', 'password' => 'first-pass-1'])->assertSessionHasErrors('login');
    expect(session('errors')->first('login'))->toContain('Too many tries');
    $this->assertGuest('client');
});

it('caps website chat sending per address and turns away made-up tokens', function () {
    expect(Route::getRoutes()->getByName('chat.store')->gatherMiddleware())->toContain('throttle:60,1');

    $this->postJson('/chat/not-a-real-token', ['body' => 'Hello'])->assertNotFound();
    $this->getJson('/chat/not-a-real-token')->assertNotFound();
});

it('keeps a branch desk out of another branch\'s records opened by their address', function () {
    $desk = User::where('email', 'reception@aestheticclinic.test')->firstOrFail();
    $cebu = Branch::where('slug', 'cebu')->firstOrFail();
    $bacoor = Branch::where('slug', 'bgc')->firstOrFail();
    Employee::where('user_id', $desk->id)->update(['branch_id' => $cebu->id]);

    $lead = fn (string $name, ?int $branch) => Lead::create(['organization_id' => $cebu->organization_id, 'first_name' => $name, 'source' => 'website', 'stage' => 'new', 'branch_id' => $branch]);
    $theirs = $lead('Bacoor', $bacoor->id);
    $ours = $lead('Cebu', $cebu->id);
    $unplaced = $lead('Website', null);

    $service = Treatment::where('price', '>', 0)->where('is_active', true)->firstOrFail();
    $sale = app(RingUpSale::class)(['branch_id' => $bacoor->id, 'items' => [['kind' => 'service', 'id' => $service->id, 'quantity' => 1]], 'method' => 'cash', 'amount' => $service->currentPrice()], reviewOwner())->sale;

    $colleague = Employee::where(fn ($q) => $q->whereNull('user_id')->orWhere('user_id', '!=', $desk->id))->orderBy('id')->firstOrFail();
    $colleague->forceFill(['branch_id' => $bacoor->id])->save();

    $this->actingAs($desk);
    $this->get(route('admin.leads.show', $theirs))->assertForbidden();
    $this->postJson(route('admin.leads.reveal', $theirs))->assertForbidden();
    $this->patch(route('admin.leads.update', $theirs), ['stage' => 'contacted'])->assertForbidden();
    $this->post(route('admin.leads.notes.store', $theirs), ['note' => 'Called'])->assertForbidden();
    $this->get(route('admin.pos.sales.show', $sale))->assertForbidden();
    $this->get(route('admin.hr.show', $colleague))->assertForbidden();

    $this->get(route('admin.leads.show', $ours))->assertOk();
    $this->get(route('admin.leads.show', $unplaced))->assertOk();

    // Someone who sees every branch still opens them all.
    $this->actingAs(reviewOwner());
    $this->get(route('admin.leads.show', $theirs))->assertOk();
    $this->get(route('admin.pos.sales.show', $sale))->assertOk();
    $this->get(route('admin.hr.show', $colleague))->assertOk();
});
