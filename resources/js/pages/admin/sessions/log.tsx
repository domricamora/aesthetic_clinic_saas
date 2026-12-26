import { Head, Link, router } from '@inertiajs/react';
import { Input } from '@/components/ui/input';
import { formatDate } from '@/lib/admin';
import { money } from '@/lib/pos';
import { cn } from '@/lib/utils';
import { dashboard } from '@/routes';
import clientRoutes from '@/routes/admin/clients';
import pos from '@/routes/admin/pos';
import sessionRoutes from '@/routes/admin/sessions';

type Row = {
    id: number;
    date: string;
    time: string | null;
    client_id: number | null;
    client: string | null;
    session: string | null;
    quantity: number;
    staff: string | null;
    recorded_by: string | null;
    branch: string | null;
    add_ons: string | null;
    requests: string | null;
    note: string | null;
    sale_id: number | null;
    sale: string | null;
    payment: string | null;
    balance: number | null;
    voucher: number | null;
};

type Props = {
    rows: {
        data: Row[];
        links: { url: string | null; label: string; active: boolean }[];
    };
    filters: { from: string; to: string; employee: string | number; q: string };
    employees: { id: number; name: string }[];
};

const field = 'h-10 border border-border bg-background px-3 text-sm';

export default function SessionLog({ rows, filters, employees }: Props) {
    const go = (next: Partial<Props['filters']>) =>
        router.get(
            sessionRoutes.log({ query: { ...filters, ...next } }).url,
            {},
            { preserveState: true, preserveScroll: true },
        );

    return (
        <>
            <Head title="Session log" />
            <div className="flex flex-1 flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
                <header className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <h1 className="font-display text-3xl md:text-4xl">
                            Session log
                        </h1>
                        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
                            Every session given: when, who attended, add-ons,
                            the client&rsquo;s requests and how the sale stands.
                        </p>
                    </div>
                    <Link
                        href={sessionRoutes.index().url}
                        className="press inline-flex h-10 items-center border border-border px-4 text-sm hover:bg-mist"
                    >
                        Sessions left
                    </Link>
                </header>

                <div className="flex flex-wrap items-end gap-2">
                    <label className="grid gap-1 text-xs text-muted-foreground">
                        From
                        <Input
                            type="date"
                            className="h-10"
                            value={filters.from}
                            onChange={(e) => go({ from: e.target.value })}
                        />
                    </label>
                    <label className="grid gap-1 text-xs text-muted-foreground">
                        To
                        <Input
                            type="date"
                            className="h-10"
                            value={filters.to}
                            onChange={(e) => go({ to: e.target.value })}
                        />
                    </label>
                    <select
                        aria-label="Attending staff"
                        className={field}
                        value={filters.employee}
                        onChange={(e) => go({ employee: e.target.value })}
                    >
                        <option value="">All staff</option>
                        {employees.map((e) => (
                            <option key={e.id} value={e.id}>
                                {e.name}
                            </option>
                        ))}
                    </select>
                    <form
                        role="search"
                        onSubmit={(e) => {
                            e.preventDefault();
                            go({
                                q: (
                                    (new FormData(e.currentTarget).get('q') as
                                        | string
                                        | null) ?? ''
                                ).trim(),
                            });
                        }}
                    >
                        <Input
                            type="search"
                            name="q"
                            defaultValue={filters.q}
                            placeholder="Client or treatment"
                            aria-label="Search the log"
                            className="h-10 w-56"
                        />
                    </form>
                </div>

                {rows.data.length === 0 ? (
                    <p className="py-10 text-muted-foreground">
                        No sessions in this period.
                    </p>
                ) : (
                    <ul className="divide-y divide-border border-y border-border">
                        {rows.data.map((r) => (
                            <li
                                key={r.id}
                                className="grid gap-2 py-3 text-sm xl:grid-cols-[9rem_minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1.2fr)_9rem] xl:items-start xl:gap-4"
                            >
                                <div>
                                    <p className="tabular-nums">
                                        {formatDate(r.date, {
                                            day: 'numeric',
                                            month: 'short',
                                            year: 'numeric',
                                        })}
                                    </p>
                                    <p className="text-xs text-muted-foreground tabular-nums">
                                        {r.time ??
                                            formatDate(r.date, {
                                                hour: 'numeric',
                                                minute: '2-digit',
                                            })}
                                    </p>
                                </div>
                                <div className="min-w-0">
                                    {r.client_id ? (
                                        <Link
                                            href={
                                                clientRoutes.show(r.client_id)
                                                    .url
                                            }
                                            className="font-medium underline-offset-2 hover:underline"
                                        >
                                            {r.client}
                                        </Link>
                                    ) : (
                                        <span className="font-medium">
                                            {r.client}
                                        </span>
                                    )}
                                    <p className="truncate text-xs text-muted-foreground">
                                        {r.session}
                                        {r.quantity > 1 && ` x${r.quantity}`}
                                    </p>
                                </div>
                                <div className="text-xs">
                                    <p>{r.staff ?? 'Staff not recorded'}</p>
                                    <p className="text-muted-foreground">
                                        {[
                                            r.branch,
                                            r.recorded_by &&
                                                `recorded by ${r.recorded_by}`,
                                        ]
                                            .filter(Boolean)
                                            .join(' · ')}
                                    </p>
                                </div>
                                <div className="min-w-0 text-xs">
                                    {r.add_ons && (
                                        <p>
                                            <span className="text-muted-foreground">
                                                Add-ons:
                                            </span>{' '}
                                            {r.add_ons}
                                        </p>
                                    )}
                                    {r.requests && (
                                        <p>
                                            <span className="text-muted-foreground">
                                                Requests:
                                            </span>{' '}
                                            {r.requests}
                                        </p>
                                    )}
                                    {r.note && (
                                        <p className="text-muted-foreground">
                                            {r.note}
                                        </p>
                                    )}
                                </div>
                                <div className="text-xs xl:text-right">
                                    {r.sale_id ? (
                                        <Link
                                            href={pos.sales.show(r.sale_id).url}
                                            className="underline-offset-2 hover:underline"
                                        >
                                            {r.sale}
                                        </Link>
                                    ) : null}
                                    {r.payment && (
                                        <p
                                            className={cn(
                                                r.balance && r.balance > 0
                                                    ? 'text-rose-ink'
                                                    : 'text-muted-foreground',
                                            )}
                                        >
                                            {r.balance && r.balance > 0
                                                ? `${money(r.balance)} owed`
                                                : r.payment}
                                        </p>
                                    )}
                                    {r.voucher && (
                                        <p className="text-plum">
                                            Voucher {money(r.voucher)}
                                        </p>
                                    )}
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
                {rows.links.length > 3 && (
                    <nav
                        aria-label="Pages"
                        className="flex flex-wrap gap-1 text-sm"
                    >
                        {rows.links.map((l, i) =>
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

SessionLog.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Session log', href: sessionRoutes.log() },
    ],
};
