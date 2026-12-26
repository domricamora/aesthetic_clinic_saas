import { Head, Link } from '@inertiajs/react';
import { ArrowRight } from 'lucide-react';
import { formatPrice } from '@/lib/site';
import { book } from '@/routes';
import packageRoutes from '@/routes/packages';
import treatmentRoutes from '@/routes/treatments';
import type { PackageCard } from '@/types/site';

type Detail = PackageCard & {
    summary: string | null;
    description: string | null;
    details: string[];
    valid_days: number | null;
    min_down_percent: number | null;
    deferred_days: number | null;
    category: { name: string; slug: string } | null;
    items: { label: string; url: string | null; summary: string | null }[];
};

export default function PackageShow({
    package: p,
    others,
}: {
    package: Detail;
    others: PackageCard[];
}) {
    return (
        <>
            <Head title={p.name}>
                <meta
                    name="description"
                    content={p.summary ?? `${p.name}: ${p.includes}`}
                />
            </Head>

            <section className="on-dark gutter bg-plum pt-16 pb-14 text-white lg:pt-24">
                <Link
                    href={`${treatmentRoutes.index().url}#packages`}
                    className="eyebrow hover:underline"
                >
                    Packages{p.category ? ` · ${p.category.name}` : ''}
                </Link>
                <h1 className="mt-4 max-w-4xl text-5xl leading-[1.05] sm:text-6xl">
                    {p.name}
                </h1>
                {p.summary && (
                    <p className="mt-6 max-w-2xl text-lg text-lilac">
                        {p.summary}
                    </p>
                )}
                <p className="numerals mt-8 flex flex-wrap items-baseline gap-x-4 font-display text-4xl">
                    {formatPrice(p.price)}
                    {p.regular && (
                        <s className="text-lg text-lilac">
                            {formatPrice(p.regular)}
                        </s>
                    )}
                    {p.badge && (
                        <span className="border border-champagne px-2.5 py-1 font-sans text-xs text-champagne">
                            {p.badge}
                        </span>
                    )}
                </p>
            </section>

            <section className="gutter grid gap-12 py-16 lg:grid-cols-12 lg:py-20">
                <div className="lg:col-span-5">
                    {p.image && (
                        <img
                            src={p.image}
                            alt=""
                            className="w-full border border-border object-cover"
                        />
                    )}
                    {p.image && (
                        <p className="mt-2 text-xs text-muted-foreground">
                            The clinic&rsquo;s own artwork. Any before and after
                            pictures in it are illustrative; results vary.
                        </p>
                    )}
                </div>
                <div className="lg:col-span-7">
                    <h2 className="text-3xl">What is included</h2>
                    <ul className="mt-6 divide-y divide-border border-y border-border">
                        {p.items.map((i) => (
                            <li key={i.label} className="py-4">
                                {i.url ? (
                                    <Link
                                        href={i.url}
                                        className="text-lg hover:text-rose-ink"
                                    >
                                        {i.label}
                                    </Link>
                                ) : (
                                    <span className="text-lg">{i.label}</span>
                                )}
                                {i.summary && (
                                    <p className="mt-1 text-sm text-muted-foreground">
                                        {i.summary}
                                    </p>
                                )}
                            </li>
                        ))}
                        {p.details.map((d) => (
                            <li key={d} className="py-4 text-muted-foreground">
                                {d}
                            </li>
                        ))}
                    </ul>
                    {p.description && (
                        <p className="mt-6 max-w-xl leading-relaxed text-muted-foreground">
                            {p.description}
                        </p>
                    )}

                    <dl className="mt-8 grid gap-4 text-sm sm:grid-cols-2">
                        {p.installments && (
                            <div className="border border-border p-4">
                                <dt className="text-muted-foreground">
                                    Paying
                                </dt>
                                <dd className="mt-1">
                                    {p.installments}
                                    {p.min_down_percent
                                        ? `, from ${p.min_down_percent}% down`
                                        : ''}
                                    {p.deferred_days
                                        ? `. Or pay the rest within ${p.deferred_days} days`
                                        : ''}
                                    .
                                </dd>
                            </div>
                        )}
                        {p.valid_days && (
                            <div className="border border-border p-4">
                                <dt className="text-muted-foreground">
                                    Sessions
                                </dt>
                                <dd className="mt-1">
                                    Kept on your client record and used within{' '}
                                    {p.valid_days} days of purchase.
                                </dd>
                            </div>
                        )}
                    </dl>

                    <div className="mt-8 flex flex-wrap items-center gap-4">
                        <Link
                            href={book({ query: { package: p.id } }).url}
                            className="press inline-flex items-center gap-2 bg-plum px-6 py-3 text-sm font-medium text-white hover:bg-plum-deep"
                        >
                            Book a consultation{' '}
                            <ArrowRight className="size-4" />
                        </Link>
                        <p className="max-w-sm text-xs text-muted-foreground">
                            Every course begins with an assessment. The plan and
                            total are agreed before anything starts.
                        </p>
                    </div>
                </div>
            </section>

            {others.length > 0 && (
                <section className="gutter border-t border-border bg-mist py-16">
                    <h2 className="text-3xl">Other packages</h2>
                    <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {others.map((o) => (
                            <li
                                key={o.id}
                                className="border border-border bg-background p-5"
                            >
                                <Link
                                    href={packageRoutes.show(o.slug).url}
                                    className="text-2xl hover:text-rose-ink"
                                >
                                    {o.name}
                                </Link>
                                <p className="mt-2 text-sm text-muted-foreground">
                                    {o.includes}
                                </p>
                                <p className="numerals mt-4 font-display text-2xl">
                                    {formatPrice(o.price)}
                                </p>
                            </li>
                        ))}
                    </ul>
                </section>
            )}
        </>
    );
}
