import { Head, router, useForm } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { dashboard } from '@/routes';
import roleRoutes from '@/routes/admin/roles';

type Action = { name: string; action: string; label: string; special: boolean };
type Feature = { key: string; label: string; help: string; actions: Action[] };
type Role = {
    id: number;
    name: string;
    users: number;
    builtin: boolean;
    permissions: string[];
};

type Props = { matrix: Feature[]; roles: Role[]; selected: number | null };

const COLUMNS = ['view', 'create', 'edit', 'delete'] as const;
const GRID =
    'xl:grid-cols-[minmax(12rem,1.4fr)_repeat(4,4.5rem)_minmax(14rem,2fr)_9rem]';
const field = 'h-9 w-full border border-border bg-background px-2 text-sm';
const chip = 'border border-border px-2 py-1 text-xs hover:bg-muted';

export default function RolesIndex({ matrix, roles, selected }: Props) {
    const [roleId, setRoleId] = useState<number | null>(
        selected ?? roles[0]?.id ?? null,
    );
    const role = roles.find((r) => r.id === roleId) ?? null;

    return (
        <>
            <Head title="Roles & permissions" />
            <div className="flex flex-1 flex-col gap-8 px-4 py-6 xl:px-8 xl:py-8">
                <header>
                    <h1 className="font-display text-3xl xl:text-4xl">
                        Roles &amp; permissions
                    </h1>
                    <p className="mt-2 max-w-3xl text-muted-foreground">
                        Choose what each role can open and change. View is read
                        only, Create adds new records, Edit changes them and
                        Delete removes them. Special rights sit in their own
                        column. A change applies the next time each person opens
                        a screen.
                    </p>
                </header>

                <div className="grid gap-8 2xl:grid-cols-[16rem_minmax(0,1fr)]">
                    <aside className="space-y-6">
                        <div className="2xl:hidden">
                            <Label htmlFor="role-pick">Role</Label>
                            <select
                                id="role-pick"
                                className={`${field} mt-1`}
                                value={roleId ?? ''}
                                onChange={(e) =>
                                    setRoleId(Number(e.target.value))
                                }
                            >
                                {roles.map((r) => (
                                    <option key={r.id} value={r.id}>
                                        {r.name} ({r.users})
                                    </option>
                                ))}
                            </select>
                        </div>
                        <ul className="hidden divide-y divide-border border-y border-border 2xl:block">
                            {roles.map((r) => (
                                <li key={r.id}>
                                    <button
                                        type="button"
                                        onClick={() => setRoleId(r.id)}
                                        aria-current={r.id === roleId}
                                        className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-sm transition-colors duration-150 ease-out hover:bg-muted aria-[current=true]:bg-muted aria-[current=true]:font-medium"
                                    >
                                        <span className="truncate">
                                            {r.name}
                                        </span>
                                        <span
                                            className="text-xs text-muted-foreground tabular-nums"
                                            title="People with this role"
                                        >
                                            {r.users}
                                        </span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                        <NewRole roles={roles} />
                    </aside>

                    {role ? (
                        <RoleMatrix
                            key={`${role.id}:${role.permissions.join()}`}
                            role={role}
                            matrix={matrix}
                        />
                    ) : (
                        <p className="text-muted-foreground">
                            Add a role to begin.
                        </p>
                    )}
                </div>
            </div>
        </>
    );
}

function RoleMatrix({ role, matrix }: { role: Role; matrix: Feature[] }) {
    const form = useForm<{ permissions: string[] }>({
        permissions: role.permissions,
    });
    const [query, setQuery] = useState('');
    const ticked = useMemo(
        () => new Set(form.data.permissions),
        [form.data.permissions],
    );

    const set = (names: string[], on: boolean) => {
        const next = new Set(form.data.permissions);
        names.forEach((n) => (on ? next.add(n) : next.delete(n)));
        form.setData('permissions', [...next]);
    };

    const rows = matrix.filter(
        (f) =>
            !query ||
            `${f.label} ${f.help}`.toLowerCase().includes(query.toLowerCase()),
    );
    const dirty =
        [...ticked].sort().join() !== [...role.permissions].sort().join();

    return (
        <section className="reveal min-w-0 space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                    <h2 className="flex flex-wrap items-center gap-2 font-display text-2xl">
                        {role.name}
                        {!role.builtin && (
                            <Badge variant="outline">Custom</Badge>
                        )}
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                        {role.users === 1
                            ? '1 person has this role.'
                            : `${role.users} people have this role.`}{' '}
                        {ticked.size} permissions ticked.
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    {!role.builtin && (
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                                if (confirm(`Delete the role ${role.name}?`)) {
                                    router.delete(
                                        roleRoutes.destroy(role.id).url,
                                    );
                                }
                            }}
                        >
                            Delete role
                        </Button>
                    )}
                    <Button
                        size="sm"
                        variant="outline"
                        disabled={!dirty}
                        onClick={() =>
                            form.setData('permissions', role.permissions)
                        }
                    >
                        Undo changes
                    </Button>
                    <Button
                        size="sm"
                        disabled={!dirty || form.processing}
                        onClick={() =>
                            form.patch(roleRoutes.update(role.id).url, {
                                preserveScroll: true,
                            })
                        }
                    >
                        Save
                    </Button>
                </div>
            </div>
            <InputError message={form.errors.permissions} />

            <Input
                type="search"
                placeholder="Find a feature"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="max-w-xs"
                aria-label="Find a feature"
            />

            {/* A table from md up; below it each feature stacks as a card. */}
            <div className="border border-border">
                <div
                    className={`hidden items-center gap-2 border-b border-border bg-muted/50 px-3 py-2 text-xs font-medium tracking-wide text-muted-foreground uppercase xl:grid ${GRID}`}
                >
                    <span>Feature</span>
                    {COLUMNS.map((c) => (
                        <span key={c} className="text-center">
                            {c}
                        </span>
                    ))}
                    <span>Special rights</span>
                    <span className="text-right">Quick set</span>
                </div>
                <ul className="divide-y divide-border">
                    {rows.map((f) => {
                        const all = f.actions.map((a) => a.name);
                        const view = f.actions.find((a) => a.action === 'view');

                        return (
                            <li
                                key={f.key}
                                className={`grid gap-3 px-3 py-3 xl:items-center xl:gap-2 ${GRID}`}
                            >
                                <div>
                                    <p className="text-sm font-medium">
                                        {f.label}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                        {f.help}
                                    </p>
                                </div>
                                <div className="flex flex-wrap gap-x-5 gap-y-2 xl:contents">
                                    {COLUMNS.map((c) => {
                                        const a = f.actions.find(
                                            (x) => x.action === c,
                                        );

                                        if (!a) {
                                            return (
                                                <span
                                                    key={c}
                                                    className="hidden text-center text-muted-foreground/40 xl:block"
                                                    aria-hidden
                                                >
                                                    &middot;
                                                </span>
                                            );
                                        }

                                        return (
                                            <label
                                                key={c}
                                                className="flex items-center gap-2 text-xs xl:justify-center"
                                            >
                                                <Checkbox
                                                    checked={ticked.has(a.name)}
                                                    onCheckedChange={(v) =>
                                                        set(
                                                            [a.name],
                                                            v === true,
                                                        )
                                                    }
                                                    aria-label={`${f.label}: ${a.label}`}
                                                />
                                                <span className="xl:sr-only">
                                                    {a.label}
                                                </span>
                                            </label>
                                        );
                                    })}
                                </div>
                                <div className="flex flex-col gap-1.5">
                                    {f.actions
                                        .filter((a) => a.special)
                                        .map((a) => (
                                            <label
                                                key={a.name}
                                                className="flex items-start gap-2 text-xs"
                                            >
                                                <Checkbox
                                                    checked={ticked.has(a.name)}
                                                    onCheckedChange={(v) =>
                                                        set(
                                                            [a.name],
                                                            v === true,
                                                        )
                                                    }
                                                    className="mt-px"
                                                />
                                                {a.label}
                                            </label>
                                        ))}
                                </div>
                                <div className="flex gap-1 xl:justify-end">
                                    <button
                                        type="button"
                                        className={chip}
                                        onClick={() => set(all, false)}
                                    >
                                        None
                                    </button>
                                    {view && (
                                        <button
                                            type="button"
                                            className={chip}
                                            title="View only"
                                            onClick={() => {
                                                const next = new Set(
                                                    form.data.permissions,
                                                );
                                                all.forEach((n) =>
                                                    next.delete(n),
                                                );
                                                next.add(view.name);
                                                form.setData('permissions', [
                                                    ...next,
                                                ]);
                                            }}
                                        >
                                            Read
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        className={chip}
                                        onClick={() => set(all, true)}
                                    >
                                        Full
                                    </button>
                                </div>
                            </li>
                        );
                    })}
                </ul>
            </div>
        </section>
    );
}

function NewRole({ roles }: { roles: Role[] }) {
    const form = useForm({ name: '', copy_from: '' });

    return (
        <form
            className="space-y-3 border border-border p-3"
            onSubmit={(e) => {
                e.preventDefault();
                form.post(roleRoutes.store().url, {
                    onSuccess: () => form.reset(),
                });
            }}
        >
            <p className="text-sm font-medium">Add a role</p>
            <div className="grid gap-1">
                <Label htmlFor="role-name">Name</Label>
                <Input
                    id="role-name"
                    value={form.data.name}
                    maxLength={60}
                    required
                    onChange={(e) => form.setData('name', e.target.value)}
                />
                <InputError message={form.errors.name} />
            </div>
            <div className="grid gap-1">
                <Label htmlFor="role-copy">Start from (optional)</Label>
                <select
                    id="role-copy"
                    className={field}
                    value={form.data.copy_from}
                    onChange={(e) => form.setData('copy_from', e.target.value)}
                >
                    <option value="">Nothing ticked</option>
                    {roles.map((r) => (
                        <option key={r.id} value={r.id}>
                            {r.name}
                        </option>
                    ))}
                </select>
            </div>
            <Button type="submit" size="sm" disabled={form.processing}>
                Add role
            </Button>
        </form>
    );
}

RolesIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Roles & permissions', href: roleRoutes.index() },
    ],
};
