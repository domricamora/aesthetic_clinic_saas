import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowRight, ArrowUpRight, ChevronDown, Phone } from 'lucide-react';
import type { CSSProperties } from 'react';
import { useEffect, useState } from 'react';
import {
    formatPrice,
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
    useSiteStories,
} from '@/lib/site';
import { cn } from '@/lib/utils';
import { about, book } from '@/routes';
import bookRoutes from '@/routes/book';
import packageRoutes from '@/routes/packages';
import treatmentRoutes from '@/routes/treatments';
import type {
    Branch,
    Category,
    Promotion,
    Specialist,
    Treatment,
} from '@/types/site';

type Props = {
    categories: Category[];
    featured: Treatment[];
    bookable: Treatment[];
    branches: Branch[];
    specialists?: Specialist[];
    offers?: Promotion[];
};

const stagger = (i: number) => ({ '--i': i }) as CSSProperties;

// Category rank changes with the catalogue. Keep each photograph with its subject.
const portraits: Record<string, string> = {
    facials: 'hero-portrait.jpg',
    'skin-boosters': 'skin-booster.jpg',
    'iv-drips': 'iv-lounge.jpg',
    spmu: 'warm-lips.jpg',
    laser: 'warm-laser.jpg',
    slimming: 'warm-body.jpg',
    injectables: 'products.jpg',
    lifting: 'login.jpg',
};
const otherPortraits = [
    'membership.jpg',
    'about-2.jpg',
    'botanical.jpg',
    'texture.jpg',
];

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

function openingTime(slot: Opening) {
    return `${dayLabel(slot.date)}, ${splitTime(slot.time).join(' ')}`;
}

/**
 * The next three open times for a treatment at a branch, read day by day
 * from the same endpoint the booking page uses. Null while loading.
 */
function useNextTimes(
    treatmentId: number | undefined,
    branch: Branch | undefined,
) {
    const key = treatmentId + '-' + branch?.id;
    const [result, setResult] = useState<{
        key: string;
        times: Opening[];
        failed?: boolean;
    }>();

    useEffect(() => {
        if (!treatmentId || !branch) {
            return;
        }

        const controller = new AbortController();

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
                // A failed day cannot be skipped when claiming the next opening.
                if (!response.ok)
                    throw new Error(`Slot lookup failed (${response.status})`);
                const data = (await response.json()) as { slots: string[] };

                data.slots
                    .slice(0, 3 - found.length)
                    .forEach((time) => found.push({ date, time }));
            }

            if (!controller.signal.aborted) setResult({ key, times: found });
        })().catch((error: unknown) => {
            if (!controller.signal.aborted) {
                console.error('Could not load appointment times', error);
                setResult({ key, times: [], failed: true });
            }
        });

        return () => controller.abort();
    }, [treatmentId, branch, key]);

    return result?.key === key ? result : null;
}

export default function Home({
    categories,
    featured,
    bookable,
    branches,
    specialists = [],
    offers = [],
}: Props) {
    const { clinic, mediaUrl } = usePage().props;
    const media = (file: string) => `${mediaUrl}/site/${file}`;
    useReveal();
    useSiteStories();

    const openBranches = branches.filter(
        (b) => b.online_booking !== false && !openingLabel(b),
    );

    const [draft, setDraft] = useCardDraft();
    const treatment =
        bookable.find((t) => t.id === draft.treatment) ??
        bookable.find((t) => t.id === featured[0]?.id) ??
        bookable[0];
    const branch =
        openBranches.find((b) => b.id === draft.branch) ?? openBranches[0];
    const availability = useNextTimes(treatment?.id, branch);
    const times = availability?.times ?? null;
    const next = times?.[0];
    const booking = (slot?: Opening) =>
        book({
            query: { treatment: treatment?.id, branch: branch?.id, ...slot },
        }).url;
    const places = openBranches
        .slice(0, 3)
        .map((b) => b.name)
        .join(', ');
    const location =
        places && places.length <= 23 ? 'in ' + places : 'in the Philippines';
    const doctors = specialists.filter(
        (s) =>
            /^Dr\.?\s/i.test(s.name) ||
            /physician|dermatologist/i.test(s.title),
    );
    const courses = categories
        .map((c) => ({
            ...c,
            lines: bookable.filter((t) => t.treatment_category_id === c.id),
        }))
        .filter((c) => c.lines.length)
        .sort((a, b) => b.lines.length - a.lines.length)
        .slice(0, 4);
    const offer = offers[0];
    return (
        <>
            <Head title={`Skin treatments ${location}`}>
                <meta
                    name="description"
                    content={`${clinic.name}: Compare treatments and prices and book a consultation online.`}
                />
            </Head>
            <section className="hero-frame gutter on-dark relative isolate grid items-end gap-8 bg-hunter-deep pt-52 pb-20 text-eggshell lg:grid-cols-[1fr_22rem] lg:pb-24">
                <img
                    src={media('warm-hero.jpg')}
                    alt=""
                    fetchPriority="high"
                    className="film-enter absolute inset-0 -z-20 size-full object-cover object-[55%_55%] max-md:bottom-auto max-md:h-[62%] max-md:[mask-image:linear-gradient(to_bottom,black_72%,transparent)]"
                />
                <div>
                    <h1 className="site-title">
                        <span className="rise block">Skin treatments</span>{' '}
                        <span
                            className="rise block text-caramel"
                            style={stagger(1)}
                        >
                            {location}
                        </span>
                    </h1>
                    <p className="rise site-lead mt-5" style={stagger(2)}>
                        See prices and choose a time with a doctor.
                    </p>
                    <div
                        className="rise mt-7 flex flex-wrap gap-3"
                        style={stagger(3)}
                    >
                        <Link href={booking()} className="btn btn-solid">
                            Book a visit <ArrowRight size={16} />
                        </Link>
                        <a href="#treatments" className="btn btn-outline">
                            See treatments <ArrowRight size={16} />
                        </a>
                    </div>
                </div>
                {branch && treatment && (
                    <div className="rise" style={stagger(4)} aria-live="polite">
                        <Link
                            data-liquid
                            className="glass glass-dark site-card rounded-3xl p-6"
                            href={booking(next)}
                        >
                            <span className="flex items-center gap-3 text-[15px]">
                                {next && <span className="live-dot" />}
                                {times === null
                                    ? 'Checking times'
                                    : next
                                      ? 'Next opening'
                                      : 'Check availability'}
                                <ArrowRight className="ml-auto size-5" />
                            </span>
                            {next && (
                                <span className="mt-3 block font-display text-2xl tabular-nums">
                                    {openingTime(next)}
                                </span>
                            )}
                            <span className="mt-2 block">
                                {treatment.name} · {branch.name}
                            </span>
                        </Link>
                    </div>
                )}
            </section>
            <section id="treatments" className="band gutter bg-eggshell">
                <div className="text-center" data-reveal>
                    <p className="eyebrow mx-auto">Treatment menu</p>
                    <h2 className="section-title mt-3">Signature treatments</h2>
                    <p className="mx-auto mt-4 text-sage-ink">
                        Explore each category for prices and appointment
                        lengths.
                    </p>
                </div>
                <ul className="mt-10 grid gap-3 min-[24.375rem]:grid-cols-2 sm:gap-6 lg:grid-cols-4">
                    {courses.map((course, i) => {
                        const prices = course.lines
                            .map((t) => t.promo_price ?? t.price)
                            .filter((p) => p > 0);
                        return (
                            <li
                                key={course.id}
                                data-reveal
                                style={stagger(i)}
                                className="min-w-0 lg:even:mt-10"
                            >
                                <Link
                                    href={
                                        treatmentRoutes.index().url +
                                        '#' +
                                        course.slug
                                    }
                                    className="signature site-card plate aspect-[3/4.4] text-eggshell shadow-lg"
                                >
                                    <img
                                        src={media(
                                            portraits[course.slug] ??
                                                otherPortraits[i],
                                        )}
                                        alt=""
                                        loading="lazy"
                                        className="object-[center_35%]"
                                    />
                                    <div className="absolute inset-0 flex flex-col justify-end bg-linear-to-t from-[#1c1610]/95 via-[#1c1610]/50 to-transparent p-3 sm:p-6">
                                        <h3 className="text-[clamp(18px,2.15vw,32px)] [overflow-wrap:anywhere]">
                                            {course.name}
                                        </h3>
                                        <div className="mt-3 flex items-center justify-between gap-1 text-sm tabular-nums">
                                            {prices.length
                                                ? 'From ' +
                                                  formatPrice(
                                                      Math.min(...prices),
                                                  )
                                                : formatTreatmentPrice(0)}
                                            <ArrowUpRight className="size-5 shrink-0" />
                                        </div>
                                    </div>
                                </Link>
                            </li>
                        );
                    })}
                </ul>
                <Link
                    href={treatmentRoutes.index().url}
                    className="menu-link mt-8 inline-flex items-center gap-2 self-center text-caramel-ink"
                >
                    See all treatments <ArrowRight size={16} />
                </Link>
            </section>
            <section className="band gutter relative isolate">
                <img
                    src={media('warm-room.jpg')}
                    alt=""
                    loading="lazy"
                    className="absolute inset-0 -z-10 size-full object-cover"
                />
                <div
                    className="glass w-full max-w-3xl p-5 sm:p-10"
                    data-reveal
                    data-liquid
                >
                    <p className="eyebrow">Appointments</p>
                    <h2 className="section-title mt-3 mb-6">Book a time</h2>
                    {treatment && branch ? (
                        <>
                            <label className="block">
                                Treatment
                                <span className="relative mt-2 block">
                                    <select
                                        className="h-12 w-full appearance-none truncate rounded-lg border border-sand bg-eggshell pr-10 pl-4 text-base"
                                        value={treatment.id}
                                        onChange={(e) =>
                                            setDraft({
                                                treatment: Number(
                                                    e.target.value,
                                                ),
                                                date: undefined,
                                            })
                                        }
                                    >
                                        {bookable.map((t) => (
                                            <option key={t.id} value={t.id}>
                                                {t.name} ·{' '}
                                                {formatTreatmentPrice(
                                                    t.promo_price ?? t.price,
                                                )}
                                            </option>
                                        ))}
                                    </select>
                                    <ChevronDown className="pointer-events-none absolute top-4 right-4 size-4" />
                                </span>
                            </label>
                            <BookingLine
                                branch={branch}
                                branches={openBranches}
                                times={times}
                                failed={availability?.failed}
                                onBranch={(id) =>
                                    setDraft({ branch: id, date: undefined })
                                }
                                booking={booking}
                            />
                        </>
                    ) : (
                        <a
                            className="btn btn-solid"
                            href={
                                'tel:' + clinic.contact.phone.replace(/\s/g, '')
                            }
                        >
                            <Phone size={16} />
                            Call the clinic
                        </a>
                    )}
                </div>
            </section>
            <Visit media={media} />
            <section className="band gutter relative isolate items-start bg-caramel-soft">
                <img
                    alt=""
                    loading="lazy"
                    src={media('warm-serum.jpg')}
                    className="absolute inset-0 -z-20 size-full object-cover"
                />
                <div className="absolute inset-0 -z-10 bg-caramel/30" />
                <div
                    className="glass w-full max-w-xl p-6 sm:p-12"
                    data-liquid
                    data-reveal
                >
                    <p className="eyebrow">
                        {offer ? 'Current offer' : 'Treatment plans'}
                    </p>
                    <h2 className="section-title mt-3">
                        {offer?.title ?? 'Treatment packages'}
                    </h2>
                    {offer && (
                        <>
                            <p className="mt-5">{offer.summary}</p>
                            <ul className="mt-4 list-inside list-disc marker:text-caramel-ink">
                                {offer.items.map((item, i) => (
                                    <li key={i}>{item.label}</li>
                                ))}
                            </ul>
                            <p className="mt-6 font-display text-3xl tabular-nums">
                                {offer.price !== null
                                    ? formatPrice(offer.price)
                                    : offer.discount}
                            </p>
                        </>
                    )}
                    <Link
                        className="btn btn-solid mt-7"
                        href={
                            offer
                                ? book({ query: { promotion: offer.id } }).url
                                : packageRoutes.index().url
                        }
                    >
                        {offer ? 'Book this offer' : 'See packages'}{' '}
                        <ArrowRight size={16} />
                    </Link>
                </div>
            </section>
            {specialists.length > 0 && (
                <section className="band gutter bg-eggshell text-hunter">
                    <p className="eyebrow mx-auto">At the clinic</p>
                    <h2 data-reveal className="section-title mt-3 text-center">
                        Our{' '}
                        {doctors.length > 0 && (
                            <>
                                <span data-count>{doctors.length}</span>{' '}
                            </>
                        )}
                        {doctors.length === 1
                            ? 'doctor'
                            : doctors.length
                              ? 'doctors'
                              : 'team'}
                    </h2>
                    <ul className="mt-10 grid gap-6 sm:grid-cols-3">
                        {(doctors.length ? doctors : specialists)
                            .slice(0, 3)
                            .map((person, i) => (
                                <li
                                    key={person.id}
                                    data-reveal
                                    style={stagger(i)}
                                >
                                    <Link
                                        href={about().url}
                                        className="site-card"
                                    >
                                        {person.photo && (
                                            <div
                                                className="plate aspect-[4/5]"
                                                data-reveal="image"
                                            >
                                                <img
                                                    src={person.photo}
                                                    alt={`Portrait of ${person.name}`}
                                                    loading="lazy"
                                                    className="object-[center_20%]"
                                                />
                                            </div>
                                        )}
                                        <h3 className="mt-5 text-2xl">
                                            {person.name}
                                        </h3>
                                        <p className="mt-1 text-sage-ink">
                                            {[
                                                person.title,
                                                ...(person.branches ?? []),
                                            ].join(', ')}
                                        </p>
                                    </Link>
                                </li>
                            ))}
                    </ul>
                    <Link
                        className="menu-link mt-6 inline-flex items-center gap-2 self-center text-caramel-ink"
                        href={about().url}
                    >
                        Meet the team <ArrowRight size={16} />
                    </Link>
                </section>
            )}
            <section className="band gutter bg-linen text-sage-ink" data-story>
                <h2
                    className="site-title mx-auto max-w-[26ch] text-center"
                    data-reveal
                >
                    {'Your doctor writes down the cost and timing of each session. You decide when to start.'
                        .split(' ')
                        .map((word, i) => (
                            <span key={i}>
                                <span data-word={word}>{word}</span>{' '}
                            </span>
                        ))}
                </h2>
            </section>
            <Houses branches={branches} media={media} />
            <section className="band closing gutter items-center bg-eggshell text-center">
                <h2 data-reveal className="site-title">
                    Book a{' '}
                    <span className="text-caramel-ink">consultation</span>
                </h2>
                <Link href={booking()} className="btn btn-solid mt-8">
                    Choose a time <ArrowRight size={16} />
                </Link>
            </section>
        </>
    );
}
const steps = [
    [
        'Consultation',
        'Your doctor examines your skin, asks about your history and listens to your concerns.',
        'warm-consult.jpg',
    ],
    [
        'Treatment',
        'You review the plan and price before your session in a private room.',
        'warm-facial.jpg',
    ],
    [
        'Aftercare',
        'You take home written aftercare notes. The clinic checks in with you afterwards.',
        'warm-glow.jpg',
    ],
];
function Visit({ media }: { media: (file: string) => string }) {
    return (
        <section className="chapters relative bg-linen" data-story>
            <h2 className="sr-only">Your first visit</h2>
            <div className="chapter-frame gutter isolate">
                {steps.map(([title, , photo], i) => (
                    <img
                        key={title}
                        data-slide
                        data-current={i === 0 ? true : undefined}
                        alt=""
                        loading="lazy"
                        src={media(photo)}
                        className="absolute inset-0 -z-10 size-full object-cover object-[60%_35%]"
                    />
                ))}
                <div className="glass w-full max-w-xl p-6 sm:p-12" data-liquid>
                    <div aria-hidden data-reveal className="section-title">
                        Your first visit
                    </div>
                    <ol className="mt-8 grid gap-6">
                        {steps.map(([title, body], i) => (
                            <li
                                key={title}
                                data-step
                                data-reveal
                                style={stagger(i)}
                            >
                                <h3 className="text-2xl">
                                    {i + 1}. {title}
                                </h3>
                                <p className="mt-2">{body}</p>
                            </li>
                        ))}
                    </ol>
                </div>
            </div>
        </section>
    );
}
function BookingLine({
    failed,
    branch,
    branches,
    times,
    onBranch,
    booking,
}: {
    branch: Branch;
    branches: Branch[];
    times: Opening[] | null;
    failed?: boolean;
    onBranch: (id: number) => void;
    booking: (slot?: Opening) => string;
}) {
    const [choice, setChoice] = useState<Opening>();
    // New availability replaces the slot objects, so an old choice cannot carry over.
    const selected = choice && times?.includes(choice) ? choice : times?.[0];
    return (
        <div data-book-line className="mt-5">
            <fieldset>
                <legend className="text-[15px] font-medium">Branch</legend>
                <div className="mt-2 flex flex-wrap gap-2">
                    {branches.map((b) => (
                        <button
                            type="button"
                            key={b.id}
                            onClick={() => onBranch(b.id)}
                            aria-pressed={branch.id === b.id}
                            className="rounded-lg border border-sand bg-eggshell/80 px-4 text-sm hover:border-hunter aria-pressed:border-hunter aria-pressed:bg-caramel-soft"
                        >
                            {b.name}
                        </button>
                    ))}
                </div>
            </fieldset>
            <fieldset className="mt-5" aria-live="polite">
                <legend className="text-[15px] font-medium">
                    Next times at {branch.name}
                </legend>
                <div className="mt-2 flex flex-wrap gap-2">
                    {times === null && (
                        <p className="min-h-14 text-sm">Checking times</p>
                    )}
                    {times?.length === 0 && (
                        <p className="text-sm">
                            {failed
                                ? 'We could not load open times.'
                                : 'No times to show.'}{' '}
                            Check the booking calendar for availability.
                        </p>
                    )}
                    {times?.map((slot) => (
                        <label
                            key={slot.date + slot.time}
                            className="relative flex min-h-14 grow cursor-pointer items-center justify-center rounded-lg border border-sand bg-eggshell/80 px-3 py-2 tabular-nums hover:border-hunter has-checked:border-hunter has-checked:bg-caramel has-focus-visible:outline-2 has-focus-visible:outline-offset-2"
                        >
                            <input
                                className="sr-only"
                                type="radio"
                                name="opening"
                                checked={slot === selected}
                                onChange={() => setChoice(slot)}
                            />
                            {openingTime(slot)}
                        </label>
                    ))}
                </div>
            </fieldset>
            <Link className="btn btn-solid mt-6" href={booking(selected)}>
                {selected ? 'Book this time' : 'View calendar'}{' '}
                <ArrowRight size={16} />
            </Link>
        </div>
    );
}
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
        <span className="inline-flex items-center gap-2 text-sm text-hunter tabular-nums">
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
        <section className="band gutter bg-eggshell text-hunter">
            <p className="eyebrow mx-auto">Visit us</p>
            <h2 data-reveal className="section-title mt-3 mb-10 text-center">
                <span data-count>{branches.length}</span>{' '}
                {branches.length === 1 ? 'branch' : 'branches'} and opening
                hours
            </h2>
            <div>
                <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
                    {branches.map((branch, i) => {
                        const bookable =
                            branch.online_booking !== false &&
                            !openingLabel(branch);

                        return (
                            <li
                                key={branch.id}
                                data-reveal
                                style={stagger(i)}
                                className="flex min-w-0 flex-col gap-5 rounded-2xl bg-linen p-4 shadow-md"
                            >
                                <div
                                    data-reveal="image"
                                    className="plate aspect-[4/3] w-full"
                                >
                                    <img
                                        src={
                                            branch.image ??
                                            media(`branch-${branch.slug}.jpg`)
                                        }
                                        alt={`${branch.name} branch`}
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
                                <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-1 text-sm">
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
                                <div className="mt-auto flex flex-wrap items-center gap-x-6 gap-y-2">
                                    {bookable && (
                                        <Link
                                            href={
                                                book({
                                                    query: {
                                                        branch: branch.id,
                                                    },
                                                }).url
                                            }
                                            className="menu-link inline-flex items-center gap-1.5 text-caramel-ink"
                                        >
                                            Book a visit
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
