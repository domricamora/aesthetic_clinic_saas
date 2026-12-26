import { Head, Link, router, useForm } from '@inertiajs/react';
import { ArrowDownUp, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import ClientAvatar from '@/components/client-avatar';
import { ConfirmDelete } from '@/components/admin/confirm-delete';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatDate, useCan } from '@/lib/admin';
import { money } from '@/lib/pos';
import { cn } from '@/lib/utils';
import { dashboard } from '@/routes';
import clientRoutes from '@/routes/admin/clients';

type Row = {
    id: number;
    name: string;
    phone: string | null;
    email: string | null;
    photo: string | null;
    branch: string | null;
    is_vip: boolean;
    portal: boolean;
    points: number;
    paid: number;
    balance: number;
    last_sale: string | null;
};

type Filters = { q: string; filter: string; sort: string; dir: 'asc' | 'desc' };

type Props = {
    clients: {
        data: Row[];
        links: { url: string | null; label: string; active: boolean }[];
        total: number;
    };
    filters: Filters;
    sorts: Record<string, string>;
    showMoney: boolean;
    branches: { id: number; name: string }[];
};

const FILTERS = [
    ['all', 'All'],
    ['vip', 'VIP'],
    ['owing', 'With a balance'],
    ['portal', 'Portal on'],
] as const;

const field = 'h-10 border border-border bg-background px-2 text-sm';

export default function ClientsIndex({
    clients,
    filters,
    sorts,
    showMoney,
    branches,
}: Props) {
    const can = useCan();
    const [adding, setAdding] = useState(false);
    const go = (next: Partial<Filters>) =>
        router.get(
            clientRoutes.index({ query: { ...filters, ...next } }).url,
            {},
            { preserveState: true, preserveScroll: true },
        );

    return (
        <>
            <Head title="Clients" />
            <div className="flex flex-1 flex-col gap-6 px-4 py-6 xl:px-8 xl:py-8">
                <header className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <h1 className="font-display text-3xl xl:text-4xl">
                            Clients
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Everyone who has bought, with their visits,
                            treatments, payments and points. {clients.total} in
                            all.
                        </p>
                    </div>
                    {can('clients.create') && (
                        <Button onClick={() => setAdding((a) => !a)}>
                            <Plus className="size-4" aria-hidden /> Add client
                        </Button>
                    )}
                </header>

                {adding && (
                    <NewClient
                        branches={branches}
                        onDone={() => setAdding(false)}
                    />
                )}

                <div className="flex flex-wrap items-center gap-2">
                    <form
                        role="search"
                        onSubmit={(e) => {
                            e.preventDefault();
                            const q = (
                                (new FormData(e.currentTarget).get('q') as
                                    | string
                                    | null) ?? ''
                            ).trim();
                            go({ q });
                        }}
                        className="flex w-full items-center border border-input bg-background focus-within:border-violet sm:w-auto"
                    >
                        <Search
                            aria-hidden
                            className="ml-3 size-4 shrink-0 text-muted-foreground"
                        />
                        <input
                            type="search"
                            name="q"
                            defaultValue={filters.q}
                            placeholder="Name, email or mobile"
                            aria-label="Search clients"
                            className="h-10 w-full bg-transparent px-3 text-sm outline-none sm:w-72"
                        />
                    </form>
                    <label className="flex items-center gap-2 text-sm">
                        <span className="text-muted-foreground">Sort by</span>
                        <select
                            className={field}
                            value={filters.sort}
                            onChange={(e) =>
                                go({ sort: e.target.value, dir: undefined })
                            }
                        >
                            {Object.entries(sorts).map(([key, label]) => (
                                <option key={key} value={key}>
                                    {label}
                                </option>
                            ))}
                        </select>
                    </label>
                    <Button
                        variant="outline"
                        size="icon"
                        className="size-10"
                        onClick={() =>
                            go({ dir: filters.dir === 'asc' ? 'desc' : 'asc' })
                        }
                        aria-label={
                            filters.dir === 'asc'
                                ? 'Ascending, switch to descending'
                                : 'Descending, switch to ascending'
                        }
                        title={
                            filters.dir === 'asc'
                                ? 'A to Z, low to high'
                                : 'Z to A, high to low'
                        }
                    >
                        <ArrowDownUp className="size-4" aria-hidden />
                    </Button>
                </div>

                <nav
                    aria-label="Show"
                    className="flex overflow-x-auto border-b border-border"
                >
                    {FILTERS.map(([key, label]) => (
                        <button
                            key={key}
                            type="button"
                            onClick={() => go({ filter: key })}
                            aria-current={
                                filters.filter === key ? 'page' : undefined
                            }
                            className={cn(
                                '-mb-px shrink-0 border-b-2 px-3 py-3 text-sm whitespace-nowrap transition-colors duration-150 ease-out',
                                filters.filter === key
                                    ? 'border-plum font-medium text-plum'
                                    : 'border-transparent text-muted-foreground hover:text-foreground',
                            )}
                        >
                            {label}
                        </button>
                    ))}
                </nav>

                {clients.data.length === 0 ? (
                    <p className="py-10 text-muted-foreground">
                        {filters.q
                            ? `No clients match "${filters.q}".`
                            : 'No clients here yet. A client is added the first time they buy, or by hand.'}
                    </p>
                ) : (
                    <ul className="divide-y divide-border border-y border-border">
                        {clients.data.map((c) => (
                            <li
                                key={c.id}
                                className="relative flex items-center gap-3 py-3 transition-colors duration-150 ease-out hover:bg-mist"
                            >
                                <ClientAvatar
                                    name={c.name}
                                    photo={c.photo}
                                    className="size-10 text-sm"
                                />
                                <div className="min-w-0 flex-1">
                                    <Link
                                        href={clientRoutes.show(c.id).url}
                                        className="font-medium after:absolute after:inset-0"
                                    >
                                        {c.name}
                                    </Link>
                                    {c.is_vip && (
                                        <span className="ml-2 border border-gold px-1.5 py-0.5 text-[10px] tracking-wider text-gold-deep uppercase">
                                            VIP
                                        </span>
                                    )}
                                    <p className="truncate text-xs text-muted-foreground">
                                        {[c.phone ?? c.email, c.branch]
                                            .filter(Boolean)
                                            .join(' · ')}
                                    </p>
                                </div>
                                <dl className="hidden shrink-0 grid-cols-[repeat(4,7rem)] text-right text-sm xl:grid">
                                    <div>
                                        <dt className="text-xs text-muted-foreground">
                                            Points
                                        </dt>
                                        <dd className="tabular-nums">
                                            {c.points.toLocaleString()}
                                        </dd>
                                    </div>
                                    {showMoney && (
                                        <>
                                            <div>
                                                <dt className="text-xs text-muted-foreground">
                                                    Paid
                                                </dt>
                                                <dd className="tabular-nums">
                                                    {money(c.paid)}
                                                </dd>
                                            </div>
                                            <div>
                                                <dt className="text-xs text-muted-foreground">
                                                    Balance
                                                </dt>
                                                <dd
                                                    className={cn(
                                                        'tabular-nums',
                                                        c.balance > 0 &&
                                                            'font-medium text-rose-ink',
                                                    )}
                                                >
                                                    {c.balance > 0
                                                        ? money(c.balance)
                                                        : 'None'}
                                                </dd>
                                            </div>
                                        </>
                                    )}
                                    <div>
                                        <dt className="text-xs text-muted-foreground">
                                            Last purchase
                                        </dt>
                                        <dd>
                                            {c.last_sale
                                                ? formatDate(c.last_sale, {
                                                      day: 'numeric',
                                                      month: 'short',
                                                      year: 'numeric',
                                                  })
                                                : 'None'}
                                        </dd>
                                    </div>
                                </dl>
                                {showMoney && c.balance > 0 && (
                                    <span className="text-xs font-medium text-rose-ink tabular-nums xl:hidden">
                                        {money(c.balance)} due
                                    </span>
                                )}
                                {can('clients.delete') && (
                                    <div className="relative z-10 shrink-0">
                                        <ConfirmDelete
                                            name={c.name}
                                            url={clientRoutes.destroy(c.id).url}
                                            note="Sales and enquiries stay on file without the client profile link."
                                        />
                                    </div>
                                )}
                            </li>
                        ))}
                    </ul>
                )}

                {clients.links.length > 3 && (
                    <nav
                        aria-label="Pages"
                        className="flex flex-wrap gap-1 text-sm"
                    >
                        {clients.links.map((l, i) =>
                            l.url ? (
                                <Link
                                    key={i}
                                    href={l.url}
                                    preserveScroll
                                    className={cn(
                                        'border border-border px-3 py-1.5',
                                        l.active && 'bg-plum text-white',
                                    )}
                                >
                                    {l.label
                                        .replace('&laquo;', '‹')
                                        .replace('&raquo;', '›')}
                                </Link>
                            ) : null,
                        )}
                    </nav>
                )}
            </div>
        </>
    );
}

function NewClient({
    branches,
    onDone,
}: {
    branches: { id: number; name: string }[];
    onDone: () => void;
}) {
    const form = useForm({
        first_name: '',
        last_name: '',
        phone: '',
        email: '',
        birthdate: '',
        branch_id: '',
        marketing_consent: false,
    });

    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                form.post(clientRoutes.store().url, { onSuccess: onDone });
            }}
            className="grid gap-4 border border-border p-4 sm:grid-cols-2 lg:grid-cols-3"
        >
            {(
                [
                    ['first_name', 'First name', 'text', true],
                    ['last_name', 'Last name (optional)', 'text', false],
                    ['phone', 'Mobile', 'tel', false],
                    ['email', 'Email', 'email', false],
                    ['birthdate', 'Birthday (optional)', 'date', false],
                ] as const
            ).map(([key, label, type, required]) => (
                <div key={key} className="grid gap-1">
                    <Label htmlFor={`new-${key}`}>{label}</Label>
                    <Input
                        id={`new-${key}`}
                        type={type}
                        required={required}
                        value={form.data[key]}
                        inputMode={type === 'tel' ? 'tel' : undefined}
                        placeholder={
                            type === 'tel' ? '0917 123 4567' : undefined
                        }
                        onChange={(e) => form.setData(key, e.target.value)}
                    />
                    <InputError message={form.errors[key]} />
                </div>
            ))}
            <div className="grid gap-1">
                <Label htmlFor="new-branch">Home branch (optional)</Label>
                <select
                    id="new-branch"
                    className={field}
                    value={form.data.branch_id}
                    onChange={(e) => form.setData('branch_id', e.target.value)}
                >
                    <option value="">None</option>
                    {branches.map((b) => (
                        <option key={b.id} value={b.id}>
                            {b.name}
                        </option>
                    ))}
                </select>
            </div>
            <p className="text-xs text-muted-foreground sm:col-span-2 lg:col-span-3">
                A mobile number or an email is needed: it is how the client is
                found at the till and how they sign in to their portal.
            </p>
            <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
                <Button type="submit" disabled={form.processing}>
                    Add client
                </Button>
                <Button type="button" variant="ghost" onClick={onDone}>
                    Cancel
                </Button>
            </div>
        </form>
    );
}

ClientsIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Clients', href: clientRoutes.index() },
    ],
};
