<?php

namespace App\Http\Controllers\Admin;

use App\Actions\Media\UploadPhoto;
use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Organization;
use App\Models\Post;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The blog, managed like a simplified WordPress (owner, 2026-10-27): a list
 * with All / Published / Scheduled / Drafts / Trash, and one editor with a
 * publish box. Bodies are Markdown, rendered with raw HTML stripped
 * (Post::html), so nothing typed here can inject a script into the site.
 */
class BlogController extends Controller
{
    public const VIEWS = ['all' => 'All', 'published' => 'Published', 'scheduled' => 'Scheduled', 'draft' => 'Drafts', 'trash' => 'Trash'];

    public function index(Request $request): Response
    {
        $filters = $request->validate([
            'view' => ['nullable', Rule::in(array_keys(self::VIEWS))],
            'q' => ['nullable', 'string', 'max:80'],
            'category' => ['nullable', 'string', 'max:40'],
        ]);
        $view = $filters['view'] ?? 'all';
        $state = fn (Builder $q, string $v) => match ($v) {
            'published' => $q->where('is_published', true)->where('published_at', '<=', now()),
            'scheduled' => $q->where('is_published', true)->where('published_at', '>', now()),
            'draft' => $q->where('is_published', false),
            'trash' => $q->onlyTrashed(),
            default => $q,
        };

        $posts = Post::query()
            ->tap(fn (Builder $q) => $state($q, $view))
            ->with('user:id,name')
            ->when($filters['q'] ?? null, fn (Builder $q, string $t) => $q->where(fn (Builder $q) => $q->where('title', 'like', "%{$t}%")->orWhere('excerpt', 'like', "%{$t}%")->orWhere('body', 'like', "%{$t}%")))
            ->when($filters['category'] ?? null, fn (Builder $q, string $c) => $q->where('category', $c))
            ->orderByDesc('published_at')->orderByDesc('id')
            ->paginate(20)
            ->withQueryString()
            ->through(fn (Post $p) => [
                'id' => $p->id,
                'title' => $p->title,
                'slug' => $p->slug,
                'category' => $p->category,
                'tags' => $p->tags ?? [],
                'image' => $p->image,
                'author' => $p->author_name,
                'status' => $p->status(),
                'published_at' => $p->published_at?->toIso8601String(),
                'updated_at' => $p->updated_at?->toIso8601String(),
                'trashed' => $p->trashed(),
            ]);

        return Inertia::render('admin/blog/index', [
            'posts' => $posts,
            'filters' => ['view' => $view, 'q' => $filters['q'] ?? '', 'category' => $filters['category'] ?? ''],
            'views' => self::VIEWS,
            'counts' => collect(array_keys(self::VIEWS))->mapWithKeys(fn ($v) => [$v => $state(Post::query(), $v)->count()]),
            'categories' => Post::distinct()->orderBy('category')->pluck('category'),
        ]);
    }

    public function create(): Response
    {
        return $this->editor(new Post(['author_name' => 'Aesthetic Clinic clinical team', 'category' => 'Skin care']));
    }

    public function edit(Post $post): Response
    {
        return $this->editor($post);
    }

    public function store(Request $request): RedirectResponse
    {
        $post = Post::create($this->validated($request) + ['user_id' => $request->user()->id]);
        $this->photo($request, $post);
        AuditLog::record('content.post.create', "Wrote the blog post {$post->title}", $post);

        return to_route('admin.blog.edit', $post)->with('success', $this->said($post));
    }

    public function update(Request $request, Post $post): RedirectResponse
    {
        $post->update($this->validated($request, $post));
        $this->photo($request, $post);
        AuditLog::record('content.post.update', "Edited the blog post {$post->title}", $post);

        return back()->with('success', $this->said($post));
    }

    /** To the trash: off the site, and back with one click. */
    public function destroy(Post $post): RedirectResponse
    {
        $post->delete();
        AuditLog::record('content.post.trash', "Moved the blog post {$post->title} to the trash", $post);

        return to_route('admin.blog.index')->with('success', "{$post->title} moved to the trash.");
    }

    public function restore(int $post): RedirectResponse
    {
        $model = Post::onlyTrashed()->findOrFail($post);
        $model->restore();

        return back()->with('success', "{$model->title} restored as it was.");
    }

    public function forceDestroy(int $post): RedirectResponse
    {
        $model = Post::onlyTrashed()->findOrFail($post);
        (new UploadPhoto('journal'))->discard($model->getRawOriginal('image'));
        $model->forceDelete();
        AuditLog::record('content.post.delete', "Deleted the blog post {$model->title} for good");

        return back()->with('success', "{$model->title} deleted for good.");
    }

    /** What the article will look like, rendered the same way the site renders it. */
    public function preview(Request $request): JsonResponse
    {
        $request->validate(['body' => ['nullable', 'string', 'max:60000']]);

        return response()->json(['html' => Post::markdown((string) $request->input('body'))]);
    }

    /** A picture for the body of a post: stored as WebP, the Markdown to insert comes back. */
    public function image(Request $request): JsonResponse
    {
        $data = $request->validate([
            'photo' => ['required', 'file', 'mimes:jpg,jpeg,png,webp', 'max:'.UploadPhoto::uploadLimitKilobytes()],
        ], ['photo.mimes' => 'A photo has to be a JPG, PNG or WebP.']);

        $path = (new UploadPhoto('journal'))($data['photo'], pathinfo($data['photo']->getClientOriginalName(), PATHINFO_FILENAME) ?: 'blog-image');
        $url = asset(ltrim($path, '/'));

        return response()->json(['url' => $url, 'markdown' => "![]({$url})"]);
    }

    private function editor(Post $post): Response
    {
        return Inertia::render('admin/blog/edit', [
            'post' => [
                'id' => $post->id,
                'title' => $post->title ?? '',
                'slug' => $post->slug ?? '',
                'category' => $post->category ?? '',
                'tags' => implode(', ', $post->tags ?? []),
                'excerpt' => $post->excerpt ?? '',
                'body' => $post->body ?? '',
                'takeaways' => implode("\n", $post->takeaways ?? []),
                'author_name' => $post->author_name ?? '',
                'seo_title' => $post->seo_title ?? '',
                'seo_description' => $post->seo_description ?? '',
                'image' => $post->image,
                'is_published' => (bool) $post->is_published,
                'published_at' => $post->published_at?->timezone(config('app.timezone'))->format('Y-m-d\TH:i'),
                'status' => $post->exists ? $post->status() : 'draft',
                'url' => $post->exists ? route('blog.show', $post->slug) : null,
            ],
            'categories' => Post::withTrashed()->distinct()->orderBy('category')->pluck('category'),
            'canPublish' => request()->user()->can('blog.publish'),
        ]);
    }

    /** @return array<string, mixed> */
    private function validated(Request $request, ?Post $post = null): array
    {
        $data = $request->validate([
            'title' => ['required', 'string', 'max:160'],
            'slug' => ['nullable', 'string', 'max:180', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/', Rule::unique('posts', 'slug')->where('organization_id', $post?->organization_id ?? Organization::current()?->id)->ignore($post?->id)],
            'category' => ['required', 'string', 'max:40'],
            'tags' => ['nullable', 'string', 'max:300'],
            'excerpt' => ['required', 'string', 'max:255'],
            'body' => ['required', 'string', 'max:60000'],
            'takeaways' => ['nullable', 'string', 'max:3000'],
            'author_name' => ['required', 'string', 'max:120'],
            'seo_title' => ['nullable', 'string', 'max:70'],
            'seo_description' => ['nullable', 'string', 'max:170'],
            'is_published' => ['required', 'boolean'],
            'published_at' => ['nullable', 'date'],
            'photo' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'max:'.UploadPhoto::uploadLimitKilobytes()],
        ], ['slug.regex' => 'Lowercase letters, numbers and dashes only, like caring-for-skin-after-a-peel.']);

        // Publishing is its own right (blog.publish); without it a post stays a draft.
        $publish = (bool) $data['is_published'] && $request->user()->can('blog.publish');
        if ((bool) $data['is_published'] && ! $publish && ! $post?->is_published) {
            abort(403, 'Your role can write posts but not publish them.');
        }

        return [
            'title' => trim($data['title']),
            'slug' => ($data['slug'] ?? null) ?: ($post?->slug ?? $this->slug($data['title'])),
            'category' => trim($data['category']),
            'tags' => collect(explode(',', (string) ($data['tags'] ?? '')))->map(fn ($t) => trim($t))->filter()->unique()->take(12)->values()->all(),
            'excerpt' => $data['excerpt'],
            'body' => $data['body'],
            'takeaways' => array_values(array_filter(array_map('trim', explode("\n", (string) ($data['takeaways'] ?? ''))))),
            'author_name' => $data['author_name'],
            'seo_title' => $data['seo_title'] ?? null,
            'seo_description' => $data['seo_description'] ?? null,
            'is_published' => $publish || ((bool) $data['is_published'] && (bool) $post?->is_published),
            // A date in the future schedules it; none means now.
            'published_at' => isset($data['published_at']) ? Carbon::parse($data['published_at']) : ($post?->published_at ?? now()),
            // About 200 words a minute.
            'read_minutes' => max(1, (int) ceil(str_word_count(strip_tags($data['body'])) / 200)),
        ];
    }

    private function said(Post $post): string
    {
        return match ($post->status()) {
            'published' => "{$post->title} is live.",
            'scheduled' => "{$post->title} is scheduled for ".$post->published_at->format('j M Y, g:i A').'.',
            default => "{$post->title} saved as a draft.",
        };
    }

    private function photo(Request $request, Post $post): void
    {
        if ($request->hasFile('photo')) {
            $post->update(['image' => (new UploadPhoto('journal'))($request->file('photo'), $post->title, $post->getRawOriginal('image'))]);
        }
    }

    private function slug(string $title): string
    {
        $base = Str::slug($title) ?: 'post';
        $slug = $base;
        for ($i = 2; Post::withTrashed()->where('slug', $slug)->exists(); $i++) {
            $slug = "{$base}-{$i}";
        }

        return $slug;
    }
}
