<?php

use App\Models\Client;
use Database\Seeders\DatabaseSeeder;

beforeEach(function () {
    $this->seed(DatabaseSeeder::class);
});

it('opens the manual PDF for anyone signed in to the office', function () {
    foreach ([boss(), till()] as $staff) {
        $response = $this->actingAs($staff)->get(route('admin.manual'));

        $response->assertOk()->assertHeader('Content-Type', 'application/pdf');
        expect($response->headers->get('Content-Disposition'))->toContain('inline')->toContain('Aesthetic-Clinic-staff-manual.pdf')
            ->and($response->headers->get('Cache-Control'))->toContain('private')
            ->and($response->baseResponse->getFile()->getPathname())->toEndWith('user-manual.pdf');
    }
});

it('is not a public file', function () {
    $this->get(route('admin.manual'))->assertRedirect(route('login'));
});

it('is not for a client signed in to the portal', function () {
    $client = Client::create(['first_name' => 'Ana', 'last_name' => 'Reyes', 'email' => 'ana@example.com', 'phone' => '0917 555 0101']);
    $client->forceFill(['password' => 'first-pass-1', 'portal_enabled_at' => now()])->save();
    // Signed in the way a client really is, through the portal, which leaves the default (staff) guard alone.
    $this->post(route('portal.login.store'), ['login' => 'ana@example.com', 'password' => 'first-pass-1'])->assertRedirect(route('portal.home'));
    $this->get(route('admin.manual'))->assertRedirect(route('login'));
});

it('keeps the file where the controller looks for it', function () {
    expect(base_path('docs/user-manual.pdf'))->toBeFile()
        ->and(file_get_contents(base_path('docs/user-manual.pdf'), false, null, 0, 5))->toBe('%PDF-');
});
