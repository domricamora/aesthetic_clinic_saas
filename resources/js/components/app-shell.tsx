import { usePage } from '@inertiajs/react';
import type { CSSProperties, ReactNode } from 'react';
import { SidebarProvider } from '@/components/ui/sidebar';
import type { AppVariant } from '@/types';

type Props = {
    children: ReactNode;
    variant?: AppVariant;
};

export function AppShell({ children, variant = 'sidebar' }: Props) {
    const { sidebarOpen: isOpen, mediaUrl } = usePage().props;
    // The room behind the office glass (resources/css/office-glass.css).
    const backdrop = (
        <div
            aria-hidden
            className="office-backdrop"
            style={
                {
                    '--office-photo': `url("${mediaUrl}/site/botanical.jpg")`,
                } as CSSProperties
            }
        />
    );

    // Marks the whole backend, so the stylesheet can tell it apart from the
    // marketing site without either of them having to say so in every file.
    if (variant === 'header') {
        return (
            <div
                data-shell="admin"
                className="flex min-h-screen w-full flex-col"
            >
                {backdrop}
                {children}
            </div>
        );
    }

    return (
        <SidebarProvider defaultOpen={isOpen} data-shell="admin">
            {backdrop}
            {children}
        </SidebarProvider>
    );
}
