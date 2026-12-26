<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class RequireTwoFactorForSecureRoles
{
    /**
     * Roles that require 2FA.
     */
    private const SECURE_ROLES = [
        'Super Admin',
        'Organization Owner',
    ];

    /**
     * Permissions that require 2FA.
     */
    private const SECURE_PERMISSIONS = [
        'approvals.decide',
        'pos.refund',
        'pos.price_override',
        'pos.payment_plan',
        'settings.edit',
        'roles.manage',
    ];

    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user) {
            return $next($request);
        }

        // Check if user has a secure role or permission
        $requiresTwoFactor = false;

        foreach (self::SECURE_ROLES as $role) {
            if ($user->hasRole($role)) {
                $requiresTwoFactor = true;
                break;
            }
        }

        if (! $requiresTwoFactor) {
            foreach (self::SECURE_PERMISSIONS as $permission) {
                if ($user->can($permission)) {
                    $requiresTwoFactor = true;
                    break;
                }
            }
        }

        // If 2FA is required but not enabled, redirect to profile
        if ($requiresTwoFactor && ! $user->two_factor_secret) {
            if ($request->expectsJson()) {
                return response()->json(['message' => 'Two-factor authentication is required for your role.'], 403);
            }

            return redirect()->route('profile.edit')->with('status', 'Two-factor authentication is required for your role. Please set it up in your profile settings.');
        }

        return $next($request);
    }
}
