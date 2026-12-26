import { Link } from '@inertiajs/react';
import type { InertiaLinkProps } from '@inertiajs/react';
import type { LucideIcon } from 'lucide-react';
import { CircleCheck, Inbox, Lock, Sparkles } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * What a screen says instead of being blank.
 * - start: nothing has been created yet; the action makes the first one.
 * - empty: there is data, just none for this filter or period.
 * - locked: the person's role does not include this; who to ask.
 * - done: the list was worked through; nothing is waiting.
 */
type Kind = 'start' | 'empty' | 'locked' | 'done';

const ICONS: Record<Kind, LucideIcon> = {
    start: Sparkles,
    empty: Inbox,
    locked: Lock,
    done: CircleCheck,
};

export default function EmptyState({
    kind = 'empty',
    title,
    children,
    action,
    icon,
    compact = false,
    className,
}: {
    kind?: Kind;
    title: string;
    children?: ReactNode;
    action?: { label: string; href: NonNullable<InertiaLinkProps['href']> };
    icon?: LucideIcon;
    /** For a slot inside a card: less padding, no frame. */
    compact?: boolean;
    className?: string;
}) {
    const Icon = icon ?? ICONS[kind];

    return (
        <div
            className={cn(
                'flex flex-col items-start gap-3',
                compact
                    ? 'py-6'
                    : 'border border-dashed border-border bg-card/60 px-6 py-10 sm:px-8',
                className,
            )}
        >
            <span
                className={cn(
                    'grid size-10 place-items-center',
                    kind === 'done'
                        ? 'bg-success/12 text-success'
                        : 'bg-muted text-muted-foreground',
                )}
                aria-hidden
            >
                <Icon className="size-5" strokeWidth={1.5} />
            </span>
            <div>
                <p className="text-base font-medium text-foreground">{title}</p>
                {children && (
                    <div className="mt-1 max-w-[52ch] text-sm leading-relaxed text-muted-foreground">
                        {children}
                    </div>
                )}
            </div>
            {action && (
                <Link
                    href={action.href}
                    className="press mt-1 inline-flex items-center gap-2 bg-plum px-4 py-2 text-sm font-medium text-white hover:bg-plum-deep"
                >
                    {action.label}
                </Link>
            )}
        </div>
    );
}
