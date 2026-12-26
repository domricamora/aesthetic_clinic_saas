import { Head, Link, router } from '@inertiajs/react';
import { Search, Star } from 'lucide-react';
import ClientAvatar from '@/components/client-avatar';
import { formatDate } from '@/lib/admin';
import { cn } from '@/lib/utils';
import { dashboard } from '@/routes';
import clientRoutes from '@/routes/admin/clients';
import sessionRoutes from '@/routes/admin/sessions';

type Row = {
    id: number;
    client_id: number;
    client: string | null;
    phone: string | null;
    photo: string | null;
    is_vip: boolean;
    name: string;
    total: number;
    used: number;
    remaining: number;
    expires_on: string | null;
    last_used: string | null;
    bought: string | null;
};

type Props = {
    sessions: {
        data: Row[];
        links: { url: string | null; label: string; active: boolean }[];
    };
    filters: { view: string; q: string };
    views: Record<string, string>;
    counts: Record<string, number>;
    left: number;
};

const day = (iso: string) =>
    formatDate(iso, { day: 'numeric', month: 'short', year: 'numeric' });

export default function SessionTracker({
    sessions,
    filters,
    views,
    counts,
    left,
}: Props) {
    const go = (next: Partial<Props['filters']>) =>
        router.get(
            sessionRoutes.index({ query: { ...filters, ...next } }).url,
            {},
            { preserveState: true, preserveScroll: true },
        );
    const soon = (date: string | null) =>
        !!date &&
        new Date(`${date}T23:59:59+08:00`).getTime() - Date.now() < 30 * 864e5;

    return (
        <>
            <Head title="Session tracker" />
            <div className="flex flex-1 flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
                <header className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <h1 className="font-display text-3xl md:text-4xl">
                            Session tracker
                        </h1>
                        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
                            Every client&rsquo;s courses and package sessions.{' '}
                            {left.toLocaleString()} sessions are still to be
                            used. Use one from the client&rsquo;s profile.
                        </p>
                    </div>
                    <form
                        role="search"
                        onSubmit={(e) => {
                            e.preventDefault();
                            go({
                                q: (
                                    (new FormData(e.currentTarget).get('q') as
                                        | string
                                        | null) ?? ''
                                ).trim(),
                            });
                        }}
                        className="flex w-full items-center border border-input bg-background focus-within:border-violet sm:w-auto"
                    >
                        <Search
                            aria-hidden
                            className="ml-3 size-4 shrink-0 text-muted-foreground"
                        />
                        <input
                            type="search"
                            name="q"
                            defaultValue={filters.q}
                            placeholder="Client or treatment"
                            aria-label="Search sessions"
                            className="h-10 w-full bg-transparent px-3 text-sm outline-none sm:w-64"
                        />
                    </form>
                </header>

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

                {sessions.data.length === 0 ? (
                    <p className="py-10 text-muted-foreground">Nothing here.</p>
                ) : (
                    <ul className="stagger divide-y divide-border border-y border-border">
                        {sessions.data.map((s) => (
                            <li
                                key={s.id}
                                className="grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-3 xl:grid-cols-[2.5rem_minmax(0,1.2fr)_minmax(0,1.4fr)_10rem_9rem_6rem]"
                            >
                                <ClientAvatar
                                    name={s.client ?? '?'}
                                    photo={s.photo}
                                    className="size-10 text-sm"
                                />
                                <div className="min-w-0">
                                    <Link
                                        href={
                                            clientRoutes.show(s.client_id).url
                                        }
                                        className="font-medium underline-offset-2 hover:underline"
                                    >
                                        {s.client}
                                    </Link>
                                    {s.is_vip && (
                                        <Star
                                            className="ml-1 inline size-3 text-gold-deep"
                                            aria-label="VIP"
                                        />
                                    )}
                                    <p className="truncate text-xs text-muted-foreground">
                                        {s.phone}
                                    </p>
                                </div>
                                <div className="col-span-2 col-start-2 min-w-0 xl:col-span-1 xl:col-start-auto">
                                    <p className="truncate text-sm">{s.name}</p>
                                    <div className="mt-1.5 flex items-center gap-2">
                                        <div
                                            className="h-1.5 w-full max-w-48 bg-muted"
                                            aria-hidden
                                        >
                                            <div
                                                className="h-full bg-plum transition-[width] duration-300 ease-out"
                                                style={{
                                                    width: `${(s.used / Math.max(1, s.total)) * 100}%`,
                                                }}
                                            />
                                        </div>
                                        <span className="text-xs text-muted-foreground tabular-nums">
                                            {s.used} of {s.total}
                                        </span>
                                    </div>
                                </div>
                                <p className="col-start-2 text-xs text-muted-foreground xl:col-start-auto">
                                    {s.last_used
                                        ? `Last used ${day(s.last_used)}`
                                        : s.bought
                                          ? `Bought ${day(s.bought)}, not used yet`
                                          : ''}
                                </p>
                                <p
                                    className={cn(
                                        'col-start-2 text-xs xl:col-start-auto',
                                        soon(s.expires_on) && s.remaining > 0
                                            ? 'font-medium text-rose-ink'
                                            : 'text-muted-foreground',
                                    )}
                                >
                                    {s.expires_on
                                        ? `Use by ${day(`${s.expires_on}T12:00:00+08:00`)}`
                                        : 'No expiry'}
                                </p>
                                <p className="col-start-3 row-start-1 text-right font-display text-2xl tabular-nums xl:col-start-auto xl:row-start-auto">
                                    {s.remaining}
                                    <span className="ml-1 font-sans text-xs text-muted-foreground">
                                        left
                                    </span>
                                </p>
                            </li>
                        ))}
                    </ul>
                )}

                {sessions.links.length > 3 && (
                    <nav
                        aria-label="Pages"
                        className="flex flex-wrap gap-1 text-sm"
                    >
                        {sessions.links.map((l, i) =>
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

SessionTracker.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Session tracker', href: sessionRoutes.index() },
    ],
};
