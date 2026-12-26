<?php

namespace App\Http\Controllers\Portal;

use App\Http\Controllers\Controller;
use App\Models\Client;
use App\Support\Phone;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password as PasswordRule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Signing in to the client portal with an email or a mobile number and a
 * password (owner, 2026-10-27). Staff switch a client's sign-in on from the
 * client's profile; there is no self sign-up, so only real clients get in.
 */
class AuthController extends Controller
{
    public function create(): Response|RedirectResponse
    {
        return Auth::guard('client')->check()
            ? to_route('portal.home')
            : Inertia::render('portal/login', ['status' => session('status')]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'login' => ['required', 'string', 'max:160'],
            'password' => ['required', 'string', 'max:200'],
            'remember' => ['boolean'],
        ], ['login.required' => 'Enter your email or mobile number.']);

        $login = trim($data['login']);
        $client = str_contains($login, '@')
            ? Client::where('email', Str::lower($login))->first()
            : Client::where('phone', Phone::normalize($login))->first();

        // Counted per client however the number is written (0917..., +63917...,
        // with spaces), or every spelling of one mobile would get its own tries.
        $key = 'portal-login:'.($client ? 'client:'.$client->id : Str::transliterate(Str::lower($login))).'|'.$request->ip();
        if (RateLimiter::tooManyAttempts($key, 5)) {
            throw ValidationException::withMessages(['login' => 'Too many tries. Wait '.RateLimiter::availableIn($key).' seconds and try again.']);
        }

        if (! $client || ! $client->hasPortal() || ! Hash::check($data['password'], (string) $client->password)) {
            RateLimiter::hit($key, 60);

            throw ValidationException::withMessages(['login' => 'That email or mobile and password do not match. Ask the front desk if your sign-in has not been set up yet.']);
        }

        RateLimiter::clear($key);
        Auth::guard('client')->login($client, (bool) ($data['remember'] ?? false));
        $request->session()->regenerate();
        $client->forceFill(['last_login_at' => now()])->save();

        return redirect()->intended(route('portal.home'));
    }

    public function destroy(Request $request): RedirectResponse
    {
        Auth::guard('client')->logout();
        $request->session()->regenerateToken();

        return to_route('portal.login');
    }

    public function forgot(): Response
    {
        return Inertia::render('portal/forgot', ['status' => session('status')]);
    }

    /** Always the same answer, so the form cannot be used to find out who is a client. */
    public function sendLink(Request $request): RedirectResponse
    {
        $request->validate(['email' => ['required', 'email', 'max:160']]);
        $email = Str::lower($request->string('email')->toString());

        if (Client::where('email', $email)->whereNotNull('portal_enabled_at')->exists()) {
            Password::broker('clients')->sendResetLink(['email' => $email]);
        }

        return back()->with('status', 'If that email has a portal sign-in, a reset link is on its way. It works for 24 hours.');
    }

    public function reset(Request $request, string $token): Response
    {
        return Inertia::render('portal/reset', ['token' => $token, 'email' => $request->string('email')->toString()]);
    }

    public function update(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'token' => ['required', 'string'],
            'email' => ['required', 'email'],
            'password' => ['required', 'confirmed', PasswordRule::min(8)],
        ]);

        $status = Password::broker('clients')->reset($data, function (Client $client, string $password) {
            $client->forceFill(['password' => $password, 'remember_token' => Str::random(60)])->save();
            event(new PasswordReset($client));
        });

        return $status === Password::PASSWORD_RESET
            ? to_route('portal.login')->with('status', 'Password changed. Sign in with the new one.')
            : back()->withErrors(['email' => 'That link has expired or was already used. Ask for a new one.']);
    }
}
