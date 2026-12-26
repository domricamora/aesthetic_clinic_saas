<?php

namespace App\Http\Controllers\Admin;

use App\Actions\Media\UploadPhoto;
use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Organization;
use App\Models\Package;
use App\Models\Promotion;
use App\Models\TreatmentCategory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Packages and promotions under Offerings (owner, 2026-10-27). A package is a
 * recipe of products and/or service sessions at one price; a promotion is
 * packages, services and products at an advertised discount for a run of
 * dates. Every item is checked against the clinic's own catalogue, so a
 * package can never point at another clinic's product or at nothing.
 */
class OfferingController extends Controller
{
    public function storePackage(Request $request): RedirectResponse
    {
        $data = $this->validatePackage($request);
        $package = DB::transaction(function () use ($data) {
            $package = Package::create($data['fields'] + ['slug' => $this->slug(Package::class, $data['fields']['name']), 'sort' => (int) Package::max('sort') + 1]);
            $this->sync($package, $data);

            return $package;
        });
        AuditLog::record('offerings.package.create', "Added the package {$package->name}", $package);

        return back()->with('success', "{$package->name} added.");
    }

    public function updatePackage(Request $request, Package $package): RedirectResponse
    {
        $data = $this->validatePackage($request, $package);
        DB::transaction(function () use ($package, $data) {
            $package->update($data['fields']);
            $this->sync($package, $data);
        });
        AuditLog::record('offerings.package.update', "Edited the package {$package->name}", $package);

        return back()->with('success', "{$package->name} saved.");
    }

    /** Receipts keep the package's name; sessions already sold stay on each client's profile. */
    public function destroyPackage(Package $package): RedirectResponse
    {
        $sold = $package->saleItems()->count();
        (new UploadPhoto('packages'))->discard($package->imagePath());
        $package->delete();
        AuditLog::record('offerings.package.delete', "Deleted the package {$package->name} ({$sold} sold)");

        return back()->with('success', "{$package->name} deleted.".($sold ? ' Receipts and clients\' sessions keep it.' : ''));
    }

    public function storePromotion(Request $request): RedirectResponse
    {
        $data = $this->validatePromotion($request);
        $promotion = DB::transaction(function () use ($data) {
            $promotion = Promotion::create($data['fields'] + ['slug' => $this->slug(Promotion::class, $data['fields']['title']), 'sort' => (int) Promotion::max('sort') + 1]);
            $this->sync($promotion, $data);

            return $promotion;
        });
        AuditLog::record('offerings.promotion.create', "Added the promotion {$promotion->title}", $promotion);

        return back()->with('success', "{$promotion->title} added.");
    }

    public function updatePromotion(Request $request, Promotion $promotion): RedirectResponse
    {
        $data = $this->validatePromotion($request);
        DB::transaction(function () use ($promotion, $data) {
            $promotion->update($data['fields']);
            $this->sync($promotion, $data);
        });
        AuditLog::record('offerings.promotion.update', "Edited the promotion {$promotion->title}", $promotion);

        return back()->with('success', "{$promotion->title} saved.");
    }

    public function destroyPromotion(Promotion $promotion): RedirectResponse
    {
        (new UploadPhoto('promotions'))->discard($promotion->imagePath());
        $promotion->delete();
        AuditLog::record('offerings.promotion.delete', "Deleted the promotion {$promotion->title}");

        return back()->with('success', "{$promotion->title} deleted. Receipts keep its name.");
    }

    public function packagePhoto(Request $request, Package $package): JsonResponse
    {
        return $this->photo($request, $package, 'packages', $package->name);
    }

    public function removePackagePhoto(Package $package): JsonResponse
    {
        return $this->removePhoto($package, 'packages');
    }

    public function promotionPhoto(Request $request, Promotion $promotion): JsonResponse
    {
        return $this->photo($request, $promotion, 'promotions', $promotion->title);
    }

    public function removePromotionPhoto(Promotion $promotion): JsonResponse
    {
        return $this->removePhoto($promotion, 'promotions');
    }

    /** @return array{fields: array<string, mixed>, items: list<array<string, mixed>>, staff: list<int>} */
    private function validatePackage(Request $request, ?Package $package = null): array
    {
        $org = (int) Organization::current()?->id;
        $data = $request->validate([
            'name' => ['required', 'string', 'max:160'],
            'treatment_category_id' => ['nullable', 'integer', Rule::exists('treatment_categories', 'id')->where('organization_id', $org)],
            'new_category' => ['nullable', 'string', 'max:80'],
            'summary' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:5000'],
            'details' => ['nullable', 'string', 'max:5000'],
            'badge' => ['nullable', 'string', 'max:40'],
            'price' => ['required', 'numeric', 'min:1', 'max:1000000'],
            'compare_at_price' => ['nullable', 'numeric', 'gt:price', 'max:1000000'],
            'valid_days' => ['nullable', 'integer', 'min:1', 'max:3650'],
            'is_active' => ['required', 'boolean'],
            'is_public' => ['required', 'boolean'],
            ...$this->termRules(),
            ...$this->itemRules($org, ['product', 'service']),
        ], $this->messages());

        return $this->split($data, 'name');
    }

    /** @return array{fields: array<string, mixed>, items: list<array<string, mixed>>, staff: list<int>} */
    private function validatePromotion(Request $request): array
    {
        $org = (int) Organization::current()?->id;
        $validator = validator($request->all(), [
            'title' => ['required', 'string', 'max:160'],
            'treatment_category_id' => ['nullable', 'integer', Rule::exists('treatment_categories', 'id')->where('organization_id', $org)],
            'new_category' => ['nullable', 'string', 'max:80'],
            'summary' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:5000'],
            'details' => ['nullable', 'string', 'max:5000'],
            'badge' => ['nullable', 'string', 'max:40'],
            'starts_on' => ['nullable', 'date'],
            'ends_on' => ['nullable', 'date', 'after_or_equal:starts_on'],
            'max_participants' => ['nullable', 'integer', 'min:1', 'max:100000'],
            'discount_type' => ['required', Rule::in(array_keys(Promotion::DISCOUNTS))],
            'discount_value' => ['required', 'numeric', 'gt:0', 'max:1000000'],
            'is_active' => ['required', 'boolean'],
            'is_public' => ['required', 'boolean'],
            ...$this->termRules(),
            ...$this->itemRules($org, ['package', 'service', 'product']),
        ], $this->messages() + [
            'ends_on.after_or_equal' => 'The end date cannot be before the start date.',
            'discount_value.gt' => 'Enter the discount: a percent, the pesos off, or the promo price.',
        ]);

        $validator->after(function (Validator $v) use ($request) {
            if ($request->input('discount_type') === 'percent' && (float) $request->input('discount_value') > 100) {
                $v->errors()->add('discount_value', 'A percent discount is at most 100.');
            }
        });

        return $this->split($validator->validate(), 'title');
    }

    /** @return array<string, list<mixed>> payment terms, shared by packages and promotions */
    private function termRules(): array
    {
        return [
            'payment_option' => ['required', Rule::in(array_keys(Package::PAYMENT_OPTIONS))],
            'max_installments' => ['nullable', 'required_if:payment_option,installment,both', 'integer', 'min:2', 'max:24'],
            'min_down_percent' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'deferred_days' => ['nullable', 'required_if:payment_option,deferred,both', 'integer', 'min:1', 'max:365'],
        ];
    }

    /**
     * @param  list<string>  $kinds
     * @return array<string, list<mixed>>
     */
    private function itemRules(int $org, array $kinds): array
    {
        return [
            // Optional: an offer can be sold before its contents are set up (owner, 2026-10-27).
            'items' => ['present', 'array', 'max:30'],
            'items.*.kind' => ['required', Rule::in($kinds)],
            'items.*.id' => ['required', 'integer', function (string $attribute, mixed $value, \Closure $fail) use ($org) {
                $index = (int) explode('.', $attribute)[1];
                $kind = request()->input("items.{$index}.kind");
                $table = ['product' => 'products', 'service' => 'treatments', 'package' => 'packages'][$kind] ?? null;
                if (! $table || ! DB::table($table)->where('organization_id', $org)->where('id', $value)->exists()) {
                    $fail('That item is not in the catalogue any more.');
                }
            }],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:1000'],
            'staff' => ['present', 'array'],
            'staff.*' => ['integer', 'distinct', Rule::exists('specialists', 'id')->where('organization_id', $org)],
        ];
    }

    /** @return array<string, string> */
    private function messages(): array
    {
        return [
            'items.*.quantity.min' => 'Each item needs at least 1.',
            'price.min' => 'A package needs a price.',
            'compare_at_price.gt' => 'The regular price is more than the package price, or leave it blank.',
            'max_installments.required_if' => 'How many installments, at most?',
            'deferred_days.required_if' => 'Within how many days is the balance due?',
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array{fields: array<string, mixed>, items: list<array<string, mixed>>, staff: list<int>}
     */
    private function split(array $data, string $nameKey): array
    {
        // The same product or service twice is one line with its quantities added.
        $items = collect($data['items'])->groupBy(fn ($i) => $i['kind'].':'.$i['id'])
            ->map(fn ($g) => ['kind' => $g[0]['kind'], 'id' => (int) $g[0]['id'], 'quantity' => (int) $g->sum('quantity')])
            ->values()->all();

        $fields = collect($data)->except(['items', 'staff', 'new_category'])->all();
        // A category typed into the form wins over the picked one and is created on the spot.
        if (filled($data['new_category'] ?? null)) {
            $fields['treatment_category_id'] = TreatmentCategory::named($data['new_category']);
        }
        $fields['details'] = array_values(array_filter(array_map('trim', explode("\n", (string) ($fields['details'] ?? '')))));
        $fields[$nameKey] = trim($fields[$nameKey]);

        // Terms that do not apply are cleared, so an old number cannot linger.
        $option = $fields['payment_option'];
        if (! in_array($option, ['installment', 'both'], true)) {
            $fields['max_installments'] = null;
        }
        if (! in_array($option, ['deferred', 'both'], true)) {
            $fields['deferred_days'] = null;
        }
        if ($option === 'none') {
            $fields['min_down_percent'] = null;
        }

        return ['fields' => $fields, 'items' => $items, 'staff' => array_map('intval', $data['staff'])];
    }

    /** @param  array{items: list<array<string, mixed>>, staff: list<int>}  $data */
    private function sync(Package|Promotion $offer, array $data): void
    {
        $offer->items()->delete();
        foreach ($data['items'] as $item) {
            $column = ['product' => 'product_id', 'service' => 'treatment_id', 'package' => 'package_id'][$item['kind']];
            $offer->items()->create(['kind' => $item['kind'], $column => $item['id'], 'quantity' => $item['quantity']]);
        }
        $offer->specialists()->sync($data['staff']);
    }

    /** @param  class-string<Model>  $model */
    private function slug(string $model, string $name): string
    {
        $base = Str::slug(str_replace('+', ' plus ', $name)) ?: 'offer';
        $slug = $base;
        for ($i = 2; $model::where('slug', $slug)->exists(); $i++) {
            $slug = "{$base}-{$i}";
        }

        return $slug;
    }

    private function photo(Request $request, Package|Promotion $offer, string $folder, string $name): JsonResponse
    {
        $data = $request->validate([
            'photo' => ['required', 'file', 'mimes:jpg,jpeg,png,webp', 'max:'.UploadPhoto::uploadLimitKilobytes()],
        ], [
            'photo.max' => 'Keep the photo under '.(round(UploadPhoto::uploadLimitKilobytes() / 1024).'MB').'.',
            'photo.required' => 'That photo was too large for this server to receive.',
            'photo.mimes' => 'A photo has to be a JPG, PNG or WebP.',
        ]);

        $path = (new UploadPhoto($folder))($data['photo'], $name, $offer->imagePath());
        $offer->update(['image' => $path]);

        return response()->json(['path' => $path, 'url' => asset(ltrim($path, '/'))]);
    }

    private function removePhoto(Package|Promotion $offer, string $folder): JsonResponse
    {
        (new UploadPhoto($folder))->discard($offer->imagePath());
        $offer->update(['image' => null]);

        return response()->json(['path' => null, 'url' => null]);
    }
}
