import { Head, Link, router } from '@inertiajs/react';
import { Search } from 'lucide-react';
import { formatDate } from '@/lib/admin';
import { money } from '@/lib/pos';
import { cn } from '@/lib/utils';
import { dashboard } from '@/routes';
import clientRoutes from '@/routes/admin/clients';
import planRoutes from '@/routes/admin/payment-plans';
import pos from '@/routes/admin/pos';

type Plan = {
    id: number;
    sale_id: number;
    reference: string | null;
    client: string;
    client_id: number | null;
    phone: string | null;
    branch: string | null;
    type: string;
    status: string;
    total: number;
    paid: number;
    balance: number;
    installments: number;
    paid_count: number;
    next_due_on: string | null;
    next_amount: number | null;
    overdue: number;
    days_late: number;
};

type Props = {
    plans: {
        data: Plan[];
        links: { url: string | null; label: string; active: boolean }[];
        total: number;
    };
    filters: { view: string; q: string };
    views: Record<string, string>;
    summary: {
        owed: number;
        overdue: number;
        week: number;
        clients_late: number;
    };
};

const day = (date: string) =>
    formatDate(`${date}T12:00:00+08:00`, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });

export default function PaymentPlansIndex({
    plans,
    filters,
    views,
    summary,
}: Props) {
    const go = (next: Partial<Props['filters']>) =>
        router.get(
            planRoutes.index({ query: { ...filters, ...next } }).url,
            {},
            { preserveState: true, preserveScroll: true },
        );

    return (
        <>
            <Head title="Payment plans" />
            <div className="flex flex-1 flex-col gap-6 px-4 py-6 xl:px-8 xl:py-8">
                <header>
                    <h1 className="font-display text-3xl xl:text-4xl">
                        Payment plans
                    </h1>
                    <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
                        Every pay-later and installment balance, the soonest due
                        first. Take a payment on the sale&rsquo;s receipt: it
                        counts against the oldest installment.
                    </p>
                </header>

                <dl className="stagger grid grid-cols-2 border border-border lg:grid-cols-4">
                    {(
                        [
                            ['Still owed', money(summary.owed)],
                            ['Overdue', money(summary.overdue)],
                            ['Due in the next 7 days', money(summary.week)],
                            ['Clients behind', String(summary.clients_late)],
                        ] as const
                    ).map(([label, value], i) => (
                        <div
                            key={label}
                            className="border-r border-b border-border px-4 py-3 last:border-r-0 lg:border-b-0"
                        >
                            <dt className="text-xs text-muted-foreground">
                                {label}
                            </dt>
                            <dd
                                className={cn(
                                    'font-display text-2xl tabular-nums',
                                    i === 1 &&
                                        summary.overdue > 0 &&
                                        'text-destructive',
                                )}
                            >
                                {value}
                            </dd>
                        </div>
                    ))}
                </dl>

                <div className="flex flex-wrap items-center justify-between gap-3">
                    <nav
                        aria-label="Show"
                        className="flex max-w-full overflow-x-auto border-b border-border"
                    >
                        {Object.entries(views).map(([key, label]) => (
                            <button
                                key={key}
                                type="button"
                                onClick={() => go({ view: key })}
                                aria-current={
                                    filters.view === key ? 'page' : undefined
                                }
                                className={cn(
                                    '-mb-px shrink-0 border-b-2 px-3 py-3 text-sm whitespace-nowrap transition-colors duration-150 ease-out',
                                    filters.view === key
                                        ? 'border-plum font-medium text-plum'
                                        : 'border-transparent text-muted-foreground hover:text-foreground',
                                )}
                            >
                                {label}
                            </button>
                        ))}
                    </nav>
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
                            placeholder="Client or receipt"
                            aria-label="Search plans"
                            className="h-10 w-full bg-transparent px-3 text-sm outline-none sm:w-64"
                        />
                    </form>
                </div>

                {plans.data.length === 0 ? (
                    <p className="py-10 text-muted-foreground">
                        {filters.view === 'overdue'
                            ? 'Nobody is behind. Good.'
                            : 'No plans here.'}
                    </p>
                ) : (
                    <ul className="divide-y divide-border border-y border-border">
                        {plans.data.map((p) => (
                            <li
                                key={p.id}
                                className="grid gap-2 py-3 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_9rem_9rem_8rem] xl:items-center xl:gap-4"
                            >
                                <div className="min-w-0">
                                    {p.client_id ? (
                                        <Link
                                            href={
                                                clientRoutes.show(p.client_id)
                                                    .url
                                            }
                                            className="font-medium underline-offset-2 hover:underline"
                                        >
                                            {p.client}
                                        </Link>
                                    ) : (
                                        <span className="font-medium">
                                            {p.client}
                                        </span>
                                    )}
                                    <p className="truncate text-xs text-muted-foreground">
                                        {[p.phone, p.branch]
                                            .filter(Boolean)
                                            .join(' · ')}
                                    </p>
                                </div>
                                <div className="text-sm">
                                    <Link
                                        href={pos.sales.show(p.sale_id).url}
                                        className="underline-offset-2 hover:underline"
                                    >
                                        {p.reference}
                                    </Link>
                                    <p className="text-xs text-muted-foreground">
                                        {p.type} · {p.paid_count} of{' '}
                                        {p.installments} paid
                                    </p>
                                    <div
                                        className="mt-1 h-1 w-full max-w-40 bg-muted"
                                        aria-hidden
                                    >
                                        <div
                                            className="h-full bg-plum"
                                            style={{
                                                width: `${p.total > 0 ? (p.paid / p.total) * 100 : 0}%`,
                                            }}
                                        />
                                    </div>
                                </div>
                                <div className="text-sm">
                                    <p className="text-xs text-muted-foreground">
                                        Next due
                                    </p>
                                    <p className="tabular-nums">
                                        {p.next_due_on
                                            ? `${day(p.next_due_on)}`
                                            : 'None'}
                                    </p>
                                    {p.next_amount !== null && (
                                        <p className="text-xs tabular-nums">
                                            {money(p.next_amount)}
                                        </p>
                                    )}
                                </div>
                                <div className="text-sm">
                                    <p className="text-xs text-muted-foreground">
                                        Overdue
                                    </p>
                                    <p
                                        className={cn(
                                            'tabular-nums',
                                            p.overdue > 0 &&
                                                'font-medium text-destructive',
                                        )}
                                    >
                                        {p.overdue > 0
                                            ? money(p.overdue)
                                            : 'None'}
                                    </p>
                                    {p.days_late > 0 && (
                                        <p className="text-xs text-destructive">
                                            {p.days_late} days late
                                        </p>
                                    )}
                                </div>
                                <div className="text-sm xl:text-right">
                                    <p className="text-xs text-muted-foreground">
                                        Balance
                                    </p>
                                    <p className="font-display text-lg tabular-nums">
                                        {money(p.balance)}
                                    </p>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}

                {plans.links.length > 3 && (
                    <nav
                        aria-label="Pages"
                        className="flex flex-wrap gap-1 text-sm"
                    >
                        {plans.links.map((l, i) =>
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

PaymentPlansIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Payment plans', href: planRoutes.index() },
    ],
};
