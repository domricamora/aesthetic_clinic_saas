import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { ArrowRight, ArrowUpRight, Check, Phone, Plus } from 'lucide-react';
import type { CSSProperties, FormEvent } from 'react';
import { useEffect, useMemo, useState } from 'react';
import Film from '@/components/site/film';
import {
    formatDuration,
    formatTreatmentPrice,
    hoursSummary,
    isOpenNow,
    manilaNow,
    openingLabel,
    openWindow,
    splitTime,
    toIsoDate,
    upcomingDays,
    useCardDraft,
    useReveal,
} from '@/lib/site';
import { cn } from '@/lib/utils';
import { about, book, contact, promotions } from '@/routes';
import bookRoutes from '@/routes/book';
import leads from '@/routes/leads';
import treatmentRoutes from '@/routes/treatments';
import type {
    Branch,
    Category,
    Faq,
    Specialist,
    Testimonial,
    Treatment,
} from '@/types/site';

type Offer = {
    id: number;
    title: string;
    slug: string;
    summary: string;
    badge: string | null;
};

type Props = {
    categories: Category[];
    featured: Treatment[];
    bookable: Treatment[];
    branches: Branch[];
    testimonials?: Testimonial[];
    specialists?: Specialist[];
    faqs?: Faq[];
    offers?: Offer[];
};

const stagger = (i: number) => ({ '--i': i }) as CSSProperties;

const priceOf = (t: Treatment) =>
    formatTreatmentPrice(t.promo_price ?? t.price);

/** "Today", "Tomorrow" or "Tue 30 Dec", in Manila time. */
function dayLabel(iso: string): string {
    const [today, tomorrow] = upcomingDays(2).map(toIsoDate);

    if (iso === today) {
        return 'Today';
    }

    if (iso === tomorrow) {
        return 'Tomorrow';
    }

    return new Date(`${iso}T00:00:00`).toLocaleDateString('en-PH', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
    });
}

type Opening = { date: string; time: string };

/**
 * The next three open times for a treatment at a branch, read day by day
 * from the same endpoint the booking page uses. Null while loading.
 */
function useNextTimes(
    treatmentId: number | undefined,
    branch: Branch | undefined,
): Opening[] | null {
    const [times, setTimes] = useState<Opening[] | null>(null);

    useEffect(() => {
        if (!treatmentId || !branch) {
            return;
        }

        const controller = new AbortController();
        setTimes(null);

        (async () => {
            const found: Opening[] = [];

            for (const day of upcomingDays(10)) {
                if (found.length >= 3) {
                    break;
                }

                if (!openWindow(branch, day)) {
                    continue;
                }

                const date = toIsoDate(day);
                const response = await fetch(
                    bookRoutes.slots({
                        query: {
                            treatment_id: treatmentId,
                            branch_id: branch.id,
                            date,
                        },
                    }).url,
                    {
                        headers: { Accept: 'application/json' },
                        signal: controller.signal,
                    },
                );
                const data = (
                    response.ok ? await response.json() : { slots: [] }
                ) as { slots: string[] };

                data.slots
                    .slice(0, 3 - found.length)
                    .forEach((time) => found.push({ date, time }));
            }

            setTimes(found);
        })().catch(() => {
            if (!controller.signal.aborted) {
                setTimes([]);
            }
        });

        return () => controller.abort();
    }, [treatmentId, branch]);

    return times;
}

export default function Home({
    categories,
    featured,
    bookable,
    branches,
    testimonials = [],
    specialists = [],
    faqs = [],
    offers = [],
}: Props) {
    const { clinic, mediaUrl } = usePage().props;
    const media = (file: string) => `${mediaUrl}/site/${file}`;
    useReveal();

    const openBranches = branches.filter(
        (b) => b.online_booking !== false && !openingLabel(b),
    );

    return (
        <>
            <Head title="Skin, laser and body treatments in Makati, BGC and Cebu">
                <meta
                    name="description"
                    content={`${clinic.name}: doctor-led facials, laser, injectables and body treatments. See the menu and prices, then book a consultation online.`}
                />
            </Head>

            <MenuHero
                featured={featured.length ? featured : bookable}
                bookable={bookable}
                branches={openBranches}
            />
            <Courses categories={categories} bookable={bookable} />
            <Interlude />
            {specialists.length > 0 && (
                <Practitioners specialists={specialists} />
            )}
            <Houses branches={branches} media={media} />
            {offers.length > 0 && <Specials offers={offers} />}
            {testimonials.length > 0 && (
                <GuestBook testimonials={testimonials} />
            )}
            {faqs.length > 0 && <Questions faqs={faqs} />}
            <Closing bookable={bookable} />
        </>
    );
}

/* -------------------------------------------------------------------------
 * First viewport: the menu card on the hunter table, the film beside it.
 * ---------------------------------------------------------------------- */

function MenuHero({
    featured,
    bookable,
    branches,
}: {
    featured: Treatment[];
    bookable: Treatment[];
    branches: Branch[];
}) {
    const { clinic } = usePage().props;
    const [draft, setDraft] = useCardDraft();
    const signature = featured.slice(0, 3);

    const treatment =
        bookable.find((t) => t.id === draft.treatment) ?? signature[0];
    const branch = branches.find((b) => b.id === draft.branch) ?? branches[0];
    const times = useNextTimes(treatment?.id, branch);
    const [ticked, setTicked] = useState<number | null>(null);

    const order = (t: Treatment) => {
        setDraft({ treatment: t.id, date: undefined });
        setTicked(t.id);
    };

    const visit = (slot?: Opening) =>
        router.visit(
            book({
                query: {
                    treatment: treatment?.id,
                    branch: branch?.id,
                    ...slot,
                },
            }).url,
        );

    return (
        <section className="relative overflow-hidden bg-hunter">
            <div className="gutter grid gap-0 pt-4 pb-10 sm:pt-8 sm:pb-14 lg:grid-cols-12 lg:py-6">
                {/* The film plate: above the card on phones, tipped in behind it on desktop. */}
                <div className="plate h-[42svh] min-h-64 lg:col-span-6 lg:col-start-7 lg:row-start-1 lg:h-auto lg:min-h-[calc(100svh-4.5rem-3rem)]">
                    <Film name="hero" />
                </div>

                <div className="linen-stock menu-land relative z-10 mx-3 -mt-16 px-5 py-7 text-ink sm:mx-8 sm:px-10 sm:py-10 lg:col-span-7 lg:col-start-1 lg:row-start-1 lg:mx-0 lg:my-6 lg:mt-6 lg:px-14 lg:py-9">
                    <div className="hidden items-baseline justify-between gap-4 border-b border-sand pb-4 sm:flex">
                        <p className="font-brand text-xl text-hunter">
                            {clinic.name}
                        </p>
                        <p className="menu-heading text-sage-ink">
                            {branches.map((b) => b.name).join(' · ')}
                        </p>
                    </div>

                    <h1 className="max-w-[14ch] font-display text-[clamp(2.6rem,5.2vw,4.6rem)] leading-[0.98] text-hunter sm:mt-7">
                        {clinic.tagline}
                    </h1>
                    <p className="mt-4 max-w-[54ch] text-[15px] leading-relaxed text-sage-ink">
                        Doctor-led skin, laser and body care in quiet private
                        rooms. Order from the menu below and we will hold the
                        next open times for you.
                    </p>

                    <h2 className="menu-heading mt-7 text-sage-ink sm:mt-8">
                        Signature menu
                    </h2>
                    <ul className="mt-3 divide-y divide-sand/70 border-y border-sand/70">
                        {signature.map((t, i) => {
                            const chosen = t.id === treatment?.id;

                            return (
                                <li key={t.id}>
                                    <button
                                        type="button"
                                        onClick={() => order(t)}
                                        aria-pressed={chosen}
                                        className="group flex w-full items-start gap-4 py-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hunter"
                                    >
                                        <span
                                            aria-hidden="true"
                                            className={cn(
                                                'mt-1.5 grid size-5 shrink-0 place-items-center border transition-colors duration-150 ease-out',
                                                chosen
                                                    ? 'border-hunter bg-hunter text-eggshell'
                                                    : 'border-sand-deep group-hover:border-hunter',
                                            )}
                                        >
                                            {chosen && (
                                                <Check
                                                    key={
                                                        ticked === t.id
                                                            ? 'tick'
                                                            : 'rest'
                                                    }
                                                    className="menu-tick size-3.5"
                                                    strokeWidth={2.25}
                                                />
                                            )}
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="flex items-baseline gap-3">
                                                <span className="font-display text-xl leading-tight text-hunter sm:text-[1.4rem]">
                                                    {t.name}
                                                </span>
                                                <span
                                                    className="leader"
                                                    style={stagger(i)}
                                                />
                                                <span className="shrink-0 text-sm font-medium text-hunter tabular-nums">
                                                    {priceOf(t)}
                                                </span>
                                            </span>
                                            <span className="mt-1 flex gap-3 text-[13px] text-sage-ink">
                                                <span className="line-clamp-1 flex-1">
                                                    {t.summary}
                                                </span>
                                                <span className="shrink-0 tabular-nums">
                                                    {formatDuration(
                                                        t.duration_minutes,
                                                    )}
                                                </span>
                                            </span>
                                        </span>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>

                    {treatment && branch ? (
                        <BookingLine
                            treatment={treatment}
                            branch={branch}
                            branches={branches}
                            times={times}
                            onBranch={(id) =>
                                setDraft({ branch: id, date: undefined })
                            }
                            onTime={visit}
                            onBook={() => visit()}
                        />
                    ) : (
                        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
                            <p className="text-sm text-sage-ink">
                                Online booking is resting for now. Call us and
                                the desk will find you a time.
                            </p>
                            <a
                                href={`tel:${clinic.contact.phone.replace(/\s/g, '')}`}
                                className="btn btn-solid"
                            >
                                <Phone className="size-4" strokeWidth={1.75} />
                                {clinic.contact.phone}
                            </a>
                        </div>
                    )}
                </div>
            </div>
        </section>
    );
}

function BookingLine({
    treatment,
    branch,
    branches,
    times,
    onBranch,
    onTime,
    onBook,
}: {
    treatment: Treatment;
    branch: Branch;
    branches: Branch[];
    times: Opening[] | null;
    onBranch: (id: number) => void;
    onTime: (slot: Opening) => void;
    onBook: () => void;
}) {
    return (
        <div className="mt-5" aria-live="polite" data-book-line>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
                <p className="text-sm text-sage-ink">
                    Next open for{' '}
                    <span className="font-medium text-hunter">
                        {treatment.name}
                    </span>
                </p>
                {branches.length > 1 && (
                    <div
                        role="group"
                        aria-label="Branch"
                        className="flex flex-wrap gap-x-4 gap-y-1"
                    >
                        {branches.map((b) => (
                            <button
                                key={b.id}
                                type="button"
                                onClick={() => onBranch(b.id)}
                                aria-pressed={b.id === branch.id}
                                className={cn(
                                    'menu-link',
                                    b.id === branch.id && 'is-active',
                                )}
                            >
                                {b.name}
                            </button>
                        ))}
                    </div>
                )}
            </div>

            <div className="mt-3 flex flex-wrap items-stretch gap-2">
                {times === null &&
                    [0, 1, 2].map((i) => (
                        <span
                            key={i}
                            aria-hidden="true"
                            className="skeleton h-12 w-[7.5rem]"
                        />
                    ))}
                {times?.length === 0 && (
                    <p className="flex min-h-12 items-center text-sm text-sage-ink">
                        No open times online this week. Book and the desk will
                        offer the nearest one.
                    </p>
                )}
                {times?.map((slot) => {
                    const [clock, meridiem] = splitTime(slot.time);

                    return (
                        <button
                            key={`${slot.date}-${slot.time}`}
                            type="button"
                            onClick={() => onTime(slot)}
                            className="press flex h-12 flex-col justify-center border border-sand-deep/70 bg-eggshell/70 px-3.5 text-left transition-colors duration-150 ease-out hover:border-hunter hover:bg-eggshell"
                        >
                            <span className="text-[11px] leading-none text-sage-ink">
                                {dayLabel(slot.date)}
                            </span>
                            <span className="mt-1 text-sm leading-none font-medium text-hunter tabular-nums">
                                {clock}{' '}
                                <span className="text-[11px]">{meridiem}</span>
                            </span>
                        </button>
                    );
                })}
                <button
                    type="button"
                    onClick={onBook}
                    className="btn btn-solid h-12 w-full sm:ml-auto sm:w-auto"
                >
                    Book
                    <ArrowRight className="size-4" strokeWidth={1.75} />
                </button>
            </div>
        </div>
    );
}

/* -------------------------------------------------------------------------
 * The full menu, course by course, with a plate that follows the reader.
 * ---------------------------------------------------------------------- */

function Courses({
    categories,
    bookable,
}: {
    categories: Category[];
    bookable: Treatment[];
}) {
    const courses = useMemo(
        () =>
            categories
                .map((c) => ({
                    ...c,
                    lines: bookable.filter(
                        (t) => t.treatment_category_id === c.id,
                    ),
                }))
                .filter((c) => c.lines.length > 0),
        [categories, bookable],
    );
    const [active, setActive] = useState<number | undefined>(undefined);
    const shown = courses.find((c) => c.id === active) ?? courses[0];

    if (courses.length === 0) {
        return null;
    }

    return (
        <section className="eggshell-stock">
            <div className="gutter grid gap-12 py-20 sm:py-28 lg:grid-cols-12">
                <div className="lg:col-span-7">
                    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hunter pb-5">
                        <h2
                            data-reveal
                            className="font-display text-[clamp(2.2rem,4.4vw,3.6rem)] leading-none text-hunter"
                        >
                            The menu
                        </h2>
                        <Link
                            href={treatmentRoutes.index().url}
                            className="menu-link inline-flex items-center gap-1.5"
                        >
                            Every treatment and price
                            <ArrowUpRight
                                className="size-3.5"
                                strokeWidth={1.75}
                            />
                        </Link>
                    </div>

                    {courses[0]?.image && (
                        <div className="plate mt-6 aspect-[16/10] lg:hidden">
                            <img src={courses[0].image} alt="" loading="lazy" />
                        </div>
                    )}

                    <div className="mt-4 grid gap-x-12 sm:grid-cols-2">
                        {courses.map((course) => (
                            <div
                                key={course.id}
                                onMouseEnter={() => setActive(course.id)}
                                onFocus={() => setActive(course.id)}
                                className="py-7"
                            >
                                <h3 className="menu-heading text-sage-ink">
                                    {course.name}
                                </h3>
                                <ul className="mt-3 space-y-2.5 max-lg:[&>li:nth-child(n+3)]:hidden">
                                    {course.lines.slice(0, 4).map((t) => (
                                        <li key={t.id}>
                                            <Link
                                                href={
                                                    treatmentRoutes.show(t.slug)
                                                        .url
                                                }
                                                className="group flex items-baseline gap-3 py-0.5"
                                            >
                                                <span className="font-display text-lg leading-snug text-hunter decoration-sand-deep underline-offset-4 group-hover:underline">
                                                    {t.name}
                                                </span>
                                                <span className="leader" />
                                                <span className="shrink-0 text-sm text-hunter tabular-nums">
                                                    {priceOf(t)}
                                                </span>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                                {course.lines.length > 2 && (
                                    <Link
                                        href={`${treatmentRoutes.index().url}#${course.slug}`}
                                        className={cn(
                                            'menu-link mt-3 inline-block text-sage-ink',
                                            course.lines.length <= 4 &&
                                                'lg:hidden',
                                        )}
                                    >
                                        See all {course.lines.length}
                                    </Link>
                                )}
                            </div>
                        ))}
                    </div>
                </div>

                <div className="hidden lg:col-span-4 lg:col-start-9 lg:block">
                    <div className="sticky top-28">
                        <div className="plate aspect-[4/5]">
                            {courses.map((course) =>
                                course.image ? (
                                    <img
                                        key={course.id}
                                        src={course.image}
                                        alt=""
                                        loading="lazy"
                                        className={cn(
                                            'absolute inset-0 transition-opacity duration-200 ease-out',
                                            course.id === shown?.id
                                                ? 'opacity-100'
                                                : 'opacity-0',
                                        )}
                                    />
                                ) : null,
                            )}
                        </div>
                        {shown?.description && (
                            <p className="mt-4 max-w-[40ch] text-sm leading-relaxed text-sage-ink">
                                {shown.description}
                            </p>
                        )}
                    </div>
                </div>
            </div>
        </section>
    );
}

/* -------------------------------------------------------------------------
 * How a first visit runs, over the ritual film.
 * ---------------------------------------------------------------------- */

const VISIT = [
    {
        title: 'Consultation',
        body: 'A doctor looks at your skin, asks about your history and what bothers you, and tells you plainly what is worth doing.',
    },
    {
        title: 'A written plan',
        body: 'Treatments, number of sessions, spacing and price on one page. You never have to start on the same day.',
    },
    {
        title: 'Treatment and aftercare',
        body: 'Sessions in a private room, aftercare notes to take home, and a check-in from the clinic afterwards.',
    },
];

function Interlude() {
    return (
        <section className="relative isolate bg-hunter-deep">
            <div className="absolute inset-0 -z-10 overflow-hidden">
                <Film name="ritual" className="opacity-70" />
            </div>
            <div className="gutter flex min-h-[80svh] items-end py-10 sm:py-16">
                <div className="linen-stock w-full max-w-3xl px-6 py-8 text-ink sm:px-10 sm:py-10">
                    <h2
                        data-reveal
                        className="font-display text-[clamp(2rem,3.6vw,3rem)] leading-none text-hunter"
                    >
                        Your first visit
                    </h2>
                    <ol className="mt-8 grid gap-6 sm:grid-cols-3 sm:gap-8">
                        {VISIT.map((step, i) => (
                            <li
                                key={step.title}
                                className="border-t border-sand-deep pt-4"
                            >
                                <p className="flex items-baseline gap-2 text-hunter">
                                    <span className="text-xs text-sage-ink tabular-nums">
                                        {i + 1}.
                                    </span>
                                    <span className="font-display text-lg">
                                        {step.title}
                                    </span>
                                </p>
                                <p className="mt-2 text-sm leading-relaxed text-sage-ink">
                                    {step.body}
                                </p>
                            </li>
                        ))}
                    </ol>
                    <Link
                        href={book().url}
                        className="btn btn-solid mt-8 w-full sm:w-auto"
                    >
                        Book a consultation
                        <ArrowRight className="size-4" strokeWidth={1.75} />
                    </Link>
                </div>
            </div>
        </section>
    );
}

/* -------------------------------------------------------------------------
 * The people who treat you.
 * ---------------------------------------------------------------------- */

function Practitioners({ specialists }: { specialists: Specialist[] }) {
    // Faces only; everyone else is counted in the last tile and listed on About.
    const pictured = specialists.filter((s) => s.photo).slice(0, 3);
    const others = specialists.length - pictured.length;

    if (pictured.length === 0) {
        return null;
    }

    return (
        <section className="bg-eggshell">
            <div className="gutter py-20 sm:py-28">
                <h2
                    data-reveal
                    className="border-b border-hunter pb-5 font-display text-[clamp(2.2rem,4.4vw,3.6rem)] leading-none text-hunter"
                >
                    Who looks after you
                </h2>

                <ul className="-mx-4 mt-10 flex snap-x snap-mandatory scroll-px-4 gap-5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-x-6 sm:gap-y-10 sm:overflow-visible sm:px-0 lg:grid-cols-4">
                    {pictured.map((person) => (
                        <li
                            key={person.id}
                            className="w-[70vw] max-w-72 shrink-0 snap-start sm:w-auto sm:max-w-none"
                        >
                            <div className="plate aspect-[4/5]">
                                <img
                                    src={person.photo ?? ''}
                                    alt={`Portrait of ${person.name}`}
                                    loading="lazy"
                                    className="object-[center_20%]"
                                />
                            </div>
                            <p className="mt-4 font-display text-xl text-hunter">
                                {person.name}
                            </p>
                            <p className="mt-1 text-sm text-sage-ink">
                                {person.title}
                                {person.branches?.length
                                    ? `, ${person.branches.join(' and ')}`
                                    : ''}
                            </p>
                        </li>
                    ))}
                    <li className="w-[70vw] max-w-72 shrink-0 snap-start sm:w-auto sm:max-w-none">
                        <Link
                            href={about().url}
                            className="group flex aspect-[4/5] flex-col justify-end bg-linen p-6 transition-colors duration-150 ease-out hover:bg-sand/60"
                        >
                            {others > 0 && (
                                <span className="font-display text-6xl leading-none text-hunter tabular-nums">
                                    +{others}
                                </span>
                            )}
                            <span className="mt-3 max-w-[22ch] text-sm leading-relaxed text-sage-ink">
                                Nurses, aestheticians and therapists across the
                                branches.
                            </span>
                            <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-hunter">
                                Meet the whole team
                                <ArrowRight
                                    className="size-3.5 transition-transform duration-150 ease-out group-hover:translate-x-0.5"
                                    strokeWidth={1.75}
                                />
                            </span>
                        </Link>
                    </li>
                </ul>
            </div>
        </section>
    );
}

/* -------------------------------------------------------------------------
 * The branches, each with its live open state.
 * ---------------------------------------------------------------------- */

function OpenState({ branch }: { branch: Branch }) {
    const [now, setNow] = useState<{ open: boolean; until?: string } | null>(
        null,
    );
    const opening = openingLabel(branch);

    // Read the clock after mount so server and client agree on first paint.
    useEffect(() => {
        const closes = branch.hours?.[manilaNow().getDay()]?.[1];
        setNow({
            open: isOpenNow(branch),
            until: closes ? splitTime(closes).join(' ') : undefined,
        });
    }, [branch]);

    if (opening) {
        return <span className="text-sm text-sage-ink">{opening}</span>;
    }

    if (!now) {
        return <span className="skeleton inline-block h-4 w-28" />;
    }

    return (
        <span className="inline-flex items-center gap-2 text-sm text-hunter">
            <span
                aria-hidden="true"
                className={cn(
                    'size-1.5 rounded-full',
                    now.open ? 'bg-sage' : 'bg-sand-deep',
                )}
            />
            {now.open ? `Open now, until ${now.until}` : 'Closed now'}
        </span>
    );
}

function Houses({
    branches,
    media,
}: {
    branches: Branch[];
    media: (file: string) => string;
}) {
    if (branches.length === 0) {
        return null;
    }

    return (
        <section className="bg-linen">
            <div className="gutter py-20 sm:py-28">
                <h2
                    data-reveal
                    className="border-b border-hunter pb-5 font-display text-[clamp(2.2rem,4.4vw,3.6rem)] leading-none text-hunter"
                >
                    Where to find us
                </h2>
                <ul className="divide-y divide-sand-deep/50">
                    {branches.map((branch) => {
                        const bookable =
                            branch.online_booking !== false &&
                            !openingLabel(branch);

                        return (
                            <li
                                key={branch.id}
                                className="grid gap-5 py-7 sm:grid-cols-[9rem_1fr] lg:grid-cols-[11rem_1.2fr_1fr_auto] lg:items-center lg:gap-10"
                            >
                                <div className="plate aspect-[4/3] w-36 sm:w-full">
                                    <img
                                        src={
                                            branch.image ??
                                            media(`branch-${branch.slug}.jpg`)
                                        }
                                        alt=""
                                        loading="lazy"
                                    />
                                </div>
                                <div>
                                    <h3 className="font-display text-2xl text-hunter">
                                        {branch.name}
                                    </h3>
                                    <p className="mt-1 max-w-[40ch] text-sm leading-relaxed text-sage-ink">
                                        {[branch.address, branch.city]
                                            .filter(Boolean)
                                            .join(', ')}
                                    </p>
                                    <div className="mt-3">
                                        <OpenState branch={branch} />
                                    </div>
                                </div>
                                <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-1 text-sm sm:col-start-2 lg:col-start-auto">
                                    {hoursSummary(branch.hours).map((row) => (
                                        <div
                                            key={row.days}
                                            className="contents"
                                        >
                                            <dt className="text-sage-ink">
                                                {row.days}
                                            </dt>
                                            <dd className="text-hunter tabular-nums">
                                                {row.time}
                                            </dd>
                                        </div>
                                    ))}
                                </dl>
                                <div className="flex flex-wrap gap-x-6 gap-y-2 sm:col-start-2 lg:col-start-auto lg:flex-col lg:items-end">
                                    {bookable && (
                                        <Link
                                            href={
                                                book({
                                                    query: {
                                                        branch: branch.id,
                                                    },
                                                }).url
                                            }
                                            className="menu-link inline-flex items-center gap-1.5 text-hunter"
                                        >
                                            Book here
                                            <ArrowRight
                                                className="size-3.5"
                                                strokeWidth={1.75}
                                            />
                                        </Link>
                                    )}
                                    {branch.phone && (
                                        <a
                                            href={`tel:${branch.phone.replace(/\s/g, '')}`}
                                            className="menu-link tabular-nums"
                                        >
                                            {branch.phone}
                                        </a>
                                    )}
                                </div>
                            </li>
                        );
                    })}
                </ul>
            </div>
        </section>
    );
}

/* -------------------------------------------------------------------------
 * Specials, guest book and questions.
 * ---------------------------------------------------------------------- */

function Specials({ offers }: { offers: Offer[] }) {
    return (
        <section className="on-dark bg-hunter text-eggshell">
            <div className="gutter grid gap-10 py-20 sm:py-24 lg:grid-cols-12">
                <div className="lg:col-span-4">
                    <h2
                        data-reveal
                        className="font-display text-[clamp(2.2rem,4.4vw,3.6rem)] leading-none"
                    >
                        This season
                    </h2>
                    <Link
                        href={promotions().url}
                        className="menu-link mt-6 inline-flex items-center gap-1.5 text-sand hover:text-eggshell"
                    >
                        All current offers
                        <ArrowUpRight className="size-3.5" strokeWidth={1.75} />
                    </Link>
                </div>
                <ul className="grid gap-px bg-eggshell/15 sm:grid-cols-2 lg:col-span-8">
                    {offers.map((offer) => (
                        <li key={offer.id} className="bg-hunter">
                            <Link
                                href={promotions().url}
                                className="group flex h-full flex-col p-6 transition-colors duration-150 ease-out hover:bg-hunter-deep sm:p-8"
                            >
                                {offer.badge && (
                                    <span className="self-start border border-sand/60 px-2 py-1 text-xs text-sand">
                                        {offer.badge}
                                    </span>
                                )}
                                <span className="mt-5 font-display text-2xl leading-tight">
                                    {offer.title}
                                </span>
                                <span className="mt-3 text-sm leading-relaxed text-eggshell/75">
                                    {offer.summary}
                                </span>
                                <span className="mt-auto inline-flex items-center gap-1.5 pt-6 text-sm text-sand group-hover:text-eggshell">
                                    See the details
                                    <ArrowRight
                                        className="size-3.5 transition-transform duration-150 ease-out group-hover:translate-x-0.5"
                                        strokeWidth={1.75}
                                    />
                                </span>
                            </Link>
                        </li>
                    ))}
                </ul>
            </div>
        </section>
    );
}

function GuestBook({ testimonials }: { testimonials: Testimonial[] }) {
    return (
        <section className="eggshell-stock">
            <div className="gutter py-20 sm:py-28">
                <h2
                    data-reveal
                    className="border-b border-hunter pb-5 font-display text-[clamp(2.2rem,4.4vw,3.6rem)] leading-none text-hunter"
                >
                    From the guest book
                </h2>
                <ul className="grid gap-x-12 sm:grid-cols-2 lg:grid-cols-3">
                    {testimonials.slice(0, 3).map((t) => (
                        <li
                            key={t.id}
                            className="border-b border-sand py-8 sm:border-b-0"
                        >
                            <blockquote className="font-display text-xl leading-snug text-hunter sm:text-[1.4rem]">
                                <p>{t.quote}</p>
                            </blockquote>
                            <p className="mt-5 text-sm text-sage-ink">
                                <span className="font-medium text-hunter">
                                    {t.author_name}
                                </span>
                                {t.author_meta ? `, ${t.author_meta}` : ''}
                            </p>
                        </li>
                    ))}
                </ul>
                <p className="mt-4 text-xs text-sage-ink">
                    Guests' own words. Experiences differ from person to person.
                </p>
            </div>
        </section>
    );
}

function Questions({ faqs }: { faqs: Faq[] }) {
    return (
        <section className="bg-eggshell">
            <div className="gutter grid gap-10 py-20 sm:py-28 lg:grid-cols-12">
                <div className="lg:col-span-4">
                    <h2
                        data-reveal
                        className="font-display text-[clamp(2.2rem,4.4vw,3.6rem)] leading-none text-hunter"
                    >
                        Before you book
                    </h2>
                    <p className="mt-5 max-w-[34ch] text-sm leading-relaxed text-sage-ink">
                        Anything else, ask the desk. We answer messages during
                        opening hours.
                    </p>
                    <Link
                        href={contact().url}
                        className="menu-link mt-4 inline-flex items-center gap-1.5"
                    >
                        Contact the clinic
                        <ArrowUpRight className="size-3.5" strokeWidth={1.75} />
                    </Link>
                </div>
                <div className="border-t border-hunter lg:col-span-8">
                    {faqs.slice(0, 6).map((faq) => (
                        <details
                            key={faq.id}
                            className="group border-b border-sand"
                        >
                            <summary className="flex cursor-pointer list-none items-start justify-between gap-6 py-5 text-left font-display text-lg text-hunter focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hunter sm:text-xl [&::-webkit-details-marker]:hidden">
                                {faq.question}
                                <Plus
                                    aria-hidden="true"
                                    className="mt-1 size-4 shrink-0 text-sage transition-transform duration-200 ease-out group-open:rotate-45"
                                    strokeWidth={1.75}
                                />
                            </summary>
                            <p className="max-w-[64ch] pb-6 text-[15px] leading-relaxed text-sage-ink">
                                {faq.answer}
                            </p>
                        </details>
                    ))}
                </div>
            </div>
        </section>
    );
}

/* -------------------------------------------------------------------------
 * The last line: book, call, or leave a note for the desk.
 * ---------------------------------------------------------------------- */

function Closing({ bookable }: { bookable: Treatment[] }) {
    const { clinic } = usePage().props;
    const form = useForm({
        form: 'enquiry',
        first_name: '',
        phone: '',
        email: '',
        treatment_id: '',
        message: '',
        privacy_consent: true,
    });

    const submit = (e: FormEvent) => {
        e.preventDefault();
        form.post(leads.store().url, {
            preserveScroll: true,
            onSuccess: () => form.reset(),
        });
    };

    const field =
        'h-11 w-full border-0 border-b border-sand-deep bg-transparent px-0 text-[15px] text-ink transition-colors duration-150 ease-out placeholder:text-sage focus:border-hunter focus:outline-none';
    const label = 'grid gap-1 text-xs font-medium text-sage-ink';

    return (
        <section className="bg-linen">
            <div className="gutter grid gap-12 py-20 sm:py-28 lg:grid-cols-12">
                <div className="lg:col-span-5">
                    <h2
                        data-reveal
                        className="font-display text-[clamp(2.6rem,5.4vw,4.6rem)] leading-[0.98] text-hunter"
                    >
                        Book a consultation
                    </h2>
                    <p className="mt-5 max-w-[40ch] text-[15px] leading-relaxed text-sage-ink">
                        Pick a time online in under a minute, no account needed.
                        Or call and the desk will book it for you.
                    </p>
                    <div className="mt-8 flex flex-wrap gap-3">
                        <Link href={book().url} className="btn btn-solid">
                            Choose a time
                            <ArrowRight className="size-4" strokeWidth={1.75} />
                        </Link>
                        <a
                            href={`tel:${clinic.contact.phone.replace(/\s/g, '')}`}
                            className="btn btn-outline tabular-nums"
                        >
                            <Phone className="size-4" strokeWidth={1.75} />
                            {clinic.contact.phone}
                        </a>
                    </div>
                </div>

                <form
                    onSubmit={submit}
                    noValidate
                    className="eggshell-stock border border-sand px-6 py-8 sm:px-10 sm:py-10 lg:col-span-6 lg:col-start-7"
                >
                    <h3 className="font-display text-2xl text-hunter">
                        Or leave a note for the desk
                    </h3>
                    <div className="mt-6 grid gap-5 sm:grid-cols-2">
                        <label className={label}>
                            Name
                            <input
                                required
                                autoComplete="name"
                                value={form.data.first_name}
                                onChange={(e) =>
                                    form.setData('first_name', e.target.value)
                                }
                                className={field}
                            />
                            {form.errors.first_name && (
                                <span className="text-destructive">
                                    {form.errors.first_name}
                                </span>
                            )}
                        </label>
                        <label className={label}>
                            Mobile
                            <input
                                type="tel"
                                autoComplete="tel"
                                value={form.data.phone}
                                onChange={(e) =>
                                    form.setData('phone', e.target.value)
                                }
                                className={field}
                            />
                            {form.errors.phone && (
                                <span className="text-destructive">
                                    {form.errors.phone}
                                </span>
                            )}
                        </label>
                        <label className={label}>
                            Email
                            <input
                                type="email"
                                autoComplete="email"
                                value={form.data.email}
                                onChange={(e) =>
                                    form.setData('email', e.target.value)
                                }
                                className={field}
                            />
                            {form.errors.email && (
                                <span className="text-destructive">
                                    {form.errors.email}
                                </span>
                            )}
                        </label>
                        <label className={label}>
                            Interested in
                            <select
                                value={form.data.treatment_id}
                                onChange={(e) =>
                                    form.setData('treatment_id', e.target.value)
                                }
                                className={field}
                            >
                                <option value="">Not sure yet</option>
                                {bookable.map((t) => (
                                    <option key={t.id} value={t.id}>
                                        {t.name}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label className={cn(label, 'sm:col-span-2')}>
                            Message
                            <textarea
                                rows={3}
                                value={form.data.message}
                                onChange={(e) =>
                                    form.setData('message', e.target.value)
                                }
                                className={cn(field, 'h-auto resize-none py-2')}
                            />
                        </label>
                    </div>
                    <button
                        type="submit"
                        disabled={form.processing}
                        className="btn btn-solid mt-7 w-full sm:w-auto"
                    >
                        {form.processing ? 'Sending...' : 'Send note'}
                    </button>
                </form>
            </div>
        </section>
    );
}
