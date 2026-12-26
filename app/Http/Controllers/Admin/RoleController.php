<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Support\PermissionMatrix;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

/**
 * Roles and what each may do: one row per feature, a tick per action. Super
 * Admin is not on the list: it passes every check (Gate::before).
 */
class RoleController extends Controller
{
    private const LOCKED = ['Super Admin', 'Patient'];

    public function index(Request $request): Response
    {
        return Inertia::render('admin/roles/index', [
            'matrix' => PermissionMatrix::rows(),
            'roles' => Role::with('permissions:id,name')->withCount('users')->where('guard_name', 'web')
                ->whereNotIn('name', self::LOCKED)->orderBy('id')->get()
                ->map(fn (Role $role) => [
                    'id' => $role->id,
                    'name' => $role->name,
                    'users' => $role->users_count,
                    'builtin' => array_key_exists($role->name, RolesAndPermissionsSeeder::ROLES),
                    'permissions' => $role->permissions->pluck('name')->values(),
                ]),
            'selected' => $request->integer('role') ?: null,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'min:3', 'max:60', 'regex:/^[\pL0-9 &\-]+$/u', Rule::unique('roles', 'name')->where('guard_name', 'web')],
            'copy_from' => ['nullable', 'integer', Rule::exists('roles', 'id')],
        ], ['name.regex' => 'Letters, numbers, spaces, & and - only.', 'name.unique' => 'There is already a role with that name.']);

        $role = Role::create(['name' => trim($data['name']), 'guard_name' => 'web']);

        if ($data['copy_from'] ?? null) {
            $role->syncPermissions(Role::findById($data['copy_from'])->permissions);
        }

        AuditLog::record('settings.role.create', "Added the role {$role->name}");

        return to_route('admin.roles.index', ['role' => $role->id])->with('success', "{$role->name} added. Tick what it may do.");
    }

    public function update(Request $request, Role $role): RedirectResponse
    {
        abort_if(in_array($role->name, self::LOCKED, true), 403);

        $data = $request->validate([
            'permissions' => ['present', 'array'],
            'permissions.*' => ['string', 'distinct', Rule::in(PermissionMatrix::names())],
        ]);

        // The person changing roles must not lock themselves out of this screen.
        if ($request->user()->hasRole($role->name) && ! in_array('roles.manage', $data['permissions'], true) && ! $request->user()->hasRole('Super Admin')) {
            return back()->withErrors(['permissions' => 'You would lose this screen. Keep "Change what each role can do" ticked for your own role.']);
        }

        $before = $role->permissions->pluck('name')->all();
        $role->syncPermissions($data['permissions']);
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $added = array_values(array_diff($data['permissions'], $before));
        $removed = array_values(array_diff($before, $data['permissions']));
        AuditLog::record('settings.role.update', "Changed what {$role->name} can do", null, ['added' => $added, 'removed' => $removed]);

        return back()->with('success', "{$role->name} saved.");
    }

    public function destroy(Role $role): RedirectResponse
    {
        abort_if(in_array($role->name, self::LOCKED, true) || array_key_exists($role->name, RolesAndPermissionsSeeder::ROLES), 403);

        if ($role->users()->exists()) {
            return back()->withErrors(['role' => "Move the people on {$role->name} to another role first."]);
        }

        $role->delete();
        AuditLog::record('settings.role.delete', "Deleted the role {$role->name}");

        return to_route('admin.roles.index')->with('success', "{$role->name} deleted.");
    }
}
