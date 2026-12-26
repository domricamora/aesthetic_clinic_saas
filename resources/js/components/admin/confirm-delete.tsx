import { router } from '@inertiajs/react';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';

export function ConfirmDelete({
    name,
    url,
    note,
}: {
    name: string;
    url: string;
    note: string;
}) {
    const [asking, setAsking] = useState(false);
    const [busy, setBusy] = useState(false);

    if (!asking) {
        return (
            <Button
                type="button"
                size="sm"
                variant="ghost"
                className="gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => setAsking(true)}
                aria-label={`Delete ${name}`}
            >
                <Trash2 className="size-4" aria-hidden />
                <span>Delete</span>
            </Button>
        );
    }

    return (
        <div
            role="group"
            aria-label={`Confirm deleting ${name}`}
            className="flex max-w-[18rem] flex-col items-end gap-1 text-right"
        >
            <p className="text-sm">Delete {name}?</p>
            <div className="flex flex-wrap justify-end gap-1">
                <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    disabled={busy}
                    onClick={() => {
                        setBusy(true);
                        router.delete(url, {
                            preserveScroll: true,
                            onFinish: () => setBusy(false),
                        });
                    }}
                >
                    Yes, delete
                </Button>
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => setAsking(false)}
                >
                    No
                </Button>
            </div>
            <p className="max-w-full text-xs text-muted-foreground">{note}</p>
        </div>
    );
}
