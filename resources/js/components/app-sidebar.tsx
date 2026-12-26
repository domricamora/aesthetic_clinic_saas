import { Link, usePage } from '@inertiajs/react';
import { useState } from 'react';
import {
    BookIcon,
    BookOpen,
    CalendarCheck,
    CalendarClock,
    CalendarDays,
    ChartColumn,
    ClipboardList,
    Ticket,
    ChartLine,
    Contact,
    Clock,
    Database,
    ExternalLink,
    FileText,
    KeyRound,
    LayoutGrid,
    ListChecks,
    ShieldCheck,
    MapPin,
    MessageCircle,
    Newspaper,
    ScrollText,
    Settings,
    ShoppingCart,
    Sparkles,
    UsersIcon,
    UsersRound,
    WalletIcon,
    Warehouse,
} from 'lucide-react';
import { NavFooter } from '@/components/nav-footer';
import { NavMain, NavSection } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import BranchSwitcher from '@/components/branch-switcher';
import Wordmark from '@/components/site/wordmark';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import { useAppearance } from '@/hooks/use-appearance';
import { usePoll } from '@/hooks/use-poll';
import { useCan } from '@/lib/admin';
import { dashboard, home } from '@/routes';
import { manual } from '@/routes/admin';
import accounts from '@/routes/admin/accounts';
import approvals from '@/routes/admin/approvals';
import appointments from '@/routes/admin/appointments';
import accounting from '@/routes/admin/accounting';
import audit from '@/routes/admin/audit';
import branches from '@/routes/admin/branches';
import catalog from '@/routes/admin/catalog';
import chat from '@/routes/admin/chat';
import clients from '@/routes/admin/clients';
import hr from '@/routes/admin/hr';
import inventory from '@/routes/admin/inventory';
import paymentPlans from '@/routes/admin/payment-plans';
import payroll from '@/routes/admin/payroll';
import vouchers from '@/routes/admin/payroll/vouchers';
import leads from '@/routes/admin/leads';
import pages from '@/routes/admin/pages';
import blog from '@/routes/admin/blog';
import reports from '@/routes/admin/reports';
import roles from '@/routes/admin/roles';
import traffic from '@/routes/admin/traffic';
import pos from '@/routes/admin/pos';
import sessionTracker from '@/routes/admin/sessions';
import settings from '@/routes/admin/settings/clinic';
import setup from '@/routes/admin/setup';
import type { NavItem } from '@/types';

export function AppSidebar() {
    const { clinic, build, approvalsWaiting } = usePage().props;
    const can = useCan();
    const { resolvedAppearance } = useAppearance();
    const [waiting, setWaiting] = useState(0);

    // The badge is the whole point of a chat menu item: somebody types a
    // question on the website while the desk is somewhere else in the
    // system, and the menu should say so. Polled slowly and on every screen,
    // not just the inbox, which is where the count is actually needed.
    usePoll<{ unread: number }>(
        can('leads.view') ? chat.poll().url : null,
        (data) => setWaiting(data.unread),
        20000,
    );

    // Grouped by how the day runs and what belongs together: today's work
    // first, then clients and the till, the figures, the team, the website,
    // and the settings a clinic touches once a month. A section with nothing
    // the role may open is left out.
    const when = (permission: string, items: NavItem[]) =>
        can(permission) ? items : [];
    const sections: { label: string; items: NavItem[] }[] = [
        {
            label: 'Today',
            items: [
                { title: 'Dashboard', href: dashboard(), icon: LayoutGrid },
                ...when('appointments.view', [
                    {
                        title: 'Appointments',
                        href: appointments.index(),
                        icon: CalendarDays,
                    },
                ]),
                ...when('leads.view', [
                    {
                        title: 'Chat',
                        href: chat.index(),
                        icon: MessageCircle,
                        badge: waiting || null,
                    },
                ]),
            ],
        },
        {
            label: 'Clients',
            items: [
                ...when('clients.view', [
                    {
                        title: 'Clients',
                        href: clients.index(),
                        icon: Contact,
                        items: [
                            {
                                title: 'Session tracker',
                                href: sessionTracker.index(),
                                icon: ListChecks,
                            },
                            {
                                title: 'Session log',
                                href: sessionTracker.log(),
                                icon: ClipboardList,
                            },
                        ],
                    },
                ]),
                ...when('leads.view', [
                    { title: 'Leads', href: leads.index(), icon: UsersRound },
                ]),
            ],
        },
        {
            label: 'Sales',
            items: [
                ...when('pos.view', [
                    {
                        title: 'Point of sale',
                        href: pos.index(),
                        icon: ShoppingCart,
                    },
                ]),
                ...when('payment_plans.view', [
                    {
                        title: 'Payment plans',
                        href: paymentPlans.index(),
                        icon: CalendarCheck,
                    },
                ]),
                ...when('offerings.view', [
                    {
                        title: 'Offerings',
                        href: catalog.index({ query: { tab: 'services' } }),
                        icon: Sparkles,
                    },
                ]),
                ...when('inventory.view', [
                    {
                        title: 'Inventory',
                        href: inventory.index(),
                        icon: Warehouse,
                    },
                ]),
            ],
        },
        {
            label: 'Reports',
            items: [
                ...when('reports.view', [
                    {
                        title: 'Sales report',
                        href: reports.sales(),
                        icon: ChartColumn,
                    },
                ]),
                ...when('accounting.view', [
                    {
                        title: 'Accounting',
                        href: accounting.index(),
                        icon: BookIcon,
                    },
                ]),
            ],
        },
        {
            label: 'Team',
            items: [
                ...when('hr.view', [
                    {
                        title: 'Staff',
                        href: hr.index(),
                        icon: UsersIcon,
                        items: [
                            {
                                title: 'Schedule',
                                href: hr.schedule(),
                                icon: CalendarClock,
                            },
                            {
                                title: 'Time record',
                                href: hr.attendance(),
                                icon: Clock,
                            },
                        ],
                    },
                    ...when('payroll.view', [
                        {
                            title: 'Payroll',
                            href: payroll.index(),
                            icon: WalletIcon,
                            items: [
                                {
                                    title: 'Commission vouchers',
                                    href: vouchers.index(),
                                    icon: Ticket,
                                },
                            ],
                        },
                    ]),
                ]),
                // Leave, pay runs and other sign-offs; open to everyone who could see it before.
                {
                    title: 'Approvals',
                    href: approvals.index(),
                    icon: ShieldCheck,
                    badge: approvalsWaiting || null,
                },
            ],
        },
        {
            label: 'Website',
            items: [
                ...when('blog.view', [
                    { title: 'Blog', href: blog.index(), icon: Newspaper },
                ]),
                ...when('content.edit', [
                    {
                        title: 'Website pages',
                        href: pages.index(),
                        icon: FileText,
                    },
                ]),
                ...when('content.view', [
                    {
                        title: 'Website traffic',
                        href: traffic.index(),
                        icon: ChartLine,
                    },
                ]),
            ],
        },
        {
            label: 'Administration',
            items: [
                ...when('roles.manage', [
                    {
                        title: 'Roles & permissions',
                        href: roles.index(),
                        icon: ShieldCheck,
                    },
                ]),
                ...when('settings.edit', [
                    {
                        title: 'Staff accounts',
                        href: accounts.index(),
                        icon: KeyRound,
                    },
                    { title: 'Branches', href: branches.index(), icon: MapPin },
                    {
                        title: 'Clinic settings',
                        href: settings.index(),
                        icon: Settings,
                    },
                ]),
                ...when('settings.view', [
                    {
                        title: 'Audit log',
                        href: audit.index(),
                        icon: ScrollText,
                    },
                ]),
            ],
        },
    ];

    // Demonstration tools, below the fold and out of a real clinic's way.
    const utilityNavItems: NavItem[] = can('settings.edit')
        ? [
              {
                  title: 'Clinic data',
                  href: setup.index(),
                  icon: Database,
              },
          ]
        : [];

    const footerNavItems: NavItem[] = [
        { title: 'View website', href: home(), icon: ExternalLink },
        { title: 'Staff manual', href: manual(), icon: BookOpen },
    ];

    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link
                                href={dashboard()}
                                prefetch
                                aria-label={`${clinic.short_name} dashboard`}
                            >
                                {/*
                                    The short name, not the full one: the rail is
                                    256px wide and already carries the "Clinic
                                    desk" descriptor. The collapse rule hides
                                    whichever span is last, so the name goes
                                    with the descriptor and leaves the mark
                                    alone when the rail is collapsed to icons.
                                */}
                                <Wordmark
                                    variant={
                                        resolvedAppearance === 'dark'
                                            ? 'light'
                                            : 'dark'
                                    }
                                    name={clinic.short_name}
                                    descriptor="Clinic desk"
                                    markClassName="size-8"
                                    nameClassName="text-[1.05rem]"
                                    className="group-data-[collapsible=icon]:[&>span:last-child]:hidden"
                                />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
                <div className="group-data-[collapsible=icon]:hidden">
                    <BranchSwitcher />
                </div>
            </SidebarHeader>

            <SidebarContent>
                {sections
                    .filter((section) => section.items.length > 0)
                    .map((section, i) => (
                        <NavSection
                            key={section.label}
                            label={section.label}
                            items={section.items}
                            defaultOpen={i === 0}
                        />
                    ))}
                {utilityNavItems.length > 0 && (
                    <div className="mt-6 border-t border-sidebar-border pt-4">
                        <NavMain label="Tools" items={utilityNavItems} />
                    </div>
                )}
            </SidebarContent>

            <SidebarFooter>
                <NavFooter items={footerNavItems} className="mt-auto" />
                <p
                    className="px-2 pb-1 text-center text-[10px] tracking-wider text-muted-foreground/70 uppercase group-data-[collapsible=icon]:hidden"
                    title="Which compiled build this screen is running"
                >
                    build {build.slice(0, 7)}
                </p>
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
