<?php

use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    // A server opts in with CLINIC_DEMO_PASSWORD; nothing ships with a password.
    config(['clinic.demo' => true, 'clinic.demo_password' => 'try-the-demo-1']);
    $this->seed(DatabaseSeeder::class);
});

test('the sign-in page lists the demo logins only on a demo install that opted in', function () {
    $this->get(route('login'))->assertInertia(fn (Assert $page) => $page
        ->has('demoLogins', 2)
        ->where('demoLogins.0.email', 'owner@aestheticclinic.test')
        ->where('demoLogins.0.password', config('clinic.demo_password')));

    config(['clinic.demo' => false]);
    $this->get(route('login'))->assertInertia(fn (Assert $page) => $page->has('demoLogins', 0));

    config(['clinic.demo' => true, 'clinic.demo_password' => null]);
    $this->get(route('login'))->assertInertia(fn (Assert $page) => $page->has('demoLogins', 0));
});

test('every listed demo login signs in with the shown password', function () {
    foreach (config('clinic.demo_logins') as $login) {
        $this->post(route('login.store'), ['email' => $login['email'], 'password' => config('clinic.demo_password')]);
        $this->assertAuthenticatedAs(User::where('email', $login['email'])->first());
        $this->post(route('logout'));
    }
});

test('a demo login cannot change its own password, email or account', function () {
    $owner = boss();

    $this->actingAs($owner)->from(route('profile.edit'))->put(route('user-password.update'), [
        'current_password' => config('clinic.demo_password'),
        'password' => 'another-password-123',
        'password_confirmation' => 'another-password-123',
    ])->assertRedirect(route('profile.edit'));

    $this->actingAs($owner)->patch(route('profile.update'), ['name' => 'Someone else', 'email' => 'taken@example.com']);
    $this->actingAs($owner)->delete(route('profile.destroy'), ['password' => config('clinic.demo_password')]);

    $owner->refresh();
    expect(Hash::check(config('clinic.demo_password'), $owner->password))->toBeTrue()
        ->and($owner->email)->toBe('owner@aestheticclinic.test')
        ->and($owner->name)->toBe('Isabel Montenegro');
});

test('nobody can change a demo login from the staff accounts screen', function () {
    $reception = till();

    $this->actingAs(boss())->patch(route('admin.accounts.update', $reception), [
        'name' => $reception->name,
        'email' => 'moved@example.com',
        'password' => 'another-password-123',
    ]);

    expect($reception->fresh()->email)->toBe('reception@aestheticclinic.test');
});

test('outside a demo install the same accounts can change their password', function () {
    config(['clinic.demo' => false]);
    $owner = boss();

    $this->actingAs($owner)->put(route('user-password.update'), [
        'current_password' => config('clinic.demo_password'),
        'password' => 'another-password-123',
        'password_confirmation' => 'another-password-123',
    ]);

    expect(Hash::check('another-password-123', $owner->fresh()->password))->toBeTrue();
});
