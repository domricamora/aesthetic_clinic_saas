import { Link } from '@inertiajs/react';
import { ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
    SidebarGroup,
    SidebarGroupLabel,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarMenuSub,
    SidebarMenuSubButton,
    SidebarMenuSubItem,
    useSidebar,
} from '@/components/ui/sidebar';
import { useCurrentUrl } from '@/hooks/use-current-url';
import type { NavItem } from '@/types';

const STORE = 'office.nav';

function Badge({ value }: { value: NavItem['badge'] }) {
    if (!value) {
        return null;
    }

    return (
        <span
            className="ml-auto flex h-4 min-w-4 items-center justify-center rounded-full bg-gold-deep px-1 text-[10px] leading-none font-medium text-white tabular-nums group-data-[collapsible=icon]:hidden"
            title={`${value} waiting`}
        >
            {value === 'dot' ? '' : value > 9 ? '9+' : value}
        </span>
    );
}

/** Whether this item, or one nested under it, is the current screen. */
function useHolds() {
    const { isCurrentUrl } = useCurrentUrl();

    return (item: NavItem): boolean =>
        isCurrentUrl(item.href) ||
        (item.items ?? []).some((i) => isCurrentUrl(i.href));
}

function Item({ item }: { item: NavItem }) {
    const { isCurrentUrl } = useCurrentUrl();
    const { state, isMobile } = useSidebar();
    const rail = state === 'collapsed' && !isMobile;
    const nested = item.items ?? [];

    // On the icon rail there is no room for nesting: children become rail icons of their own.
    const flat = rail ? [item, ...nested] : [item];

    return (
        <>
            {flat.map((entry) => (
                <SidebarMenuItem key={entry.title}>
                    <SidebarMenuButton
                        asChild
                        isActive={isCurrentUrl(entry.href)}
                        tooltip={{ children: entry.title }}
                    >
                        <Link href={entry.href} prefetch>
                            {entry.icon && <entry.icon />}
                            <span>{entry.title}</span>
                            <Badge value={entry.badge} />
                        </Link>
                    </SidebarMenuButton>
                    {!rail && entry === item && nested.length > 0 && (
                        <SidebarMenuSub>
                            {nested.map((child) => (
                                <SidebarMenuSubItem key={child.title}>
                                    <SidebarMenuSubButton
                                        asChild
                                        isActive={isCurrentUrl(child.href)}
                                    >
                                        <Link href={child.href} prefetch>
                                            <span>{child.title}</span>
                                            <Badge value={child.badge} />
                                        </Link>
                                    </SidebarMenuSubButton>
                                </SidebarMenuSubItem>
                            ))}
                        </SidebarMenuSub>
                    )}
                </SidebarMenuItem>
            ))}
        </>
    );
}

/** A fixed group: a label and its items, always shown. */
export function NavMain({
    items,
    label = 'Clinic',
}: {
    items: NavItem[];
    label?: string;
}) {
    return (
        <SidebarGroup className="px-2 py-0 pb-2">
            <SidebarGroupLabel>{label}</SidebarGroupLabel>
            <SidebarMenu>
                {items.map((item) => (
                    <Item key={item.title} item={item} />
                ))}
            </SidebarMenu>
        </SidebarGroup>
    );
}

function readStore(): Record<string, boolean> {
    try {
        return JSON.parse(localStorage.getItem(STORE) ?? '{}') as Record<
            string,
            boolean
        >;
    } catch {
        return {};
    }
}

/**
 * A section that folds away. It opens by itself when it holds the current
 * screen; otherwise it remembers how the person last left it. A section
 * with nothing waiting in it starts folded, except the first.
 */
export function NavSection({
    label,
    items,
    defaultOpen = false,
}: {
    label: string;
    items: NavItem[];
    defaultOpen?: boolean;
}) {
    const holds = useHolds();
    const { state, isMobile } = useSidebar();
    const rail = state === 'collapsed' && !isMobile;
    const current = items.some(holds);
    const waiting = items.reduce(
        (sum, item) => sum + (typeof item.badge === 'number' ? item.badge : 0),
        0,
    );
    const [open, setOpen] = useState(defaultOpen || current);

    // Read the saved choice after mount; the server render has no storage.
    useEffect(() => {
        setOpen((readStore()[label] ?? defaultOpen) || current);
    }, [label, current, defaultOpen]);

    const toggle = (next: boolean) => {
        setOpen(next);

        try {
            localStorage.setItem(
                STORE,
                JSON.stringify({ ...readStore(), [label]: next }),
            );
        } catch {
            // Storage refused: the section still opens and closes for this visit.
        }
    };

    return (
        <Collapsible open={open || rail} onOpenChange={toggle} asChild>
            <SidebarGroup className="px-2 py-0 pb-1">
                <SidebarGroupLabel asChild>
                    <CollapsibleTrigger className="group/section w-full cursor-pointer gap-2 transition-colors duration-150 ease-out hover:text-sidebar-foreground">
                        <span>{label}</span>
                        {!open && waiting > 0 && (
                            <span
                                className="size-1.5 rounded-full bg-gold-deep"
                                aria-label={`${waiting} waiting`}
                            />
                        )}
                        <ChevronRight
                            aria-hidden
                            className="ml-auto size-3.5 transition-transform duration-200 ease-out group-data-[state=open]/section:rotate-90"
                        />
                    </CollapsibleTrigger>
                </SidebarGroupLabel>
                <CollapsibleContent className="nav-fold">
                    <SidebarMenu>
                        {items.map((item) => (
                            <Item key={item.title} item={item} />
                        ))}
                    </SidebarMenu>
                </CollapsibleContent>
            </SidebarGroup>
        </Collapsible>
    );
}
