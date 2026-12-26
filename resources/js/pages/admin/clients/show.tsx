import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    CalendarDays,
    Camera,
    KeyRound,
    MessageSquare,
    Receipt,
    ShoppingCart,
    Sparkles,
    Star,
} from 'lucide-react';
import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import ClientAvatar from '@/components/client-avatar';
import InputError from '@/components/input-error';
import { Lightbox } from '@/components/lightbox';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { formatDate, useCan } from '@/lib/admin';
import { usePhotoUpload } from '@/lib/photo';
import { money } from '@/lib/pos';
import { cn } from '@/lib/utils';
import { dashboard } from '@/routes';
import clientRoutes from '@/routes/admin/clients';
import leadRoutes from '@/routes/admin/leads';
import pos from '@/routes/admin/pos';

type Client = {
    id: number;
    first_name: string;
    last_name: string | null;
    name: string;
    email: string | null;
    phone: string | null;
    masked: boolean;
    birthdate: string | null;
    gender: string | null;
    address: string | null;
    notes: string | null;
    photo: string | null;
    branch_id: number | null;
    branch: string | null;
    is_vip: boolean;
    marketing_consent: boolean;
    points: number;
    portal: boolean;
    last_login_at: string | null;
    since: string | null;
};

type Stats = {
    visits: number;
    last_visit: string | null;
    purchases: number;
    paid: number | null;
    balance: number | null;
    treatments: number;
};

type Moment = {
    date: string;
    type: 'sale' | 'visit' | 'enquiry';
    title: string;
    detail: string | null;
    amount: number | null;
    sale: number | null;
};

type Props = {
    client: Client;
    stats: Stats;
    timeline: Moment[];
    treatments: {
        date: string;
        name: string;
        quantity: number;
        branch: string | null;
        source: string;
    }[];
    appointments: {
        id: number;
        date: string;
        treatment: string | null;
        specialist: string | null;
        branch: string | null;
        status: string;
    }[];
    sales: {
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
        sale_id: number;
        method: string;
        type: string;
        amount: number;
        by: string | null;
    }[];
    points: {
        id: number;
        date: string;
        points: number;
        reason: string;
        by: string | null;
    }[];
    enquiries: {
        id: number;
        date: string;
        source: string;
        stage: string;
        treatment: string | null;
    }[];
    sessions: {
        id: number;
        name: string;
        total: number;
        used: number;
        remaining: number;
        expires_on: string | null;
        expired: boolean;
        history: {
            date: string;
            quantity: number;
            branch: string | null;
            by: string | null;
            note: string | null;
            time: string | null;
            add_ons: string | null;
            requests: string | null;
        }[];
    }[];
    plans: {
        id: number;
        sale_id: number;
        reference: string | null;
        type: string;
        status: string;
        balance: number;
        schedule: {
            sequence: number;
            due_on: string;
            amount: number;
            paid: number;
            state: 'paid' | 'overdue' | 'due';
        }[];
    }[];
    specialists: { id: number; name: string }[];
    staffOnRoll: { id: number; name: string; position: string | null }[];
    branchId: number | null;
    statuses: Record<string, string>;
    branches: { id: number; name: string }[];
};

const TABS = [
    ['timeline', 'Timeline'],
    ['treatments', 'Treatments'],
    ['sessions', 'Sessions'],
    ['payments', 'Purchases & payments'],
    ['points', 'Points'],
    ['about', 'About'],
] as const;

type Tab = (typeof TABS)[number][0];

const day = (iso: string) =>
    formatDate(iso, { day: 'numeric', month: 'short', year: 'numeric' });

const ICONS = { sale: Receipt, visit: CalendarDays, enquiry: MessageSquare };

export default function ClientShow(props: Props) {
    const { client, stats } = props;
    const can = useCan();
    const [tab, setTab] = useState<Tab>('timeline');
    const [zoom, setZoom] = useState<number | null>(null);
    const upload = useRef<HTMLInputElement>(null);
    const photo = usePhotoUpload(
        clientRoutes.photo(client.id).url,
        clientRoutes.photo.destroy(client.id).url,
        client.photo,
    );
    const money$ = stats.paid !== null;

    return (
        <>
            <Head title={client.name} />
            <div className="flex flex-1 flex-col">
                {/* Cover and profile header */}
                <section className="border-b border-border">
                    <div
                        aria-hidden
                        className="h-28 bg-linear-to-r from-plum via-royal to-aqua md:h-44"
                    />
                    <div className="flex flex-col gap-4 px-4 pb-5 md:flex-row md:items-end md:px-8">
                        <div className="relative -mt-14 w-fit md:-mt-16">
                            <button
                                type="button"
                                onClick={() => photo.photo && setZoom(0)}
                                className={cn(
                                    'block rounded-full ring-4 ring-background',
                                    photo.photo && 'cursor-zoom-in',
                                )}
                                aria-label={
                                    photo.photo
                                        ? `Enlarge the photo of ${client.name}`
                                        : `${client.name} has no photo`
                                }
                            >
                                <ClientAvatar
                                    name={client.name}
                                    photo={photo.photo}
                                    className="size-28 text-3xl md:size-36"
                                />
                            </button>
                            {can('clients.edit') && (
                                <>
                                    <button
                                        type="button"
                                        onClick={() => upload.current?.click()}
                                        disabled={photo.busy}
                                        className="press absolute right-1 bottom-1 grid size-9 place-items-center rounded-full border border-border bg-background shadow-sm hover:bg-muted"
                                        aria-label={
                                            photo.photo
                                                ? 'Replace photo'
                                                : 'Upload a photo'
                                        }
                                    >
                                        <Camera
                                            className="size-4"
                                            aria-hidden
                                        />
                                    </button>
                                    <input
                                        ref={upload}
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp"
                                        className="hidden"
                                        onChange={(e) => {
                                            const file = e.target.files?.[0];
                                            if (file) photo.send(file);
                                            e.target.value = '';
                                        }}
                                    />
                                </>
                            )}
                        </div>
                        <div className="min-w-0 flex-1">
                            <h1 className="flex flex-wrap items-center gap-2 font-display text-3xl md:text-4xl">
                                {client.name}
                                {client.is_vip && (
                                    <span className="inline-flex items-center gap-1 border border-gold px-2 py-0.5 font-sans text-xs tracking-wider text-gold-deep uppercase">
                                        <Star className="size-3" aria-hidden />
                                        VIP
                                    </span>
                                )}
                            </h1>
                            <p className="mt-1 text-sm text-muted-foreground">
                                {[
                                    client.since &&
                                        `Client since ${day(client.since)}`,
                                    client.branch,
                                    client.phone,
                                    client.email,
                                ]
                                    .filter(Boolean)
                                    .join(' · ')}
                            </p>
                            {photo.error && (
                                <p className="mt-1 text-sm text-rose-ink">
                                    {photo.error}
                                </p>
                            )}
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {can('pos.create') && (
                                <Link
                                    href={
                                        pos.index({
                                            query: { client: client.id },
                                        }).url
                                    }
                                    className="press inline-flex h-9 items-center gap-2 bg-plum px-3 text-sm font-medium text-white hover:bg-plum-deep"
                                >
                                    <ShoppingCart
                                        className="size-4"
                                        aria-hidden
                                    />
                                    Ring up a sale
                                </Link>
                            )}
                            {can('clients.edit') && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-9"
                                    onClick={() => setTab('about')}
                                >
                                    Edit profile
                                </Button>
                            )}
                        </div>
                    </div>
                    <Lightbox
                        images={
                            photo.photo
                                ? [{ src: photo.photo, alt: client.name }]
                                : []
                        }
                        index={zoom}
                        onClose={() => setZoom(null)}
                    />
                </section>

                {/* At a glance */}
                <dl className="stagger grid grid-cols-2 border-b border-border sm:grid-cols-3 lg:grid-cols-6">
                    <Stat label="Visits" value={String(stats.visits)} />
                    <Stat
                        label="Last visit"
                        value={
                            stats.last_visit ? day(stats.last_visit) : 'None'
                        }
                    />
                    <Stat label="Treatments" value={String(stats.treatments)} />
                    {money$ ? (
                        <>
                            <Stat
                                label="Paid to date"
                                value={money(stats.paid ?? 0)}
                            />
                            <Stat
                                label="Balance"
                                value={
                                    (stats.balance ?? 0) > 0
                                        ? money(stats.balance ?? 0)
                                        : 'None'
                                }
                                tone={
                                    (stats.balance ?? 0) > 0
                                        ? 'alert'
                                        : undefined
                                }
                            />
                        </>
                    ) : (
                        <Stat
                            label="Purchases"
                            value={String(stats.purchases)}
                        />
                    )}
                    <Stat
                        label="Points"
                        value={client.points.toLocaleString()}
                    />
                </dl>

                <nav
                    aria-label="Profile sections"
                    className="sticky top-0 z-10 flex overflow-x-auto border-b border-border bg-background px-4 md:px-8"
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

                <div className="grid gap-8 px-4 py-6 md:px-8 lg:grid-cols-[20rem_minmax(0,1fr)]">
                    <Intro {...props} />
                    <div key={tab} className="reveal min-w-0">
                        {tab === 'timeline' && (
                            <Timeline moments={props.timeline} />
                        )}
                        {tab === 'treatments' && <Treatments {...props} />}
                        {tab === 'sessions' && <Sessions {...props} />}
                        {tab === 'payments' && <Payments {...props} />}
                        {tab === 'points' && <Points {...props} />}
                        {tab === 'about' && <About {...props} />}
                    </div>
                </div>
            </div>
        </>
    );
}

function Stat({
    label,
    value,
    tone,
}: {
    label: string;
    value: string;
    tone?: 'alert';
}) {
    return (
        <div className="border-r border-b border-border px-4 py-3 last:border-r-0 md:px-6 lg:border-b-0">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd
                className={cn(
                    'mt-0.5 font-display text-xl tabular-nums',
                    tone === 'alert' && 'text-rose-ink',
                )}
            >
                {value}
            </dd>
        </div>
    );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="border border-border">
            <h2 className="border-b border-border px-4 py-2.5 text-sm font-medium">
                {title}
            </h2>
            <div className="p-4">{children}</div>
        </section>
    );
}

function Intro({ client, enquiries }: Props) {
    const rows = [
        ['Birthday', client.birthdate && day(client.birthdate)],
        [
            'Gender',
            client.gender &&
                client.gender[0].toUpperCase() + client.gender.slice(1),
        ],
        ['Address', client.address],
        ['Home branch', client.branch],
        [
            'Marketing',
            client.marketing_consent ? 'Agreed to offers' : 'No offers',
        ],
        [
            'Portal',
            client.portal
                ? client.last_login_at
                    ? `On, last signed in ${day(client.last_login_at)}`
                    : 'On, not signed in yet'
                : 'Off',
        ],
    ].filter(([, v]) => v) as [string, string][];

    return (
        <aside className="space-y-6">
            <Panel title="Intro">
                <dl className="space-y-2 text-sm">
                    {rows.map(([k, v]) => (
                        <div
                            key={k}
                            className="grid grid-cols-[6.5rem_1fr] gap-2"
                        >
                            <dt className="text-muted-foreground">{k}</dt>
                            <dd className="min-w-0 break-words">{v}</dd>
                        </div>
                    ))}
                </dl>
                {client.notes && (
                    <p className="mt-4 border-t border-border pt-3 text-sm whitespace-pre-line">
                        {client.notes}
                    </p>
                )}
            </Panel>
            {enquiries.length > 0 && (
                <Panel title="Enquiries">
                    <ul className="space-y-2 text-sm">
                        {enquiries.map((e) => (
                            <li key={e.id}>
                                <Link
                                    href={leadRoutes.show(e.id).url}
                                    className="underline-offset-2 hover:underline"
                                >
                                    {e.treatment ?? 'General enquiry'}
                                </Link>
                                <span className="block text-xs text-muted-foreground">
                                    {e.source} · {e.stage} · {day(e.date)}
                                </span>
                            </li>
                        ))}
                    </ul>
                </Panel>
            )}
        </aside>
    );
}

function Empty({ children }: { children: ReactNode }) {
    return <p className="py-8 text-muted-foreground">{children}</p>;
}

function Timeline({ moments }: { moments: Moment[] }) {
    if (moments.length === 0) {
        return (
            <Empty>
                Nothing yet. Purchases, visits and enquiries show here.
            </Empty>
        );
    }

    return (
        <ol className="relative space-y-0 border-l border-border pl-6">
            {moments.map((m, i) => {
                const Icon = ICONS[m.type];

                return (
                    <li key={i} className="relative pb-6">
                        <span className="absolute top-0.5 -left-[2.05rem] grid size-7 place-items-center rounded-full border border-border bg-background text-plum">
                            <Icon className="size-3.5" aria-hidden />
                        </span>
                        <p className="text-xs text-muted-foreground">
                            {formatDate(m.date, {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                                hour: 'numeric',
                                minute: '2-digit',
                            })}
                        </p>
                        <p className="mt-0.5 text-sm font-medium">
                            {m.sale ? (
                                <Link
                                    href={pos.sales.show(m.sale).url}
                                    className="underline-offset-2 hover:underline"
                                >
                                    {m.title}
                                </Link>
                            ) : (
                                m.title
                            )}
                        </p>
                        {(m.detail || m.amount !== null) && (
                            <p className="text-sm text-muted-foreground">
                                {[
                                    m.detail,
                                    m.amount !== null && money(m.amount),
                                ]
                                    .filter(Boolean)
                                    .join(' · ')}
                            </p>
                        )}
                    </li>
                );
            })}
        </ol>
    );
}

function Treatments({ treatments, appointments }: Props) {
    return (
        <div className="space-y-8">
            <section>
                <h2 className="mb-3 flex items-center gap-2 font-display text-xl">
                    <Sparkles className="size-4 text-plum" aria-hidden />
                    Treatments undergone
                </h2>
                {treatments.length === 0 ? (
                    <Empty>No treatments yet.</Empty>
                ) : (
                    <ul className="divide-y divide-border border-y border-border">
                        {treatments.map((t, i) => (
                            <li
                                key={i}
                                className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2.5 text-sm"
                            >
                                <span className="font-medium">
                                    {t.name}
                                    {t.quantity > 1 && (
                                        <span className="text-muted-foreground">
                                            {' '}
                                            x{t.quantity}
                                        </span>
                                    )}
                                </span>
                                <span className="text-muted-foreground">
                                    {[t.source, t.branch, day(t.date)]
                                        .filter(Boolean)
                                        .join(' · ')}
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
            </section>
            <section>
                <h2 className="mb-3 font-display text-xl">Visits</h2>
                {appointments.length === 0 ? (
                    <Empty>No bookings yet.</Empty>
                ) : (
                    <ul className="divide-y divide-border border-y border-border">
                        {appointments.map((a) => (
                            <li
                                key={a.id}
                                className="grid gap-1 py-2.5 text-sm sm:grid-cols-[9rem_1fr_auto] sm:gap-4"
                            >
                                <span className="tabular-nums">
                                    {formatDate(a.date, {
                                        day: 'numeric',
                                        month: 'short',
                                        year: 'numeric',
                                    })}
                                </span>
                                <span>
                                    {a.treatment ?? 'Visit'}
                                    <span className="block text-xs text-muted-foreground">
                                        {[a.specialist, a.branch]
                                            .filter(Boolean)
                                            .join(' · ')}
                                    </span>
                                </span>
                                <span className="text-muted-foreground">
                                    {a.status}
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </div>
    );
}

function Sessions({
    client,
    sessions,
    staffOnRoll,
    branches,
    branchId,
}: Props) {
    const can = useCan();
    const [using, setUsing] = useState<number | null>(null);
    const form = useForm({
        branch_id: branchId ? String(branchId) : '',
        quantity: '1',
        employee_id: '',
        started_at: '',
        ended_at: '',
        add_ons: '',
        requests: '',
        note: '',
        voucher_kind: '',
        voucher_rate: '',
    });

    if (sessions.length === 0) {
        return (
            <Empty>
                No prepaid sessions. Packages and promotions put their sessions
                here when they are sold.
            </Empty>
        );
    }

    return (
        <ul className="space-y-3">
            {sessions.map((s) => (
                <li key={s.id} className="border border-border">
                    <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                        <div className="min-w-0">
                            <p className="font-medium">{s.name}</p>
                            <p className="text-sm text-muted-foreground">
                                {s.used} used of {s.total}
                                {s.expires_on &&
                                    ` · ${s.expired ? 'expired' : 'use by'} ${day(`${s.expires_on}T12:00:00+08:00`)}`}
                            </p>
                            <div
                                className="mt-2 h-1.5 w-48 max-w-full bg-muted"
                                aria-hidden
                            >
                                <div
                                    className="h-full bg-plum"
                                    style={{
                                        width: `${(s.used / Math.max(1, s.total)) * 100}%`,
                                    }}
                                />
                            </div>
                        </div>
                        <div className="flex items-center gap-3">
                            <span className="font-display text-2xl tabular-nums">
                                {s.remaining}
                                <span className="ml-1 font-sans text-xs text-muted-foreground">
                                    left
                                </span>
                            </span>
                            {can('pos.create') &&
                                s.remaining > 0 &&
                                !s.expired && (
                                    <Button
                                        size="sm"
                                        variant={
                                            using === s.id
                                                ? 'outline'
                                                : 'default'
                                        }
                                        onClick={() =>
                                            setUsing(
                                                using === s.id ? null : s.id,
                                            )
                                        }
                                    >
                                        {using === s.id
                                            ? 'Cancel'
                                            : 'Use a session'}
                                    </Button>
                                )}
                        </div>
                    </div>
                    {using === s.id && (
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                form.post(
                                    clientRoutes.sessions.redeem({
                                        client: client.id,
                                        session: s.id,
                                    }).url,
                                    {
                                        preserveScroll: true,
                                        onSuccess: () => {
                                            setUsing(null);
                                            form.reset('note', 'quantity');
                                        },
                                    },
                                );
                            }}
                            className="grid gap-3 border-t border-border bg-muted/30 p-4 sm:grid-cols-2 2xl:grid-cols-4"
                        >
                            <label className="grid gap-1 text-xs text-muted-foreground">
                                Branch
                                <select
                                    required
                                    className="h-9 w-full min-w-0 border border-border bg-background px-2 text-sm text-foreground"
                                    value={form.data.branch_id}
                                    onChange={(e) =>
                                        form.setData(
                                            'branch_id',
                                            e.target.value,
                                        )
                                    }
                                >
                                    <option value="">Choose</option>
                                    {branches.map((b) => (
                                        <option key={b.id} value={b.id}>
                                            {b.name}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <label className="grid gap-1 text-xs text-muted-foreground">
                                Sessions
                                <Input
                                    type="number"
                                    min={1}
                                    max={s.remaining}
                                    required
                                    value={form.data.quantity}
                                    onChange={(e) =>
                                        form.setData('quantity', e.target.value)
                                    }
                                />
                            </label>
                            <label className="grid gap-1 text-xs text-muted-foreground">
                                Attending staff (optional)
                                <select
                                    className="h-9 w-full min-w-0 border border-border bg-background px-2 text-sm text-foreground"
                                    value={form.data.employee_id}
                                    onChange={(e) =>
                                        form.setData(
                                            'employee_id',
                                            e.target.value,
                                        )
                                    }
                                >
                                    <option value="">Not recorded</option>
                                    {staffOnRoll.map((sp) => (
                                        <option key={sp.id} value={sp.id}>
                                            {sp.name}
                                            {sp.position
                                                ? `, ${sp.position}`
                                                : ''}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <label className="grid gap-1 text-xs text-muted-foreground">
                                Started (optional)
                                <Input
                                    type="time"
                                    value={form.data.started_at}
                                    onChange={(e) =>
                                        form.setData(
                                            'started_at',
                                            e.target.value,
                                        )
                                    }
                                />
                            </label>
                            <label className="grid gap-1 text-xs text-muted-foreground">
                                Ended (optional)
                                <Input
                                    type="time"
                                    value={form.data.ended_at}
                                    onChange={(e) =>
                                        form.setData('ended_at', e.target.value)
                                    }
                                />
                            </label>
                            <label className="grid gap-1 text-xs text-muted-foreground sm:col-span-2">
                                Add-ons (optional)
                                <Input
                                    maxLength={255}
                                    placeholder="Vitamin C push, numbing cream"
                                    value={form.data.add_ons}
                                    onChange={(e) =>
                                        form.setData('add_ons', e.target.value)
                                    }
                                />
                            </label>
                            <label className="grid gap-1 text-xs text-muted-foreground sm:col-span-2">
                                Special requests (optional)
                                <Input
                                    maxLength={500}
                                    placeholder="Prefers a female therapist, low music"
                                    value={form.data.requests}
                                    onChange={(e) =>
                                        form.setData('requests', e.target.value)
                                    }
                                />
                            </label>
                            <label className="grid gap-1 text-xs text-muted-foreground">
                                Note (optional)
                                <Input
                                    maxLength={255}
                                    value={form.data.note}
                                    onChange={(e) =>
                                        form.setData('note', e.target.value)
                                    }
                                />
                            </label>
                            {can('payroll.vouchers') && (
                                <div className="grid gap-2 border-t border-border pt-3 sm:col-span-2 sm:grid-cols-2 sm:items-end 2xl:col-span-4 2xl:grid-cols-[12rem_10rem_1fr]">
                                    <label className="grid gap-1 text-xs text-muted-foreground">
                                        Commission voucher (optional)
                                        <select
                                            className="h-9 w-full min-w-0 border border-border bg-background px-2 text-sm text-foreground"
                                            value={form.data.voucher_kind}
                                            onChange={(e) =>
                                                form.setData(
                                                    'voucher_kind',
                                                    e.target.value,
                                                )
                                            }
                                        >
                                            <option value="">None</option>
                                            <option value="fixed">
                                                Fixed amount
                                            </option>
                                            <option value="percent">
                                                Percent of the session
                                            </option>
                                        </select>
                                    </label>
                                    {form.data.voucher_kind && (
                                        <label className="grid gap-1 text-xs text-muted-foreground">
                                            {form.data.voucher_kind ===
                                            'percent'
                                                ? 'Percent'
                                                : 'Amount'}
                                            <Input
                                                type="number"
                                                min={0.01}
                                                step="0.01"
                                                required
                                                value={form.data.voucher_rate}
                                                onChange={(e) =>
                                                    form.setData(
                                                        'voucher_rate',
                                                        e.target.value,
                                                    )
                                                }
                                            />
                                        </label>
                                    )}
                                    <p className="text-xs text-muted-foreground">
                                        Paid to the attending staff with the
                                        next pay run.
                                    </p>
                                </div>
                            )}
                            <div className="flex flex-wrap items-center gap-3 sm:col-span-2 2xl:col-span-4">
                                <Button
                                    type="submit"
                                    disabled={form.processing}
                                >
                                    Use {form.data.quantity || 1}{' '}
                                    {Number(form.data.quantity) > 1
                                        ? 'sessions'
                                        : 'session'}
                                </Button>
                                <p className="text-xs text-muted-foreground">
                                    The treatment&rsquo;s recipe comes off this
                                    branch&rsquo;s shelf.
                                </p>
                                <InputError
                                    message={
                                        (form.errors as Record<string, string>)
                                            .session ??
                                        form.errors.quantity ??
                                        form.errors.branch_id ??
                                        (form.errors as Record<string, string>)
                                            .employee_id ??
                                        (form.errors as Record<string, string>)
                                            .ended_at ??
                                        (form.errors as Record<string, string>)
                                            .voucher_rate
                                    }
                                />
                            </div>
                        </form>
                    )}
                    {s.history.length > 0 && (
                        <ul className="divide-y divide-border border-t border-border px-4 text-sm">
                            {s.history.map((h, i) => (
                                <li
                                    key={i}
                                    className="flex flex-wrap justify-between gap-2 py-2"
                                >
                                    <span>
                                        {formatDate(h.date, {
                                            day: 'numeric',
                                            month: 'short',
                                            year: 'numeric',
                                        })}
                                        {h.quantity > 1 &&
                                            ` · ${h.quantity} sessions`}
                                    </span>
                                    <span className="text-muted-foreground">
                                        {[
                                            h.time,
                                            h.branch,
                                            h.by,
                                            h.add_ons &&
                                                `add-ons: ${h.add_ons}`,
                                            h.requests &&
                                                `requests: ${h.requests}`,
                                            h.note,
                                        ]
                                            .filter(Boolean)
                                            .join(' · ')}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                </li>
            ))}
        </ul>
    );
}

function Payments({ sales, payments, statuses, stats, plans }: Props) {
    if (stats.paid === null) {
        return <Empty>Purchases and payments are for till users.</Empty>;
    }

    return (
        <div className="space-y-8">
            {plans.length > 0 && (
                <section>
                    <h2 className="mb-3 font-display text-xl">Payment plans</h2>
                    <ul className="space-y-3">
                        {plans.map((p) => (
                            <li key={p.id} className="border border-border p-4">
                                <div className="flex flex-wrap items-baseline justify-between gap-2">
                                    <Link
                                        href={pos.sales.show(p.sale_id).url}
                                        className="font-medium underline-offset-2 hover:underline"
                                    >
                                        {p.type} on {p.reference}
                                    </Link>
                                    <span
                                        className={cn(
                                            'text-sm tabular-nums',
                                            p.balance > 0 && 'text-rose-ink',
                                        )}
                                    >
                                        {p.balance > 0
                                            ? `${money(p.balance)} owed`
                                            : 'Paid off'}
                                    </span>
                                </div>
                                <ol className="mt-3 grid gap-1 text-sm sm:grid-cols-2">
                                    {p.schedule.map((i) => (
                                        <li
                                            key={i.sequence}
                                            className="flex justify-between gap-3"
                                        >
                                            <span>
                                                {day(
                                                    `${i.due_on}T12:00:00+08:00`,
                                                )}
                                                <span
                                                    className={cn(
                                                        'ml-2 text-xs',
                                                        i.state === 'overdue'
                                                            ? 'text-destructive'
                                                            : 'text-muted-foreground',
                                                    )}
                                                >
                                                    {i.state}
                                                </span>
                                            </span>
                                            <span className="tabular-nums">
                                                {money(i.amount)}
                                            </span>
                                        </li>
                                    ))}
                                </ol>
                            </li>
                        ))}
                    </ul>
                </section>
            )}
            <section>
                <h2 className="mb-3 font-display text-xl">Purchases</h2>
                {sales.length === 0 ? (
                    <Empty>No purchases yet.</Empty>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[40rem] text-sm">
                            <thead>
                                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                                    <th className="py-2 pr-3 font-normal">
                                        Date
                                    </th>
                                    <th className="py-2 pr-3 font-normal">
                                        Items
                                    </th>
                                    <th className="py-2 pr-3 text-right font-normal">
                                        Total
                                    </th>
                                    <th className="py-2 pr-3 text-right font-normal">
                                        Paid
                                    </th>
                                    <th className="py-2 pr-3 text-right font-normal">
                                        Balance
                                    </th>
                                    <th className="py-2 font-normal">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {sales.map((s) => (
                                    <tr key={s.id}>
                                        <td className="py-2 pr-3 whitespace-nowrap">
                                            <Link
                                                href={pos.sales.show(s.id).url}
                                                className="underline-offset-2 hover:underline"
                                            >
                                                {day(s.date)}
                                            </Link>
                                            <span className="block text-xs text-muted-foreground">
                                                {s.reference}
                                            </span>
                                        </td>
                                        <td className="py-2 pr-3">{s.items}</td>
                                        <td className="py-2 pr-3 text-right tabular-nums">
                                            {money(s.total)}
                                        </td>
                                        <td className="py-2 pr-3 text-right tabular-nums">
                                            {money(s.paid)}
                                        </td>
                                        <td
                                            className={cn(
                                                'py-2 pr-3 text-right tabular-nums',
                                                s.balance > 0 &&
                                                    'font-medium text-rose-ink',
                                            )}
                                        >
                                            {s.balance > 0
                                                ? money(s.balance)
                                                : 'None'}
                                        </td>
                                        <td className="py-2">
                                            {statuses[s.status] ?? s.status}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
            <section>
                <h2 className="mb-3 font-display text-xl">Payments</h2>
                {payments.length === 0 ? (
                    <Empty>No payments yet.</Empty>
                ) : (
                    <ul className="divide-y divide-border border-y border-border">
                        {payments.map((p) => (
                            <li
                                key={p.id}
                                className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2.5 text-sm"
                            >
                                <span>
                                    {day(p.date)} · {p.method}
                                    {p.type === 'refund' && ' refund'}
                                    <span className="block text-xs text-muted-foreground">
                                        {[
                                            p.reference,
                                            p.by && `taken by ${p.by}`,
                                        ]
                                            .filter(Boolean)
                                            .join(' · ')}
                                    </span>
                                </span>
                                <span
                                    className={cn(
                                        'tabular-nums',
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

function Points({ client, points }: Props) {
    const can = useCan();
    const form = useForm({ points: '', reason: '' });

    return (
        <div className="space-y-6">
            <p className="text-sm text-muted-foreground">
                Points are earned on what is paid and taken back on refunds.{' '}
                <span className="font-medium text-foreground">
                    Balance: {client.points.toLocaleString()} points.
                </span>
            </p>
            {can('clients.points') && (
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.post(clientRoutes.points(client.id).url, {
                            preserveScroll: true,
                            onSuccess: () => form.reset(),
                        });
                    }}
                    className="flex flex-wrap items-end gap-3 border border-border p-3"
                >
                    <div className="grid gap-1">
                        <Label htmlFor="pts">Points (minus to take away)</Label>
                        <Input
                            id="pts"
                            type="number"
                            step={1}
                            required
                            className="w-40"
                            value={form.data.points}
                            onChange={(e) =>
                                form.setData('points', e.target.value)
                            }
                        />
                        <InputError message={form.errors.points} />
                    </div>
                    <div className="grid min-w-48 flex-1 gap-1">
                        <Label htmlFor="pts-reason">Reason</Label>
                        <Input
                            id="pts-reason"
                            required
                            maxLength={160}
                            value={form.data.reason}
                            onChange={(e) =>
                                form.setData('reason', e.target.value)
                            }
                        />
                        <InputError message={form.errors.reason} />
                    </div>
                    <Button type="submit" disabled={form.processing}>
                        Save
                    </Button>
                </form>
            )}
            {points.length === 0 ? (
                <Empty>No points yet.</Empty>
            ) : (
                <ul className="divide-y divide-border border-y border-border">
                    {points.map((p) => (
                        <li
                            key={p.id}
                            className="flex items-baseline justify-between gap-4 py-2.5 text-sm"
                        >
                            <span>
                                {p.reason}
                                <span className="block text-xs text-muted-foreground">
                                    {[day(p.date), p.by]
                                        .filter(Boolean)
                                        .join(' · ')}
                                </span>
                            </span>
                            <span
                                className={cn(
                                    'tabular-nums',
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

function About({ client, branches }: Props) {
    const can = useCan();
    const form = useForm({
        first_name: client.first_name,
        last_name: client.last_name ?? '',
        phone: client.phone ?? '',
        email: client.email ?? '',
        birthdate: client.birthdate ?? '',
        gender: client.gender ?? '',
        address: client.address ?? '',
        notes: client.notes ?? '',
        branch_id: client.branch_id ? String(client.branch_id) : '',
        is_vip: client.is_vip,
        marketing_consent: client.marketing_consent,
    });
    const portal = useForm({ enabled: !client.portal, password: '' });
    const field = 'h-9 w-full border border-border bg-background px-2 text-sm';
    const editable = can('clients.edit');

    return (
        <div className="space-y-8">
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    form.patch(clientRoutes.update(client.id).url, {
                        preserveScroll: true,
                    });
                }}
                className="grid gap-4 sm:grid-cols-2"
            >
                <fieldset disabled={!editable} className="contents">
                    {(
                        [
                            ['first_name', 'First name', 'text'],
                            ['last_name', 'Last name', 'text'],
                            ['phone', 'Mobile', 'tel'],
                            ['email', 'Email', 'email'],
                            ['birthdate', 'Birthday', 'date'],
                            ['address', 'Address', 'text'],
                        ] as const
                    ).map(([key, label, type]) => (
                        <div key={key} className="grid gap-1">
                            <Label htmlFor={`c-${key}`}>{label}</Label>
                            <Input
                                id={`c-${key}`}
                                type={type}
                                required={key === 'first_name'}
                                value={form.data[key]}
                                onChange={(e) =>
                                    form.setData(key, e.target.value)
                                }
                            />
                            <InputError message={form.errors[key]} />
                        </div>
                    ))}
                    <div className="grid gap-1">
                        <Label htmlFor="c-gender">Gender</Label>
                        <select
                            id="c-gender"
                            className={field}
                            value={form.data.gender}
                            onChange={(e) =>
                                form.setData('gender', e.target.value)
                            }
                        >
                            <option value="">Not given</option>
                            <option value="female">Female</option>
                            <option value="male">Male</option>
                            <option value="other">Other</option>
                        </select>
                    </div>
                    <div className="grid gap-1">
                        <Label htmlFor="c-branch">Home branch</Label>
                        <select
                            id="c-branch"
                            className={field}
                            value={form.data.branch_id}
                            onChange={(e) =>
                                form.setData('branch_id', e.target.value)
                            }
                        >
                            <option value="">None</option>
                            {branches.map((b) => (
                                <option key={b.id} value={b.id}>
                                    {b.name}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div className="grid gap-1 sm:col-span-2">
                        <Label htmlFor="c-notes">Notes for the team</Label>
                        <Textarea
                            id="c-notes"
                            rows={3}
                            value={form.data.notes}
                            onChange={(e) =>
                                form.setData('notes', e.target.value)
                            }
                        />
                        <p className="text-xs text-muted-foreground">
                            Preferences and reminders. Clinical notes belong in
                            the medical record, not here.
                        </p>
                    </div>
                    <label className="flex items-center gap-2 text-sm">
                        <input
                            type="checkbox"
                            checked={form.data.is_vip}
                            onChange={(e) =>
                                form.setData('is_vip', e.target.checked)
                            }
                        />
                        VIP client
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                        <input
                            type="checkbox"
                            checked={form.data.marketing_consent}
                            onChange={(e) =>
                                form.setData(
                                    'marketing_consent',
                                    e.target.checked,
                                )
                            }
                        />
                        Agreed to receive offers
                    </label>
                    {editable && (
                        <div className="flex flex-wrap gap-2 sm:col-span-2">
                            <Button type="submit" disabled={form.processing}>
                                Save profile
                            </Button>
                            {client.masked && (
                                <p className="self-center text-xs text-muted-foreground">
                                    The masked mobile and email are kept as
                                    saved unless you type new ones.
                                </p>
                            )}
                        </div>
                    )}
                </fieldset>
            </form>

            {can('clients.portal') && (
                <section className="space-y-3 border border-border p-4">
                    <h2 className="flex items-center gap-2 font-medium">
                        <KeyRound className="size-4 text-plum" aria-hidden />
                        Client portal
                    </h2>
                    <p className="text-sm text-muted-foreground">
                        {client.portal
                            ? 'The client signs in with their email or mobile to see their visits, sessions, payments and points.'
                            : 'Switch it on to let the client sign in with their email or mobile and a password. Leave the password blank to make one up; it is shown once.'}
                    </p>
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            portal.post(clientRoutes.portal(client.id).url, {
                                preserveScroll: true,
                            });
                        }}
                        className="flex flex-wrap items-end gap-3"
                    >
                        {!client.portal && (
                            <div className="grid gap-1">
                                <Label htmlFor="portal-pw">
                                    First password (optional)
                                </Label>
                                <Input
                                    id="portal-pw"
                                    type="text"
                                    autoComplete="off"
                                    minLength={8}
                                    value={portal.data.password}
                                    onChange={(e) =>
                                        portal.setData(
                                            'password',
                                            e.target.value,
                                        )
                                    }
                                />
                            </div>
                        )}
                        <Button
                            type="submit"
                            variant={client.portal ? 'outline' : 'default'}
                            disabled={portal.processing}
                        >
                            {client.portal ? 'Switch off' : 'Switch on'}
                        </Button>
                        {client.portal && (
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={() =>
                                    router.post(
                                        clientRoutes.portal(client.id).url,
                                        { enabled: true, password: '' },
                                        { preserveScroll: true },
                                    )
                                }
                            >
                                Reset password
                            </Button>
                        )}
                    </form>
                    <InputError message={portal.errors.password} />
                </section>
            )}

            {can('clients.delete') && (
                <section className="border-t border-border pt-6">
                    <Button
                        variant="ghost"
                        className="text-rose-ink"
                        onClick={() => {
                            if (
                                confirm(
                                    `Delete ${client.name}? Their sales stay, without the link to this profile.`,
                                )
                            ) {
                                router.delete(
                                    clientRoutes.destroy(client.id).url,
                                );
                            }
                        }}
                    >
                        Delete client
                    </Button>
                </section>
            )}
        </div>
    );
}

ClientShow.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Clients', href: clientRoutes.index() },
    ],
};
