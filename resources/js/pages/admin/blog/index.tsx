import { Head, Link, router } from '@inertiajs/react';
import { Plus, Search } from 'lucide-react';
import { Zoomable } from '@/components/lightbox';
import { formatDate, useCan } from '@/lib/admin';
import { cn } from '@/lib/utils';
import { dashboard } from '@/routes';
import blogRoutes from '@/routes/admin/blog';
import site from '@/routes/blog';

type Row = {
    id: number;
    title: string;
    slug: string;
    category: string;
    tags: string[];
    image: string | null;
    author: string;
    status: 'draft' | 'scheduled' | 'published';
    published_at: string | null;
    updated_at: string | null;
    trashed: boolean;
};

type Props = {
    posts: {
        data: Row[];
        links: { url: string | null; label: string; active: boolean }[];
    };
    filters: { view: string; q: string; category: string };
    views: Record<string, string>;
    counts: Record<string, number>;
    categories: string[];
};

const STATUS = {
    draft: ['Draft', 'border-border text-muted-foreground'],
    scheduled: ['Scheduled', 'border-gold text-gold-deep'],
    published: ['Published', 'border-plum/30 bg-lilac/60 text-plum'],
} as const;

const when = (iso: string) =>
    formatDate(iso, { day: 'numeric', month: 'short', year: 'numeric' });

export default function BlogIndex({
    posts,
    filters,
    views,
    counts,
    categories,
}: Props) {
    const can = useCan();
    const go = (next: Partial<Props['filters']>) =>
        router.get(
            blogRoutes.index({ query: { ...filters, ...next } }).url,
            {},
            { preserveState: true, preserveScroll: true },
        );

    return (
        <>
            <Head title="Blog" />
            <div className="flex flex-1 flex-col gap-6 px-4 py-6 xl:px-8 xl:py-8">
                <header className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <h1 className="font-display text-3xl xl:text-4xl">
                            Blog
                        </h1>
                        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
                            Articles on the website. Keep to general guidance:
                            no promised results, and before and after pictures
                            labelled illustrative.
                        </p>
                    </div>
                    {can('blog.create') && (
                        <Link
                            href={blogRoutes.create().url}
                            className="press inline-flex h-10 items-center gap-2 bg-plum px-4 text-sm font-medium text-white hover:bg-plum-deep"
                        >
                            <Plus className="size-4" aria-hidden /> New post
                        </Link>
                    )}
                </header>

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
                                {label}{' '}
                                <span className="tabular-nums opacity-70">
                                    {counts[key] ?? 0}
                                </span>
                            </button>
                        ))}
                    </nav>
                    <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                        <select
                            value={filters.category}
                            onChange={(e) => go({ category: e.target.value })}
                            aria-label="Category"
                            className="h-10 border border-border bg-background px-3 text-sm"
                        >
                            <option value="">All categories</option>
                            {categories.map((c) => (
                                <option key={c} value={c}>
                                    {c}
                                </option>
                            ))}
                        </select>
                        <form
                            role="search"
                            onSubmit={(e) => {
                                e.preventDefault();
                                go({
                                    q: (
                                        (new FormData(e.currentTarget).get(
                                            'q',
                                        ) as string | null) ?? ''
                                    ).trim(),
                                });
                            }}
                            className="flex min-w-0 flex-1 items-center border border-input bg-background focus-within:border-violet sm:flex-none"
                        >
                            <Search
                                aria-hidden
                                className="ml-3 size-4 shrink-0 text-muted-foreground"
                            />
                            <input
                                type="search"
                                name="q"
                                defaultValue={filters.q}
                                placeholder="Search posts"
                                aria-label="Search posts"
                                className="h-10 w-full bg-transparent px-3 text-sm outline-none sm:w-56"
                            />
                        </form>
                    </div>
                </div>

                {posts.data.length === 0 ? (
                    <p className="py-10 text-muted-foreground">
                        {filters.view === 'trash'
                            ? 'The trash is empty.'
                            : 'No posts here yet.'}
                    </p>
                ) : (
                    <ul className="divide-y divide-border border-y border-border">
                        {posts.data.map((p) => {
                            const [label, tone] = STATUS[p.status];

                            return (
                                <li
                                    key={p.id}
                                    className="grid grid-cols-[4rem_minmax(0,1fr)] gap-x-4 gap-y-2 py-3 xl:grid-cols-[4rem_minmax(0,1fr)_9rem_10rem_auto] xl:items-center"
                                >
                                    <div className="row-span-2 size-16 overflow-hidden border border-border bg-muted xl:row-span-1">
                                        {p.image && (
                                            <Zoomable
                                                src={p.image}
                                                alt={p.title}
                                                className="block size-full"
                                            >
                                                <img
                                                    src={p.image}
                                                    alt=""
                                                    loading="lazy"
                                                    className="size-full object-cover"
                                                />
                                            </Zoomable>
                                        )}
                                    </div>
                                    <div className="min-w-0">
                                        {p.trashed || !can('blog.edit') ? (
                                            <p className="font-medium">
                                                {p.title}
                                            </p>
                                        ) : (
                                            <Link
                                                href={blogRoutes.edit(p.id).url}
                                                className="font-medium underline-offset-2 hover:underline"
                                            >
                                                {p.title}
                                            </Link>
                                        )}
                                        <p className="truncate text-xs text-muted-foreground">
                                            {[
                                                p.category,
                                                ...p.tags.map((t) => `#${t}`),
                                                p.author,
                                            ].join(' · ')}
                                        </p>
                                    </div>
                                    <span
                                        className={cn(
                                            'w-fit border px-2 py-0.5 text-xs',
                                            tone,
                                        )}
                                    >
                                        {label}
                                    </span>
                                    <span className="text-sm text-muted-foreground tabular-nums">
                                        {p.status === 'draft'
                                            ? p.updated_at
                                                ? `Edited ${when(p.updated_at)}`
                                                : ''
                                            : p.published_at
                                              ? when(p.published_at)
                                              : ''}
                                    </span>
                                    <div className="col-start-2 flex flex-wrap gap-3 text-sm xl:col-start-auto xl:justify-end">
                                        {p.trashed ? (
                                            can('blog.delete') && (
                                                <>
                                                    <button
                                                        type="button"
                                                        className="text-plum hover:underline"
                                                        onClick={() =>
                                                            router.post(
                                                                blogRoutes.restore(
                                                                    p.id,
                                                                ).url,
                                                                {},
                                                                {
                                                                    preserveScroll: true,
                                                                },
                                                            )
                                                        }
                                                    >
                                                        Restore
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="text-destructive hover:underline"
                                                        onClick={() =>
                                                            confirm(
                                                                `Delete "${p.title}" for good? This cannot be undone.`,
                                                            ) &&
                                                            router.delete(
                                                                blogRoutes.forceDestroy(
                                                                    p.id,
                                                                ).url,
                                                                {
                                                                    preserveScroll: true,
                                                                },
                                                            )
                                                        }
                                                    >
                                                        Delete for good
                                                    </button>
                                                </>
                                            )
                                        ) : (
                                            <>
                                                {can('blog.edit') && (
                                                    <Link
                                                        href={
                                                            blogRoutes.edit(
                                                                p.id,
                                                            ).url
                                                        }
                                                        className="text-plum hover:underline"
                                                    >
                                                        Edit
                                                    </Link>
                                                )}
                                                {p.status === 'published' && (
                                                    <a
                                                        href={
                                                            site.show(p.slug)
                                                                .url
                                                        }
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="text-muted-foreground hover:text-foreground hover:underline"
                                                    >
                                                        View
                                                    </a>
                                                )}
                                                {can('blog.delete') && (
                                                    <button
                                                        type="button"
                                                        className="text-muted-foreground hover:text-destructive hover:underline"
                                                        onClick={() =>
                                                            router.delete(
                                                                blogRoutes.destroy(
                                                                    p.id,
                                                                ).url,
                                                                {
                                                                    preserveScroll: true,
                                                                },
                                                            )
                                                        }
                                                    >
                                                        Trash
                                                    </button>
                                                )}
                                            </>
                                        )}
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}

                {posts.links.length > 3 && (
                    <nav
                        aria-label="Pages"
                        className="flex flex-wrap gap-1 text-sm"
                    >
                        {posts.links.map((l, i) =>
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

BlogIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Blog', href: blogRoutes.index() },
    ],
};
