<?php

namespace App\Support;

/**
 * Every permission the platform checks, grouped the way the Roles screen shows
 * them: one row per feature, one column per action. A permission's name is
 * "feature.action" and is what routes and screens check (`can:pos.view`).
 */
final class PermissionMatrix
{
    /** The columns every feature can have, in this order. */
    public const ACTIONS = [
        'view' => 'View',
        'create' => 'Create',
        'edit' => 'Edit',
        'delete' => 'Delete',
    ];

    /**
     * feature => [label, help, actions]. Plain actions are listed by name;
     * special rights as action => label, shown in the last column.
     */
    public const FEATURES = [
        'leads' => ['Leads', 'Website and walk-in enquiries, chat', ['view', 'create', 'edit', 'delete']],
        'clients' => ['Clients', 'Client profiles, history, sessions', ['view', 'create', 'edit', 'delete', 'contacts' => 'See full phone and email, export', 'portal' => 'Give portal sign-in', 'points' => 'Adjust points']],
        'appointments' => ['Appointments', 'The diary', ['view', 'create', 'edit', 'delete']],
        'pos' => ['Point of sale', 'Ring up sales, receipts', ['view', 'create', 'refund' => 'Refund', 'discount' => 'Give a discount', 'price_override' => 'Change a published price, add a custom line', 'payment_plan' => 'Offer deferred or installment payment on anything']],
        'payment_plans' => ['Payment plans', 'Deferred and installment balances', ['view', 'edit']],
        'offerings' => ['Offerings', 'Services, products, packages, promotions', ['view', 'create', 'edit', 'delete']],
        'inventory' => ['Inventory', 'Stock, receiving, counts', ['view', 'create']],
        'reports' => ['Reports', 'Sales report', ['view']],
        'hr' => ['Staff', 'Staff roll, schedule, time record, leave', ['view', 'create']],
        'payroll' => ['Payroll', 'Pay runs and payslips', ['view', 'create', 'vouchers' => 'Give staff commission vouchers']],
        'accounting' => ['Accounting', 'Books and statements', ['view', 'create']],
        'blog' => ['Blog', 'Articles on the website', ['view', 'create', 'edit', 'delete', 'publish' => 'Publish']],
        'content' => ['Website', 'Website pages and traffic', ['view', 'edit']],
        'settings' => ['Settings', 'Clinic settings, branches, accounts, audit log', ['view', 'edit']],
        'branches' => ['Branches', 'Work across branches', ['all' => 'See every branch']],
        'approvals' => ['Approvals', 'Owner sign-off', ['decide' => 'Decide refunds, big discounts, payroll, leave']],
        'roles' => ['Roles', 'This screen', ['manage' => 'Change what each role can do']],
    ];

    /** @return list<string> every permission name */
    public static function names(): array
    {
        $names = [];
        foreach (self::FEATURES as $feature => [, , $actions]) {
            foreach (array_keys(self::actionsOf($actions)) as $action) {
                $names[] = "{$feature}.{$action}";
            }
        }

        return $names;
    }

    /**
     * The matrix for the Roles screen.
     *
     * @return list<array{key: string, label: string, help: string, actions: list<array{name: string, action: string, label: string, special: bool}>}>
     */
    public static function rows(): array
    {
        return collect(self::FEATURES)->map(fn (array $f, string $feature) => [
            'key' => $feature,
            'label' => $f[0],
            'help' => $f[1],
            'actions' => collect(self::actionsOf($f[2]))->map(fn (string $label, string $action) => [
                'name' => "{$feature}.{$action}",
                'action' => $action,
                'label' => $label,
                'special' => ! array_key_exists($action, self::ACTIONS),
            ])->values()->all(),
        ])->values()->all();
    }

    /**
     * @param  array<int|string, string>  $actions
     * @return array<string, string> action => label
     */
    private static function actionsOf(array $actions): array
    {
        $out = [];
        foreach ($actions as $key => $value) {
            if (is_int($key)) {
                $out[$value] = self::ACTIONS[$value];
            } else {
                $out[$key] = $value;
            }
        }

        return $out;
    }
}
