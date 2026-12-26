import { usePage } from '@inertiajs/react';

import { cn } from '@/lib/utils';
import type { Clinic } from '@/types';

/**
 * The arch mark on its own, for the sign-in screens and the app header. The
 * name is the alt text, so the link reads correctly to a screen reader.
 */
export default function AppLogoIcon({ className }: { className?: string }) {
    const { clinic } = usePage<{ clinic: Clinic }>().props;

    return (
        <img
            src={clinic.logo}
            alt={clinic.name}
            width={64}
            height={64}
            decoding="async"
            className={cn('block shrink-0', className)}
        />
    );
}
