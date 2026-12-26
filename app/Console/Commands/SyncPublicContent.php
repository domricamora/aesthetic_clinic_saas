<?php

namespace App\Console\Commands;

use App\Models\Branch;
use App\Models\Faq;
use App\Models\MembershipTier;
use App\Models\Organization;
use App\Models\Package;
use App\Models\Page;
use App\Models\Post;
use App\Models\Product;
use App\Models\Promotion;
use App\Models\Specialist;
use App\Models\Testimonial;
use App\Models\Treatment;
use App\Models\TreatmentCategory;
use DateTimeInterface;
use Illuminate\Console\Command;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;
use Throwable;

class SyncPublicContent extends Command
{
    protected $signature = 'clinic:content
        {action : export or import}
        {file : Snapshot path}
        {--dry-run : Validate an import and roll it back}
        {--force : Skip the production confirmation}';

    protected $description = 'Export or sync public clinic content without copying operational records';

    public function handle(): int
    {
        return match ($this->argument('action')) {
            'export' => $this->exportSnapshot(),
            'import' => $this->importSnapshot(),
            default => $this->invalidAction(),
        };
    }

    private function exportSnapshot(): int
    {
        $organization = Organization::query()
            ->where('slug', config('clinic.organization', 'aesthetic-clinic'))
            ->firstOrFail();

        $snapshot = [
            'version' => 1,
            'organization' => $organization->slug,
            'branches' => Branch::withoutGlobalScopes()->where('organization_id', $organization->id)->get()
                ->map(fn (Branch $branch) => $this->attributes($branch, [
                    'slug', 'name', 'city', 'address', 'phone', 'email', 'image', 'hours', 'map_url',
                    'is_active', 'opens_on', 'online_booking',
                ]))->all(),
            'categories' => TreatmentCategory::withoutGlobalScopes()->where('organization_id', $organization->id)->get()
                ->map(fn (TreatmentCategory $category) => $this->attributes($category, [
                    'slug', 'name', 'description', 'image', 'sort',
                ]))->all(),
            'treatments' => Treatment::withoutGlobalScopes()->where('organization_id', $organization->id)
                ->with(['category', 'specialists'])->get()->map(fn (Treatment $treatment) => $this->attributes($treatment, [
                    'slug', 'subcategory', 'name', 'summary', 'description', 'duration_minutes', 'price',
                    'promo_price', 'price_list', 'image', 'preparation', 'aftercare', 'contraindications',
                    'recommended_sessions', 'is_featured', 'is_active', 'sort',
                ]) + [
                    'category_slug' => $treatment->category?->slug,
                    'specialist_slugs' => $treatment->specialists->pluck('slug')->all(),
                ])->all(),
            'specialists' => Specialist::withoutGlobalScopes()->where('organization_id', $organization->id)
                ->with('branches')->get()->map(fn (Specialist $specialist) => $this->attributes($specialist, [
                    'slug', 'name', 'title', 'credentials', 'bio', 'photo', 'focus', 'is_active', 'sort',
                ]) + [
                    'branch_slugs' => $specialist->branches->pluck('slug')->all(),
                ])->all(),
            'testimonials' => Testimonial::withoutGlobalScopes()->where('organization_id', $organization->id)
                ->with('treatment')->get()->map(fn (Testimonial $testimonial) => $this->attributes($testimonial, [
                    'author_name', 'author_meta', 'quote', 'rating', 'is_published',
                ]) + [
                    'treatment_slug' => $testimonial->treatment?->slug,
                ])->all(),
            'faqs' => Faq::withoutGlobalScopes()->where('organization_id', $organization->id)->get()
                ->map(fn (Faq $faq) => $this->attributes($faq, ['question', 'answer', 'sort']))->all(),
            'pages' => Page::withoutGlobalScopes()->where('organization_id', $organization->id)->get()
                ->map(fn (Page $page) => $this->attributes($page, ['slug', 'title', 'summary', 'sections', 'reviewed_on']))->all(),
            'posts' => Post::withoutGlobalScopes()->where('organization_id', $organization->id)->get()
                ->map(fn (Post $post) => $this->attributes($post, [
                    'slug', 'title', 'category', 'tags', 'excerpt', 'body', 'takeaways', 'seo_title',
                    'seo_description', 'image', 'author_name', 'read_minutes', 'is_published', 'published_at',
                ]))->all(),
            'membership_tiers' => MembershipTier::withoutGlobalScopes()->where('organization_id', $organization->id)->get()
                ->map(fn (MembershipTier $tier) => $this->attributes($tier, [
                    'slug', 'name', 'tagline', 'price_monthly', 'benefits', 'note', 'is_featured', 'is_active', 'sort',
                ]))->all(),
            'products' => Product::withoutGlobalScopes()->where('organization_id', $organization->id)->get()
                ->map(fn (Product $product) => $this->attributes($product, [
                    'slug', 'name', 'category', 'description', 'price', 'image', 'is_active',
                ]))->all(),
            'packages' => Package::withoutGlobalScopes()->where('organization_id', $organization->id)
                ->with(['category', 'specialists', 'items.product', 'items.treatment'])
                ->get()->map(fn (Package $package) => $this->attributes($package, [
                    'slug', 'name', 'summary', 'description', 'details', 'badge', 'image', 'price',
                    'compare_at_price', 'valid_days', 'payment_option', 'max_installments',
                    'min_down_percent', 'deferred_days', 'is_active', 'is_public', 'sort',
                ]) + [
                    'category_slug' => $package->category?->slug,
                    'specialist_slugs' => $package->specialists->pluck('slug')->all(),
                    'items' => $package->items->map(fn ($item) => [
                        'kind' => $item->kind,
                        'quantity' => $item->quantity,
                        'treatment_slug' => $item->treatment?->slug,
                        'product_slug' => $item->product?->slug,
                    ])->all(),
                ])->all(),
            'promotions' => Promotion::withoutGlobalScopes()->where('organization_id', $organization->id)
                ->with(['category', 'specialists', 'items.product', 'items.treatment', 'items.package'])
                ->get()->map(fn (Promotion $promotion) => $this->attributes($promotion, [
                    'slug', 'title', 'summary', 'description', 'details', 'badge', 'starts_on', 'ends_on',
                    'max_participants', 'discount_type', 'discount_value', 'payment_option', 'max_installments',
                    'min_down_percent', 'deferred_days', 'image', 'is_active', 'is_public', 'sort',
                ]) + [
                    'category_slug' => $promotion->category?->slug,
                    'specialist_slugs' => $promotion->specialists->pluck('slug')->all(),
                    'items' => $promotion->items->map(fn ($item) => [
                        'kind' => $item->kind,
                        'quantity' => $item->quantity,
                        'package_slug' => $item->package?->slug,
                        'treatment_slug' => $item->treatment?->slug,
                        'product_slug' => $item->product?->slug,
                    ])->all(),
                ])->all(),
        ];

        $path = $this->argument('file');
        $json = json_encode($snapshot, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
        $directory = dirname($path);
        if (! is_dir($directory) && ! mkdir($directory, 0775, true) && ! is_dir($directory)) {
            throw new \RuntimeException("Could not create snapshot directory: $directory");
        }
        if (file_put_contents($path, $json) === false) {
            throw new \RuntimeException("Could not write public content snapshot: $path");
        }

        $this->info('Exported public content snapshot.');
        $this->line('Rows: '.collect($snapshot)->except(['version', 'organization'])->map(fn ($rows) => count($rows))->sum());

        return self::SUCCESS;
    }

    private function importSnapshot(): int
    {
        $path = $this->argument('file');
        $json = file_get_contents($path);
        if ($json === false) {
            throw new \RuntimeException("Could not read public content snapshot: $path");
        }

        $snapshot = json_decode($json, true, flags: JSON_THROW_ON_ERROR);
        if (($snapshot['version'] ?? null) !== 1 || ! is_string($snapshot['organization'] ?? null)) {
            throw new InvalidArgumentException('Unsupported or invalid public content snapshot.');
        }

        $organization = Organization::query()
            ->where('slug', $snapshot['organization'])
            ->firstOrFail();

        if (app()->environment('production') && ! $this->option('dry-run') && ! $this->option('force')
            && ! $this->confirm('Replace live public content with this snapshot?')) {
            return self::SUCCESS;
        }

        DB::beginTransaction();
        try {
            $counts = $this->applySnapshot($snapshot, (int) $organization->id);
            if ($this->option('dry-run')) {
                DB::rollBack();
                $this->info('Snapshot validated; all changes rolled back.');
            } else {
                DB::commit();
                $this->info('Public content synchronized.');
            }
        } catch (Throwable $exception) {
            DB::rollBack();
            throw $exception;
        }

        $this->table(['Content type', 'Rows'], collect($counts)->map(fn ($count, $type) => [$type, $count])->values()->all());

        return self::SUCCESS;
    }

    /**
     * @param  array<string, mixed>  $snapshot
     * @return array<string, int>
     */
    private function applySnapshot(array $snapshot, int $organizationId): array
    {
        $counts = [];
        $branchIds = [];
        foreach ($this->rows($snapshot, 'branches') as $row) {
            $slug = $this->slug($row);
            $branchIds[$slug] = $this->upsert('branches', $organizationId, $slug, $row, [
                'name', 'city', 'address', 'phone', 'email', 'image', 'hours', 'map_url', 'is_active', 'opens_on', 'online_booking',
            ]);
        }
        $counts['branches'] = count($branchIds);

        $categoryIds = [];
        foreach ($this->rows($snapshot, 'categories') as $row) {
            $slug = $this->slug($row);
            $categoryIds[$slug] = $this->upsert('treatment_categories', $organizationId, $slug, $row, [
                'name', 'description', 'image', 'sort',
            ]);
        }
        $counts['categories'] = count($categoryIds);

        $productIds = [];
        foreach ($this->rows($snapshot, 'products') as $row) {
            $slug = $this->slug($row);
            $productIds[$slug] = $this->upsert('products', $organizationId, $slug, $row, [
                'name', 'category', 'description', 'price', 'image', 'is_active',
            ]);
        }
        $counts['products'] = count($productIds);

        $treatmentRows = $this->rows($snapshot, 'treatments');
        $treatmentIds = [];
        foreach ($treatmentRows as $row) {
            $slug = $this->slug($row);
            $categorySlug = $this->requiredSlug($row['category_slug'] ?? null, 'category');
            $treatmentIds[$slug] = $this->upsert('treatments', $organizationId, $slug, $row, [
                'treatment_category_id' => $this->reference($categoryIds, $categorySlug, 'category'),
                'subcategory', 'name', 'summary', 'description', 'duration_minutes', 'price', 'promo_price',
                'price_list', 'image', 'preparation', 'aftercare', 'contraindications', 'recommended_sessions',
                'is_featured', 'is_active', 'sort',
            ]);
        }
        $this->deactivateMissing('treatments', $organizationId, $treatmentIds, ['is_active' => false]);
        $counts['treatments'] = count($treatmentIds);

        $specialistRows = $this->rows($snapshot, 'specialists');
        $specialistIds = [];
        foreach ($specialistRows as $row) {
            $slug = $this->slug($row);
            $specialistIds[$slug] = $this->upsert('specialists', $organizationId, $slug, $row, [
                'name', 'title', 'credentials', 'bio', 'photo', 'focus', 'is_active', 'sort',
            ]);
        }
        $this->deactivateMissing('specialists', $organizationId, $specialistIds, ['is_active' => false]);
        foreach ($specialistRows as $row) {
            $this->syncPivot('branch_specialist', 'specialist_id', $specialistIds[$row['slug']], 'branch_id',
                $this->references($branchIds, $row['branch_slugs'] ?? [], 'branch'));
        }
        foreach ($treatmentRows as $row) {
            $treatmentId = $treatmentIds[$row['slug']];
            foreach ($this->references($specialistIds, $row['specialist_slugs'] ?? [], 'specialist') as $specialistId) {
                DB::table('specialist_treatment')->updateOrInsert([
                    'specialist_id' => $specialistId,
                    'treatment_id' => $treatmentId,
                ]);
            }
            $allowed = $this->references($specialistIds, $row['specialist_slugs'] ?? [], 'specialist');
            DB::table('specialist_treatment')->where('treatment_id', $treatmentId)
                ->when($allowed, fn ($query) => $query->whereNotIn('specialist_id', $allowed), fn ($query) => $query)
                ->delete();
        }
        $counts['specialists'] = count($specialistIds);

        $this->syncTestimonials($this->rows($snapshot, 'testimonials'), $organizationId, $treatmentIds);
        $counts['testimonials'] = count($this->rows($snapshot, 'testimonials'));

        $this->syncFaqs($this->rows($snapshot, 'faqs'), $organizationId);
        $counts['faqs'] = count($this->rows($snapshot, 'faqs'));

        foreach ($this->rows($snapshot, 'pages') as $row) {
            $this->upsert('pages', $organizationId, $this->slug($row), $row, ['title', 'summary', 'sections', 'reviewed_on']);
        }
        $counts['pages'] = count($this->rows($snapshot, 'pages'));

        $postRows = $this->rows($snapshot, 'posts');
        $postIds = [];
        foreach ($postRows as $row) {
            $slug = $this->slug($row);
            $postIds[$slug] = $this->upsert('posts', $organizationId, $slug, $row, [
                'title', 'category', 'tags', 'excerpt', 'body', 'takeaways', 'seo_title', 'seo_description',
                'image', 'author_name', 'read_minutes', 'is_published', 'published_at',
            ]);
        }
        $this->deactivateMissing('posts', $organizationId, $postIds, ['is_published' => false]);
        $counts['posts'] = count($postIds);

        $tierRows = $this->rows($snapshot, 'membership_tiers');
        $tierIds = [];
        foreach ($tierRows as $row) {
            $slug = $this->slug($row);
            $tierIds[$slug] = $this->upsert('membership_tiers', $organizationId, $slug, $row, [
                'name', 'tagline', 'price_monthly', 'benefits', 'note', 'is_featured', 'is_active', 'sort',
            ]);
        }
        $this->deactivateMissing('membership_tiers', $organizationId, $tierIds, ['is_active' => false]);
        $counts['membership_tiers'] = count($tierIds);

        $packageRows = $this->rows($snapshot, 'packages');
        $packageIds = [];
        foreach ($packageRows as $row) {
            $slug = $this->slug($row);
            $fields = [
                'treatment_category_id' => filled($row['category_slug'] ?? null)
                    ? $this->reference($categoryIds, $row['category_slug'], 'category')
                    : null,
                'name', 'summary', 'description', 'details', 'badge', 'image', 'price', 'compare_at_price',
                'valid_days', 'payment_option', 'max_installments', 'min_down_percent', 'deferred_days', 'is_active', 'is_public', 'sort',
            ];
            $packageIds[$slug] = $this->upsert('packages', $organizationId, $slug, $row, $fields);
        }
        $this->deactivateMissing('packages', $organizationId, $packageIds, ['is_active' => false, 'is_public' => false]);
        foreach ($packageRows as $row) {
            $packageId = $packageIds[$row['slug']];
            $this->syncItems('package_items', 'package_id', $packageId, $row['items'] ?? [], $productIds, $treatmentIds, $packageIds);
            $this->syncPivot('package_specialist', 'package_id', $packageId, 'specialist_id',
                $this->references($specialistIds, $row['specialist_slugs'] ?? [], 'specialist'));
        }
        $counts['packages'] = count($packageIds);

        $promotionRows = $this->rows($snapshot, 'promotions');
        $promotionIds = [];
        foreach ($promotionRows as $row) {
            $slug = $this->slug($row);
            $fields = [
                'treatment_category_id' => filled($row['category_slug'] ?? null)
                    ? $this->reference($categoryIds, $row['category_slug'], 'category')
                    : null,
                'title', 'summary', 'description', 'details', 'badge', 'starts_on', 'ends_on', 'max_participants',
                'discount_type', 'discount_value', 'payment_option', 'max_installments', 'min_down_percent',
                'deferred_days', 'image', 'is_active', 'is_public', 'sort',
            ];
            $promotionIds[$slug] = $this->upsert('promotions', $organizationId, $slug, $row, $fields);
        }
        $this->deactivateMissing('promotions', $organizationId, $promotionIds, ['is_active' => false, 'is_public' => false]);
        foreach ($promotionRows as $row) {
            $promotionId = $promotionIds[$row['slug']];
            $this->syncItems('promotion_items', 'promotion_id', $promotionId, $row['items'] ?? [], $productIds, $treatmentIds, $packageIds);
            $this->syncPivot('promotion_specialist', 'promotion_id', $promotionId, 'specialist_id',
                $this->references($specialistIds, $row['specialist_slugs'] ?? [], 'specialist'));
        }
        $counts['promotions'] = count($promotionIds);

        return $counts;
    }

    /**
     * @param  array<string, mixed>  $row
     * @param  list<string>  $fields
     * @return array<string, mixed>
     */
    private function attributes(Model $model, array $fields): array
    {
        $attributes = $model->only($fields);
        foreach ($attributes as $field => $value) {
            if ($value instanceof DateTimeInterface) {
                $attributes[$field] = in_array($field, ['opens_on', 'reviewed_on', 'starts_on', 'ends_on'], true)
                    ? $value->format('Y-m-d')
                    : $value->format('Y-m-d H:i:s');
            }
        }
        foreach (['image', 'photo'] as $pathField) {
            if (in_array($pathField, $fields, true)) {
                $attributes[$pathField] = $model->getRawOriginal($pathField);
            }
        }

        return $attributes;
    }

    /**
     * @param  array<string, mixed>  $snapshot
     * @return list<array<string, mixed>>
     */
    private function rows(array $snapshot, string $section): array
    {
        $rows = $snapshot[$section] ?? null;
        if (! is_array($rows) || ! array_is_list($rows)) {
            throw new InvalidArgumentException("Invalid or missing '$section' in public content snapshot.");
        }

        return $rows;
    }

    /**
     * @param  array<string, mixed>  $row
     * @param  list<string>|array<string, mixed>  $fields
     */
    private function upsert(string $table, int $organizationId, string $slug, array $row, array $fields): int
    {
        $values = [];
        foreach ($fields as $key => $field) {
            if (is_int($key)) {
                if (! array_key_exists($field, $row)) {
                    throw new InvalidArgumentException("Missing '$field' for $table '$slug'.");
                }
                $values[$field] = is_array($row[$field])
                    ? json_encode($row[$field], JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR)
                    : $row[$field];
            } else {
                $values[$key] = $field;
            }
        }

        $identity = ['organization_id' => $organizationId, 'slug' => $slug];
        $existing = DB::table($table)->where($identity)->value('id');
        $values['updated_at'] = now();

        if ($existing) {
            DB::table($table)->where($identity)->update($values);

            return (int) $existing;
        }

        $values += $identity;
        $values['created_at'] = now();

        return (int) DB::table($table)->insertGetId($values);
    }

    /**
     * @param  array<string, mixed>  $row
     */
    private function slug(array $row): string
    {
        if (! is_string($row['slug'] ?? null) || trim($row['slug']) === '') {
            throw new InvalidArgumentException('A public content row is missing its slug.');
        }

        return $row['slug'];
    }

    private function requiredSlug(mixed $value, string $type): string
    {
        if (! is_string($value) || trim($value) === '') {
            throw new InvalidArgumentException("A public content row is missing its $type slug.");
        }

        return $value;
    }

    /**
     * @param  array<string, int>  $references
     */
    private function reference(array $references, string $slug, string $type): int
    {
        return $references[$slug] ?? throw new InvalidArgumentException("Unknown $type '$slug' in public content snapshot.");
    }

    /**
     * @param  array<string, int>  $references
     * @return list<int>
     */
    private function references(array $references, mixed $slugs, string $type): array
    {
        if (! is_array($slugs)) {
            throw new InvalidArgumentException("Invalid $type references in public content snapshot.");
        }

        return array_values(array_map(
            fn ($slug) => $this->reference($references, $this->requiredSlug($slug, $type), $type),
            $slugs,
        ));
    }

    /**
     * @param  array<string, int>  $incoming
     * @param  array<string, bool>  $fields
     */
    private function deactivateMissing(string $table, int $organizationId, array $incoming, array $fields): void
    {
        if ($incoming === []) {
            DB::table($table)->where('organization_id', $organizationId)->update($fields + ['updated_at' => now()]);

            return;
        }

        DB::table($table)->where('organization_id', $organizationId)
            ->whereNotIn('slug', array_keys($incoming))
            ->update($fields + ['updated_at' => now()]);
    }

    /**
     * @param  list<int>  $rightIds
     */
    private function syncPivot(string $table, string $leftColumn, int $leftId, string $rightColumn, array $rightIds): void
    {
        DB::table($table)->where($leftColumn, $leftId)->delete();
        foreach ($rightIds as $rightId) {
            DB::table($table)->insert([$leftColumn => $leftId, $rightColumn => $rightId]);
        }
    }

    /**
     * @param  list<array<string, mixed>>  $items
     * @param  array<string, int>  $productIds
     * @param  array<string, int>  $treatmentIds
     * @param  array<string, int>  $packageIds
     */
    private function syncItems(
        string $table,
        string $parentColumn,
        int $parentId,
        array $items,
        array $productIds,
        array $treatmentIds,
        array $packageIds,
    ): void {
        DB::table($table)->where($parentColumn, $parentId)->delete();

        foreach ($items as $item) {
            if (! is_array($item) || ! is_string($item['kind'] ?? null)) {
                throw new InvalidArgumentException("Invalid item in $table snapshot.");
            }

            $row = [
                $parentColumn => $parentId,
                'kind' => $item['kind'],
                'quantity' => (int) ($item['quantity'] ?? 0),
                'created_at' => now(),
                'updated_at' => now(),
            ];
            foreach (['product', 'treatment', 'package'] as $type) {
                $slugField = $type.'_slug';
                $idField = $type.'_id';
                if (filled($item[$slugField] ?? null)) {
                    $map = match ($type) {
                        'product' => $productIds,
                        'treatment' => $treatmentIds,
                        'package' => $packageIds,
                    };
                    $row[$idField] = $this->reference($map, $item[$slugField], $type);
                }
            }
            if ($row['quantity'] < 1) {
                throw new InvalidArgumentException("Invalid quantity in $table snapshot.");
            }
            DB::table($table)->insert($row);
        }
    }

    /**
     * @param  list<array<string, mixed>>  $rows
     * @param  array<string, int>  $treatmentIds
     */
    private function syncTestimonials(array $rows, int $organizationId, array $treatmentIds): void
    {
        $seen = [];
        foreach ($rows as $row) {
            $values = [
                'author_meta' => $row['author_meta'] ?? null,
                'quote' => $row['quote'] ?? '',
                'rating' => $row['rating'] ?? 5,
                'is_published' => $row['is_published'] ?? false,
                'treatment_id' => filled($row['treatment_slug'] ?? null)
                    ? $this->reference($treatmentIds, $row['treatment_slug'], 'treatment')
                    : null,
                'updated_at' => now(),
            ];
            $identity = [
                'organization_id' => $organizationId,
                'author_name' => $row['author_name'] ?? '',
                'quote' => $row['quote'] ?? '',
            ];
            $seen[json_encode([$identity['author_name'], $identity['quote']], JSON_THROW_ON_ERROR)] = true;
            $existing = DB::table('testimonials')->where($identity)->value('id');
            if ($existing) {
                DB::table('testimonials')->where('id', $existing)->update($values);
            } else {
                DB::table('testimonials')->insert($values + $identity + ['created_at' => now()]);
            }
        }

        foreach (DB::table('testimonials')->where('organization_id', $organizationId)->get(['id', 'author_name', 'quote']) as $row) {
            $key = json_encode([$row->author_name, $row->quote], JSON_THROW_ON_ERROR);
            if (! isset($seen[$key])) {
                DB::table('testimonials')->where('id', $row->id)->update(['is_published' => false, 'updated_at' => now()]);
            }
        }
    }

    /**
     * @param  list<array<string, mixed>>  $rows
     */
    private function syncFaqs(array $rows, int $organizationId): void
    {
        $questions = [];
        foreach ($rows as $row) {
            $question = $row['question'] ?? null;
            if (! is_string($question) || trim($question) === '') {
                throw new InvalidArgumentException('A FAQ is missing its question.');
            }
            $questions[] = $question;
            $identity = ['organization_id' => $organizationId, 'question' => $question];
            $values = ['answer' => $row['answer'] ?? '', 'sort' => $row['sort'] ?? 0, 'updated_at' => now()];
            if (DB::table('faqs')->where($identity)->exists()) {
                DB::table('faqs')->where($identity)->update($values);
            } else {
                DB::table('faqs')->insert($values + $identity + ['created_at' => now()]);
            }
        }

        DB::table('faqs')->where('organization_id', $organizationId)
            ->when($questions, fn ($query) => $query->whereNotIn('question', $questions), fn ($query) => $query)
            ->delete();
    }

    private function invalidAction(): int
    {
        $this->error('Action must be export or import.');

        return self::INVALID;
    }
}
