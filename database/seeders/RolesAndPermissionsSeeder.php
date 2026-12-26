<?php

namespace Database\Seeders;

use App\Support\PermissionMatrix;
use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

/**
 * Roles from plan.md §30 and their starting permissions. Super Admin gets
 * everything through Gate::before (AppServiceProvider) and edits the rest on
 * the Roles screen, so this seeder (which runs on every deploy) only hands out
 * defaults the first time: to a role it creates, and for a permission it
 * creates. It never takes back or re-grants what the Super Admin changed.
 */
class RolesAndPermissionsSeeder extends Seeder
{
    /** Day-to-day running of the counter and the diary. */
    private const FRONT_DESK = [
        'leads.view', 'leads.create', 'leads.edit',
        'clients.view', 'clients.create', 'clients.edit', 'clients.portal',
        'appointments.view', 'appointments.create', 'appointments.edit',
        'pos.view', 'pos.create', 'pos.discount',
        'payment_plans.view', 'payment_plans.edit',
        'offerings.view', 'inventory.view',
    ];

    /** Everything an administrator runs, short of the owner's sign-off. */
    private const ADMINISTRATOR = [
        'leads.view', 'leads.create', 'leads.edit', 'leads.delete',
        'clients.view', 'clients.create', 'clients.edit', 'clients.delete', 'clients.portal', 'clients.points',
        'appointments.view', 'appointments.create', 'appointments.edit', 'appointments.delete',
        'pos.view', 'pos.create', 'pos.refund', 'pos.discount', 'pos.price_override', 'pos.payment_plan',
        'payment_plans.view', 'payment_plans.edit',
        'offerings.view', 'offerings.create', 'offerings.edit', 'offerings.delete',
        'inventory.view', 'inventory.create',
        'reports.view',
        'hr.view', 'hr.create',
        'payroll.view', 'payroll.create', 'payroll.vouchers',
        'accounting.view', 'accounting.create',
        'blog.view', 'blog.create', 'blog.edit', 'blog.delete', 'blog.publish',
        'content.view', 'content.edit',
        'settings.view', 'settings.edit',
        'branches.all',
    ];

    /** Runs the clinics day to day across branches, without settings or the books. */
    private const CLINIC_MANAGER = [
        ...self::FRONT_DESK,
        'leads.delete', 'clients.points', 'appointments.delete',
        'pos.refund', 'pos.price_override', 'pos.payment_plan',
        'offerings.create', 'offerings.edit', 'inventory.create',
        'reports.view', 'hr.view', 'hr.create', 'payroll.view', 'payroll.vouchers', 'accounting.view',
        'blog.view', 'content.view', 'settings.view', 'branches.all',
    ];

    /** Treatment staff: their diary and the client's history. */
    private const PRACTITIONER = ['appointments.view', 'clients.view', 'offerings.view'];

    public const ROLES = [
        'Super Admin' => [],
        'Organization Owner' => [...self::ADMINISTRATOR, 'approvals.decide', 'clients.contacts'],
        'Clinic Administrator' => self::ADMINISTRATOR,
        'Clinic Manager' => self::CLINIC_MANAGER,
        'Branch Manager' => [...self::FRONT_DESK, 'pos.refund', 'pos.price_override', 'pos.payment_plan', 'clients.points', 'inventory.create', 'reports.view', 'content.view', 'hr.view', 'payroll.vouchers'],
        'Receptionist' => [...self::FRONT_DESK, 'pos.refund', 'hr.view'],
        'Patient Coordinator' => [...self::FRONT_DESK, 'pos.payment_plan'],
        'Cashier' => ['clients.view', 'pos.view', 'pos.create', 'pos.refund', 'pos.discount', 'payment_plans.view', 'payment_plans.edit', 'offerings.view', 'inventory.view', 'hr.view'],
        'Doctor' => self::PRACTITIONER,
        'Nurse' => self::PRACTITIONER,
        'Aesthetician' => self::PRACTITIONER,
        'Therapist' => self::PRACTITIONER,
        'Accountant' => ['branches.all', 'accounting.view', 'accounting.create', 'payroll.view', 'hr.view', 'inventory.view', 'offerings.view', 'pos.view', 'payment_plans.view', 'reports.view'],
        'HR Manager' => ['branches.all', 'hr.view', 'hr.create', 'payroll.view', 'accounting.view'],
        'Inventory Manager' => ['branches.all', 'inventory.view', 'inventory.create', 'offerings.view', 'offerings.create', 'offerings.edit', 'pos.view'],
        'Marketing Manager' => ['branches.all', 'leads.view', 'leads.edit', 'clients.view', 'offerings.view', 'offerings.edit', 'content.view', 'content.edit', 'blog.view', 'blog.create', 'blog.edit', 'blog.delete', 'blog.publish', 'reports.view'],
        'Content Editor' => ['content.view', 'blog.view', 'blog.create', 'blog.edit', 'blog.publish'],
        'Patient' => [],
    ];

    public function run(): void
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $new = array_values(array_diff(PermissionMatrix::names(), Permission::pluck('name')->all()));

        foreach ($new as $name) {
            Permission::findOrCreate($name);
        }

        foreach (self::ROLES as $name => $defaults) {
            $role = Role::where('name', $name)->where('guard_name', 'web')->first();

            if (! $role) {
                Role::create(['name' => $name, 'guard_name' => 'web'])->syncPermissions($defaults);

                continue;
            }

            // An existing role only picks up permissions that did not exist before.
            $role->givePermissionTo(array_values(array_intersect($defaults, $new)));
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
}
