import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowRight } from 'lucide-react';
import type { CSSProperties } from 'react';
import { BranchHours } from '@/components/site/branch-hours';
import PageHead from '@/components/site/page-head';
import { TeamGrid } from '@/components/site/team-grid';
import { openingLabel, useReveal } from '@/lib/site';
import { book } from '@/routes';
import treatmentRoutes from '@/routes/treatments';
import type { Branch, Faq, Specialist, Testimonial } from '@/types/site';

type Props = {
    specialists: Specialist[];
    branches: Branch[];
    testimonials: Testimonial[];
    faqs: Faq[];
    treatmentCount: number;
};

const stagger = (i: number) => ({ '--i': i }) as CSSProperties;

const principles = [
    [
        'Consultation before treatment',
        'Every plan starts with an assessment and a conversation about what you actually want to change.',
    ],
    [
        'One practitioner per plan',
        'The clinician who assesses you explains the plan, performs it and reviews how your skin responded.',
    ],
    [
        'Plain pricing, written down',
        'You receive the number of sessions and the total before anything begins. No packages you did not ask for.',
    ],
    [
        'Records under lock',
        'Consent forms, clinical notes and photographs are stored privately and handled under the Data Privacy Act.',
    ],
];

export default function About({
    specialists,
    branches,
    testimonials,
    faqs,
    treatmentCount,
}: Props) {
    const { clinic, mediaUrl } = usePage().props;
    const media = (file: string) => `${mediaUrl}/${file}`;
    useReveal();

    const figures: [string, string][] = [
        [`${specialists.length}`, 'Clinicians on the team'],
        [`${branches.filter((b) => !openingLabel(b)).length}`, 'Branches'],
        [`${treatmentCount}`, 'Treatments on the menu'],
    ];

    return (
        <>
            <Head title="About the clinic">
                <meta
                    name="description"
                    content={`How ${clinic.name} works: physician-led assessments, written plans, honest pricing and clinics in Makati, BGC and Cebu.`}
                />
            </Head>

            <PageHead
                title="A clinic built around the assessment, not the upsell."
                lede={`${clinic.name} is a physician-led aesthetic and wellness clinic. ${clinic.tagline} We plan treatment around your skin, your history and your calendar, and we say plainly when a treatment is not for you.`}
                image={media('site/about-1.jpg')}
            >
                <div className="flex flex-wrap gap-3">
                    <Link href={book().url} className="press btn btn-solid">
                        Book a consultation <ArrowRight className="size-4" />
                    </Link>
                    <Link
                        href={treatmentRoutes.index().url}
                        className="press btn btn-outline"
                    >
                        Treatments and prices
                    </Link>
                </div>
            </PageHead>

            <section className="gutter border-b border-border">
                <div className="grid gap-px bg-border sm:grid-cols-3">
                    {figures.map(([value, label]) => (
                        <div
                            key={label}
                            className="bg-background px-4 py-10 sm:px-8"
                        >
                            <p className="font-display text-4xl">{value}</p>
                            <p className="mt-2 text-sm text-muted-foreground">
                                {label}
                            </p>
                        </div>
                    ))}
                </div>
            </section>
            <section className="gutter grid items-center gap-12 py-20 lg:grid-cols-12 lg:py-28">
                <div className="lg:col-span-6">
                    <h2 data-reveal className="text-3xl sm:text-4xl">
                        How we work
                    </h2>
                    <p
                        data-reveal
                        className="mt-5 max-w-lg text-muted-foreground"
                    >
                        We aim to give our clients quality, yet affordable
                        services that help them become a better version of
                        themselves. That is why every visit starts with an
                        assessment, in every branch.
                    </p>
                    <ul className="mt-10 grid gap-8 sm:grid-cols-2">
                        {principles.map(([title, body], i) => (
                            <li key={title} data-reveal style={stagger(i)}>
                                <h3 className="text-xl">{title}</h3>
                                <p className="mt-2 text-sm text-muted-foreground">
                                    {body}
                                </p>
                            </li>
                        ))}
                    </ul>
                </div>
                <div className="lg:col-span-6">
                    <img
                        src={media('site/clinic-interior.jpg')}
                        alt="Clinic interior"
                        loading="lazy"
                        className="aspect-[4/3] w-full object-cover"
                    />
                    <div className="mt-4 grid grid-cols-2 gap-4">
                        <img
                            src={media('site/treatment-room.jpg')}
                            alt="Treatment room"
                            loading="lazy"
                            className="aspect-square w-full object-cover"
                        />
                        <img
                            src={media('site/about-2.jpg')}
                            alt="Inside the clinic"
                            loading="lazy"
                            className="aspect-square w-full object-cover"
                        />
                    </div>
                </div>
            </section>

            <section className="gutter bg-mist py-20 lg:py-28">
                <h2 data-reveal className="text-3xl sm:text-4xl">
                    Who looks after you
                </h2>
                <p className="mt-5 max-w-xl text-muted-foreground">
                    Our nurses, aestheticians and facialists. Each one works
                    from a written plan that you keep.
                </p>
                <TeamGrid specialists={specialists} />
            </section>

            <section className="gutter py-20 lg:py-28">
                <h2 data-reveal className="text-3xl sm:text-4xl">
                    {branches.filter((b) => !openingLabel(b)).length} clinics,
                    one standard
                </h2>
                <div className="mt-12 grid gap-10 lg:grid-cols-3">
                    {branches.map((b, i) => (
                        <article key={b.id} data-reveal style={stagger(i)}>
                            {b.image && (
                                <img
                                    src={b.image}
                                    alt={b.name}
                                    loading="lazy"
                                    className="aspect-[4/3] w-full object-cover"
                                />
                            )}
                            <h3 className="mt-5 text-2xl">{b.city}</h3>
                            <p className="mt-1 font-medium">{b.name}</p>
                            <p className="mt-1 text-sm text-muted-foreground">
                                {b.address}
                            </p>
                            {b.phone && (
                                <p className="mt-1 text-sm">
                                    <a
                                        href={`tel:${b.phone.replace(/\s/g, '')}`}
                                        className="hover:text-rose-ink"
                                    >
                                        {b.phone}
                                    </a>
                                </p>
                            )}
                            <BranchHours branch={b} className="mt-4" />
                        </article>
                    ))}
                </div>
            </section>

            {testimonials.length > 0 && (
                <section className="on-dark gutter bg-plum py-20 text-white lg:py-28">
                    <h2 data-reveal className="text-3xl sm:text-4xl">
                        In their words
                    </h2>
                    <p className="mt-4 max-w-lg text-sm text-lilac">
                        Reviews from Aesthetic Clinic clients, published with
                        their permission.
                    </p>
                    <div className="mt-12 grid gap-10 lg:grid-cols-3">
                        {testimonials.map((t, i) => (
                            <blockquote
                                key={t.id}
                                data-reveal
                                style={stagger(i)}
                                className="border-t border-white/20 pt-6"
                            >
                                <p className="font-display text-2xl leading-snug">
                                    {t.quote}
                                </p>
                                <footer className="mt-4 text-sm text-lilac">
                                    {t.author_name}
                                    {t.author_meta ? `, ${t.author_meta}` : ''}
                                </footer>
                            </blockquote>
                        ))}
                    </div>
                </section>
            )}

            <section className="gutter bg-mist py-20 lg:py-28">
                <div className="grid gap-12 lg:grid-cols-12">
                    <div className="lg:col-span-4">
                        <h2 data-reveal className="text-3xl sm:text-4xl">
                            Questions people ask first
                        </h2>
                        <p className="mt-5 text-sm text-muted-foreground">
                            The longer list lives in the FAQ on the home page.
                            Ask us anything else at your consultation.
                        </p>
                    </div>
                    <ul className="divide-y divide-border border-y border-border lg:col-span-8">
                        {faqs.map((f) => (
                            <li key={f.id} className="py-6">
                                <h3 className="text-xl">{f.question}</h3>
                                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                                    {f.answer}
                                </p>
                            </li>
                        ))}
                    </ul>
                </div>
            </section>

            <section className="gutter py-20">
                <div className="flex flex-wrap items-end justify-between gap-6 border-t border-border pt-10">
                    <h2 className="max-w-xl text-3xl sm:text-4xl">
                        Come in for an assessment and leave with a plan.
                    </h2>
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
