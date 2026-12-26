import { Head, router } from '@inertiajs/react';
import { Download } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { HBars, SERIES, TrendChart } from '@/components/admin/charts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatDate } from '@/lib/admin';
import { money } from '@/lib/pos';
import { cn } from '@/lib/utils';
import { dashboard } from '@/routes';
import reports from '@/routes/admin/reports';

type Totals = {
    count: number;
    gross: number;
    discounts: number;
    net: number;
    collected: number;
    refunds: number;
    outstanding: number;
    cost: number;
    average: number;
};

type Bar = { label: string; value: number; note?: string };

type Props = {
    preset: string;
    presets: Record<string, string>;
    from: string;
    to: string;
    previous: { from: string; to: string };
    totals: Totals;
    before: Totals;
    series: { label: string; sold: number; collected: number }[];
    kinds: Bar[];
    items: Bar[];
    branches: Bar[];
    cashiers: Bar[];
    methods: Bar[];
};

const day = (date: string) =>
    formatDate(`${date}T12:00:00+08:00`, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });

export default function SalesReport(props: Props) {
    const { totals, before } = props;
    const [from, setFrom] = useState(props.from);
    const [to, setTo] = useState(props.to);
    const go = (query: Record<string, string>) =>
        router.get(
            reports.sales({ query }).url,
            {},
            { preserveState: true, preserveScroll: true },
        );
    const range =
        props.from === props.to
            ? day(props.from)
            : `${day(props.from)} to ${day(props.to)}`;

    return (
        <>
            <Head title="Sales report" />
            <div className="flex flex-1 flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
                <header className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <h1 className="font-display text-3xl md:text-4xl">
                            Sales report
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            {range}, against {day(props.previous.from)} to{' '}
                            {day(props.previous.to)}. Sold counts the receipts
                            written; collected counts the money taken, from any
                            sale.
                        </p>
                    </div>
                    <a
                        href={
                            reports.sales.export({
                                query: {
                                    preset: props.preset,
                                    from: props.from,
                                    to: props.to,
                                },
                            }).url
                        }
                        className="press inline-flex h-10 items-center gap-2 border border-border px-4 text-sm hover:bg-mist"
                    >
                        <Download className="size-4" aria-hidden /> CSV
                    </a>
                </header>

                <div className="flex flex-wrap items-end gap-2">
                    <div className="flex max-w-full overflow-x-auto">
                        {Object.entries(props.presets)
                            .filter(([k]) => k !== 'custom')
                            .map(([k, label]) => (
                                <button
                                    key={k}
                                    type="button"
                                    onClick={() => go({ preset: k })}
                                    className={cn(
                                        '-ml-px h-10 shrink-0 border px-3 text-sm transition-colors duration-150 ease-out first:ml-0',
                                        props.preset === k
                                            ? 'relative border-plum bg-plum text-white'
                                            : 'border-border hover:bg-mist',
                                    )}
                                >
                                    {label}
                                </button>
                            ))}
                    </div>
                    <form
                        className="flex flex-wrap items-end gap-2"
                        onSubmit={(e) => {
                            e.preventDefault();
                            go({ preset: 'custom', from, to });
                        }}
                    >
                        <label className="grid gap-1 text-xs text-muted-foreground">
                            From
                            <Input
                                type="date"
                                value={from}
                                max={to}
                                onChange={(e) => setFrom(e.target.value)}
                                className="h-10"
                            />
                        </label>
                        <label className="grid gap-1 text-xs text-muted-foreground">
                            To
                            <Input
                                type="date"
                                value={to}
                                min={from}
                                onChange={(e) => setTo(e.target.value)}
                                className="h-10"
                            />
                        </label>
                        <Button
                            type="submit"
                            variant={
                                props.preset === 'custom'
                                    ? 'default'
                                    : 'outline'
                            }
                            className="h-10"
                        >
                            Show
                        </Button>
                    </form>
                </div>

                <dl className="stagger grid grid-cols-2 border border-border md:grid-cols-4">
                    <Stat
                        label="Sold"
                        value={money(totals.net)}
                        now={totals.net}
                        was={before.net}
                    />
                    <Stat
                        label="Collected"
                        value={money(totals.collected)}
                        now={totals.collected}
                        was={before.collected}
                    />
                    <Stat
                        label="Receipts"
                        value={String(totals.count)}
                        now={totals.count}
                        was={before.count}
                    />
                    <Stat
                        label="Average sale"
                        value={money(totals.average)}
                        now={totals.average}
                        was={before.average}
                    />
                    <Stat
                        label="Discounts given"
                        value={money(totals.discounts)}
                    />
                    <Stat label="Refunded" value={money(totals.refunds)} />
                    <Stat
                        label="Still owed on these"
                        value={money(totals.outstanding)}
                    />
                    <Stat
                        label="Gross margin"
                        value={
                            totals.net > 0
                                ? `${(((totals.net - totals.cost) / totals.net) * 100).toFixed(1)}%`
                                : 'None'
                        }
                        note={`products and recipes ${money(totals.cost)}`}
                    />
                </dl>

                {props.series.length > 1 && (
                    <Panel title="Sold and collected">
                        <TrendChart
                            points={props.series}
                            series={[
                                {
                                    key: 'sold',
                                    label: 'Sold',
                                    color: SERIES[0],
                                },
                                {
                                    key: 'collected',
                                    label: 'Collected',
                                    color: SERIES[1],
                                    dashed: true,
                                },
                            ]}
                            format={money}
                        />
                    </Panel>
                )}

                <div className="grid gap-6 lg:grid-cols-2">
                    <Panel title="By kind">
                        <Bars rows={props.kinds} />
                    </Panel>
                    <Panel title="Payment methods">
                        <Bars rows={props.methods} />
                    </Panel>
                    <Panel title="Best sellers">
                        <Bars rows={props.items} />
                    </Panel>
                    <div className="grid gap-6">
                        <Panel title="By branch">
                            <Bars rows={props.branches} />
                        </Panel>
                        <Panel title="By cashier">
                            <Bars rows={props.cashiers} />
                        </Panel>
                    </div>
                </div>
            </div>
        </>
    );
}

function Stat({
    label,
    value,
    now,
    was,
    note,
}: {
    label: string;
    value: string;
    now?: number;
    was?: number;
    note?: string;
}) {
    const change =
        now !== undefined && was !== undefined && was > 0
            ? ((now - was) / was) * 100
            : null;

    return (
        <div className="border-r border-b border-border px-4 py-3 [&:nth-child(2n)]:border-r-0 md:[&:nth-child(2n)]:border-r md:[&:nth-child(4n)]:border-r-0 md:[&:nth-last-child(-n+4)]:border-b-0">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="font-display text-2xl tabular-nums">{value}</dd>
            {change !== null && (
                <dd
                    className={cn(
                        'text-xs tabular-nums',
                        change >= 0 ? 'text-plum' : 'text-rose-ink',
                    )}
                >
                    {change >= 0 ? '+' : ''}
                    {change.toFixed(1)}% on the period before
                </dd>
            )}
            {now !== undefined && was === 0 && now > 0 && (
                <dd className="text-xs text-muted-foreground">
                    nothing in the period before
                </dd>
            )}
            {note && <dd className="text-xs text-muted-foreground">{note}</dd>}
        </div>
    );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="min-w-0 border border-border">
            <h2 className="border-b border-border px-4 py-2.5 text-sm font-medium">
                {title}
            </h2>
            <div className="p-4">{children}</div>
        </section>
    );
}

function Bars({ rows }: { rows: Bar[] }) {
    return rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing in this period.</p>
    ) : (
        <HBars rows={rows} format={money} />
    );
}

SalesReport.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Sales report', href: reports.sales() },
    ],
};
