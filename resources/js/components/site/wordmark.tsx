import { usePage } from '@inertiajs/react';
import { cn } from '@/lib/utils';
import type { Clinic } from '@/types';

/**
 * The clinic's logo: the arch mark, the name in the display face and the
 * descriptor in small tracked capitals. `name={null}` shows the mark alone.
 */
export default function Wordmark({
    name,
    descriptor,
    className,
    markClassName,
    nameClassName,
    variant = 'dark',
}: {
    name?: string | null;
    descriptor?: string | null;
    className?: string;
    markClassName?: string;
    nameClassName?: string;
    variant?: 'dark' | 'light';
}) {
    const { clinic } = usePage<{ clinic: Clinic }>().props;
    const light = variant === 'light';

    // Absolute urls from the server: a relative path breaks on nested pages.
    const mark = (
        <img
            src={light ? clinic.logo_light : clinic.logo}
            alt={name === null ? clinic.name : ''}
            width={64}
            height={64}
            decoding="async"
            className={cn('block shrink-0', markClassName ?? 'size-10')}
        />
    );

    if (name === null) {
        return (
            <span className={cn('inline-flex items-center', className)}>
                {mark}
            </span>
        );
    }

    return (
        <span className={cn('inline-flex items-center gap-3', className)}>
            {mark}
            <span className="flex min-w-0 flex-col">
                <span
                    className={cn(
                        'font-brand text-[1.35rem] leading-none whitespace-nowrap',
                        light ? 'text-eggshell' : 'text-hunter',
                        nameClassName,
                    )}
                >
                    {name ?? clinic.short_name}
                </span>
                {descriptor !== null && (
                    <span
                        className={cn(
                            'mt-1.5 font-sans text-[0.62rem] font-medium tracking-[0.24em] whitespace-nowrap uppercase',
                            light ? 'text-sand' : 'text-sage-ink',
                        )}
                    >
                        {descriptor ?? clinic.descriptor}
                    </span>
                )}
            </span>
        </span>
    );
}
