import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * The opening of every inner page: a linen title card laid on the hunter
 * table, with an optional photograph tipped in beside it. The hunter field
 * stops 4rem short of the card's foot, so the card overhangs onto the page.
 */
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
    /** Full URL of a photo for the plate beside the card (desktop only). */
    image?: string | null;
    imageAlt?: string;
    /** Actions or filters under the lede, on the card. */
    children?: ReactNode;
    className?: string;
}) {
    return (
        <section
            className={cn('relative', className)}
            style={{
                background:
                    'linear-gradient(to bottom, var(--color-hunter) calc(100% - 4rem), transparent calc(100% - 4rem))',
            }}
        >
            <div className="gutter grid gap-6 pt-6 sm:pt-12 lg:grid-cols-12 lg:pt-14">
                <div
                    className={cn(
                        'linen-stock menu-land px-6 py-8 sm:px-10 sm:py-10 lg:px-12 lg:py-12',
                        image ? 'lg:col-span-8' : 'lg:col-span-9',
                    )}
                >
                    <h1 className="max-w-[20ch] font-display text-[clamp(2.4rem,4.6vw,4.2rem)] leading-[1.02] text-balance text-hunter">
                        {title}
                    </h1>
                    {lede && (
                        <div className="mt-5 max-w-[62ch] text-[15px] leading-relaxed text-sage-ink sm:text-base">
                            {lede}
                        </div>
                    )}
                    {children && <div className="mt-7">{children}</div>}
                </div>
                {image && (
                    <div className="plate hidden lg:col-span-4 lg:block">
                        <img src={image} alt={imageAlt} />
                    </div>
                )}
            </div>
        </section>
    );
}
