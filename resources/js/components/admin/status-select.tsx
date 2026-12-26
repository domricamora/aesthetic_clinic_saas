import { router } from '@inertiajs/react';
import { ChevronDown } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Labels } from '@/lib/admin';
import { statusTone, useCan } from '@/lib/admin';
import { cn } from '@/lib/utils';
import appointments from '@/routes/admin/appointments';

/** Appointment status as a chip; staff who can edit change it in place. */
export default function StatusSelect({
    id,
    status,
    statuses,
    className,
}: {
    id: number;
    status: string;
    statuses: Labels;
    className?: string;
}) {
    const can = useCan();
    // Optimistic: the chip shows the new status at once and goes back if the server refuses it.
    const [shown, setShown] = useState(status);
    useEffect(() => setShown(status), [status]);
    const tone = cn(
        'inline-flex h-7 items-center border px-2.5 text-xs font-medium whitespace-nowrap',
        statusTone(shown),
        className,
    );

    if (!can('appointments.edit')) {
        return <span className={tone}>{statuses[shown] ?? shown}</span>;
    }

    return (
        <span className="relative inline-flex">
            <select
                aria-label="Appointment status"
                value={shown}
                onChange={(e) => {
                    setShown(e.target.value);
                    router.patch(
                        appointments.update(id).url,
                        { status: e.target.value },
                        {
                            preserveScroll: true,
                            preserveState: true,
                            onError: () => setShown(status),
                        },
                    );
                }}
                className={cn(
                    tone,
                    'cursor-pointer appearance-none pr-7 transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet',
                )}
            >
                {Object.entries(statuses).map(([value, label]) => (
                    <option
                        key={value}
                        value={value}
                        className="bg-background text-foreground"
                    >
                        {label}
                    </option>
                ))}
            </select>
            <ChevronDown
                aria-hidden
                className={cn(
                    'pointer-events-none absolute top-1/2 right-2 size-3.5 -translate-y-1/2',
                    shown.startsWith('in_') || shown === 'checked_in'
                        ? 'text-white'
                        : 'opacity-60',
                )}
            />
        </span>
    );
}
