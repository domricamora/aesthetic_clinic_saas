import { usePage } from '@inertiajs/react';
import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

/**
 * A muted, looping film from public/media/video, shown as a still poster for
 * visitors who ask for reduced motion.
 */
export default function Film({
    name,
    className,
}: {
    name: string;
    className?: string;
}) {
    const { mediaUrl } = usePage().props;
    const base = mediaUrl.replace(/photos$/, 'video');
    const ref = useRef<HTMLVideoElement>(null);

    useEffect(() => {
        const video = ref.current;

        if (!video) {
            return;
        }

        const query = window.matchMedia('(prefers-reduced-motion: reduce)');
        const sync = () => {
            if (query.matches) {
                video.pause();
            } else {
                void video.play().catch(() => undefined);
            }
        };

        sync();
        query.addEventListener('change', sync);

        return () => query.removeEventListener('change', sync);
    }, []);

    return (
        <video
            ref={ref}
            src={`${base}/${name}.mp4`}
            poster={`${base}/${name}.jpg`}
            muted
            loop
            playsInline
            preload="metadata"
            aria-hidden="true"
            className={cn('h-full w-full object-cover', className)}
        />
    );
}
