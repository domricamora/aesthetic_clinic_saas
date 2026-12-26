import { Head, usePage } from '@inertiajs/react';
import { OfferBrowser } from '@/components/site/offer-browser';
import type { Thumb } from '@/components/site/offer-browser';
import PageHead from '@/components/site/page-head';
import packageRoutes from '@/routes/packages';
import type { PackageCard } from '@/types/site';

export default function PackagesIndex({
    packages,
}: {
    packages: PackageCard[];
}) {
    const { mediaUrl } = usePage().props;
    const items: Thumb[] = packages.map((p) => ({
        key: `package-${p.id}`,
        name: p.name,
        image: p.image,
        price: p.price > 0 ? p.price : null,
        popularity: p.popularity,
        kind: 'Package',
        group: p.group,
        groupSlug: p.group_slug,
        groupOrder: p.group_order,
        search: `${p.includes} ${p.badge ?? ''}`,
        href: packageRoutes.show(p.slug).url,
    }));
    const pills = [
        ...new Map(
            items.map((item) => [item.groupSlug, item] as const),
        ).values(),
    ].sort((a, b) => a.groupOrder - b.groupOrder);

    return (
        <>
            <Head title="Packages">
                <meta
                    name="description"
                    content="Browse Aesthetic Clinic treatment packages by category, compare prices and see what each package includes."
                />
            </Head>

            <PageHead
                title="Packages, clearly bundled."
                lede="See what is included, compare the total price and find packages by treatment category. Search the menu or set a price range."
                image={`${mediaUrl}/site/products.jpg`}
            >
                <nav
                    aria-label="Categories"
                    className="flex flex-wrap gap-x-5 gap-y-2"
                >
                    {pills.map((pill) => (
                        <a
                            key={pill.groupSlug}
                            href={`#${pill.groupSlug}`}
                            className="menu-link"
                        >
                            {pill.group}
                        </a>
                    ))}
                </nav>
            </PageHead>

            <OfferBrowser items={items} noun="packages" />
        </>
    );
}
