<?php

namespace App\Models;

use App\Casts\AssetUrl;
use App\Models\Concerns\BelongsToOrganization;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

/**
 * A blog article: general guidance only, never a medical claim (plan.md §83).
 * The body is Markdown; the old plain-text paragraphs read the same.
 *
 * @property CarbonImmutable|null $published_at
 */
class Post extends Model
{
    use BelongsToOrganization, SoftDeletes;

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['image' => AssetUrl::class,
            'takeaways' => 'array',
            'tags' => 'array',
            'is_published' => 'boolean',
            'published_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<User, $this> the account that wrote it */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** draft | scheduled | published */
    public function status(): string
    {
        return match (true) {
            ! $this->is_published => 'draft',
            $this->published_at?->isFuture() ?? false => 'scheduled',
            default => 'published',
        };
    }

    /** Live on the site: published, and its date has come. */
    public function scopeLive(Builder $query): void
    {
        $query->where('is_published', true)->where('published_at', '<=', now());
    }

    public function html(): string
    {
        return self::markdown((string) $this->body);
    }

    /** Markdown to HTML with any raw HTML stripped and javascript: links refused. */
    public static function markdown(string $text): string
    {
        return Str::markdown($text, ['html_input' => 'strip', 'allow_unsafe_links' => false, 'max_nesting_level' => 20]);
    }

    /** @return list<string> */
    public function paragraphs(): array
    {
        return array_values(array_filter(array_map('trim', preg_split('/\n\s*\n/', (string) $this->body) ?: [])));
    }
}
