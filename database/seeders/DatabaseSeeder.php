<?php

namespace Database\Seeders;

use App\Http\Middleware\ProtectDemoLogins;
use App\Models\Branch;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

/**
 * Aesthetic Clinic: the fictional demo clinic of the Recursive Frog platform.
 * Every module is switched on and filled with realistic demo activity, so no
 * screen is empty. Set CLINIC_DEMO=false for an installation on live data.
 */
class DatabaseSeeder extends Seeder
{
    /** The first branch holds the opening stock (PosDemoSeeder). */
    public const BRANCHES = [
        ['name' => 'Cebu', 'slug' => 'cebu', 'city' => 'Cebu City', 'address' => 'Unit 3, Park Mall Row, Cebu Business Park', 'phone' => '+63 32 234 5678'],
        ['name' => 'Makati', 'slug' => 'makati', 'city' => 'Makati City', 'address' => '28 Amorsolo Street, Legaspi Village', 'phone' => '+63 2 8123 4567'],
        ['name' => 'BGC', 'slug' => 'bgc', 'city' => 'Taguig City', 'address' => '11th Avenue corner 30th Street, Bonifacio Global City', 'phone' => '+63 2 8234 5678'],
        ['name' => 'Alabang', 'slug' => 'alabang', 'city' => 'Muntinlupa City', 'address' => 'Ground Floor, Commerce Avenue, Filinvest City', 'phone' => '+63 2 8345 6789', 'opens_in_months' => 3],
    ];

    public function run(): void
    {
        $this->call(RolesAndPermissionsSeeder::class);

        $demo = (bool) config('clinic.demo');

        $organization = Organization::updateOrCreate(
            ['slug' => config('clinic.organization')],
            ['name' => config('clinic.name')],
        );

        foreach (self::BRANCHES as $branch) {
            $opensIn = $branch['opens_in_months'] ?? null;
            unset($branch['opens_in_months']);
            // Created but never renamed: a branch the clinic has renamed keeps its name.
            Branch::withoutGlobalScopes()->firstOrCreate(
                ['organization_id' => $organization->id, 'slug' => $branch['slug']],
                $branch + [
                    'email' => $branch['slug'].'@aestheticclinic.test',
                    'opens_on' => $opensIn ? now()->addMonths($opensIn)->startOfMonth()->toDateString() : null,
                ],
            );
        }

        $users = [
            ['admin@aestheticclinic.test', 'Clara Villanueva', null, 'Super Admin'],
            ['owner@aestheticclinic.test', 'Isabel Montenegro', $organization->id, 'Organization Owner'],
            ['reception@aestheticclinic.test', 'Joanna Dizon', $organization->id, 'Receptionist'],
        ];

        foreach ($users as [$email, $name, $organizationId, $role]) {
            $user = User::firstOrNew(['email' => $email]);
            $user->forceFill([
                'name' => $name,
                'organization_id' => $organizationId,
                'email_verified_at' => now(),
                // A new login gets a password nobody knows (set it with "Forgot password"),
                // except on a local machine, where the demo logins use "password".
                // An existing account always keeps the password it has.
            ] + ($user->exists ? [] : ['password' => app()->environment('local') ? 'password' : Str::random(32)]))->save();

            // A demo install lists these logins on the sign-in page, so their password is public.
            if (ProtectDemoLogins::enabled() && in_array($email, ProtectDemoLogins::emails(), true)) {
                $user->forceFill(['password' => config('clinic.demo_password')])->save();
            }
            $user->syncRoles($role);
        }

        if ($demo || app()->runningUnitTests()) {
            $this->call(SiteContentSeeder::class);
            $this->call(MarketingContentSeeder::class);
            $this->call(PosDemoSeeder::class);
            $this->call(HrDemoSeeder::class);
        }
        // Required content, created when missing and never overwritten.
        $this->call(LegalPagesSeeder::class);
        $this->call(HolidaySeeder::class);
        $this->call(AccountingSeeder::class);

        // A year of activity through the real till, bookings, enquiries and
        // site traffic. Tests build their own.
        if ($demo && ! app()->runningUnitTests()) {
            $this->call(ShowcaseHistorySeeder::class);
            $this->call(CrmDemoSeeder::class);
            $this->call(TrafficDemoSeeder::class);
        }
    }
}
