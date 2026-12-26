import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    Minus,
    Plus,
    Search,
    ShoppingBag,
    Star,
    Trash2,
    X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { useCan } from '@/lib/admin';
import type { CartLine, RegisterProps, Sellable, TillClient } from '@/lib/pos';
import { cartTotals, money, splitPlan } from '@/lib/pos';
import { cn } from '@/lib/utils';
import clientRoutes from '@/routes/admin/clients';
import pos from '@/routes/admin/pos';

type Filter = 'all' | 'service' | 'product' | 'package' | 'promotion';
type PlanType = 'full' | 'deferred' | 'installment';

const FILTERS: [Filter, string][] = [
    ['all', 'All'],
    ['service', 'Services'],
    ['product', 'Products'],
    ['package', 'Packages'],
    ['promotion', 'Promotions'],
];

const KIND: Record<string, string> = {
    service: 'Service',
    package: 'Package',
    promotion: 'Promotion',
    custom: 'Custom line',
};

const key = (item: Sellable) => `${item.kind}:${item.id}:${item.option ?? ''}`;
const field = 'h-9 border border-border bg-background px-2 text-sm';
const inMonth = () => {
    const d = new Date();
    d.setMonth(d.getMonth() + 1);

    return d.toISOString().slice(0, 10);
};

export default function PosIndex({
    branch_id,
    branches,
    lead,
    client: preset,
    services,
    products,
    packages,
    promotions,
    methods,
    available_methods,
    plan_frequencies,
}: RegisterProps) {
    const can = useCan();
    const errors = usePage().props.errors as Record<string, string>;
    const [lines, setLines] = useState<CartLine[]>([]);
    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState<Filter>('all');
    const [discountType, setDiscountType] = useState('none');
    const [discountValue, setDiscountValue] = useState('');
    const [method, setMethod] = useState(available_methods[0] ?? 'cash');
    const [tendered, setTendered] = useState('');
    const [client, setClient] = useState<TillClient | null>(preset);
    const [clientName, setClientName] = useState(lead?.name ?? '');
    const [clientPhone, setClientPhone] = useState(lead?.phone ?? '');
    const [planType, setPlanType] = useState<PlanType>('full');
    const [installments, setInstallments] = useState('3');
    const [frequency, setFrequency] = useState('monthly');
    const [firstDue, setFirstDue] = useState(inMonth());
    const [custom, setCustom] = useState({ description: '', price: '' });
    const [busy, setBusy] = useState(false);
    const override = can('pos.price_override');

    const catalogue = useMemo(() => {
        const term = search.trim().toLowerCase();

        return [...services, ...products, ...packages, ...promotions]
            .filter((item) => filter === 'all' || item.kind === filter)
            .filter(
                (item) =>
                    term === '' ||
                    `${item.name} ${item.detail ?? ''}`
                        .toLowerCase()
                        .includes(term),
            );
    }, [services, products, packages, promotions, search, filter]);

    const { subtotal, discount, total } = cartTotals(
        lines,
        discountType,
        Number(discountValue) || 0,
    );
    const tenderedAmount = Number(tendered) || 0;
    const change = Math.max(0, tenderedAmount - total);
    const paidNow = Math.min(
        tenderedAmount > 0 ? tenderedAmount : planType === 'full' ? total : 0,
        total,
    );
    const due = total - paidNow;

    // A plan is on offer when every line allows it, or the role may offer one on anything.
    const allows = (type: 'deferred' | 'installment') =>
        can('pos.payment_plan') ||
        (lines.length > 0 &&
            lines.every((l) =>
                [type, 'both'].includes(l.payment_option ?? 'none'),
            ));
    const planOptions: [PlanType, string][] = [
        ['full', 'Pay in full'],
        ...(allows('deferred')
            ? [['deferred', 'Pay later'] as [PlanType, string]]
            : []),
        ...(allows('installment')
            ? [['installment', 'Installments'] as [PlanType, string]]
            : []),
    ];
    const planOffered = planOptions.some(([k]) => k === planType);
    const plan: PlanType = planOffered ? planType : 'full';

    const schedule =
        plan === 'full'
            ? []
            : splitPlan(
                  due,
                  plan === 'deferred' ? 1 : Number(installments) || 0,
                  frequency,
                  firstDue,
              );
    const needsClient =
        lines.some((l) => l.kind === 'package' || l.kind === 'promotion') ||
        plan !== 'full';
    const hasClient = !!client || !!lead || clientPhone.trim() !== '';

    const add = (item: Sellable) =>
        setLines((current) => {
            const existing = current.find(
                (l) => l.uid === key(item) && l.listPrice === undefined,
            );
            if (existing) {
                return current.map((l) =>
                    l === existing ? { ...l, quantity: l.quantity + 1 } : l,
                );
            }

            return [...current, { ...item, quantity: 1, uid: key(item) }];
        });

    const update = (line: CartLine, patch: Partial<CartLine>) =>
        setLines((current) =>
            current
                .map((l) => (l === line ? { ...l, ...patch } : l))
                .filter((l) => l.quantity > 0),
        );

    const setPrice = (line: CartLine, value: string) => {
        const price = Number(value);
        const list = line.listPrice ?? line.price;
        update(line, {
            price: Number.isFinite(price) ? price : 0,
            listPrice: price === list ? undefined : list,
        });
    };

    const addCustom = () => {
        if (!custom.description.trim() || !(Number(custom.price) > 0)) return;
        setLines((current) => [
            ...current,
            {
                kind: 'custom',
                id: 0,
                name: custom.description.trim(),
                price: Number(custom.price),
                stock: null,
                quantity: 1,
                uid: `custom:${Date.now()}`,
            },
        ]);
        setCustom({ description: '', price: '' });
    };

    const complete = () => {
        setBusy(true);
        router.post(
            pos.store().url,
            {
                branch_id,
                items: lines.map((line) => ({
                    kind: line.kind,
                    id: line.kind === 'custom' ? null : line.id,
                    option: line.option ?? null,
                    quantity: line.quantity,
                    price:
                        line.kind === 'custom' || line.listPrice !== undefined
                            ? line.price
                            : null,
                    description: line.kind === 'custom' ? line.name : null,
                })),
                discount_type: discountType,
                discount_value: Number(discountValue) || 0,
                method,
                amount:
                    plan === 'full'
                        ? tenderedAmount > 0
                            ? tenderedAmount
                            : total
                        : tenderedAmount,
                client_id: client?.id ?? null,
                client_name: client ? null : clientName || null,
                client_phone: client ? null : clientPhone || null,
                lead_id: client ? null : (lead?.id ?? null),
                plan:
                    plan === 'full'
                        ? null
                        : {
                              type: plan,
                              installments:
                                  plan === 'installment'
                                      ? Number(installments)
                                      : null,
                              frequency:
                                  plan === 'installment' ? frequency : null,
                              first_due_on: firstDue,
                          },
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setLines([]);
                    setTendered('');
                    setDiscountType('none');
                    setDiscountValue('');
                    setPlanType('full');
                },
                onFinish: () => setBusy(false),
            },
        );
    };

    const problem =
        errors.items ??
        errors.method ??
        errors.client ??
        errors.plan ??
        errors.discount_value ??
        Object.entries(errors).find(([k]) => k.startsWith('plan.'))?.[1];

    return (
        <>
            <Head title="Point of sale" />
            <div className="flex flex-1 flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
                <header className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <p className="text-sm text-muted-foreground">
                            Ring up services, products, packages and promotions
                        </p>
                        <h1 className="mt-1 font-display text-3xl md:text-4xl">
                            Counter
                        </h1>
                    </div>
                    <div className="flex max-w-full flex-wrap items-center gap-2">
                        <div className="flex max-w-full overflow-x-auto border border-border">
                            {branches.map((branch) => (
                                <button
                                    key={branch.id}
                                    type="button"
                                    onClick={() =>
                                        router.get(
                                            pos.index({
                                                query: {
                                                    branch: branch.id,
                                                    client: client?.id,
                                                },
                                            }).url,
                                            {},
                                            { preserveScroll: true },
                                        )
                                    }
                                    className={cn(
                                        'h-10 shrink-0 px-3 text-sm whitespace-nowrap transition-colors duration-150 ease-out',
                                        branch.id === branch_id
                                            ? 'bg-plum text-white'
                                            : 'bg-background hover:bg-mist dark:hover:bg-white/5',
                                    )}
                                >
                                    {branch.name}
                                </button>
                            ))}
                        </div>
                        <Link
                            href={pos.sales.index().url}
                            className="press inline-flex h-10 items-center gap-2 border border-border bg-background px-4 text-sm hover:bg-mist dark:hover:bg-white/5"
                        >
                            <ShoppingBag className="h-4 w-4" />
                            Sales
                        </Link>
                    </div>
                </header>

                {problem && (
                    <p
                        role="alert"
                        className="border border-destructive/40 bg-background px-4 py-3 text-sm text-destructive"
                    >
                        {problem}
                    </p>
                )}

                <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
                    <section className="flex min-w-0 flex-col gap-4">
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="relative w-full sm:flex-1">
                                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Search everything on sale"
                                    className="h-10 pl-9"
                                    aria-label="Search everything on sale"
                                />
                            </div>
                            <div className="flex max-w-full overflow-x-auto">
                                {FILTERS.map(([k, label]) => (
                                    <button
                                        key={k}
                                        type="button"
                                        onClick={() => setFilter(k)}
                                        className={cn(
                                            '-ml-px h-10 shrink-0 border px-3 text-sm transition-colors duration-150 ease-out first:ml-0',
                                            filter === k
                                                ? 'relative border-plum bg-plum text-white'
                                                : 'border-border bg-background hover:bg-mist dark:hover:bg-white/5',
                                        )}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                            {catalogue.map((item) => {
                                const out =
                                    item.kind === 'product' &&
                                    (item.stock ?? 0) <= 0;

                                return (
                                    <button
                                        key={key(item)}
                                        type="button"
                                        disabled={out}
                                        onClick={() => add(item)}
                                        className={cn(
                                            'press flex flex-col items-start gap-1 border border-border bg-background p-3 text-left transition-colors duration-150 ease-out hover:border-plum/40 hover:bg-mist disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-white/5',
                                            out && 'hover:border-border',
                                        )}
                                    >
                                        <span className="text-sm font-medium">
                                            {item.name}
                                        </span>
                                        <span className="line-clamp-2 text-xs text-muted-foreground">
                                            {item.kind === 'product'
                                                ? out
                                                    ? 'Out of stock'
                                                    : `${item.stock} in stock`
                                                : (item.detail ??
                                                  KIND[item.kind])}
                                        </span>
                                        <span className="mt-auto flex w-full items-baseline justify-between gap-2">
                                            <span className="font-display text-lg">
                                                {money(item.price)}
                                            </span>
                                            {(item.kind === 'package' ||
                                                item.kind === 'promotion') && (
                                                <span className="text-[10px] tracking-wider text-muted-foreground uppercase">
                                                    {KIND[item.kind]}
                                                </span>
                                            )}
                                        </span>
                                    </button>
                                );
                            })}
                            {catalogue.length === 0 && (
                                <p className="col-span-full py-8 text-sm text-muted-foreground">
                                    Nothing matches that search.
                                </p>
                            )}
                        </div>
                    </section>

                    <aside
                        id="sale"
                        className="flex h-fit min-w-0 flex-col gap-4 border border-border bg-background p-4 pb-24 lg:pb-4"
                    >
                        <ClientPicker
                            client={client}
                            onPick={setClient}
                            name={clientName}
                            phone={clientPhone}
                            onName={setClientName}
                            onPhone={setClientPhone}
                            required={needsClient}
                            lead={lead?.name ?? null}
                        />

                        <div className="border-t border-border pt-4">
                            <h2 className="font-display text-xl">Sale</h2>
                            <p className="text-sm text-muted-foreground">
                                {lines.length === 0
                                    ? 'No items yet'
                                    : `${lines.length} ${lines.length === 1 ? 'line' : 'lines'}`}
                            </p>
                        </div>

                        <ul className="flex flex-col divide-y divide-border">
                            {lines.map((line) => (
                                <li
                                    key={line.uid}
                                    className="flex items-start gap-2 py-3"
                                >
                                    <div className="min-w-0 flex-1">
                                        <p className="text-sm font-medium">
                                            {line.name}
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                            {KIND[line.kind]
                                                ? `${KIND[line.kind]} · `
                                                : ''}
                                            {line.listPrice !== undefined
                                                ? `published ${money(line.listPrice)}`
                                                : `${money(line.price)} each`}
                                        </p>
                                        <div className="mt-2 flex flex-wrap items-center gap-2">
                                            <div className="inline-flex items-center border border-border">
                                                <button
                                                    type="button"
                                                    aria-label={`Fewer ${line.name}`}
                                                    onClick={() =>
                                                        update(line, {
                                                            quantity:
                                                                line.quantity -
                                                                1,
                                                        })
                                                    }
                                                    className="px-2 py-1 hover:bg-mist dark:hover:bg-white/5"
                                                >
                                                    <Minus className="h-3 w-3" />
                                                </button>
                                                <span className="w-8 text-center text-sm tabular-nums">
                                                    {line.quantity}
                                                </span>
                                                <button
                                                    type="button"
                                                    aria-label={`More ${line.name}`}
                                                    onClick={() =>
                                                        update(line, {
                                                            quantity:
                                                                line.quantity +
                                                                1,
                                                        })
                                                    }
                                                    className="px-2 py-1 hover:bg-mist dark:hover:bg-white/5"
                                                >
                                                    <Plus className="h-3 w-3" />
                                                </button>
                                            </div>
                                            {override &&
                                                line.kind !== 'custom' && (
                                                    <label className="flex items-center gap-1 text-xs text-muted-foreground">
                                                        Price
                                                        <Input
                                                            type="number"
                                                            min={0}
                                                            step="0.01"
                                                            value={line.price}
                                                            onChange={(e) =>
                                                                setPrice(
                                                                    line,
                                                                    e.target
                                                                        .value,
                                                                )
                                                            }
                                                            className={cn(
                                                                'h-7 w-28 text-right text-sm tabular-nums',
                                                                line.listPrice !==
                                                                    undefined &&
                                                                    'border-gold',
                                                            )}
                                                            aria-label={`Price of ${line.name}`}
                                                        />
                                                    </label>
                                                )}
                                        </div>
                                    </div>
                                    <div className="flex flex-col items-end gap-1">
                                        <span className="text-sm tabular-nums">
                                            {money(line.price * line.quantity)}
                                        </span>
                                        <button
                                            type="button"
                                            aria-label={`Remove ${line.name}`}
                                            onClick={() =>
                                                setLines((c) =>
                                                    c.filter((l) => l !== line),
                                                )
                                            }
                                            className="text-muted-foreground hover:text-destructive"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </div>
                                </li>
                            ))}
                            {lines.length === 0 && (
                                <li className="py-6 text-sm text-muted-foreground">
                                    Tap something on the left to start the sale.
                                </li>
                            )}
                        </ul>

                        {override && (
                            <div className="grid grid-cols-[minmax(0,1fr)_6.5rem_auto] gap-2">
                                <Input
                                    value={custom.description}
                                    maxLength={120}
                                    onChange={(e) =>
                                        setCustom((c) => ({
                                            ...c,
                                            description: e.target.value,
                                        }))
                                    }
                                    placeholder="Custom line"
                                    aria-label="Custom line"
                                    className="h-9"
                                />
                                <Input
                                    type="number"
                                    min={0}
                                    step="0.01"
                                    value={custom.price}
                                    onChange={(e) =>
                                        setCustom((c) => ({
                                            ...c,
                                            price: e.target.value,
                                        }))
                                    }
                                    placeholder="Price"
                                    aria-label="Custom line price"
                                    className="h-9"
                                />
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="h-9"
                                    onClick={addCustom}
                                >
                                    Add
                                </Button>
                            </div>
                        )}

                        <div className="flex flex-col gap-2 border-t border-border pt-4">
                            <Row label="Subtotal" value={money(subtotal)} />
                            {can('pos.discount') && (
                                <div className="flex items-center gap-2">
                                    <select
                                        value={discountType}
                                        onChange={(e) =>
                                            setDiscountType(e.target.value)
                                        }
                                        aria-label="Discount type"
                                        className={field}
                                    >
                                        <option value="none">
                                            No discount
                                        </option>
                                        <option value="percent">
                                            Percent off
                                        </option>
                                        <option value="fixed">
                                            Amount off
                                        </option>
                                    </select>
                                    {discountType !== 'none' && (
                                        <Input
                                            type="number"
                                            min={0}
                                            step="0.01"
                                            value={discountValue}
                                            onChange={(e) =>
                                                setDiscountValue(e.target.value)
                                            }
                                            placeholder="0"
                                            aria-label="Discount value"
                                            className="h-9"
                                        />
                                    )}
                                </div>
                            )}
                            {discount > 0 && (
                                <Row
                                    label="Discount"
                                    value={`- ${money(discount)}`}
                                    tone="text-destructive"
                                />
                            )}
                            <div className="flex items-center justify-between border-t border-border pt-2">
                                <span className="font-display text-lg">
                                    Total
                                </span>
                                <span className="font-display text-2xl tabular-nums">
                                    {money(total)}
                                </span>
                            </div>
                        </div>

                        <div className="flex flex-col gap-3 border-t border-border pt-4">
                            {planOptions.length > 1 && (
                                <div className="grid gap-1">
                                    <Label>How the client pays</Label>
                                    <div className="grid grid-cols-3">
                                        {planOptions.map(([k, label]) => (
                                            <button
                                                key={k}
                                                type="button"
                                                onClick={() => setPlanType(k)}
                                                className={cn(
                                                    '-ml-px h-9 border px-2 text-sm transition-colors duration-150 ease-out first:ml-0',
                                                    plan === k
                                                        ? 'relative border-plum bg-plum text-white'
                                                        : 'border-border hover:bg-mist',
                                                )}
                                            >
                                                {label}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                            {plan !== 'full' && (
                                <div className="reveal grid gap-2 border border-border p-3">
                                    <div className="grid grid-cols-2 gap-2">
                                        {plan === 'installment' && (
                                            <>
                                                <label className="grid gap-1 text-xs text-muted-foreground">
                                                    Installments
                                                    <Input
                                                        type="number"
                                                        min={2}
                                                        max={24}
                                                        value={installments}
                                                        onChange={(e) =>
                                                            setInstallments(
                                                                e.target.value,
                                                            )
                                                        }
                                                        className="h-9"
                                                    />
                                                </label>
                                                <label className="grid gap-1 text-xs text-muted-foreground">
                                                    How often
                                                    <select
                                                        value={frequency}
                                                        onChange={(e) =>
                                                            setFrequency(
                                                                e.target.value,
                                                            )
                                                        }
                                                        className={field}
                                                    >
                                                        {Object.entries(
                                                            plan_frequencies,
                                                        ).map(([k, l]) => (
                                                            <option
                                                                key={k}
                                                                value={k}
                                                            >
                                                                {l}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </label>
                                            </>
                                        )}
                                        <label className="col-span-2 grid gap-1 text-xs text-muted-foreground">
                                            {plan === 'deferred'
                                                ? 'Balance due on'
                                                : 'First payment due'}
                                            <Input
                                                type="date"
                                                value={firstDue}
                                                onChange={(e) =>
                                                    setFirstDue(e.target.value)
                                                }
                                                className="h-9"
                                            />
                                        </label>
                                    </div>
                                    <p className="text-xs text-muted-foreground">
                                        What is taken today is the down payment.
                                        The rest is due as below.
                                    </p>
                                    {schedule.length > 0 && (
                                        <ol className="divide-y divide-border text-sm tabular-nums">
                                            {schedule.map((s, i) => (
                                                <li
                                                    key={i}
                                                    className="flex justify-between py-1"
                                                >
                                                    <span>
                                                        {new Date(
                                                            `${s.due_on}T12:00:00`,
                                                        ).toLocaleDateString(
                                                            'en-PH',
                                                            {
                                                                day: 'numeric',
                                                                month: 'short',
                                                                year: 'numeric',
                                                            },
                                                        )}
                                                    </span>
                                                    <span>
                                                        {money(s.amount)}
                                                    </span>
                                                </li>
                                            ))}
                                        </ol>
                                    )}
                                </div>
                            )}

                            <Label>
                                {plan === 'full'
                                    ? 'Payment'
                                    : 'Down payment today'}
                            </Label>
                            <div className="grid grid-cols-3 gap-2">
                                {Object.entries(methods)
                                    .filter(([k]) =>
                                        available_methods.includes(k),
                                    )
                                    .map(([k, label]) => (
                                        <button
                                            key={k}
                                            type="button"
                                            onClick={() => setMethod(k)}
                                            className={cn(
                                                'h-10 border px-2 text-sm transition-colors duration-150 ease-out',
                                                method === k
                                                    ? 'border-plum bg-plum text-white'
                                                    : 'border-border bg-background hover:bg-mist dark:hover:bg-white/5',
                                            )}
                                        >
                                            {label}
                                        </button>
                                    ))}
                            </div>
                            <div className="flex items-center gap-2">
                                <Input
                                    type="number"
                                    min={0}
                                    step="0.01"
                                    value={tendered}
                                    onChange={(e) =>
                                        setTendered(e.target.value)
                                    }
                                    placeholder={
                                        plan === 'full'
                                            ? `${total.toFixed(2)} exact`
                                            : '0.00'
                                    }
                                    aria-label="Amount tendered"
                                    className="h-10"
                                />
                                {plan === 'full' && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() =>
                                            setTendered(total.toFixed(2))
                                        }
                                        className="h-10"
                                    >
                                        Exact
                                    </Button>
                                )}
                            </div>
                            {tenderedAmount > total && (
                                <p className="text-sm text-muted-foreground">
                                    Change{' '}
                                    <span className="text-foreground tabular-nums">
                                        {money(change)}
                                    </span>
                                </p>
                            )}
                            {due > 0 &&
                                (tenderedAmount > 0 || plan !== 'full') && (
                                    <p className="text-sm text-muted-foreground">
                                        {money(due)}{' '}
                                        {plan === 'full'
                                            ? 'still due'
                                            : 'on the plan'}
                                    </p>
                                )}
                            {needsClient && !hasClient && lines.length > 0 && (
                                <p className="text-sm text-gold-deep">
                                    {plan !== 'full'
                                        ? 'A plan needs the client.'
                                        : 'Sessions go on the client’s profile: find or add the client.'}
                                </p>
                            )}
                            <Button
                                type="button"
                                onClick={complete}
                                disabled={
                                    lines.length === 0 ||
                                    busy ||
                                    (needsClient && !hasClient)
                                }
                                className="h-11 bg-plum text-white hover:bg-plum-deep"
                            >
                                {busy && <Spinner />}
                                {lines.length === 0
                                    ? 'Add an item to start'
                                    : plan === 'full'
                                      ? `Charge ${money(total)}`
                                      : `Take ${money(paidNow)} and save the plan`}
                            </Button>
                        </div>
                    </aside>
                </div>
            </div>

            <a
                href="#sale"
                className="press fixed inset-x-0 bottom-0 z-20 flex items-center justify-between border-t border-border bg-background px-4 py-3 lg:hidden"
            >
                <span className="text-sm text-muted-foreground">
                    {lines.length === 0
                        ? 'No items yet'
                        : `${lines.length} ${lines.length === 1 ? 'line' : 'lines'}`}
                </span>
                <span className="font-display text-lg tabular-nums">
                    {money(total)}
                </span>
            </a>
        </>
    );
}

function Row({
    label,
    value,
    tone,
}: {
    label: string;
    value: string;
    tone?: string;
}) {
    return (
        <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">{label}</span>
            <span className={cn('tabular-nums', tone)}>{value}</span>
        </div>
    );
}

/** Find a client by name or mobile; or type a walk-in's name and number, and they are added with the sale. */
function ClientPicker({
    client,
    onPick,
    name,
    phone,
    onName,
    onPhone,
    required,
    lead,
}: {
    client: TillClient | null;
    onPick: (c: TillClient | null) => void;
    name: string;
    phone: string;
    onName: (v: string) => void;
    onPhone: (v: string) => void;
    required: boolean;
    lead: string | null;
}) {
    const [query, setQuery] = useState('');
    const [found, setFound] = useState<TillClient[]>([]);

    useEffect(() => {
        if (query.trim().length < 2) return;
        const controller = new AbortController();
        const timer = setTimeout(() => {
            fetch(clientRoutes.search({ query: { q: query } }).url, {
                headers: { Accept: 'application/json' },
                signal: controller.signal,
            })
                .then((r) => (r.ok ? r.json() : []))
                .then(setFound)
                .catch(() => undefined);
        }, 200);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [query]);

    if (client) {
        return (
            <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">Client</p>
                    <p className="flex flex-wrap items-center gap-2 font-medium">
                        <Link
                            href={clientRoutes.show(client.id).url}
                            className="underline-offset-2 hover:underline"
                        >
                            {client.name}
                        </Link>
                        {client.is_vip && (
                            <span className="inline-flex items-center gap-1 border border-gold px-1.5 text-[10px] tracking-wider text-gold-deep uppercase">
                                <Star className="size-3" aria-hidden /> VIP
                            </span>
                        )}
                    </p>
                    <p className="text-xs text-muted-foreground">
                        {[
                            client.phone,
                            `${client.points.toLocaleString()} points`,
                        ]
                            .filter(Boolean)
                            .join(' · ')}
                    </p>
                </div>
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => onPick(null)}
                    aria-label="Change client"
                >
                    <X className="size-4" />
                </Button>
            </div>
        );
    }

    const results = query.trim().length >= 2 ? found : [];

    return (
        <div className="grid gap-2">
            <Label htmlFor="client-find">
                Client
                {required && <span className="text-gold-deep"> (needed)</span>}
            </Label>
            <div className="relative">
                <Input
                    id="client-find"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Find by name or mobile"
                    autoComplete="off"
                />
                {results.length > 0 && (
                    <ul className="absolute inset-x-0 top-full z-10 divide-y divide-border border border-border bg-background shadow-sm">
                        {results.map((c) => (
                            <li key={c.id}>
                                <button
                                    type="button"
                                    className="flex w-full justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-mist"
                                    onClick={() => {
                                        onPick(c);
                                        setQuery('');
                                    }}
                                >
                                    <span>{c.name}</span>
                                    <span className="text-xs text-muted-foreground">
                                        {c.phone}
                                    </span>
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
            <p className="text-xs text-muted-foreground">
                {lead ? `For ${lead}, from the lead.` : 'Or a new client:'}
            </p>
            <div className="grid grid-cols-2 gap-2">
                <Input
                    value={name}
                    onChange={(e) => onName(e.target.value)}
                    placeholder="Name"
                    aria-label="Client name"
                />
                <Input
                    value={phone}
                    onChange={(e) => onPhone(e.target.value)}
                    placeholder="09XX XXX XXXX"
                    inputMode="tel"
                    aria-label="Client mobile"
                />
            </div>
        </div>
    );
}
