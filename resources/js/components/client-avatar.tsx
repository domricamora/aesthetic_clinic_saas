import { cn } from '@/lib/utils';

/** A client's photo, or their initials on a pale disc. Avatars are the one round thing. */
export default function ClientAvatar({
    name,
    photo,
    className,
}: {
    name: string;
    photo: string | null;
    className?: string;
}) {
    const initials = name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0])
        .join('')
        .toUpperCase();

    return photo ? (
        <img
            src={photo}
            alt=""
            className={cn('shrink-0 rounded-full object-cover', className)}
        />
    ) : (
        <span
            aria-hidden
            className={cn(
                'grid shrink-0 place-items-center rounded-full bg-ice font-medium text-plum',
                className,
            )}
        >
            {initials}
        </span>
    );
}
