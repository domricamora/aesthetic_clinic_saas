import { Head, Link, router, useForm } from '@inertiajs/react';
import { CalendarDays, LogOut, Star } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import ClientAvatar from '@/components/client-avatar';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { book } from '@/routes';
import portal from '@/routes/portal';

type Installment = {
    sequence: number;
    due_on: string;
    amount: number;
    paid: number;
    state: 'paid' | 'overdue' | 'due';
};

type Props = {
    client: {
        name: string;
        first_name: string;
        photo: string | null;
        is_vip: boolean;
        points: number;
        email: string | null;
        phone: string | null;
        since: string | null;
    };
    upcoming: {
        id: number;
        date: string;
        treatment: string | null;
        specialist: string | null;
        branch: string | null;
        status: string;
    }[];
    visits: {
        id: number;
        date: string;
        treatment: string | null;
        branch: string | null;
    }[];
    sessions: {
        id: number;
        name: string;
        total: number;
        used: number;
        remaining: number;
        expires_on: string | null;
        expired: boolean;
        last_used: string | null;
    }[];
    purchases: {
        id: number;
        reference: string;
        date: string;
        branch: string | null;
        items: string;
        total: number;
        paid: number;
        balance: number;
        status: string;
    }[];
    payments: {
        id: number;
        date: string;
        reference: string | null;
        method: string;
        amount: number;
    }[];
    plans: {
        id: number;
        reference: string | null;
        type: string;
        status: string;
        balance: number;
        schedule: Installment[];
    }[];
    points: { id: number; date: string; points: number; reason: string }[];
    pesosPerPoint: number;
};

const peso = new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
});
const money = (v: number) => peso.format(v);
const when = (
    iso: string,
    opts: Intl.DateTimeFormatOptions = {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    },
) =>
    new Intl.DateTimeFormat('en-PH', {
        timeZone: 'Asia/Manila',
        ...opts,
    }).format(new Date(iso));
const onDay = (date: string) => when(`${date}T12:00:00+08:00`);

const TABS = [
    ['sessions', 'My sessions'],
    ['visits', 'Visits'],
    ['payments', 'Purchases and payments'],
    ['points', 'Points'],
    ['account', 'Account'],
] as const;

export default function PortalHome(props: Props) {
    const { client, upcoming, sessions, plans } = props;
    const [tab, setTab] = useState<(typeof TABS)[number][0]>('sessions');
    const left = sessions
        .filter((s) => s.remaining > 0 && !s.expired)
        .reduce((n, s) => n + s.remaining, 0);
    const owed = props.purchases.reduce((n, p) => n + p.balance, 0);
    const next = plans
        .flatMap((p) => p.schedule.filter((i) => i.state !== 'paid'))
        .sort((a, b) => a.due_on.localeCompare(b.due_on))[0];

    return (
        <>
            <Head title="My account" />
            <section className="on-dark gutter bg-plum py-12 text-white lg:py-16">
                <div className="flex flex-wrap items-center justify-between gap-6">
                    <div className="flex items-center gap-5">
                        <ClientAvatar
                            name={client.name}
                            photo={client.photo}
                            className="size-20 text-2xl ring-2 ring-white/30"
                        />
                        <div>
                            <p className="eyebrow">My Aesthetic Clinic</p>
                            <h1 className="mt-2 flex flex-wrap items-center gap-3 text-4xl sm:text-5xl">
                                Hello, {client.first_name}
                                {client.is_vip && (
                                    <span className="inline-flex items-center gap-1 border border-champagne px-2 py-0.5 font-sans text-xs tracking-wider text-champagne uppercase">
                                        <Star className="size-3" aria-hidden />{' '}
                                        VIP
                                    </span>
                                )}
                            </h1>
                            {client.since && (
                                <p className="mt-2 text-sm text-lilac">
                                    Client since{' '}
                                    {when(client.since, {
                                        month: 'long',
                                        year: 'numeric',
                                    })}
                                </p>
                            )}
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Link
                            href={book().url}
                            className="press btn btn-outline"
                        >
                            <CalendarDays className="size-4" aria-hidden /> Book
                            a visit
                        </Link>
                        <button
                            type="button"
                            onClick={() => router.post(portal.logout().url)}
                            className="press inline-flex items-center gap-2 px-4 py-2 text-sm text-lilac hover:text-white"
                        >
                            <LogOut className="size-4" aria-hidden /> Sign out
                        </button>
                    </div>
                </div>
            </section>

            <dl className="gutter grid grid-cols-2 border-b border-border lg:grid-cols-4">
                <Stat label="Sessions left" value={String(left)} />
                <Stat
                    label="Points"
                    value={client.points.toLocaleString()}
                    note={`1 point for every ${money(props.pesosPerPoint)} paid`}
                />
                <Stat
                    label="Still to pay"
                    value={owed > 0 ? money(owed) : 'Nothing'}
                    tone={owed > 0}
                />
                <Stat
                    label="Next payment"
                    value={next ? money(next.amount - next.paid) : 'None'}
                    note={next ? `due ${onDay(next.due_on)}` : undefined}
                    tone={next?.state === 'overdue'}
                />
            </dl>

            {upcoming.length > 0 && (
                <section className="gutter border-b border-border py-8">
                    <h2 className="text-2xl">Coming up</h2>
                    <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {upcoming.map((a) => (
                            <li key={a.id} className="border border-border p-4">
                                <p className="numerals font-display text-xl">
                                    {when(a.date, {
                                        weekday: 'short',
                                        day: 'numeric',
                                        month: 'short',
                                        hour: 'numeric',
                                        minute: '2-digit',
                                    })}
                                </p>
                                <p className="mt-1">{a.treatment}</p>
                                <p className="text-sm text-muted-foreground">
                                    {[a.specialist, a.branch, a.status]
                                        .filter(Boolean)
                                        .join(' · ')}
                                </p>
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            <nav
                aria-label="My account"
                className="gutter sticky top-0 z-10 flex overflow-x-auto border-b border-border bg-background"
            >
                {TABS.map(([key, label]) => (
                    <button
                        key={key}
                        type="button"
                        onClick={() => setTab(key)}
                        aria-current={tab === key ? 'page' : undefined}
                        className={cn(
                            '-mb-px shrink-0 border-b-2 px-3 py-3 text-sm whitespace-nowrap transition-colors duration-150 ease-out',
                            tab === key
                                ? 'border-plum font-medium text-plum'
                                : 'border-transparent text-muted-foreground hover:text-foreground',
                        )}
                    >
                        {label}
                    </button>
                ))}
            </nav>

            <section className="gutter py-8 lg:py-12">
                {tab === 'sessions' && <Sessions sessions={sessions} />}
                {tab === 'visits' && <Visits visits={props.visits} />}
                {tab === 'payments' && <Payments {...props} />}
                {tab === 'points' && <Points {...props} />}
                {tab === 'account' && <Account {...props} />}
            </section>
        </>
    );
}

function Stat({
    label,
    value,
    note,
    tone,
}: {
    label: string;
    value: string;
    note?: string;
    tone?: boolean;
}) {
    return (
        <div className="border-r border-b border-border py-5 pr-4 last:border-r-0 lg:border-b-0 [&:nth-child(2)]:border-r-0 lg:[&:nth-child(2)]:border-r">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd
                className={cn(
                    'numerals mt-1 font-display text-3xl',
                    tone && 'text-rose-ink',
                )}
            >
                {value}
            </dd>
            {note && <dd className="text-xs text-muted-foreground">{note}</dd>}
        </div>
    );
}

function Empty({ children }: { children: ReactNode }) {
    return <p className="max-w-xl text-muted-foreground">{children}</p>;
}

function Sessions({ sessions }: { sessions: Props['sessions'] }) {
    if (sessions.length === 0)
        return (
            <Empty>
                No prepaid sessions. When you buy a package, its sessions show
                here.
            </Empty>
        );

    return (
        <ul className="grid gap-4 md:grid-cols-2">
            {sessions.map((s) => (
                <li
                    key={s.id}
                    className={cn(
                        'border border-border p-5',
                        (s.remaining === 0 || s.expired) && 'opacity-60',
                    )}
                >
                    <div className="flex items-start justify-between gap-4">
                        <p className="font-medium">{s.name}</p>
                        <p className="numerals shrink-0 font-display text-3xl">
                            {s.remaining}
                            <span className="ml-1 font-sans text-xs text-muted-foreground">
                                of {s.total} left
                            </span>
                        </p>
                    </div>
                    <div className="mt-3 h-1.5 bg-muted" aria-hidden>
                        <div
                            className="h-full bg-plum"
                            style={{
                                width: `${(s.used / Math.max(1, s.total)) * 100}%`,
                            }}
                        />
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">
                        {[
                            s.last_used && `Last used ${when(s.last_used)}`,
                            s.expires_on &&
                                `${s.expired ? 'Expired' : 'Use by'} ${onDay(s.expires_on)}`,
                        ]
                            .filter(Boolean)
                            .join(' · ') || 'Not used yet'}
                    </p>
                </li>
            ))}
        </ul>
    );
}

function Visits({ visits }: { visits: Props['visits'] }) {
    if (visits.length === 0)
        return <Empty>Your completed visits show here.</Empty>;

    return (
        <ul className="max-w-3xl divide-y divide-border border-y border-border">
            {visits.map((v) => (
                <li
                    key={v.id}
                    className="flex flex-wrap justify-between gap-2 py-3"
                >
                    <span>{v.treatment}</span>
                    <span className="text-sm text-muted-foreground">
                        {[v.branch, when(v.date)].filter(Boolean).join(' · ')}
                    </span>
                </li>
            ))}
        </ul>
    );
}

function Payments({ purchases, payments, plans }: Props) {
    return (
        <div className="grid gap-10 lg:grid-cols-2">
            <div className="space-y-10">
                {plans.length > 0 && (
                    <section>
                        <h2 className="text-2xl">Payment plans</h2>
                        <ul className="mt-4 space-y-4">
                            {plans.map((p) => (
                                <li
                                    key={p.id}
                                    className="border border-border p-4"
                                >
                                    <p className="flex justify-between gap-2">
                                        <span>
                                            {p.type} · {p.reference}
                                        </span>
                                        <span
                                            className={cn(
                                                'numerals',
                                                p.balance > 0 &&
                                                    'text-rose-ink',
                                            )}
                                        >
                                            {p.balance > 0
                                                ? `${money(p.balance)} to go`
                                                : 'Paid off'}
                                        </span>
                                    </p>
                                    <ol className="mt-3 divide-y divide-border text-sm">
                                        {p.schedule.map((i) => (
                                            <li
                                                key={i.sequence}
                                                className="flex justify-between py-1.5"
                                            >
                                                <span>
                                                    {onDay(i.due_on)}
                                                    <span
                                                        className={cn(
                                                            'ml-2 text-xs',
                                                            i.state ===
                                                                'overdue'
                                                                ? 'text-rose-ink'
                                                                : 'text-muted-foreground',
                                                        )}
                                                    >
                                                        {i.state === 'paid'
                                                            ? 'paid'
                                                            : i.state ===
                                                                'overdue'
                                                              ? 'overdue'
                                                              : 'due'}
                                                    </span>
                                                </span>
                                                <span className="numerals">
                                                    {money(i.amount)}
                                                </span>
                                            </li>
                                        ))}
                                    </ol>
                                </li>
                            ))}
                        </ul>
                        <p className="mt-3 text-sm text-muted-foreground">
                            Payments are made at any branch counter.
                        </p>
                    </section>
                )}
                <section>
                    <h2 className="text-2xl">Purchases</h2>
                    {purchases.length === 0 ? (
                        <Empty>No purchases yet.</Empty>
                    ) : (
                        <ul className="mt-4 divide-y divide-border border-y border-border">
                            {purchases.map((s) => (
                                <li key={s.id} className="py-3">
                                    <p className="flex justify-between gap-3">
                                        <span>{s.items}</span>
                                        <span className="numerals shrink-0">
                                            {money(s.total)}
                                        </span>
                                    </p>
                                    <p className="text-sm text-muted-foreground">
                                        {[
                                            when(s.date),
                                            s.branch,
                                            s.reference,
                                            s.status,
                                            s.balance > 0 &&
                                                `${money(s.balance)} owed`,
                                        ]
                                            .filter(Boolean)
                                            .join(' · ')}
                                    </p>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </div>
            <section>
                <h2 className="text-2xl">Payments</h2>
                {payments.length === 0 ? (
                    <Empty>No payments yet.</Empty>
                ) : (
                    <ul className="mt-4 divide-y divide-border border-y border-border">
                        {payments.map((p) => (
                            <li
                                key={p.id}
                                className="flex justify-between gap-3 py-3"
                            >
                                <span>
                                    {when(p.date)} · {p.method}
                                    <span className="block text-sm text-muted-foreground">
                                        {p.reference}
                                    </span>
                                </span>
                                <span
                                    className={cn(
                                        'numerals',
                                        p.amount < 0 && 'text-rose-ink',
                                    )}
                                >
                                    {money(p.amount)}
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </div>
    );
}

function Points({ client, points, pesosPerPoint }: Props) {
    return (
        <div className="max-w-3xl">
            <p className="text-muted-foreground">
                You earn 1 point for every {money(pesosPerPoint)} you pay. You
                have{' '}
                <span className="font-medium text-foreground">
                    {client.points.toLocaleString()} points
                </span>
                . Ask the front desk how to use them.
            </p>
            {points.length > 0 && (
                <ul className="mt-6 divide-y divide-border border-y border-border">
                    {points.map((p) => (
                        <li
                            key={p.id}
                            className="flex justify-between gap-3 py-3"
                        >
                            <span>
                                {p.reason}
                                <span className="block text-sm text-muted-foreground">
                                    {when(p.date)}
                                </span>
                            </span>
                            <span
                                className={cn(
                                    'numerals',
                                    p.points < 0
                                        ? 'text-rose-ink'
                                        : 'text-plum',
                                )}
                            >
                                {p.points > 0 ? '+' : ''}
                                {p.points.toLocaleString()}
                            </span>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

function Account({ client }: Props) {
    const form = useForm({
        current_password: '',
        password: '',
        password_confirmation: '',
    });

    return (
        <div className="grid max-w-3xl gap-10 md:grid-cols-2">
            <section>
                <h2 className="text-2xl">Your details</h2>
                <dl className="mt-4 space-y-2 text-sm">
                    <div>
                        <dt className="text-muted-foreground">Email</dt>
                        <dd>{client.email ?? 'None on file'}</dd>
                    </div>
                    <div>
                        <dt className="text-muted-foreground">Mobile</dt>
                        <dd>{client.phone ?? 'None on file'}</dd>
                    </div>
                </dl>
                <p className="mt-4 text-sm text-muted-foreground">
                    To change these, tell the front desk at your next visit.
                </p>
            </section>
            <section>
                <h2 className="text-2xl">Change your password</h2>
                <form
                    className="mt-4 grid gap-4"
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.put(portal.password.change().url, {
                            preserveScroll: true,
                            onSuccess: () => form.reset(),
                        });
                    }}
                >
                    <div className="grid gap-1">
                        <Label htmlFor="current_password">
                            Current password
                        </Label>
                        <PasswordInput
                            id="current_password"
                            required
                            autoComplete="current-password"
                            value={form.data.current_password}
                            onChange={(e) =>
                                form.setData('current_password', e.target.value)
                            }
                        />
                        <InputError message={form.errors.current_password} />
                    </div>
                    <div className="grid gap-1">
                        <Label htmlFor="new_password">New password</Label>
                        <PasswordInput
                            id="new_password"
                            required
                            autoComplete="new-password"
                            value={form.data.password}
                            onChange={(e) =>
                                form.setData('password', e.target.value)
                            }
                        />
                        <InputError message={form.errors.password} />
                    </div>
                    <div className="grid gap-1">
                        <Label htmlFor="new_password_confirmation">
                            The same again
                        </Label>
                        <PasswordInput
                            id="new_password_confirmation"
                            required
                            autoComplete="new-password"
                            value={form.data.password_confirmation}
                            onChange={(e) =>
                                form.setData(
                                    'password_confirmation',
                                    e.target.value,
                                )
                            }
                        />
                    </div>
                    <Button
                        type="submit"
                        disabled={form.processing}
                        className="w-fit bg-plum text-white hover:bg-plum-deep"
                    >
                        Save
                    </Button>
                </form>
            </section>
        </div>
    );
}
