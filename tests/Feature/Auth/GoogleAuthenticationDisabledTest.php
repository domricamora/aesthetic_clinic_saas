<?php

namespace Tests\Feature\Auth;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class GoogleAuthenticationDisabledTest extends TestCase
{
    use RefreshDatabase;

    public function test_google_sso_routes_are_not_registered(): void
    {
        $this->assertFalse(Route::has('google.redirect'));
        $this->assertFalse(Route::has('google.callback'));

        $this->get('/auth/google')->assertNotFound();
        $this->get('/auth/google/callback')->assertNotFound();
    }

    public function test_staff_password_login_remains_available(): void
    {
        $this->get(route('login'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('auth/login')
                ->has('canResetPassword'),
            );
    }
}
