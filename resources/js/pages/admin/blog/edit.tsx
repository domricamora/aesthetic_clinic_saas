import { Head, Link, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    Bold,
    Heading2,
    Heading3,
    ImagePlus,
    Italic,
    Link2,
    List,
    ListOrdered,
    Quote,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Photo } from '@/components/admin/photo-field';
import { photoRequestHeaders, preparePhoto } from '@/lib/photo';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { dashboard } from '@/routes';
import blogRoutes from '@/routes/admin/blog';

type Post = {
    id: number | null;
    title: string;
    slug: string;
    category: string;
    tags: string;
    excerpt: string;
    body: string;
    takeaways: string;
    author_name: string;
    seo_title: string;
    seo_description: string;
    image: string | null;
    is_published: boolean;
    published_at: string | null;
    status: 'draft' | 'scheduled' | 'published';
    url: string | null;
};

export default function BlogEdit({
    post,
    categories,
    canPublish,
}: {
    post: Post;
    categories: string[];
    canPublish: boolean;
}) {
    const form = useForm({
        title: post.title,
        slug: post.slug,
        category: post.category,
        tags: post.tags,
        excerpt: post.excerpt,
        body: post.body,
        takeaways: post.takeaways,
        author_name: post.author_name,
        seo_title: post.seo_title,
        seo_description: post.seo_description,
        is_published: post.is_published,
        published_at: post.published_at ?? '',
        photo: null as File | null,
    });
    const [mode, setMode] = useState<'write' | 'preview'>('write');
    const [preview, setPreview] = useState('');
    const [uploading, setUploading] = useState(false);
    const [imageError, setImageError] = useState('');
    const body = useRef<HTMLTextAreaElement>(null);
    const picker = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (mode !== 'preview') return;
        fetch(blogRoutes.preview().url, {
            method: 'POST',
            headers: {
                ...photoRequestHeaders(),
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ body: form.data.body }),
        })
            .then((r) => r.json())
            .then((d) => setPreview(d.html ?? ''))
            .catch(() => setPreview('<p>The preview did not load.</p>'));
    }, [mode, form.data.body]);

    /** Wraps the selection (or inserts at the cursor) with Markdown, and puts the cursor back. */
    const wrap = (
        before: string,
        after = '',
        placeholder = 'text',
        line = false,
    ) => {
        const el = body.current;
        if (!el) return;
        const { selectionStart: start, selectionEnd: end, value } = el;
        const chosen = value.slice(start, end) || placeholder;
        const lead = line && start > 0 && value[start - 1] !== '\n' ? '\n' : '';
        const next =
            value.slice(0, start) +
            lead +
            before +
            chosen +
            after +
            value.slice(end);
        form.setData('body', next);
        requestAnimationFrame(() => {
            el.focus();
            const from = start + lead.length + before.length;
            el.setSelectionRange(from, from + chosen.length);
        });
    };

    const insertImage = async (file: File) => {
        setUploading(true);
        setImageError('');
        try {
            const data = new FormData();
            data.append('photo', await preparePhoto(file));
            const response = await fetch(blogRoutes.images().url, {
                method: 'POST',
                headers: photoRequestHeaders(),
                body: data,
            });
            const payload = await response.json().catch(() => ({}));
            if (!response.ok) {
                setImageError(
                    payload.message ?? 'That picture did not upload.',
                );
            } else {
                wrap(`\n${payload.markdown}\n`, '', '', true);
            }
        } catch (error) {
            setImageError(
                error instanceof Error
                    ? error.message
                    : 'That picture did not upload.',
            );
        } finally {
            setUploading(false);
        }
    };

    const save = (publish: boolean) => {
        form.transform((data) => ({ ...data, is_published: publish }));
        form.post(
            post.id ? blogRoutes.update(post.id).url : blogRoutes.store().url,
            { preserveScroll: true, forceFormData: true },
        );
    };

    const future =
        form.data.published_at !== '' &&
        new Date(form.data.published_at) > new Date();
    const tools: [ReactNode, string, () => void][] = [
        [<Bold key="b" className="size-4" />, 'Bold', () => wrap('**', '**')],
        [<Italic key="i" className="size-4" />, 'Italic', () => wrap('_', '_')],
        [
            <Heading2 key="h2" className="size-4" />,
            'Heading',
            () => wrap('## ', '', 'Heading', true),
        ],
        [
            <Heading3 key="h3" className="size-4" />,
            'Smaller heading',
            () => wrap('### ', '', 'Heading', true),
        ],
        [
            <List key="ul" className="size-4" />,
            'Bulleted list',
            () => wrap('- ', '', 'Point', true),
        ],
        [
            <ListOrdered key="ol" className="size-4" />,
            'Numbered list',
            () => wrap('1. ', '', 'Step', true),
        ],
        [
            <Quote key="q" className="size-4" />,
            'Quote',
            () => wrap('> ', '', 'Quote', true),
        ],
        [
            <Link2 key="a" className="size-4" />,
            'Link',
            () => wrap('[', '](https://)', 'link text'),
        ],
    ];
    const errors = form.errors as Record<string, string>;

    return (
        <>
            <Head title={post.id ? `Edit: ${post.title}` : 'New post'} />
            <div className="flex flex-1 flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
                <Link
                    href={blogRoutes.index().url}
                    className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
                >
                    <ArrowLeft className="size-4" aria-hidden /> All posts
                </Link>

                <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
                    <div className="min-w-0 space-y-5">
                        <div>
                            <Label htmlFor="title" className="sr-only">
                                Title
                            </Label>
                            <input
                                id="title"
                                value={form.data.title}
                                onChange={(e) =>
                                    form.setData('title', e.target.value)
                                }
                                placeholder="Add a title"
                                maxLength={160}
                                className="w-full border-b border-border bg-transparent pb-2 font-display text-3xl outline-none focus:border-plum md:text-4xl"
                            />
                            <InputError message={errors.title} />
                            <label className="mt-2 flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
                                Link: /blog/
                                <input
                                    value={form.data.slug}
                                    onChange={(e) =>
                                        form.setData(
                                            'slug',
                                            e.target.value
                                                .toLowerCase()
                                                .replace(/[^a-z0-9-]+/g, '-'),
                                        )
                                    }
                                    placeholder="made from the title"
                                    className="min-w-0 flex-1 border-b border-dashed border-border bg-transparent outline-none focus:border-plum"
                                    aria-label="Link"
                                />
                            </label>
                            <InputError message={errors.slug} />
                        </div>

                        <div className="border border-border">
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-2 py-1">
                                <div className="flex flex-wrap items-center">
                                    {tools.map(([icon, label, run]) => (
                                        <button
                                            key={label}
                                            type="button"
                                            title={label}
                                            aria-label={label}
                                            disabled={mode === 'preview'}
                                            onClick={run}
                                            className="grid size-9 place-items-center text-muted-foreground hover:bg-background hover:text-foreground disabled:opacity-40"
                                        >
                                            {icon}
                                        </button>
                                    ))}
                                    <button
                                        type="button"
                                        title="Add a picture"
                                        aria-label="Add a picture"
                                        disabled={
                                            mode === 'preview' || uploading
                                        }
                                        onClick={() => picker.current?.click()}
                                        className="grid size-9 place-items-center text-muted-foreground hover:bg-background hover:text-foreground disabled:opacity-40"
                                    >
                                        {uploading ? (
                                            <Spinner />
                                        ) : (
                                            <ImagePlus className="size-4" />
                                        )}
                                    </button>
                                    <input
                                        ref={picker}
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp"
                                        className="hidden"
                                        onChange={(e) => {
                                            const f = e.target.files?.[0];
                                            if (f) void insertImage(f);
                                            e.target.value = '';
                                        }}
                                    />
                                </div>
                                <div className="flex text-sm">
                                    {(['write', 'preview'] as const).map(
                                        (m) => (
                                            <button
                                                key={m}
                                                type="button"
                                                onClick={() => setMode(m)}
                                                className={cn(
                                                    'px-3 py-1.5 capitalize',
                                                    mode === m
                                                        ? 'bg-background font-medium'
                                                        : 'text-muted-foreground',
                                                )}
                                            >
                                                {m}
                                            </button>
                                        ),
                                    )}
                                </div>
                            </div>
                            {mode === 'write' ? (
                                <Textarea
                                    ref={body}
                                    value={form.data.body}
                                    onChange={(e) =>
                                        form.setData('body', e.target.value)
                                    }
                                    rows={22}
                                    className="min-h-[28rem] rounded-none border-0 font-mono text-sm leading-relaxed focus-visible:ring-0"
                                    placeholder={
                                        'Start writing. A blank line starts a new paragraph.\n\n## A heading\n\n- a point\n- another'
                                    }
                                    aria-label="Body"
                                />
                            ) : (
                                <div
                                    className="prose-article min-h-[28rem] p-5"
                                    dangerouslySetInnerHTML={{
                                        __html: preview,
                                    }}
                                />
                            )}
                        </div>
                        <InputError message={errors.body || imageError} />

                        <Field
                            id="excerpt"
                            label="Excerpt"
                            error={errors.excerpt}
                            hint="One or two sentences for the blog list and link previews."
                        >
                            <Textarea
                                id="excerpt"
                                rows={2}
                                maxLength={255}
                                value={form.data.excerpt}
                                onChange={(e) =>
                                    form.setData('excerpt', e.target.value)
                                }
                            />
                        </Field>
                        <Field
                            id="takeaways"
                            label="In short (optional)"
                            error={errors.takeaways}
                            hint="Key points, one per line, shown in a box after the article."
                        >
                            <Textarea
                                id="takeaways"
                                rows={3}
                                value={form.data.takeaways}
                                onChange={(e) =>
                                    form.setData('takeaways', e.target.value)
                                }
                            />
                        </Field>
                    </div>

                    <aside className="space-y-5">
                        <Box title="Publish">
                            <p className="text-sm">
                                Status:{' '}
                                <span className="font-medium">
                                    {post.status === 'published'
                                        ? 'Published'
                                        : post.status === 'scheduled'
                                          ? 'Scheduled'
                                          : 'Draft'}
                                </span>
                                {post.url && post.status === 'published' && (
                                    <a
                                        href={post.url}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="ml-2 text-plum underline-offset-2 hover:underline"
                                    >
                                        View
                                    </a>
                                )}
                            </p>
                            <Field
                                id="published_at"
                                label="Publish on (optional)"
                                error={errors.published_at}
                                hint="A future date schedules it. Blank is now."
                            >
                                <Input
                                    id="published_at"
                                    type="datetime-local"
                                    value={form.data.published_at}
                                    onChange={(e) =>
                                        form.setData(
                                            'published_at',
                                            e.target.value,
                                        )
                                    }
                                />
                            </Field>
                            <div className="flex flex-wrap gap-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={form.processing}
                                    onClick={() => save(false)}
                                >
                                    {post.status === 'draft'
                                        ? 'Save draft'
                                        : 'Switch to draft'}
                                </Button>
                                {canPublish && (
                                    <Button
                                        type="button"
                                        disabled={form.processing}
                                        onClick={() => save(true)}
                                        className="bg-plum text-white hover:bg-plum-deep"
                                    >
                                        {form.processing && <Spinner />}
                                        {post.status !== 'draft'
                                            ? 'Update'
                                            : future
                                              ? 'Schedule'
                                              : 'Publish'}
                                    </Button>
                                )}
                            </div>
                            {!canPublish && (
                                <p className="text-xs text-muted-foreground">
                                    Your role saves drafts; someone with
                                    publishing rights puts them live.
                                </p>
                            )}
                        </Box>

                        <Box title="Category and tags">
                            <Field
                                id="category"
                                label="Category"
                                error={errors.category}
                            >
                                <Input
                                    id="category"
                                    list="blog-categories"
                                    maxLength={40}
                                    required
                                    value={form.data.category}
                                    onChange={(e) =>
                                        form.setData('category', e.target.value)
                                    }
                                />
                                <datalist id="blog-categories">
                                    {categories.map((c) => (
                                        <option key={c} value={c} />
                                    ))}
                                </datalist>
                            </Field>
                            <Field
                                id="tags"
                                label="Tags (optional)"
                                error={errors.tags}
                                hint="Separate with commas."
                            >
                                <Input
                                    id="tags"
                                    value={form.data.tags}
                                    onChange={(e) =>
                                        form.setData('tags', e.target.value)
                                    }
                                    placeholder="aftercare, drips"
                                />
                            </Field>
                            <Field
                                id="author"
                                label="Byline"
                                error={errors.author_name}
                            >
                                <Input
                                    id="author"
                                    maxLength={120}
                                    value={form.data.author_name}
                                    onChange={(e) =>
                                        form.setData(
                                            'author_name',
                                            e.target.value,
                                        )
                                    }
                                />
                            </Field>
                        </Box>

                        <Box title="Featured image">
                            <Photo
                                current={post.image}
                                file={form.data.photo}
                                onPick={(f) => form.setData('photo', f)}
                                error={errors.photo}
                            />
                        </Box>

                        <Box title="Search engines (optional)">
                            <Field
                                id="seo_title"
                                label={`Title (${form.data.seo_title.length}/70)`}
                                error={errors.seo_title}
                            >
                                <Input
                                    id="seo_title"
                                    maxLength={70}
                                    value={form.data.seo_title}
                                    onChange={(e) =>
                                        form.setData(
                                            'seo_title',
                                            e.target.value,
                                        )
                                    }
                                    placeholder={form.data.title}
                                />
                            </Field>
                            <Field
                                id="seo_description"
                                label={`Description (${form.data.seo_description.length}/170)`}
                                error={errors.seo_description}
                            >
                                <Textarea
                                    id="seo_description"
                                    rows={3}
                                    maxLength={170}
                                    value={form.data.seo_description}
                                    onChange={(e) =>
                                        form.setData(
                                            'seo_description',
                                            e.target.value,
                                        )
                                    }
                                    placeholder={form.data.excerpt}
                                />
                            </Field>
                        </Box>
                    </aside>
                </div>
            </div>
        </>
    );
}

function Box({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="border border-border">
            <h2 className="border-b border-border bg-muted/40 px-4 py-2.5 text-sm font-medium">
                {title}
            </h2>
            <div className="space-y-4 p-4">{children}</div>
        </section>
    );
}

function Field({
    id,
    label,
    error,
    hint,
    children,
}: {
    id: string;
    label: string;
    error?: string;
    hint?: string;
    children: ReactNode;
}) {
    return (
        <div className="grid gap-1">
            <Label htmlFor={id}>{label}</Label>
            {children}
            {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
            <InputError message={error} />
        </div>
    );
}

BlogEdit.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Blog', href: blogRoutes.index() },
    ],
};
