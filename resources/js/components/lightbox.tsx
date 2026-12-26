import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

export type LightboxImage = { src: string; alt: string; caption?: string };

/**
 * Full-screen photo viewer on the native <dialog>: Escape closes it, arrow
 * keys step through, and focus returns to the photo that opened it.
 */
export function Lightbox({
    images,
    index,
    onClose,
}: {
    images: LightboxImage[];
    index: number | null;
    onClose: () => void;
}) {
    const ref = useRef<HTMLDialogElement>(null);
    const [current, setCurrent] = useState(index ?? 0);
    const image = images[current];

    useEffect(() => {
        const dialog = ref.current;
        if (index === null) {
            dialog?.close();
        } else {
            setCurrent(index);
            if (!dialog?.open) dialog?.showModal();
        }
    }, [index]);

    const step = (by: number) =>
        setCurrent((c) => (c + by + images.length) % images.length);

    return (
        <dialog
            ref={ref}
            onClose={onClose}
            onKeyDown={(e) => {
                if (e.key === 'ArrowRight') step(1);
                if (e.key === 'ArrowLeft') step(-1);
            }}
            onClick={(e) =>
                e.target === e.currentTarget && ref.current?.close()
            }
            className="lightbox m-0 h-dvh max-h-none w-screen max-w-none bg-transparent p-0 backdrop:bg-black/85"
            aria-label={image?.alt ?? 'Photo'}
        >
            {image && (
                <figure className="pointer-events-none flex h-full flex-col items-center justify-center gap-3 p-4 md:p-12">
                    <img
                        key={image.src}
                        src={image.src}
                        alt={image.alt}
                        className="lightbox-image pointer-events-auto max-h-[85dvh] max-w-full object-contain"
                    />
                    {(image.caption || images.length > 1) && (
                        <figcaption className="text-center text-sm text-white/80">
                            {image.caption}
                            {images.length > 1 && (
                                <span className="ml-2 text-white/60 tabular-nums">
                                    {current + 1} / {images.length}
                                </span>
                            )}
                        </figcaption>
                    )}
                </figure>
            )}
            <button
                type="button"
                onClick={() => ref.current?.close()}
                className="press absolute top-3 right-3 grid size-11 place-items-center bg-black/50 text-white hover:bg-black/70"
                aria-label="Close"
            >
                <X className="size-5" aria-hidden />
            </button>
            {images.length > 1 && (
                <>
                    <button
                        type="button"
                        onClick={() => step(-1)}
                        className="press absolute top-1/2 left-2 grid size-11 -translate-y-1/2 place-items-center bg-black/50 text-white hover:bg-black/70"
                        aria-label="Previous photo"
                    >
                        <ChevronLeft className="size-5" aria-hidden />
                    </button>
                    <button
                        type="button"
                        onClick={() => step(1)}
                        className="press absolute top-1/2 right-2 grid size-11 -translate-y-1/2 place-items-center bg-black/50 text-white hover:bg-black/70"
                        aria-label="Next photo"
                    >
                        <ChevronRight className="size-5" aria-hidden />
                    </button>
                </>
            )}
        </dialog>
    );
}

/** A single photo that opens in the lightbox when clicked. */
export function Zoomable({
    src,
    alt,
    caption,
    className,
    children,
}: {
    src: string;
    alt: string;
    caption?: string;
    className?: string;
    children?: ReactNode;
}) {
    const [open, setOpen] = useState<number | null>(null);

    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(0)}
                className={`cursor-zoom-in ${className ?? ''}`}
                aria-label={`Enlarge ${alt}`}
            >
                {children ?? (
                    <img
                        src={src}
                        alt={alt}
                        className="h-full w-full object-cover"
                    />
                )}
            </button>
            <Lightbox
                images={[{ src, alt, caption }]}
                index={open}
                onClose={() => setOpen(null)}
            />
        </>
    );
}
