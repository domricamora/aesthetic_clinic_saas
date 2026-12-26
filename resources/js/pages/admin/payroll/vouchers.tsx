import { Head, Link, router, useForm } from '@inertiajs/react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatDate, useCan } from '@/lib/admin';
import { money } from '@/lib/pos';
import { cn } from '@/lib/utils';
import { dashboard } from '@/routes';
import vouchers from '@/routes/admin/payroll/vouchers';

type Row = {
    id: number;
    employee: string | null;
    position: string | null;
    kind: string;
    rate: number;
    basis: number | null;
    amount: number;
    reason: string;
    session: string | null;
    status: string;
    by: string | null;
    date: string | null;
};

type Props = {
    vouchers: {
        data: Row[];
        links: { url: string | null; label: string; active: boolean }[];
    };
    filters: { status: string; employee: string | number };
    statuses: Record<string, string>;
    employees: { id: number; name: string; position: string | null }[];
    open: number;
};

const field = 'h-9 w-full border border-border bg-background px-2 text-sm';

export default function Vouchers({
    vouchers: list,
    filters,
    statuses,
    employees,
    open,
}: Props) {
    const can = useCan();
    const form = useForm({
        employee_id: '',
        kind: 'fixed',
        rate: '',
        basis: '',
        reason: '',
    });
    const go = (next: Partial<Props['filters']>) =>
        router.get(
            vouchers.index({ query: { ...filters, ...next } }).url,
            {},
            { preserveState: true, preserveScroll: true },
        );

    return (
        <>
            <Head title="Commission vouchers" />
            <div className="flex flex-1 flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
                <header>
                    <h1 className="font-display text-3xl md:text-4xl">
                        Commission vouchers
                    </h1>
                    <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
                        Optional commission for staff: a fixed amount or a
                        percent. Open vouchers are paid in the commission line
                        of the next pay run. {money(open)} is waiting to be
                        paid.
                    </p>
                </header>

                {can('payroll.vouchers') && (
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            form.post(vouchers.store().url, {
                                preserveScroll: true,
                                onSuccess: () => form.reset(),
                            });
                        }}
                        className="grid gap-3 border border-border p-4 sm:grid-cols-2 lg:grid-cols-5"
                    >
                        <div className="grid gap-1 lg:col-span-1">
                            <Label htmlFor="v-emp">Staff</Label>
                            <select
                                id="v-emp"
                                required
                                className={field}
                                value={form.data.employee_id}
                                onChange={(e) =>
                                    form.setData('employee_id', e.target.value)
                                }
                            >
                                <option value="">Choose</option>
                                {employees.map((e) => (
                                    <option key={e.id} value={e.id}>
                                        {e.name}
                                        {e.position ? `, ${e.position}` : ''}
                                    </option>
                                ))}
                            </select>
                            <InputError message={form.errors.employee_id} />
                        </div>
                        <div className="grid gap-1">
                            <Label htmlFor="v-kind">Kind</Label>
                            <select
                                id="v-kind"
                                className={field}
                                value={form.data.kind}
                                onChange={(e) =>
                                    form.setData('kind', e.target.value)
                                }
                            >
                                <option value="fixed">Fixed amount</option>
                                <option value="percent">Percent</option>
                            </select>
                        </div>
                        <div className="grid gap-1">
                            <Label htmlFor="v-rate">
                                {form.data.kind === 'percent'
                                    ? 'Percent'
                                    : 'Amount'}
                            </Label>
                            <Input
                                id="v-rate"
                                type="number"
                                min={0.01}
                                step="0.01"
                                max={
                                    form.data.kind === 'percent'
                                        ? 100
                                        : undefined
                                }
                                required
                                value={form.data.rate}
                                onChange={(e) =>
                                    form.setData('rate', e.target.value)
                                }
                            />
                            <InputError message={form.errors.rate} />
                        </div>
                        {form.data.kind === 'percent' && (
                            <div className="grid gap-1">
                                <Label htmlFor="v-basis">Of (amount)</Label>
                                <Input
                                    id="v-basis"
                                    type="number"
                                    min={0.01}
                                    step="0.01"
                                    required
                                    value={form.data.basis}
                                    onChange={(e) =>
                                        form.setData('basis', e.target.value)
                                    }
                                />
                                <InputError message={form.errors.basis} />
                            </div>
                        )}
                        <div className="grid gap-1 sm:col-span-2 lg:col-span-1">
                            <Label htmlFor="v-reason">Reason</Label>
                            <Input
                                id="v-reason"
                                required
                                maxLength={160}
                                value={form.data.reason}
                                onChange={(e) =>
                                    form.setData('reason', e.target.value)
                                }
                                placeholder="Hydrafacial for a walk-in"
                            />
                            <InputError message={form.errors.reason} />
                        </div>
                        <div className="flex items-end sm:col-span-2 lg:col-span-5">
                            <Button type="submit" disabled={form.processing}>
                                Give voucher
                            </Button>
                        </div>
                    </form>
                )}

                <div className="flex flex-wrap gap-2">
                    <select
                        aria-label="Status"
                        className={`${field} w-auto`}
                        value={filters.status}
                        onChange={(e) => go({ status: e.target.value })}
                    >
                        <option value="">Every status</option>
                        {Object.entries(statuses).map(([k, l]) => (
                            <option key={k} value={k}>
                                {l}
                            </option>
                        ))}
                    </select>
                    <select
                        aria-label="Staff"
                        className={`${field} w-auto`}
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
                </div>

                {list.data.length === 0 ? (
                    <p className="py-10 text-muted-foreground">
                        No vouchers yet.
                    </p>
                ) : (
                    <ul className="divide-y divide-border border-y border-border">
                        {list.data.map((v) => (
                            <li
                                key={v.id}
                                className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                            >
                                <div className="min-w-0">
                                    <p className="font-medium">{v.employee}</p>
                                    <p className="text-xs text-muted-foreground">
                                        {[
                                            v.reason,
                                            v.session,
                                            v.kind === 'percent' && v.basis
                                                ? `${v.rate}% of ${money(v.basis)}`
                                                : null,
                                            v.date &&
                                                formatDate(v.date, {
                                                    day: 'numeric',
                                                    month: 'short',
                                                    year: 'numeric',
                                                }),
                                            v.by && `by ${v.by}`,
                                        ]
                                            .filter(Boolean)
                                            .join(' · ')}
                                    </p>
                                </div>
                                <div className="flex items-center gap-3">
                                    <span
                                        className={cn(
                                            'border px-2 py-0.5 text-xs',
                                            v.status === 'open'
                                                ? 'border-gold text-gold-deep'
                                                : v.status === 'paid'
                                                  ? 'border-plum/30 bg-lilac/60 text-plum'
                                                  : 'border-border text-muted-foreground',
                                        )}
                                    >
                                        {statuses[v.status]}
                                    </span>
                                    <span className="font-display text-lg tabular-nums">
                                        {money(v.amount)}
                                    </span>
                                    {v.status === 'open' &&
                                        can('payroll.vouchers') && (
                                            <button
                                                type="button"
                                                className="text-xs text-muted-foreground hover:text-destructive"
                                                onClick={() =>
                                                    router.post(
                                                        vouchers.void(v.id).url,
                                                        {},
                                                        {
                                                            preserveScroll: true,
                                                        },
                                                    )
                                                }
                                            >
                                                Cancel
                                            </button>
                                        )}
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
                {list.links.length > 3 && (
                    <nav
                        aria-label="Pages"
                        className="flex flex-wrap gap-1 text-sm"
                    >
                        {list.links.map((l, i) =>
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

Vouchers.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Commission vouchers', href: vouchers.index() },
    ],
};
