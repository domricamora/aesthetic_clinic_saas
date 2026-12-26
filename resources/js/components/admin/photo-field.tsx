import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { preparePhoto } from '@/lib/photo';
import { useEffect, useState } from 'react';

/** A photo picked with a form and saved with it (multipart), with a preview. */
export function Photo({
    current,
    file,
    onPick,
    error,
    id = 'photo',
}: {
    current: string | null;
    file: File | null;
    onPick: (file: File | null) => void;
    error?: string;
    id?: string;
}) {
    const [preview, setPreview] = useState(current);
    const [preparing, setPreparing] = useState(false);
    const [prepareError, setPrepareError] = useState('');

    useEffect(() => {
        if (!file) {
            setPreview(current);

            return;
        }

        const url = URL.createObjectURL(file);
        setPreview(url);

        return () => URL.revokeObjectURL(url);
    }, [current, file]);

    return (
        <div className="space-y-2">
            <Label htmlFor={id}>Photo</Label>
            {preview ? (
                <img
                    src={preview}
                    alt=""
                    className="aspect-[4/3] w-full border border-border object-cover"
                />
            ) : (
                <div className="flex aspect-[4/3] w-full items-center justify-center border border-dashed border-border text-sm text-muted-foreground">
                    No photo yet
                </div>
            )}
            <Input
                id={id}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={preparing}
                onChange={(e) => {
                    const picked = e.target.files?.[0] ?? null;
                    e.target.value = '';
                    setPrepareError('');
                    if (!picked) {
                        onPick(null);
                        return;
                    }
                    setPreparing(true);
                    void preparePhoto(picked)
                        .then(onPick)
                        .catch((cause: unknown) =>
                            setPrepareError(
                                cause instanceof Error
                                    ? cause.message
                                    : 'That photo could not be prepared.',
                            ),
                        )
                        .finally(() => setPreparing(false));
                }}
            />
            <p className="text-xs text-muted-foreground">
                {preparing
                    ? 'Preparing photo...'
                    : 'JPG, PNG or WebP. Saved with the rest of the form.'}
            </p>
            {(error || prepareError) && (
                <p className="text-sm text-destructive">
                    {error || prepareError}
                </p>
            )}
        </div>
    );
}
