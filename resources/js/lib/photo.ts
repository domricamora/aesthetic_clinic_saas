import { useState } from 'react';

const PHOTO_EDGE = 2000;

export function photoRequestHeaders(): Record<string, string> {
    const cookie = document.cookie
        .split(';')
        .map((part) => part.trim())
        .find((part) => part.startsWith('XSRF-TOKEN='));
    const token = cookie
        ? decodeURIComponent(cookie.slice('XSRF-TOKEN='.length))
        : document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')
              ?.content;

    return {
        'X-Requested-With': 'XMLHttpRequest',
        Accept: 'application/json',
        ...(cookie
            ? { 'X-XSRF-TOKEN': token ?? '' }
            : { 'X-CSRF-TOKEN': token ?? '' }),
    };
}

function photoByteLimit(): number {
    const kilobytes = Number(
        document.querySelector<HTMLMetaElement>(
            'meta[name="photo-upload-limit"]',
        )?.content,
    );
    const limit =
        Number.isFinite(kilobytes) && kilobytes > 0 ? kilobytes : 1536;

    return Math.floor(limit * 1024 * 0.8);
}

function canvasBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
    return new Promise((resolve, reject) => {
        canvas.toBlob(
            (blob) => {
                if (blob) resolve(blob);
                else
                    reject(
                        new Error('This browser could not prepare the photo.'),
                    );
            },
            'image/webp',
            quality,
        );
    });
}

/** Shrinks large phone photos to fit the server's actual multipart upload limit. */
export async function preparePhoto(file: File): Promise<File> {
    const maxBytes = photoByteLimit();

    let image: ImageBitmap;
    try {
        image = await createImageBitmap(file);
    } catch {
        throw new Error('Choose a JPG, PNG or WebP image.');
    }

    try {
        if (
            file.size <= maxBytes &&
            Math.max(image.width, image.height) <= PHOTO_EDGE
        ) {
            return file;
        }

        const ratio = Math.min(
            1,
            PHOTO_EDGE / Math.max(image.width, image.height),
        );
        let width = Math.max(1, Math.round(image.width * ratio));
        let height = Math.max(1, Math.round(image.height * ratio));
        const canvas = document.createElement('canvas');

        for (let pass = 0; pass < 10; pass++) {
            canvas.width = width;
            canvas.height = height;
            const context = canvas.getContext('2d');
            if (!context)
                throw new Error('This browser could not prepare the photo.');
            context.drawImage(image, 0, 0, width, height);

            for (const quality of [0.86, 0.78, 0.7, 0.62, 0.54]) {
                const blob = await canvasBlob(canvas, quality);
                if (blob.size <= maxBytes) {
                    const extension =
                        blob.type === 'image/webp'
                            ? 'webp'
                            : blob.type === 'image/png'
                              ? 'png'
                              : 'jpg';

                    return new File(
                        [blob],
                        `${file.name.replace(/\.[^.]+$/, '')}.${extension}`,
                        { type: blob.type, lastModified: file.lastModified },
                    );
                }
            }

            width = Math.max(1, Math.round(width * 0.8));
            height = Math.max(1, Math.round(height * 0.8));
        }
    } finally {
        image.close();
    }

    throw new Error('That photo is still too large. Try a smaller image.');
}

/**
 * Uploads or removes one photo through the WebP endpoints (UploadPhoto), and
 * keeps the url, the busy state and the error message for the control.
 */
export function usePhotoUpload(
    uploadUrl: string,
    removeUrl: string,
    initial: string | null,
) {
    const [photo, setPhoto] = useState(initial);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const send = async (file: File) => {
        setBusy(true);
        setError('');
        try {
            const body = new FormData();
            body.append('photo', await preparePhoto(file));
            const response = await fetch(uploadUrl, {
                method: 'POST',
                body,
                headers: photoRequestHeaders(),
            });
            const payload = await response.json().catch(() => ({}));
            if (!response.ok) {
                setError(payload.message ?? 'That photo did not upload.');
            } else {
                setPhoto(payload.url);
            }
        } catch (error) {
            setError(
                error instanceof Error
                    ? error.message
                    : 'That photo did not upload.',
            );
        } finally {
            setBusy(false);
        }
    };

    const remove = async () => {
        setBusy(true);
        setError('');
        try {
            const response = await fetch(removeUrl, {
                method: 'DELETE',
                headers: photoRequestHeaders(),
            });
            if (!response.ok) throw new Error('That photo did not remove.');
            setPhoto(null);
        } catch (error) {
            setError(
                error instanceof Error
                    ? error.message
                    : 'That photo did not remove.',
            );
        } finally {
            setBusy(false);
        }
    };

    return { photo, busy, error, send, remove };
}
