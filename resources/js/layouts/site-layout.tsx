import { Link, useForm, usePage } from '@inertiajs/react';
import { ArrowRight, ArrowUpRight, Menu, Phone, X } from 'lucide-react';
import type { FormEvent, ReactNode } from 'react';
import { useEffect, useLayoutEffect, useState } from 'react';
import { ChatWidget } from '@/components/site/chat-widget';
import { SOCIAL_LABELS, SocialIcon } from '@/components/site/social-icon';
import { cn } from '@/lib/utils';
import {
    about,
    beforeAfter,
    book,
    contact,
    home,
    legal,
    login,
    membership,
    promotions,
} from '@/routes';
import blog from '@/routes/blog';
import leads from '@/routes/leads';
import packages from '@/routes/packages';
import portal from '@/routes/portal';
import treatments from '@/routes/treatments';

const nav = [
    { label: 'Treatments', href: treatments.index().url },
    { label: 'Packages', href: packages.index().url },
    { label: 'Offers', href: promotions().url },
    { label: 'Results', href: beforeAfter().url },
    { label: 'About', href: about().url },
    { label: 'Journal', href: blog.index().url },
    { label: 'Contact', href: contact().url },
];

function ClinicMark() {
    const { clinic } = usePage().props;
    return (
        <span className="inline-flex items-center gap-3 text-xl tracking-tight whitespace-nowrap">
            <span
                aria-hidden
                className="grid size-11 place-items-center border border-current text-2xl"
            >
                {clinic.short_name.charAt(0)}
            </span>
            {clinic.short_name}
        </span>
    );
}
export default function SiteLayout({ children }: { children: ReactNode }) {
    const page = usePage<{
        flash?: { success?: string | null };
    }>();
    const { clinic, flash, hasMembership } = page.props;
    const [open, setOpen] = useState(false);
    const [scrolled, setScrolled] = useState(false);
    const [barAway, setBarAway] = useState(false);
    const tel = `tel:${clinic.contact.phone.replace(/[^0-9+]/g, '')}`;
    const navigation = (label: string, items: typeof nav) => (
        <nav aria-label={label} className="hidden items-center gap-5 xl:flex">
            {items.map((item) => {
                const active = new URL(
                    page.url,
                    'http://x',
                ).pathname.startsWith(new URL(item.href, 'http://x').pathname);

                return (
                    <Link
                        key={item.label}
                        href={item.href}
                        className={cn('menu-link', active && 'is-active')}
                    >
                        {item.label}
                    </Link>
                );
            })}
        </nav>
    );

    useEffect(() => {
        document.body.style.overflow = open ? 'hidden' : '';

        return () => {
            document.body.style.overflow = '';
        };
    }, [open]);

    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 8);
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });

        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    // A page with its own booking line (home) keeps the phone bar away until that line has scrolled past.
    useLayoutEffect(() => {
        const line = document.querySelector('[data-book-line]');

        if (!line) {
            setBarAway(false);

            return;
        }

        setBarAway(line.getBoundingClientRect().bottom > 0);
        // The root reaches far below the screen, so "intersecting" means "not yet scrolled past", even after a jump.
        const watch = new IntersectionObserver(
            ([entry]) => setBarAway(entry.isIntersecting),
            { rootMargin: '0px 0px 100000px 0px' },
        );
        watch.observe(line);

        return () => watch.disconnect();
    }, [page.url]);

    return (
        <div className="site theme-light min-h-dvh bg-eggshell text-ink">
            <a
                href="#main"
                className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:bg-eggshell focus:px-4 focus:py-2"
            >
                Skip to content
            </a>

            <header
                data-liquid
                data-small={scrolled && !open}
                className={cn(
                    'mast sticky top-0 z-40',
                    // Home opens on a dark photograph: the bar stays clear over it until the page moves.
                    page.component === 'home' && !scrolled && !open
                        ? 'mast-clear on-dark'
                        : scrolled && 'glass',
                )}
            >
                <div className="gutter flex h-20 items-center justify-between gap-4 xl:grid xl:grid-cols-[1fr_auto_1fr]">
                    {navigation('Treatments and offers', nav.slice(0, 4))}
                    <Link
                        onClick={() => setOpen(false)}
                        href={home().url}
                        className="min-w-0"
                        aria-label={`${clinic.name} home`}
                    >
                        <ClinicMark />
                    </Link>

                    <div className="flex items-center justify-end gap-5">
                        {navigation('Clinic', nav.slice(4))}
                        <Link
                            href={portal.home().url}
                            className="menu-link hidden lg:inline-flex"
                        >
                            My account
                        </Link>
                        <Link
                            href={book().url}
                            className="btn btn-solid hidden md:inline-flex"
                        >
                            Book a visit{' '}
                            <ArrowRight aria-hidden className="size-4" />
                        </Link>
                        <button
                            type="button"
                            onClick={() => setOpen(!open)}
                            className="press -mr-2 grid size-11 place-items-center text-hunter xl:hidden"
                            aria-expanded={open}
                            aria-controls="mobile-nav"
                            aria-label={open ? 'Close menu' : 'Open menu'}
                        >
                            {open ? (
                                <X className="size-6" strokeWidth={1.5} />
                            ) : (
                                <Menu className="size-6" strokeWidth={1.5} />
                            )}
                        </button>
                    </div>
                </div>
            </header>

            <nav
                id="mobile-nav"
                aria-label="Mobile"
                className={cn(
                    'on-dark fixed inset-x-0 top-20 bottom-0 z-30 overflow-y-auto bg-hunter px-6 pt-6 pb-28 text-eggshell xl:hidden',
                    open ? 'block' : 'hidden',
                )}
            >
                <ul className="border-t border-eggshell/15">
                    {[
                        ...nav,
                        ...(hasMembership
                            ? [{ label: 'Membership', href: membership().url }]
                            : []),
                    ].map((item) => (
                        <li
                            key={item.label}
                            className="border-b border-eggshell/15"
                        >
                            <Link
                                href={item.href}
                                onClick={() => setOpen(false)}
                                className="flex items-center justify-between py-4 font-display text-[1.9rem] leading-tight text-eggshell"
                            >
                                {item.label}
                                <ArrowUpRight
                                    className="size-5 text-sand"
                                    strokeWidth={1.5}
                                />
                            </Link>
                        </li>
                    ))}
                </ul>
                <div className="mt-8 grid gap-3">
                    <Link
                        href={book().url}
                        onClick={() => setOpen(false)}
                        className="btn btn-solid h-12"
                    >
                        Book a visit{' '}
                        <ArrowRight aria-hidden className="size-4" />
                    </Link>
                    <Link
                        href={portal.home().url}
                        onClick={() => setOpen(false)}
                        className="btn btn-outline h-12"
                    >
                        My account
                    </Link>
                    <a href={tel} className="btn btn-outline h-12">
                        <Phone className="size-4" strokeWidth={1.5} />
                        Call {clinic.contact.phone}
                    </a>
                    <Link
                        href={login().url}
                        className="pt-2 text-center text-sm text-sand"
                    >
                        Staff sign in
                    </Link>
                </div>
            </nav>

            <main id="main">{children}</main>

            <SiteFooter />
            <ChatWidget />

            {/* Phones keep booking one tap away. */}
            <div
                data-liquid
                inert={barAway || open}
                className={cn(
                    'glass fixed inset-x-0 bottom-0 z-30 p-3 transition-transform duration-200 ease-out sm:hidden',
                    (barAway || open) && 'translate-y-full',
                )}
            >
                <div className="flex gap-2">
                    <a
                        href={tel}
                        className="press grid size-12 shrink-0 place-items-center border border-sand text-hunter"
                        aria-label="Call the clinic"
                    >
                        <Phone className="size-5" strokeWidth={1.5} />
                    </a>
                    <Link
                        href={book().url}
                        className="btn btn-solid h-12 flex-1"
                    >
                        Book a visit{' '}
                        <ArrowRight aria-hidden className="size-4" />
                    </Link>
                </div>
            </div>

            {flash?.success && (
                <div
                    role="status"
                    className="fixed right-4 bottom-20 z-50 max-w-sm bg-hunter px-5 py-4 text-sm text-eggshell shadow-[0_18px_40px_-18px_rgb(31_39_27/0.6)] sm:bottom-6"
                >
                    {flash.success}
                </div>
            )}
        </div>
    );
}

function SiteFooter() {
    const { clinic, socials, hasMembership } = usePage().props;
    const links = socials ?? {};

    const columns: [string, [string, string][]][] = [
        [
            'The menu',
            [
                ['All treatments', treatments.index().url],
                ['Packages', packages.index().url],
                ['Offers', promotions().url],
                ['Results', beforeAfter().url],
                ...(hasMembership
                    ? [['Membership', membership().url] as [string, string]]
                    : []),
            ],
        ],
        [
            'The clinic',
            [
                ['About', about().url],
                ['Journal', blog.index().url],
                ['Contact and branches', contact().url],
                ['My account', portal.home().url],
                ['Staff sign in', login().url],
            ],
        ],
    ];

    return (
        <footer className="on-dark bg-hunter pb-24 text-eggshell sm:pb-0">
            <div className="gutter grid gap-12 py-16 lg:grid-cols-12 lg:py-24">
                <div className="lg:col-span-4">
                    <ClinicMark />
                    <dl className="mt-8 max-w-sm space-y-2 text-sm">
                        <div className="flex items-baseline gap-2">
                            <dt className="text-sand">Call</dt>
                            <span className="leader leader-light" />
                            <dd>
                                <a
                                    href={`tel:${clinic.contact.phone.replace(/[^0-9+]/g, '')}`}
                                    className="numerals hover:text-sand"
                                >
                                    {clinic.contact.phone}
                                </a>
                            </dd>
                        </div>
                        <div className="flex items-baseline gap-2">
                            <dt className="text-sand">Write</dt>
                            <span className="leader leader-light" />
                            <dd>
                                <a
                                    href={`mailto:${clinic.contact.email}`}
                                    className="hover:text-sand"
                                >
                                    {clinic.contact.email}
                                </a>
                            </dd>
                        </div>
                    </dl>
                    {Object.keys(links).length > 0 && (
                        <div className="mt-8 flex gap-2">
                            {Object.entries(links).map(([platform, href]) => (
                                <a
                                    key={platform}
                                    href={href}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label={
                                        SOCIAL_LABELS[platform] ?? platform
                                    }
                                    className="grid size-11 place-items-center border border-eggshell/20 transition-colors duration-150 ease-out hover:border-sand hover:bg-sand hover:text-hunter"
                                >
                                    <SocialIcon
                                        platform={platform}
                                        className="size-4"
                                    />
                                </a>
                            ))}
                        </div>
                    )}
                </div>

                {columns.map(([title, items]) => (
                    <div key={title} className="lg:col-span-2">
                        <h3 className="menu-heading text-sand">{title}</h3>
                        <ul className="mt-5 text-sm">
                            {items.map(([label, href]) => (
                                <li key={label}>
                                    <Link
                                        href={href}
                                        className="menu-link text-eggshell hover:text-sand"
                                    >
                                        {label}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>
                ))}

                <div className="lg:col-span-4">
                    <h3 className="max-w-sm font-display text-2xl leading-snug">
                        Monthly offers and skin notes
                    </h3>
                    <Newsletter />
                </div>
            </div>

            <div className="border-t border-eggshell/10">
                <div className="gutter flex flex-col gap-4 py-6 text-xs text-eggshell/70 sm:flex-row sm:items-center sm:justify-between">
                    <p>
                        © {new Date().getFullYear()} {clinic.name}. A
                        demonstration clinic by{' '}
                        <a
                            href="https://recursive-frog.com"
                            target="_blank"
                            rel="noopener"
                            className="underline-offset-4 hover:text-eggshell hover:underline"
                        >
                            Recursive Frog
                        </a>
                        .
                    </p>
                    <ul className="flex flex-wrap gap-5">
                        {[
                            ['Privacy policy', 'privacy-policy'],
                            ['Terms', 'terms'],
                            ['Data privacy notice', 'data-privacy-notice'],
                        ].map(([label, slug]) => (
                            <li key={slug}>
                                <Link
                                    href={legal(slug).url}
                                    className="hover:text-eggshell"
                                >
                                    {label}
                                </Link>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
        </footer>
    );
}

function Newsletter() {
    const form = useForm({
        form: 'newsletter',
        email: '',
        privacy_consent: true,
    });

    const submit = (e: FormEvent) => {
        e.preventDefault();
        form.post(leads.store().url, {
            preserveScroll: true,
            onSuccess: () => form.reset(),
        });
    };

    return (
        <form onSubmit={submit} className="mt-6 max-w-md">
            <div className="flex border-b border-eggshell/30 focus-within:border-sand">
                <label
                    htmlFor="newsletter-email"
                    className="flex items-center pr-3"
                >
                    Email
                </label>
                <input
                    id="newsletter-email"
                    type="email"
                    required
                    placeholder="Your email address"
                    autoComplete="email"
                    value={form.data.email}
                    onChange={(e) => form.setData('email', e.target.value)}
                    className="h-12 min-w-0 flex-1 bg-transparent text-sm text-eggshell placeholder:text-eggshell/60 focus:outline-none"
                />
                <button
                    type="submit"
                    disabled={form.processing}
                    className="press h-12 shrink-0 px-1 text-sm font-medium text-sand transition-colors duration-150 ease-out hover:text-eggshell disabled:opacity-60"
                >
                    Join list
                </button>
            </div>
            {form.errors.email && (
                <p className="mt-2 text-xs text-sand">{form.errors.email}</p>
            )}
        </form>
    );
}
