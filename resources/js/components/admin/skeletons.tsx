import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

/**
 * Placeholders shaped like the office's real blocks, so a screen keeps its
 * layout while figures load and nothing jumps when they arrive. Each one is
 * hidden from assistive tech; the region that loads announces itself with
 * aria-busy instead.
 */

export function KpiSkeleton({ spark = true }: { spark?: boolean }) {
    return (
        <div className="flex flex-col gap-3 border border-border bg-card p-5">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-8 w-36" />
            <Skeleton className="h-3 w-40" />
            {spark && <Skeleton className="mt-1 h-8 w-full" />}
            <Skeleton className="h-3 w-20" />
        </div>
    );
}

export function ChartSkeleton({
    height = 240,
    className,
}: {
    height?: number;
    className?: string;
}) {
    return (
        <div
            className={cn('border border-border bg-card p-5 md:p-6', className)}
        >
            <Skeleton className="h-4 w-44" />
            <Skeleton className="mt-2 h-3 w-64 max-w-full" />
            <div className="mt-6 flex items-end gap-1.5" style={{ height }}>
                {[46, 62, 38, 71, 55, 80, 64, 49, 73, 58, 85, 67].map(
                    (h, i) => (
                        <Skeleton
                            key={i}
                            className="flex-1"
                            style={{ height: `${h}%` }}
                        />
                    ),
                )}
            </div>
        </div>
    );
}

export function ListSkeleton({ rows = 5 }: { rows?: number }) {
    return (
        <ul className="divide-y divide-border border-y border-border">
            {Array.from({ length: rows }, (_, i) => (
                <li key={i} className="flex items-center gap-4 py-3.5">
                    <Skeleton className="size-9 shrink-0 rounded-full" />
                    <div className="min-w-0 flex-1 space-y-2">
                        <Skeleton className="h-3.5 w-2/5" />
                        <Skeleton className="h-3 w-3/5" />
                    </div>
                    <Skeleton className="h-3 w-14" />
                </li>
            ))}
        </ul>
    );
}

export function TableSkeleton({
    rows = 6,
    columns = 5,
}: {
    rows?: number;
    columns?: number;
}) {
    return (
        <div className="border border-border bg-card">
            <div className="flex gap-6 border-b border-border px-4 py-3">
                {Array.from({ length: columns }, (_, i) => (
                    <Skeleton key={i} className="h-3 flex-1" />
                ))}
            </div>
            {Array.from({ length: rows }, (_, r) => (
                <div
                    key={r}
                    className="flex gap-6 border-b border-border px-4 py-4 last:border-b-0"
                >
                    {Array.from({ length: columns }, (_, c) => (
                        <Skeleton
                            key={c}
                            className={cn(
                                'h-3.5 flex-1',
                                c === 0 && 'flex-[2]',
                            )}
                        />
                    ))}
                </div>
            ))}
        </div>
    );
}

/** The analytics block while a new period loads: four tiles, then two charts. */
export function AnalyticsSkeleton() {
    return (
        <div className="space-y-6" aria-hidden="true">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[0, 1, 2, 3].map((i) => (
                    <KpiSkeleton key={i} />
                ))}
            </div>
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
                <ChartSkeleton />
                <ChartSkeleton />
            </div>
        </div>
    );
}

/**
 * A whole office screen while the next one loads: a title and action, a row
 * of figures, a chart beside a list, then a table. Shown only when a move to
 * another screen takes long enough to notice.
 */
export function ScreenSkeleton() {
    return (
        <div
            className="flex flex-1 flex-col gap-6 px-4 py-6 md:px-8 md:py-8"
            aria-busy="true"
        >
            <span className="sr-only" role="status">
                Loading the next screen
            </span>
            <div
                className="flex flex-wrap items-end justify-between gap-4"
                aria-hidden="true"
            >
                <div className="space-y-2">
                    <Skeleton className="h-9 w-56" />
                    <Skeleton className="h-3.5 w-72 max-w-full" />
                </div>
                <Skeleton className="h-10 w-40" />
            </div>
            <div aria-hidden="true" className="space-y-6">
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {[0, 1, 2, 3].map((i) => (
                        <KpiSkeleton key={i} spark={false} />
                    ))}
                </div>
                <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
                    <ChartSkeleton height={200} />
                    <ListSkeleton rows={5} />
                </div>
                <TableSkeleton />
            </div>
        </div>
    );
}
