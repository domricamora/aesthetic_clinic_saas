import { usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export default function PageHead({
    title,
    lede,
    image,
    imageAlt = '',
    children,
    className,
}: {
    title: ReactNode;
    lede?: ReactNode;
    /** Full URL of a photo for the background. */
    image?: string | null;
    imageAlt?: string;
    /** Actions or filters under the lede, on the card. */
    children?: ReactNode;
    className?: string;
}) {
    const { clinic } = usePage().props;
    return (
        <section
            className={cn(
                'gutter relative isolate overflow-hidden bg-linen py-16 sm:py-24',
                className,
            )}
        >
            {image && (
                <img
                    className="film-enter absolute inset-0 -z-10 size-full object-cover object-[70%_center]"
                    src={image}
                    alt={imageAlt}
                />
            )}
            <div
                data-liquid={image ? true : undefined}
                className={cn(
                    'max-w-4xl',
                    image &&
                        'glass mt-32 p-6 sm:mt-12 sm:p-12 lg:mt-0 lg:w-2/3',
                )}
            >
                <p className="eyebrow rise mb-3">{clinic.name}</p>
                <h1 className="site-title rise max-w-[22ch] text-hunter">
                    {title}
                </h1>
                {lede && (
                    <div className="rise site-lead mt-5 max-w-[56ch] text-sage-ink [--i:1]">
                        {lede}
                    </div>
                )}
                {children && <div className="mt-7">{children}</div>}
            </div>
        </section>
    );
}
