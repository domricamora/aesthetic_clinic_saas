<?php

use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Database\Seeders\RolesAndPermissionsSeeder;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;

beforeEach(function () {
    $this->seed(DatabaseSeeder::class);
    // The platform account: no organization of its own, the clinic's by default.
    $this->admin = User::where('email', 'admin@aestheticclinic.test')->firstOrFail();
});

it('keeps what the Super Admin changed when the seeder runs again on deploy', function () {
    $receptionist = Role::findByName('Receptionist');
    $receptionist->revokePermissionTo('pos.refund');
    $receptionist->givePermissionTo('reports.view');

    $this->seed(RolesAndPermissionsSeeder::class);

    $receptionist->refresh();
    expect($receptionist->hasPermissionTo('pos.refund'))->toBeFalse()
        ->and($receptionist->hasPermissionTo('reports.view'))->toBeTrue();
});

it('gives a newly added permission to its default roles once', function () {
    Permission::findByName('pos.price_override')->delete();

    $this->seed(RolesAndPermissionsSeeder::class);

    expect(Role::findByName('Branch Manager')->hasPermissionTo('pos.price_override'))->toBeTrue()
        ->and(Role::findByName('Receptionist')->hasPermissionTo('pos.price_override'))->toBeFalse();
});

it('lets the Super Admin tick permissions for a role and records it', function () {
    $role = Role::findByName('Cashier');

    $this->actingAs($this->admin)
        ->patch(route('admin.roles.update', $role), ['permissions' => ['pos.view', 'reports.view']])
        ->assertSessionHasNoErrors();

    expect($role->fresh()->permissions->pluck('name')->sort()->values()->all())->toBe(['pos.view', 'reports.view']);
    $this->assertDatabaseHas('audit_logs', ['action' => 'settings.role.update']);
});

it('refuses a permission that does not exist', function () {
    $this->actingAs($this->admin)
        ->patch(route('admin.roles.update', Role::findByName('Cashier')), ['permissions' => ['pos.everything']])
        ->assertSessionHasErrors('permissions.0');
});

it('adds a custom role from another and deletes it when nobody has it', function () {
    $this->actingAs($this->admin)
        ->post(route('admin.roles.store'), ['name' => 'Front Desk Lead', 'copy_from' => Role::findByName('Receptionist')->id])
        ->assertRedirect();

    $role = Role::findByName('Front Desk Lead');
    expect($role->hasPermissionTo('pos.create'))->toBeTrue();

    $this->actingAs($this->admin)->delete(route('admin.roles.destroy', $role))->assertRedirect();
    expect(Role::where('name', 'Front Desk Lead')->exists())->toBeFalse();
});

it('will not delete a built-in role', function () {
    $this->actingAs($this->admin)->delete(route('admin.roles.destroy', Role::findByName('Receptionist')))->assertForbidden();
});

it('keeps the Roles screen from everyone without roles.manage', function () {
    $owner = User::where('email', 'owner@aestheticclinic.test')->firstOrFail();

    $this->actingAs($owner)->get(route('admin.roles.index'))->assertForbidden();
    $this->actingAs($this->admin)->get(route('admin.roles.index'))->assertOk();
});
