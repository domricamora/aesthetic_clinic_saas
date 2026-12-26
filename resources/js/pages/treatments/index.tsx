import { Head, Link, usePage } from '@inertiajs/react';
import { OfferBrowser } from '@/components/site/offer-browser';
import type { Thumb } from '@/components/site/offer-browser';
import PageHead from '@/components/site/page-head';
import packageRoutes from '@/routes/packages';
import treatmentRoutes from '@/routes/treatments';
import type { Category } from '@/types/site';

/**
 * The service menu as collapsible category panels of thumbnails.
 */
export default function TreatmentsIndex({
    categories,
}: {
    categories: Category[];
}) {
    const { mediaUrl } = usePage().props;
    const items: Thumb[] = categories.flatMap((c, order) =>
        (c.treatments ?? []).map((t) => {
            const price = t.promo_price ?? t.price;

            return {
                key: `service-${t.id}`,
                name: t.name,
                image: t.image,
                price: price > 0 ? price : null,
                popularity: t.popularity,
                kind: 'Service',
                group: c.name,
                groupSlug: c.slug,
                groupOrder: order,
                search: `${t.summary ?? ''} ${t.subcategory ?? ''}`,
                href: treatmentRoutes.show(t.slug).url,
            };
        }),
    );
    const pills = [
        ...new Map(items.map((i) => [i.groupSlug, i] as const)).values(),
    ].sort((a, b) => a.groupOrder - b.groupOrder);

    return (
        <>
            <Head title="Treatments and prices">
                <meta
                    name="description"
                    content="Facials, gluta drips, injectables, skin boosters, lifting, laser, slimming and semi-permanent makeup, and packages, with prices, session times and what to expect."
                />
            </Head>

            <PageHead
                title="Treatments, priced plainly."
                lede="Compare treatments by category, search the menu or set a price range. Services marked on consultation are quoted at your visit, with the plan and total agreed before anything begins."
                image={`${mediaUrl}/site/texture.jpg`}
            >
                <Link
                    href={packageRoutes.index().url}
                    className="press btn btn-outline"
                >
                    Browse packages
                </Link>
                <nav
                    aria-label="Categories"
                    className="mt-6 flex flex-wrap gap-x-5 gap-y-2"
                >
                    {pills.map((p) => (
                        <a
                            key={p.groupSlug}
                            href={`#${p.groupSlug}`}
                            className="menu-link"
                        >
                            {p.group}
                        </a>
                    ))}
                </nav>
            </PageHead>

            <OfferBrowser items={items} noun="treatments" />
        </>
    );
}
