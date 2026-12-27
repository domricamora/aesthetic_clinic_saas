<?php

/*
| Brand and business settings for the clinic. "Aesthetic Clinic" is the
| generic demo brand of the Recursive Frog clinic platform; every value can be
| changed here or in .env, never in components.
*/

return [

    // A demonstration install: every module filled with fictional activity.
    // Set CLINIC_DEMO=false for a clinic running on its own live data.
    'demo' => (bool) env('CLINIC_DEMO', true),

    // Listed on the sign-in page, so anyone with the link can try the office, only
    // when this server's .env sets CLINIC_DEMO_PASSWORD on a demo install. No
    // password ships in the repository: a server opts in. The seeder keeps these
    // logins on that password; ProtectDemoLogins stops visitors changing them.
    'demo_logins' => [
        ['role' => 'Clinic owner', 'email' => 'owner@aestheticclinic.test'],
        ['role' => 'Front desk', 'email' => 'reception@aestheticclinic.test'],
    ],
    'demo_password' => env('CLINIC_DEMO_PASSWORD') ?: null,

    // Organization slug the public website belongs to.
    'organization' => env('CLINIC_ORGANIZATION', 'aesthetic-clinic'),

    'name' => env('CLINIC_NAME', 'Aesthetic Clinic'),
    'short_name' => env('CLINIC_SHORT_NAME', 'Aesthetic Clinic'),
    'tagline' => env('CLINIC_TAGLINE', 'Skin care, unhurried.'),
    'descriptor' => env('CLINIC_DESCRIPTOR', 'Skin · Laser · Body'),

    /*
     * Brand marks in public/media/brand
     */
    'logo' => env('CLINIC_LOGO', 'media/brand/mark.svg'),
    'logo_fallback' => env('CLINIC_LOGO_FALLBACK', 'media/brand/mark.svg'),
    'logo_light' => env('CLINIC_LOGO_LIGHT', 'media/brand/mark-light.svg'),

    // Eggshell, linen, sand, sage, hunter. Mirrored by the @theme tokens in resources/css/app.css.
    'colors' => [
        'eggshell' => '#F9F6F1',
        'linen' => '#EDE3D9',
        'sand' => '#CDC0B0',
        'sage' => '#727A6B',
        'hunter' => '#35422E',
        'ink' => '#1F271B',
    ],

    'contact' => [
        'address' => env('CLINIC_ADDRESS', '28 Amorsolo Street, Legaspi Village, Makati City'),
        'phone' => env('CLINIC_PHONE', '0917 000 0000'),
        'email' => env('CLINIC_EMAIL', 'hello@aestheticclinic.test'),
    ],

    'social' => [
        'facebook' => env('CLINIC_FACEBOOK'),
        'instagram' => env('CLINIC_INSTAGRAM'),
        'tiktok' => env('CLINIC_TIKTOK'),
    ],

    'currency' => env('CLINIC_CURRENCY', 'PHP'),
    'currency_symbol' => env('CLINIC_CURRENCY_SYMBOL', '₱'),
    'timezone' => env('CLINIC_TIMEZONE', 'Asia/Manila'),

    // Used by `php artisan clinic:backup`; give the full path when it is not on PATH (WAMP).
    'mysqldump' => env('CLINIC_MYSQLDUMP', 'mysqldump'),

    // Unique platform serial number (only Recursive Frog has this).
    'serial' => env('CLINIC_SERIAL', 'RF-AC-2026-'.strtoupper(substr(md5(env('APP_KEY', 'default')), 0, 8))),

    'hours' => [
        'mon-fri' => '10:00-20:00',
        'sat' => '10:00-19:00',
        'sun' => '11:00-18:00',
    ],

    // Default for each module flag (Laravel Pennant, per organization).
    'modules' => [
        'booking' => true,
        'crm' => true,
        'pos' => true,
        'inventory' => true,
        'accounting' => true,
        'payroll' => true,
        'ai' => true,
        'multi_branch' => true,
    ],

];
