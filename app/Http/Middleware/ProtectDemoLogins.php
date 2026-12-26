<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

/**
 * The demo logins are printed on the sign-in page (config clinic.demo_logins), so
 * anyone can use them. Nobody may change their name, email, password, two-factor
 * setting or role, or delete them, or the next visitor could not sign in.
 */
class ProtectDemoLogins
{
    /** Routes that change the signed-in user's own sign-in details. */
    private const OWN = [
        'profile.update',
        'profile.destroy',
        'user-password.update',
        'two-factor.enable',
        'two-factor.confirm',
        'two-factor.disable',
        'two-factor.regenerate-recovery-codes',
    ];

    /** Routes that change another account, named by the {user} route parameter. */
    private const OTHERS = [
        'admin.accounts.update',
    ];

    /** On only for a demo install whose server set CLINIC_DEMO_PASSWORD. */
    public static function enabled(): bool
    {
        return config('clinic.demo') && filled(config('clinic.demo_password'));
    }

    /** @return list<string> */
    public static function emails(): array
    {
        return array_column(config('clinic.demo_logins'), 'email');
    }

    public function handle(Request $request, Closure $next): Response
    {
        if (! self::enabled() || $request->isMethodSafe()) {
            return $next($request);
        }

        $route = $request->route()?->getName();
        $target = match (true) {
            in_array($route, self::OWN, true) => $request->user(),
            in_array($route, self::OTHERS, true) => $request->route('user'),
            default => null,
        };

        if ($target instanceof User && in_array($target->email, self::emails(), true)) {
            Inertia::flash('toast', ['type' => 'error', 'message' => 'Demo accounts keep their sign-in details, so every visitor can use them.']);

            return back();
        }

        return $next($request);
    }
}
