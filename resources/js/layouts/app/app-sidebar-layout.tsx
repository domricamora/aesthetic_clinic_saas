import { router, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { AppContent } from '@/components/app-content';
import { AppShell } from '@/components/app-shell';
import { AppSidebar } from '@/components/app-sidebar';
import { AppSidebarHeader } from '@/components/app-sidebar-header';
import CommandPalette from '@/components/admin/command-palette';
import { ScreenSkeleton } from '@/components/admin/skeletons';
import type { AppLayoutProps } from '@/types';

/**
 * True while a visit to another office screen is in flight for longer than a
 * blink. Filters, partial reloads and prefetches on the same screen never
 * count: they keep the screen and show their own loading states.
 */
function useScreenLoading(): boolean {
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        let timer = 0;
        const offStart = router.on('start', (event) => {
            const visit = event.detail.visit;

            if (
                visit.method !== 'get' ||
                visit.prefetch ||
                visit.only.length > 0 ||
                visit.url.pathname === window.location.pathname
            ) {
                return;
            }

            timer = window.setTimeout(() => setLoading(true), 150);
        });
        const offFinish = router.on('finish', () => {
            window.clearTimeout(timer);
            setLoading(false);
        });

        return () => {
            offStart();
            offFinish();
            window.clearTimeout(timer);
        };
    }, []);

    return loading;
}

export default function AppSidebarLayout({
    children,
    breadcrumbs = [],
}: AppLayoutProps) {
    // Keyed to the screen, not the url: a filter on the same screen keeps its state.
    const { component } = usePage();
    const loading = useScreenLoading();

    return (
        <AppShell variant="sidebar">
            <AppSidebar />
            <AppContent variant="sidebar" className="min-w-0 overflow-x-clip">
                <AppSidebarHeader breadcrumbs={breadcrumbs} />
                {loading ? (
                    <ScreenSkeleton />
                ) : (
                    <div
                        key={component}
                        className="page-enter flex min-w-0 flex-1 flex-col"
                    >
                        {children}
                    </div>
                )}
            </AppContent>
            <CommandPalette />
        </AppShell>
    );
}
