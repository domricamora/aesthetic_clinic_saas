import { Head, Link } from '@inertiajs/react';
import { ArrowRight } from 'lucide-react';
import PageHead from '@/components/site/page-head';
import { useReveal } from '@/lib/site';
import { book } from '@/routes';

/** No gallery: only consented client photos may be shown, and there are none to publish (plan.md §18, §83). */
export default function BeforeAfterPage() {
    useReveal();

    return (
        <>
            <Head title="Before and after">
                <meta
                    name="description"
                    content="How results are discussed at Aesthetic Clinic, and how clinical photographs are handled with written consent."
                />
            </Head>

            <PageHead
                title="What changes, and what to expect."
                lede="Results are discussed case by case. Your clinician will talk you through what is realistic for you at your consultation."
            />

            <section className="gutter pt-14">
                <div data-reveal className="linen-stock px-6 py-10 sm:px-10">
                    <h2 className="text-3xl sm:text-4xl">
                        Client photos are shared at consultation
                    </h2>
                    <p className="mt-4 max-w-[62ch] text-sage-ink">
                        The clinic shows before and after photos of consenting
                        clients in person.
                    </p>
                    <Link
                        href={book().url}
                        className="press btn btn-solid mt-6"
                    >
                        Book a consultation <ArrowRight className="size-4" />
                    </Link>
                </div>
            </section>

            <section className="gutter py-14">
                <div className="grid gap-6 border-y border-border py-6 sm:grid-cols-3">
                    <p className="text-sm text-muted-foreground">
                        Photos are shown only with the client's written consent.
                    </p>
                    <p className="text-sm text-muted-foreground">
                        Real photographs stay in your clinical record only.
                    </p>
                    <p className="text-sm text-muted-foreground">
                        Results vary with your skin, history and aftercare.
                    </p>
                </div>
            </section>

            <section className="gutter bg-mist py-20 lg:py-24">
                <div className="grid gap-12 lg:grid-cols-12">
                    <div className="lg:col-span-5">
                        <h2 data-reveal className="text-3xl sm:text-4xl">
                            How we handle photographs
                        </h2>
                    </div>
                    <ul className="divide-y divide-border border-y border-border lg:col-span-7">
                        {[
                            [
                                'Consent first',
                                'Clinical photographs are taken only with your written consent, and you can decline at any point without it affecting your care.',
                            ],
                            [
                                'Kept with your record',
                                'Images sit in your clinical record, not in a marketing folder, and access is logged.',
                            ],
                            [
                                'Never published without approval',
                                'Nothing is published on this website from a real patient without a separate, specific consent that you can withdraw later.',
                            ],
                            [
                                'Judged with your clinician',
                                'Progress is best reviewed side by side at your follow up, in the same light and at the same angle.',
                            ],
                        ].map(([title, body]) => (
                            <li key={title} className="py-6">
                                <h3 className="text-xl">{title}</h3>
                                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                                    {body}
                                </p>
                            </li>
                        ))}
                    </ul>
                </div>
            </section>

            <section className="gutter py-16">
                <div className="flex flex-wrap items-end justify-between gap-6 border-t border-border pt-10">
                    <h2 className="max-w-xl text-3xl sm:text-4xl">
                        Ask to see relevant cases at your consultation.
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
