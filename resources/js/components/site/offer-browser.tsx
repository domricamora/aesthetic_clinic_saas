import { Link } from '@inertiajs/react';
import { ChevronDown, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { formatPrice } from '@/lib/site';
import { cn } from '@/lib/utils';

/** One thumbnail on the site: a service, package or promotion, sitting in a category. */
export type Thumb = {
    key: string;
    name: string;
    image: string | null;
    /** null = on consultation; sorts last in either direction */
    price: number | null;
    kind: string;
    group: string;
    groupSlug: string;
    groupOrder: number;
    popularity?: number;
    /** words the search also looks at */
    search?: string;
    href?: string;
    onOpen?: () => void;
};

const select =
    'h-11 border border-input bg-white px-3 text-sm focus:border-plum focus:outline-none';

/**
 * Offerings grouped into collapsible categories, with search, price filters,
 * and sorting. A link to #category opens that panel.
 */
export function OfferBrowser({
    items,
    noun,
    extra,
    forceOpen = false,
    onClear,
}: {
    items: Thumb[];
    noun: string;
    extra?: ReactNode;
    forceOpen?: boolean;
    onClear?: () => void;
}) {
    const [query, setQuery] = useState('');
    const [only, setOnly] = useState('');
    const [kind, setKind] = useState('');
    const [minPrice, setMinPrice] = useState('');
    const [maxPrice, setMaxPrice] = useState('');
    const [sort, setSort] = useState<
        'menu' | 'name' | 'price-asc' | 'price-desc' | 'popularity'
    >('menu');
    const [open, setOpen] = useState<Set<string>>(new Set());

    const groups = useMemo(() => {
        const map = new Map<
            string,
            { slug: string; name: string; order: number }
        >();
        items.forEach((i) =>
            map.set(i.groupSlug, {
                slug: i.groupSlug,
                name: i.group,
                order: i.groupOrder,
            }),
        );

        return [...map.values()].sort((a, b) => a.order - b.order);
    }, [items]);
    const kinds = [...new Set(items.map((i) => i.kind))];

    const term = query.trim().toLowerCase();
    const compare = (a: Thumb, b: Thumb): number => {
        if (sort === 'name') return a.name.localeCompare(b.name);
        if (sort === 'popularity')
            return (b.popularity ?? 0) - (a.popularity ?? 0);
        if (sort === 'price-asc' || sort === 'price-desc') {
            if (a.price === null || b.price === null) {
                return (a.price === null ? 1 : 0) - (b.price === null ? 1 : 0);
            }

            const direction = sort === 'price-asc' ? 1 : -1;

            return direction * (a.price - b.price);
        }

        return 0;
    };
    const lowerPrice = minPrice === '' ? null : Number(minPrice);
    const upperPrice = maxPrice === '' ? null : Number(maxPrice);
    const hasFilters =
        term !== '' ||
        only !== '' ||
        kind !== '' ||
        minPrice !== '' ||
        maxPrice !== '';
    const visible = items.filter(
        (i) =>
            (!only || i.groupSlug === only) &&
            (!kind || i.kind === kind) &&
            (lowerPrice === null ||
                (i.price !== null && i.price >= lowerPrice)) &&
            (upperPrice === null ||
                (i.price !== null && i.price <= upperPrice)) &&
            (term === '' ||
                `${i.name} ${i.group} ${i.search ?? ''}`
                    .toLowerCase()
                    .includes(term)),
    );
    const shown = groups
        .map((g) => ({
            ...g,
            items: visible.filter((i) => i.groupSlug === g.slug).sort(compare),
        }))
        .filter((g) => g.items.length > 0);

    useEffect(() => {
        const fromHash = () => {
            const slug = decodeURIComponent(window.location.hash.slice(1));
            if (slug && groups.some((g) => g.slug === slug)) {
                setOpen((o) => new Set(o).add(slug));
                requestAnimationFrame(() =>
                    document
                        .getElementById(slug)
                        ?.scrollIntoView({ block: 'start' }),
                );
            }
        };
        fromHash();
        window.addEventListener('hashchange', fromHash);

        return () => window.removeEventListener('hashchange', fromHash);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const isOpen = (slug: string) =>
        forceOpen || hasFilters || sort !== 'menu' || open.has(slug);
    const toggle = (slug: string) =>
        setOpen((o) => {
            const next = new Set(o);
            if (next.has(slug)) next.delete(slug);
            else next.add(slug);

            return next;
        });
    return (
        <div className="gutter py-10 lg:py-14">
            <div className="mb-6 flex flex-wrap items-end gap-3">
                <div className="relative w-full sm:w-72">
                    <Search
                        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                        aria-hidden
                    />
                    <input
                        type="search"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder={`Search ${noun}`}
                        aria-label={`Search ${noun}`}
                        className="h-11 w-full border border-input bg-white pr-3 pl-9 text-sm focus:border-plum focus:outline-none"
                    />
                </div>
                <select
                    value={only}
                    onChange={(e) => setOnly(e.target.value)}
                    aria-label="Category"
                    className={select}
                >
                    <option value="">All categories</option>
                    {groups.map((g) => (
                        <option key={g.slug} value={g.slug}>
                            {g.name}
                        </option>
                    ))}
                </select>
                {kinds.length > 1 && (
                    <select
                        value={kind}
                        onChange={(e) => setKind(e.target.value)}
                        aria-label="Type"
                        className={select}
                    >
                        <option value="">All types</option>
                        {kinds.map((k) => (
                            <option key={k} value={k}>
                                {k}s
                            </option>
                        ))}
                    </select>
                )}
                <label className="flex items-center gap-2 text-sm text-muted-foreground">
                    Price
                    <input
                        type="number"
                        min="0"
                        step="100"
                        value={minPrice}
                        onChange={(e) => setMinPrice(e.target.value)}
                        placeholder="Min"
                        aria-label="Minimum price"
                        className={cn(select, 'w-24 text-foreground')}
                    />
                    <span aria-hidden>to</span>
                    <input
                        type="number"
                        min="0"
                        step="100"
                        value={maxPrice}
                        onChange={(e) => setMaxPrice(e.target.value)}
                        placeholder="Max"
                        aria-label="Maximum price"
                        className={cn(select, 'w-24 text-foreground')}
                    />
                </label>
                <label className="flex items-center gap-2 text-sm text-muted-foreground">
                    Sort by
                    <select
                        value={sort}
                        onChange={(e) => setSort(e.target.value as typeof sort)}
                        className={cn(select, 'text-foreground')}
                    >
                        <option value="menu">Menu order</option>
                        <option value="name">Name</option>
                        <option value="price-asc">Price: low to high</option>
                        <option value="price-desc">Price: high to low</option>
                        <option value="popularity">Most booked</option>
                    </select>
                </label>
                {(hasFilters || forceOpen) && (
                    <button
                        type="button"
                        onClick={() => {
                            setQuery('');
                            setOnly('');
                            setKind('');
                            setMinPrice('');
                            setMaxPrice('');
                            onClear?.();
                        }}
                        className="h-11 text-sm text-rose-ink underline-offset-4 hover:underline"
                    >
                        Clear
                    </button>
                )}
            </div>
            {extra}

            {shown.length === 0 ? (
                <p className="py-10 text-muted-foreground">
                    Nothing matches that. Try another word, or ask us at your
                    consultation.
                </p>
            ) : (
                <>
                    <div className="mb-4 flex justify-end gap-4 text-sm">
                        <button
                            type="button"
                            className="text-rose-ink underline-offset-4 hover:underline"
                            onClick={() =>
                                setOpen(new Set(groups.map((g) => g.slug)))
                            }
                        >
                            Open all
                        </button>
                        <button
                            type="button"
                            className="text-muted-foreground underline-offset-4 hover:underline"
                            onClick={() => setOpen(new Set())}
                        >
                            Close all
                        </button>
                    </div>
                    <div className="border-t border-border">
                        {shown.map((g) => {
                            return (
                                <section
                                    key={g.slug}
                                    id={g.slug}
                                    className="scroll-mt-20 border-b border-border"
                                >
                                    <h2>
                                        <button
                                            type="button"
                                            onClick={() => toggle(g.slug)}
                                            aria-expanded={isOpen(g.slug)}
                                            aria-controls={`${g.slug}-panel`}
                                            className="flex w-full items-center justify-between gap-4 py-6 text-left transition-colors duration-150 ease-out hover:text-rose-ink"
                                        >
                                            <span className="text-3xl sm:text-4xl">
                                                {g.name}
                                                <span className="numerals ml-3 align-middle font-sans text-sm text-muted-foreground">
                                                    {g.items.length}
                                                </span>
                                            </span>
                                            <span className="flex items-center gap-4">
                                                <ChevronDown
                                                    className={cn(
                                                        'size-6 shrink-0 transition-transform duration-200 ease-out',
                                                        isOpen(g.slug) &&
                                                            'rotate-180',
                                                    )}
                                                    aria-hidden
                                                />
                                            </span>
                                        </button>
                                    </h2>
                                    <div
                                        id={`${g.slug}-panel`}
                                        hidden={!isOpen(g.slug)}
                                        className="reveal pb-10"
                                    >
                                        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
                                            {g.items.map((i) => (
                                                <li key={i.key}>
                                                    <ThumbCard thumb={i} />
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                </section>
                            );
                        })}
                    </div>
                </>
            )}
        </div>
    );
}

function ThumbCard({ thumb }: { thumb: Thumb }) {
    const body = (
        <>
            <span className="relative block aspect-square overflow-hidden bg-lilac">
                {thumb.image && (
                    <img
                        src={thumb.image}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-105"
                    />
                )}
                <span className="absolute top-2 left-2 bg-white/90 px-2 py-0.5 text-[11px] text-plum">
                    {thumb.kind}
                </span>
            </span>
            <span className="mt-2 block text-sm leading-snug font-medium group-hover:text-rose-ink">
                {thumb.name}
            </span>
            <span className="numerals mt-0.5 block text-xs text-muted-foreground">
                {thumb.price === null
                    ? 'On consultation'
                    : formatPrice(thumb.price)}
            </span>
        </>
    );
    const cls = 'press group block w-full text-left';

    return thumb.href ? (
        <Link href={thumb.href} className={cls}>
            {body}
        </Link>
    ) : (
        <button type="button" onClick={thumb.onOpen} className={cls}>
            {body}
        </button>
    );
}
