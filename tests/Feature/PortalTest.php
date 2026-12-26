<?php

use App\Models\Client;
use App\Models\User;
use App\Notifications\ClientResetPassword;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Support\Facades\Notification;

beforeEach(function () {
    $this->seed(DatabaseSeeder::class);
    $this->client = Client::create(['first_name' => 'Ana', 'last_name' => 'Reyes', 'email' => 'ana@example.com', 'phone' => '0917 555 0101']);
    $this->client->forceFill(['password' => 'first-pass-1', 'portal_enabled_at' => now()])->save();
});

it('signs a client in with their email or their mobile, however it is typed', function () {
    $this->post(route('portal.login.store'), ['login' => 'ANA@example.com', 'password' => 'first-pass-1'])->assertRedirect(route('portal.home'));
    $this->assertAuthenticatedAs($this->client, 'client');
    $this->post(route('portal.logout'));

    $this->post(route('portal.login.store'), ['login' => '+63 917 555 0101', 'password' => 'first-pass-1'])->assertRedirect(route('portal.home'));
    $this->get(route('portal.home'))->assertOk()->assertInertia(fn ($page) => $page->component('portal/home')->where('client.first_name', 'Ana'));
});

it('refuses a wrong password, a switched-off sign-in, and too many tries', function () {
    $this->post(route('portal.login.store'), ['login' => 'ana@example.com', 'password' => 'nope'])->assertSessionHasErrors('login');

    $this->client->forceFill(['portal_enabled_at' => null])->save();
    $this->post(route('portal.login.store'), ['login' => 'ana@example.com', 'password' => 'first-pass-1'])->assertSessionHasErrors('login');
    $this->assertGuest('client');

    foreach (range(1, 5) as $ignored) {
        $this->post(route('portal.login.store'), ['login' => 'ana@example.com', 'password' => 'nope']);
    }
    $this->post(route('portal.login.store'), ['login' => 'ana@example.com', 'password' => 'first-pass-1'])
        ->assertSessionHasErrors('login');
    expect(session('errors')->first('login'))->toContain('Too many tries');
});

it('keeps the portal behind its own sign-in, and staff out of it', function () {
    $this->get(route('portal.home'))->assertRedirect(route('portal.login'));

    $this->actingAs(User::where('email', 'owner@aestheticclinic.test')->first())
        ->get(route('portal.home'))->assertRedirect(route('portal.login'));
});

it('shows a client only their own sessions', function () {
    $other = Client::create(['first_name' => 'Bea', 'phone' => '0917 555 0202']);
    $other->sessions()->create(['name' => 'Platinum Drip (5+1)', 'total' => 6]);
    $this->client->sessions()->create(['name' => 'Hydra Facial (Trio)', 'total' => 3]);

    $this->actingAs($this->client, 'client')->get(route('portal.home'))
        ->assertInertia(fn ($page) => $page->has('sessions', 1)->where('sessions.0.name', 'Hydra Facial (Trio)'));
});

it('sends a reset link to a portal email without saying who is a client', function () {
    Notification::fake();

    $this->post(route('portal.password.email'), ['email' => 'ana@example.com'])->assertSessionHas('status');
    $this->post(route('portal.password.email'), ['email' => 'nobody@example.com'])->assertSessionHas('status');

    Notification::assertSentTo($this->client, ClientResetPassword::class);
    Notification::assertCount(1);
});

it('changes the password from the portal', function () {
    $this->actingAs($this->client, 'client')
        ->put(route('portal.password.change'), ['current_password' => 'first-pass-1', 'password' => 'new-pass-22', 'password_confirmation' => 'new-pass-22'])
        ->assertSessionHasNoErrors();

    $this->post(route('portal.logout'));
    $this->post(route('portal.login.store'), ['login' => 'ana@example.com', 'password' => 'new-pass-22'])->assertRedirect(route('portal.home'));
});

it('opens the portal and the office side by side in one browser', function () {
    $staff = User::where('email', 'owner@aestheticclinic.test')->firstOrFail();

    // Signed in as both: a client on /my and staff on the dashboard, in one session.
    $this->actingAs($staff)->actingAs($this->client, 'client')->get(route('portal.home'))->assertOk();
    $this->actingAs($staff, 'web')->get(route('dashboard'))->assertOk();
});
