import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { OfferBrowser } from '@/components/site/offer-browser';
import type { Thumb } from '@/components/site/offer-browser';
import PageHead from '@/components/site/page-head';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import { formatPrice, useReveal } from '@/lib/site';
import { book, legal, membership as membershipRoute } from '@/routes';
import type { MembershipTier, Promotion } from '@/types/site';

type Props = {
    promotions: Promotion[];
    tiers: MembershipTier[];
};

/** "2026-12-31" to "31 December 2026", read in Manila time. */
const endsOn = (date: string): string =>
    new Intl.DateTimeFormat('en-PH', {
        timeZone: 'Asia/Manila',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    }).format(new Date(`${date}T12:00:00+08:00`));

const FILTERS = [
    ['', 'All offers'],
    ['ending', 'Ending within 30 days'],
    ['percent', 'Percent off'],
    ['price', 'Set promo price'],
] as const;

export default function Promotions({ promotions, tiers }: Props) {
    useReveal();
    const { mediaUrl } = usePage().props;
    const [filter, setFilter] = useState('');
    const [openId, setOpenId] = useState<number | null>(null);
    const soon = Date.now() + 30 * 864e5;
    const shown = promotions.filter((p) => {
        if (filter === 'ending')
            return (
                !!p.ends_on &&
                new Date(`${p.ends_on}T23:59:59+08:00`).getTime() <= soon
            );
        if (filter === 'percent') return !!p.discount?.includes('%');
        if (filter === 'price') return !!p.discount?.startsWith('Promo price');

        return true;
    });
    const items: Thumb[] = shown.map((p) => ({
        key: `promotion-${p.id}`,
        name: p.title,
        image: p.image,
        price: p.price,
        popularity: p.popularity,
        kind: 'Promotion',
        group: p.group,
        groupSlug: p.group_slug,
        groupOrder: p.group_order,
        search: `${p.summary} ${p.description ?? ''} ${p.items.map((i) => i.label).join(' ')}`,
        onOpen: () => setOpenId(p.id),
    }));
    const promo = promotions.find((p) => p.id === openId) ?? null;

    return (
        <>
            <Head title="Promotions">
                <meta
                    name="description"
                    content="Browse current Aesthetic Clinic promotions by category, compare prices and see what each offer includes."
                />
            </Head>

            <PageHead
                title="Offers, written plainly."
                lede="Each offer says what is included, what it costs and when it ends. No countdown timers, no conditions buried in small print, and every treatment still begins with an assessment."
                image={`${mediaUrl}/site/botanical.jpg`}
            />

            <OfferBrowser
                items={items}
                noun="offers"
                forceOpen={filter !== ''}
                onClear={() => setFilter('')}
                extra={
                    <div
                        className="mb-6 flex flex-wrap gap-2"
                        role="group"
                        aria-label="Show"
                    >
                        {FILTERS.map(([key, label]) => (
                            <button
                                key={key}
                                type="button"
                                onClick={() => setFilter(key)}
                                aria-pressed={filter === key}
                                className={
                                    filter === key
                                        ? 'press h-11 border border-plum bg-plum px-4 text-sm text-white'
                                        : 'press h-11 border border-input bg-white px-4 text-sm hover:border-plum'
                                }
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                }
            />

            <Dialog
                open={promo !== null}
                onOpenChange={(o) => !o && setOpenId(null)}
            >
                <DialogContent className="max-h-[90vh] overflow-y-auto rounded-none sm:max-w-2xl">
                    {promo && <PromoDetail promo={promo} />}
                </DialogContent>
            </Dialog>

            {tiers.length > 0 && (
                <section className="on-dark gutter bg-plum-deep py-20 text-white lg:py-24">
                    <div className="grid gap-12 lg:grid-cols-12">
                        <div className="lg:col-span-5">
                            <h2 data-reveal className="text-3xl sm:text-4xl">
                                Better than a promo: a plan
                            </h2>
                            <p className="mt-5 max-w-md text-sm text-lilac">
                                Offers suit a one off. If you plan to come back
                                a few times this year, membership usually costs
                                less across the year and keeps your records in
                                one place.
                            </p>
                            <Link
                                href={membershipRoute().url}
                                className="press btn btn-outline mt-8"
                            >
                                Compare memberships{' '}
                                <ArrowRight className="size-4" />
                            </Link>
                        </div>
                        <dl className="grid gap-px bg-white/15 sm:grid-cols-3 lg:col-span-7">
                            {tiers.map((tier) => (
                                <div key={tier.id} className="bg-plum-deep p-6">
                                    <dt className="text-lg">{tier.name}</dt>
                                    <dd className="numerals mt-3 font-display text-3xl">
                                        {formatPrice(tier.price_monthly)}
                                        <span className="ml-1 text-xs opacity-70">
                                            / month
                                        </span>
                                    </dd>
                                    <dd className="mt-3 text-xs text-lilac">
                                        {tier.tagline}
                                    </dd>
                                </div>
                            ))}
                        </dl>
                    </div>
                </section>
            )}

            <section className="gutter py-16">
                <div className="flex flex-wrap items-end justify-between gap-6 border-t border-border pt-8">
                    <p className="max-w-2xl text-xs text-muted-foreground">
                        Offers cannot be combined with each other or with member
                        pricing unless the offer says so, and they apply to
                        treatment sessions booked and attended within the stated
                        dates. Offer artwork is the clinic's own; before and
                        after photos in it are illustrative, and results vary.
                        The general rules are in our{' '}
                        <Link
                            href={legal('terms').url}
                            className="text-rose-ink underline-offset-4 hover:underline"
                        >
                            terms of service
                        </Link>
                        .
                    </p>
                    <Link
                        href={book().url}
                        className="press inline-flex items-center gap-2 bg-plum px-6 py-3 text-sm font-medium text-white hover:bg-plum-deep"
                    >
                        Book a consultation <ArrowRight className="size-4" />
                    </Link>
                </div>
            </section>
        </>
    );
}

/** The whole offer, opened from its thumbnail. */
function PromoDetail({ promo }: { promo: Promotion }) {
    return (
        <div>
            {promo.image && (
                <img
                    src={promo.image}
                    alt=""
                    className="mb-5 aspect-square w-full object-cover sm:aspect-[4/3]"
                />
            )}
            {promo.badge && (
                <span className="inline-block border border-gold px-2.5 py-1 text-xs text-rose-ink">
                    {promo.badge}
                </span>
            )}
            <DialogTitle className="mt-3 font-display text-3xl leading-tight font-normal">
                {promo.title}
            </DialogTitle>
            <DialogDescription className="mt-2 text-base text-foreground">
                {promo.summary}
            </DialogDescription>
            {promo.description && (
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    {promo.description}
                </p>
            )}
            {promo.items.length > 0 && (
                <ul className="mt-5 divide-y divide-border border-y border-border text-sm">
                    {promo.items.map((item) => (
                        <li key={item.label} className="py-3">
                            {item.url ? (
                                <a
                                    href={item.url}
                                    className="underline-offset-4 hover:text-rose-ink hover:underline"
                                >
                                    {item.label}
                                </a>
                            ) : (
                                item.label
                            )}
                        </li>
                    ))}
                </ul>
            )}
            {promo.items.length === 0 &&
                promo.details &&
                promo.details.length > 0 && (
                    <ul className="mt-5 divide-y divide-border border-y border-border text-sm">
                        {promo.details.map((detail) => (
                            <li
                                key={detail}
                                className="py-3 text-muted-foreground"
                            >
                                {detail}
                            </li>
                        ))}
                    </ul>
                )}
            {(promo.price !== null || promo.discount) && (
                <p className="numerals mt-5 flex flex-wrap items-baseline gap-x-3 font-display text-3xl">
                    {promo.price !== null
                        ? formatPrice(promo.price)
                        : promo.discount}
                    {promo.regular !== null && (
                        <s className="text-base text-muted-foreground">
                            {formatPrice(promo.regular)}
                        </s>
                    )}
                    {promo.price !== null &&
                        promo.discount &&
                        !promo.discount.startsWith('Promo price') && (
                            <span className="text-sm text-rose-ink">
                                {promo.discount}
                            </span>
                        )}
                </p>
            )}
            <div className="mt-6 flex flex-wrap items-center gap-4">
                <Link
                    href={book({ query: { promotion: promo.id } }).url}
                    className="press inline-flex items-center gap-2 bg-plum px-6 py-3 text-sm font-medium text-white hover:bg-plum-deep"
                >
                    Book this
                    <ArrowRight className="size-4" />
                </Link>
                {promo.starts_on &&
                    new Date(`${promo.starts_on}T00:00:00+08:00`) >
                        new Date() && (
                        <span className="numerals text-sm text-muted-foreground">
                            Starts {endsOn(promo.starts_on)}
                        </span>
                    )}
                {promo.ends_on && (
                    <span className="numerals text-sm text-muted-foreground">
                        Ends {endsOn(promo.ends_on)}
                    </span>
                )}
                {promo.spots_left !== null && (
                    <span className="numerals text-sm text-muted-foreground">
                        {promo.spots_left === 0
                            ? 'Fully taken'
                            : `${promo.spots_left} ${promo.spots_left === 1 ? 'place' : 'places'} left`}
                    </span>
                )}
            </div>
        </div>
    );
}
