import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowDownUp,
    ChevronDown,
    Package as PackageIcon,
    Pencil,
    Plus,
    Search,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Zoomable } from '@/components/lightbox';
import { ConfirmDelete } from '@/components/admin/confirm-delete';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
} from '@/components/ui/sheet';
import { formatDate, useCan } from '@/lib/admin';
import { money } from '@/lib/pos';
import { cn } from '@/lib/utils';
import { dashboard } from '@/routes';
import catalog from '@/routes/admin/catalog';
import inventory from '@/routes/admin/inventory';
import offerings from '@/routes/admin/offerings';
import {
    PackageEditor,
    ProductEditor,
    PromotionEditor,
    ServiceEditor,
} from './editors';
import type {
    PackageRow,
    ProductRow,
    PromotionRow,
    ServiceRow,
    Shared,
} from './editors';
import type { RecipeProduct, StaffOption } from './recipe-editor';

type Tab = 'services' | 'products' | 'packages' | 'promotions';

type Props = {
    tab: Tab;
    services: ServiceRow[];
    products: ProductRow[];
    packages: PackageRow[];
    promotions: PromotionRow[];
    service_categories: { id: number; name: string }[];
    recipe_products: (RecipeProduct & { price: number })[];
    staff: StaffOption[];
    categories: string[];
    payment_options: Record<string, string>;
    discounts: Record<string, string>;
    branch: { id: number; name: string };
    branches: { id: number; name: string }[];
};

/** One row as the list shows it, whatever kind of offering it is. */
type Line = {
    id: number;
    name: string;
    meta: string;
    group: string;
    groupOrder: number;
    price: number;
    priceNote?: string;
    figures: [string, string][];
    status: { label: string; tone: 'on' | 'off' | 'warn' };
    state?: string;
    image: string | null;
    sold: number;
    created: string;
    ends?: string | null;
};

const TABS: { key: Tab; label: string }[] = [
    { key: 'services', label: 'Services' },
    { key: 'products', label: 'Products' },
    { key: 'packages', label: 'Packages' },
    { key: 'promotions', label: 'Promotions' },
];

const SORTS = {
    category: 'Category',
    name: 'Name',
    price: 'Price',
    sold: 'Best selling',
    newest: 'Newest',
    ends: 'Ending soonest',
} as const;
type Sort = keyof typeof SORTS;

const STATE_LABEL: Record<
    PromotionRow['state'],
    [string, Line['status']['tone']]
> = {
    running: ['Running', 'on'],
    scheduled: ['Starts later', 'warn'],
    full: ['All places taken', 'warn'],
    ended: ['Ended', 'off'],
    off: ['Switched off', 'off'],
};

const select = 'h-10 border border-border bg-background px-3 text-sm';
const day = (date: string) =>
    formatDate(`${date}T12:00:00+08:00`, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });

function toLines(props: Props): Line[] {
    const order = new Map(props.service_categories.map((c, i) => [c.name, i]));
    const pay = props.payment_options;

    switch (props.tab) {
        case 'services':
            return props.services.map((s) => ({
                id: s.id,
                name: s.name,
                meta: [
                    s.subcategory,
                    `${s.duration_minutes} min`,
                    s.sessions > 1 && `course of ${s.sessions}`,
                    s.recipe.length
                        ? `recipe ${money(s.recipe_cost)}`
                        : 'no recipe',
                ]
                    .filter(Boolean)
                    .join(' · '),
                group: s.category ?? 'No category',
                groupOrder: order.get(s.category ?? '') ?? 999,
                price: s.promo_price || s.price,
                priceNote:
                    s.price <= 0
                        ? 'On consultation'
                        : s.promo_price
                          ? `was ${money(s.price)}`
                          : undefined,
                figures: [
                    ['Sold', String(s.sold)],
                    ['Booked', String(s.booked)],
                ],
                status: s.is_active
                    ? { label: 'On the menu', tone: 'on' }
                    : { label: 'Retired', tone: 'off' },
                image: s.image,
                sold: s.sold,
                created: s.created_at ?? '',
            }));
        case 'products':
            return props.products.map((p) => ({
                id: p.id,
                name: p.name,
                meta: [
                    p.sku ?? 'No SKU',
                    p.margin !== null && `margin ${p.margin}%`,
                ]
                    .filter(Boolean)
                    .join(' · '),
                group: p.category || 'Uncategorised',
                groupOrder: 0,
                price: p.price,
                priceNote:
                    p.price_option === 'scheduled'
                        ? `Priced by date · cost ${money(p.cost)}`
                        : p.price_option === 'range'
                          ? `${money(p.price_from ?? 0)} – ${money(p.price_to ?? 0)} · cost ${money(p.cost)}`
                          : `cost ${money(p.cost)}`,
                figures: [
                    ['On hand', p.on_hand > 0 ? String(p.on_hand) : 'none'],
                    ['Sold', String(p.sold)],
                ],
                status: !p.is_active
                    ? { label: 'Hidden', tone: 'off' }
                    : p.on_hand > 0
                      ? { label: 'On sale', tone: 'on' }
                      : { label: 'Out of stock', tone: 'warn' },
                image: p.image,
                sold: p.sold,
                created: p.created_at ?? '',
            }));
        case 'packages':
            return props.packages.map((p) => ({
                id: p.id,
                name: p.name,
                meta: p.items.length
                    ? p.items.map((i) => i.label).join(', ')
                    : 'Sold as one priced line: add items to put sessions on the client and take stock',
                group: p.category ?? 'No category',
                groupOrder: order.get(p.category ?? '') ?? 999,
                price: p.price,
                priceNote:
                    (p.compare_at_price || p.value) > p.price
                        ? `worth ${money(p.compare_at_price || p.value)}`
                        : undefined,
                figures: [
                    ['Sold', String(p.sold)],
                    ['Pay', pay[p.payment_option] ?? ''],
                ],
                status: !p.is_active
                    ? { label: 'Hidden', tone: 'off' }
                    : {
                          label: p.is_public ? 'On sale' : 'Till only',
                          tone: 'on',
                      },
                image: p.image,
                sold: p.sold,
                created: p.created_at ?? '',
            }));
        case 'promotions':
            return props.promotions.map((p) => {
                const [label, tone] = STATE_LABEL[p.state];
                const run =
                    p.starts_on || p.ends_on
                        ? `${p.starts_on ? day(p.starts_on) : 'Now'} to ${p.ends_on ? day(p.ends_on) : 'open ended'}`
                        : 'Open ended';

                return {
                    id: p.id,
                    name: p.name,
                    meta: [
                        p.discount,
                        run,
                        p.items.map((i) => i.label).join(', ') || 'No items',
                    ]
                        .filter(Boolean)
                        .join(' · '),
                    group: label,
                    groupOrder: Object.keys(STATE_LABEL).indexOf(p.state),
                    price: p.price,
                    priceNote:
                        p.regular > p.price
                            ? `was ${money(p.regular)}`
                            : undefined,
                    figures: [
                        [
                            'Clients',
                            p.max_participants
                                ? `${p.participants} / ${p.max_participants}`
                                : String(p.participants),
                        ],
                        ['Pay', pay[p.payment_option] ?? ''],
                    ],
                    status: { label, tone },
                    state: p.state,
                    image: p.image,
                    sold: p.sold,
                    created: p.created_at ?? '',
                    ends: p.ends_on,
                };
            });
    }
}

export default function OfferingsIndex(props: Props) {
    const can = useCan();
    const tab = props.tab;
    const [query, setQuery] = useState('');
    const [status, setStatus] = useState('all');
    const [sort, setSort] = useState<Sort>('category');
    const [dir, setDir] = useState<'asc' | 'desc'>('asc');
    const [grouped, setGrouped] = useState(true);
    const [closed, setClosed] = useState<Set<string>>(new Set());
    const [editing, setEditing] = useState<number | 'new' | null>(null);

    const shared: Shared = {
        categories: props.service_categories,
        productCategories: props.categories,
        recipeProducts: props.recipe_products,
        staff: props.staff,
        paymentOptions: props.payment_options,
        discounts: props.discounts,
        options: {
            service: props.services
                .filter((s) => s.is_active)
                .map((s) => ({
                    id: s.id,
                    name: s.name,
                    price: s.price,
                    cost: s.recipe_cost,
                })),
            product: props.recipe_products.map((p) => ({
                id: p.id,
                name: p.name,
                price: p.price,
                cost: p.cost,
            })),
            package: props.packages
                .filter((p) => p.is_active)
                .map((p) => ({
                    id: p.id,
                    name: p.name,
                    price: p.price,
                    cost: p.cost,
                })),
        },
    };

    const lines = useMemo(() => toLines(props), [props]);

    const statuses: [string, string][] =
        tab === 'promotions'
            ? [
                  ['all', 'Every state'],
                  ...Object.entries(STATE_LABEL).map(
                      ([k, [l]]) => [k, l] as [string, string],
                  ),
              ]
            : [
                  ['all', 'All'],
                  ['on', tab === 'services' ? 'On the menu' : 'On sale'],
                  ['off', tab === 'services' ? 'Retired' : 'Hidden'],
                  ...(tab !== 'services'
                      ? [
                            [
                                'warn',
                                tab === 'products'
                                    ? 'Out of stock'
                                    : 'No items yet',
                            ] as [string, string],
                        ]
                      : []),
              ];

    const visible = useMemo(() => {
        const term = query.trim().toLowerCase();
        const filtered = lines.filter((l) => {
            if (
                term &&
                !`${l.name} ${l.meta} ${l.group}`.toLowerCase().includes(term)
            ) {
                return false;
            }
            if (status === 'all') return true;

            return tab === 'promotions'
                ? l.state === status
                : l.status.tone === status;
        });
        const sign = dir === 'asc' ? 1 : -1;
        const by: Record<Sort, (a: Line, b: Line) => number> = {
            category: (a, b) =>
                a.groupOrder - b.groupOrder ||
                a.group.localeCompare(b.group) ||
                a.name.localeCompare(b.name),
            name: (a, b) => a.name.localeCompare(b.name),
            price: (a, b) => a.price - b.price,
            sold: (a, b) => a.sold - b.sold,
            newest: (a, b) => a.created.localeCompare(b.created),
            ends: (a, b) => (a.ends ?? '9999').localeCompare(b.ends ?? '9999'),
        };

        return [...filtered].sort((a, b) => by[sort](a, b) * sign);
    }, [lines, query, status, sort, dir, tab]);

    const groups = useMemo((): [string, Line[]][] => {
        if (!grouped) return [['All', visible]];
        const map = new Map<string, Line[]>();
        // Groups in their own order; rows inside keep the chosen sort.
        [...visible]
            .sort(
                (a, b) =>
                    a.groupOrder - b.groupOrder ||
                    a.group.localeCompare(b.group),
            )
            .forEach((l) => map.set(l.group, []));
        visible.forEach((l) => map.get(l.group)?.push(l));

        return [...map.entries()];
    }, [visible, grouped]);

    const toggle = (g: string) =>
        setClosed((c) => {
            const next = new Set(c);
            if (next.has(g)) next.delete(g);
            else next.add(g);

            return next;
        });

    const switchTab = (key: Tab) => {
        setStatus('all');
        setQuery('');
        setSort('category');
        setDir('asc');
        setClosed(new Set());
        router.get(
            catalog.index({ query: { tab: key, branch: props.branch.id } }).url,
            {},
            { preserveScroll: true },
        );
    };

    const counts: Record<Tab, number> = {
        services: props.services.length,
        products: props.products.length,
        packages: props.packages.length,
        promotions: props.promotions.length,
    };

    const deleteUrl = (id: number) =>
        ({
            services: catalog.services.destroy(id).url,
            products: catalog.destroy(id).url,
            packages: offerings.packages.destroy(id).url,
            promotions: offerings.promotions.destroy(id).url,
        })[tab];

    const deleteNote = (l: Line) =>
        ({
            services:
                'Receipts and bookings keep its name. Its recipe and staff list go with it.',
            products:
                'Receipts keep its name. Its stock, stock history and place on recipes and packages go with it.',
            packages:
                'Receipts keep its name, and clients keep the sessions they bought.',
            promotions: 'Receipts keep its name.',
        })[tab] + (l.sold ? ` Sold ${l.sold} times.` : '');

    const singular = {
        services: 'service',
        products: 'product',
        packages: 'package',
        promotions: 'promotion',
    }[tab];
    const editorTitle =
        editing === 'new'
            ? `Add a ${singular}`
            : (lines.find((l) => l.id === editing)?.name ?? '');
    const close = () => setEditing(null);

    return (
        <>
            <Head title="Offerings" />
            <div className="flex flex-1 flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
                <header className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <h1 className="font-display text-3xl md:text-4xl">
                            Offerings
                        </h1>
                        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
                            Everything the clinic sells: services, products,
                            packages and promotions. A price changed here is
                            what the till charges from its next load; receipts
                            keep the price they were sold at.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        {tab === 'products' && (
                            <>
                                <select
                                    value={props.branch.id}
                                    aria-label="Stock at branch"
                                    className={select}
                                    onChange={(e) =>
                                        router.get(
                                            catalog.index({
                                                query: {
                                                    tab,
                                                    branch: Number(
                                                        e.target.value,
                                                    ),
                                                },
                                            }).url,
                                            {},
                                            { preserveScroll: true },
                                        )
                                    }
                                >
                                    {props.branches.map((b) => (
                                        <option key={b.id} value={b.id}>
                                            Stock at {b.name}
                                        </option>
                                    ))}
                                </select>
                                <Link
                                    href={inventory.index().url}
                                    className="press inline-flex h-10 items-center gap-2 border border-border px-4 text-sm hover:bg-mist"
                                >
                                    <PackageIcon
                                        className="size-4"
                                        aria-hidden
                                    />
                                    Stock
                                </Link>
                            </>
                        )}
                        {can('offerings.create') && (
                            <Button
                                className="h-10 bg-plum text-white hover:bg-plum-deep"
                                onClick={() => setEditing('new')}
                            >
                                <Plus className="size-4" aria-hidden /> Add{' '}
                                {singular}
                            </Button>
                        )}
                    </div>
                </header>

                <nav
                    aria-label="Offerings"
                    className="flex overflow-x-auto border-b border-border"
                >
                    {TABS.map((t) => (
                        <button
                            key={t.key}
                            type="button"
                            onClick={() => switchTab(t.key)}
                            aria-current={tab === t.key ? 'page' : undefined}
                            className={cn(
                                '-mb-px shrink-0 border-b-2 px-4 py-3 text-sm whitespace-nowrap transition-colors duration-150 ease-out',
                                tab === t.key
                                    ? 'border-plum font-medium text-plum'
                                    : 'border-transparent text-muted-foreground hover:text-foreground',
                            )}
                        >
                            {t.label}{' '}
                            <span className="tabular-nums opacity-70">
                                {counts[t.key]}
                            </span>
                        </button>
                    ))}
                </nav>

                <div className="flex flex-wrap items-center gap-2">
                    <div className="relative w-full sm:w-72">
                        <Search
                            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                            aria-hidden
                        />
                        <Input
                            type="search"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder={`Search ${tab}`}
                            aria-label={`Search ${tab}`}
                            className="h-10 pl-9"
                        />
                    </div>
                    <select
                        value={status}
                        onChange={(e) => setStatus(e.target.value)}
                        aria-label="Show"
                        className={select}
                    >
                        {statuses.map(([k, l]) => (
                            <option key={k} value={k}>
                                {l}
                            </option>
                        ))}
                    </select>
                    <label className="flex items-center gap-2 text-sm">
                        <span className="text-muted-foreground">Order by</span>
                        <select
                            value={sort}
                            onChange={(e) => setSort(e.target.value as Sort)}
                            className={select}
                        >
                            {Object.entries(SORTS)
                                .filter(
                                    ([k]) =>
                                        k !== 'ends' || tab === 'promotions',
                                )
                                .map(([k, l]) => (
                                    <option key={k} value={k}>
                                        {k === 'category' &&
                                        tab === 'promotions'
                                            ? 'State'
                                            : l}
                                    </option>
                                ))}
                        </select>
                    </label>
                    <Button
                        variant="outline"
                        size="icon"
                        className="size-10"
                        onClick={() =>
                            setDir((d) => (d === 'asc' ? 'desc' : 'asc'))
                        }
                        aria-label={
                            dir === 'asc'
                                ? 'Sorted ascending, switch to descending'
                                : 'Sorted descending, switch to ascending'
                        }
                        title={dir === 'asc' ? 'Ascending' : 'Descending'}
                    >
                        <ArrowDownUp
                            className={cn(
                                'size-4 transition-transform duration-200 ease-out',
                                dir === 'desc' && 'rotate-180',
                            )}
                            aria-hidden
                        />
                    </Button>
                    <label className="flex h-10 items-center gap-2 border border-border px-3 text-sm">
                        <input
                            type="checkbox"
                            checked={grouped}
                            onChange={(e) => setGrouped(e.target.checked)}
                        />
                        Group by {tab === 'promotions' ? 'state' : 'category'}
                    </label>
                    {grouped && groups.length > 1 && (
                        <div className="flex gap-1 text-sm">
                            <button
                                type="button"
                                className="px-2 py-1 text-muted-foreground hover:text-foreground"
                                onClick={() => setClosed(new Set())}
                            >
                                Expand all
                            </button>
                            <button
                                type="button"
                                className="px-2 py-1 text-muted-foreground hover:text-foreground"
                                onClick={() =>
                                    setClosed(new Set(groups.map(([g]) => g)))
                                }
                            >
                                Collapse all
                            </button>
                        </div>
                    )}
                </div>

                {visible.length === 0 ? (
                    <p className="py-10 text-muted-foreground">
                        {lines.length === 0
                            ? `No ${tab} yet.`
                            : 'Nothing matches that search.'}
                    </p>
                ) : (
                    <div className="space-y-3">
                        {groups.map(([group, rows]) => (
                            <section
                                key={group}
                                className="border border-border"
                            >
                                {grouped && (
                                    <h2>
                                        <button
                                            type="button"
                                            onClick={() => toggle(group)}
                                            aria-expanded={!closed.has(group)}
                                            className="flex w-full items-center justify-between gap-3 bg-muted/40 px-4 py-3 text-left transition-colors duration-150 ease-out hover:bg-muted"
                                        >
                                            <span className="font-medium">
                                                {group}{' '}
                                                <span className="text-sm font-normal text-muted-foreground tabular-nums">
                                                    {rows.length}
                                                </span>
                                            </span>
                                            <ChevronDown
                                                className={cn(
                                                    'size-4 transition-transform duration-200 ease-out',
                                                    closed.has(group) &&
                                                        '-rotate-90',
                                                )}
                                                aria-hidden
                                            />
                                        </button>
                                    </h2>
                                )}
                                {!closed.has(group) && (
                                    <ul className="reveal divide-y divide-border">
                                        {rows.map((l) => (
                                            <Row
                                                key={l.id}
                                                line={l}
                                                actions={
                                                    <>
                                                        {can(
                                                            'offerings.edit',
                                                        ) && (
                                                            <Button
                                                                size="sm"
                                                                variant="ghost"
                                                                onClick={() =>
                                                                    setEditing(
                                                                        l.id,
                                                                    )
                                                                }
                                                                aria-label={`Edit ${l.name}`}
                                                            >
                                                                <Pencil className="size-4" />
                                                            </Button>
                                                        )}
                                                        {can(
                                                            'offerings.delete',
                                                        ) && (
                                                            <ConfirmDelete
                                                                name={l.name}
                                                                url={deleteUrl(
                                                                    l.id,
                                                                )}
                                                                note={deleteNote(
                                                                    l,
                                                                )}
                                                            />
                                                        )}
                                                    </>
                                                }
                                            />
                                        ))}
                                    </ul>
                                )}
                            </section>
                        ))}
                    </div>
                )}
            </div>

            <Sheet
                open={editing !== null}
                onOpenChange={(open) => !open && close()}
            >
                <SheetContent className="w-full overflow-y-auto data-[state=closed]:duration-200 data-[state=open]:duration-250 sm:max-w-2xl">
                    <SheetHeader className="px-5 pt-5 pb-0">
                        <SheetTitle className="pr-8 font-display text-2xl font-normal">
                            {editorTitle}
                        </SheetTitle>
                        <SheetDescription>
                            {editing === 'new'
                                ? 'Fields marked optional can be left blank.'
                                : 'Changes apply from the next sale.'}
                        </SheetDescription>
                    </SheetHeader>
                    <div className="px-5">
                        {editing !== null && (
                            <Editor
                                tab={tab}
                                id={editing}
                                props={props}
                                shared={shared}
                                onDone={close}
                            />
                        )}
                    </div>
                </SheetContent>
            </Sheet>
        </>
    );
}

function Editor({
    tab,
    id,
    props,
    shared,
    onDone,
}: {
    tab: Tab;
    id: number | 'new';
    props: Props;
    shared: Shared;
    onDone: () => void;
}) {
    const find = <T extends { id: number }>(rows: T[]) =>
        id === 'new' ? undefined : rows.find((r) => r.id === id);
    const key = String(id);

    switch (tab) {
        case 'services':
            return (
                <ServiceEditor
                    key={key}
                    row={find(props.services)}
                    shared={shared}
                    onDone={onDone}
                />
            );
        case 'products':
            return (
                <ProductEditor
                    key={key}
                    row={find(props.products)}
                    shared={shared}
                    onDone={onDone}
                />
            );
        case 'packages':
            return (
                <PackageEditor
                    key={key}
                    row={find(props.packages)}
                    shared={shared}
                    onDone={onDone}
                />
            );
        case 'promotions':
            return (
                <PromotionEditor
                    key={key}
                    row={find(props.promotions)}
                    shared={shared}
                    onDone={onDone}
                />
            );
    }
}

const TONE = {
    on: 'border-plum/30 bg-lilac/60 text-plum',
    off: 'border-border text-muted-foreground',
    warn: 'border-gold text-gold-deep',
};

function Row({ line, actions }: { line: Line; actions: ReactNode }) {
    return (
        <li className="grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-3 xl:grid-cols-[3rem_minmax(0,1fr)_8rem_12rem_9rem_auto]">
            <div className="size-12 overflow-hidden border border-border bg-muted">
                {line.image ? (
                    <Zoomable
                        src={line.image}
                        alt={line.name}
                        className="block size-full"
                    >
                        <img
                            src={line.image}
                            alt=""
                            loading="lazy"
                            className="size-full object-cover"
                        />
                    </Zoomable>
                ) : (
                    <span
                        aria-hidden
                        className="grid size-full place-items-center text-xs text-muted-foreground"
                    >
                        {line.name.slice(0, 1)}
                    </span>
                )}
            </div>
            <div className="min-w-0">
                <p className="truncate font-medium">{line.name}</p>
                <p className="line-clamp-2 text-xs text-muted-foreground">
                    {line.meta}
                </p>
            </div>
            <div className="text-right tabular-nums">
                <p>{line.price > 0 ? money(line.price) : 'No price'}</p>
                {line.priceNote && (
                    <p className="text-xs text-muted-foreground">
                        {line.priceNote}
                    </p>
                )}
            </div>
            <dl className="col-span-2 col-start-2 flex gap-4 text-xs xl:col-span-1 xl:col-start-auto">
                {line.figures.map(([k, v]) => (
                    <div key={k} className="min-w-0">
                        <dt className="text-muted-foreground">{k}</dt>
                        <dd className="truncate tabular-nums">{v}</dd>
                    </div>
                ))}
            </dl>
            <span
                className={cn(
                    'hidden w-fit border px-2 py-1 text-xs xl:inline-flex',
                    TONE[line.status.tone],
                )}
            >
                {line.status.label}
            </span>
            <div className="col-start-3 row-start-2 flex justify-end gap-1 xl:col-start-auto xl:row-start-auto">
                {actions}
            </div>
        </li>
    );
}

OfferingsIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Offerings', href: catalog.index() },
    ],
};
