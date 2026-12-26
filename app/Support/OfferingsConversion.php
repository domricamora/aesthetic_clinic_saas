<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Moves the old promotion rows (one table for offers of every kind) onto the
 * new schema (owner, 2026-10-27): a bundle sold at one price becomes a
 * package with its services as sessions; a discount or a sale stays a
 * promotion and gets its items and its advertised discount.
 *
 * Items are matched to the menu by slug. An offer line with no service on the
 * menu (Slimming Dome, Vita Boost, Emslim...) stays in the package's details
 * in words until the office adds that service. Rows the office has deleted are
 * skipped; rows it has added since stay promotions as they are. Safe to run
 * twice: a row already converted has items, or is gone.
 */
final class OfferingsConversion
{
    /** Terms on the bigger programs, for the office to adjust (builder's call). */
    private const PLAN_TERMS = ['payment_option' => 'both', 'max_installments' => 3, 'min_down_percent' => 30, 'deferred_days' => 30];

    /**
     * row slug => what it becomes. 'packages': [name or null for the row's own, price, items, extras].
     * Items: [kind, slug, quantity].
     */
    public const MAP = [
        'nad-bermonths-promo' => [
            'promotion' => ['discount' => ['price', 5499], 'items' => [['service', 'nad-iv-therapy', 1]]],
            'packages' => [['NAD+ IV Therapy: buy 8, get 2 free', 43992, [['service', 'nad-iv-therapy', 10]], ['badge' => 'Bermonths promo', 'terms' => true]]],
        ],
        '90-day-body-slim-down' => ['packages' => [[null, 40000, [['service', 'emsculpture', 4], ['service', 'peach-bottle', 1]], ['compare' => 60000, 'terms' => true]]]],
        '30-days-slimming-program' => ['packages' => [[null, 35000, [], ['terms' => true]]]],
        'fat-kill-3-day-sale' => ['packages' => [[null, 14999, [['service', 'cryolipolysis', 5], ['service', 'meso-lipo', 5]], ['terms' => true]]]],
        'ultimate-slimming-package' => ['packages' => [[null, 14999, [['service', 'meso-lipo', 5], ['service', 'exilift-ultra-360', 5], ['service', 'emsculpture', 5]], ['terms' => true]]]],
        'slimming-fit-iv-push' => ['packages' => [[null, 8888, []]]],
        'get-glow-drip' => ['packages' => [[null, 7499, [['service', 'platinum-drip', 3], ['service', 'nad-iv-therapy', 3]]]]],
        'nad-facial-skin-booster' => ['packages' => [[null, 12500, [['service', 'nad-iv-therapy', 1]]]]],
        'ultimate-ua-whitening-package' => ['packages' => [[null, 9999, [['service', 'diode-laser-hair-removal', 10]]]]],
        'aqua-sponge-peel-4-sessions' => ['packages' => [[null, 10000, [['service', 'aqua-sponge-peel', 4]]]]],
        'gluta-drip-packages' => ['packages' => [
            ['Gluta Drip Bronze: 5+1', 3699, [['service', 'gluta-drip-bronze', 6]]],
            ['Gluta Drip Bronze: 10+3', 7299, [['service', 'gluta-drip-bronze', 13]]],
            ['Gluta Drip Gold: 5+1', 7299, [['service', 'gluta-drip-gold', 6]]],
            ['Gluta Drip Gold: 10+3', 14499, [['service', 'gluta-drip-gold', 13]], ['terms' => true]],
            ['Diamond Drip: 5+1', 9999, [['service', 'diamond-drip', 6]]],
            ['Diamond Drip: 10+3', 19999, [['service', 'diamond-drip', 13]], ['terms' => true]],
            ['Platinum Drip: 5+1', 14000, [['service', 'platinum-drip', 6]], ['terms' => true]],
            ['Platinum Drip: 10+3', 26000, [['service', 'platinum-drip', 13]], ['terms' => true]],
        ]],
        'lumin-seoul-drip-5-plus-1' => ['packages' => [[null, 12500, [['service', 'lumin-seoul-drip', 6]]]]],
        'hikari-drip-premium-5-plus-1' => ['packages' => [[null, 12500, [['service', 'hikari-drip-premium', 6]]]]],
        'namiko-fusion-drip-packages' => ['packages' => [
            ['Wave Fusion Drip: 5 sessions', 9000, [['service', 'namiko-fusion-drip', 5]]],
            ['Wave Fusion Drip: 10 sessions', 15000, [['service', 'namiko-fusion-drip', 10]], ['terms' => true]],
        ]],
        'sakura-kiyoshi-drip-packages' => ['packages' => [
            ['Blossom Drip: 5 sessions', 11499, [['service', 'sakura-kiyoshi-drip', 5]]],
            ['Blossom Drip: 10 sessions', 17999, [['service', 'sakura-kiyoshi-drip', 10]], ['terms' => true]],
        ]],
        'cinderella-drips-5-plus-1' => ['packages' => [
            ['Midnight Glow Drip: buy 5 + 1 free', 11000, [['service', 'cinderella-drip', 6]]],
            ['Midnight Glow and Slim Drip: buy 5 + 1 free', 12500, [['service', 'cinderella-skinny-drip', 6]]],
        ]],
        'nctf-skin-booster-5000' => ['promotion' => ['discount' => ['price', 5000], 'items' => [['service', 'nctf-skin-booster', 1]]]],
        '12d-hifu-20-off' => ['promotion' => ['discount' => ['percent', 20], 'items' => [['service', '12d-hifu', 1]]]],
        'thermage-20-off' => ['promotion' => ['discount' => ['percent', 20], 'items' => [['service', 'thermage', 1]]]],
        'vaginal-rejuvenation-30-off' => ['promotion' => ['discount' => ['percent', 30], 'items' => [['service', 'vaginal-rejuvenation', 1]]]],
    ];

    public static function run(): void
    {
        foreach (DB::table('promotions')->orderBy('id')->get() as $row) {
            if (DB::table('promotion_items')->where('promotion_id', $row->id)->exists()) {
                continue; // converted already, or set up by the office
            }

            $plan = self::MAP[$row->slug] ?? null;

            if (! $plan) {
                // Added by the office since: keep it, with its one service as its item.
                if ($row->treatment_id ?? null) {
                    self::addItem('promotion_items', ['promotion_id' => $row->id], 'service', (int) $row->treatment_id, 1);
                }

                continue;
            }

            foreach ($plan['packages'] ?? [] as $i => $package) {
                self::makePackage($row, $package, $i);
            }

            if (isset($plan['promotion'])) {
                [$type, $value] = $plan['promotion']['discount'];
                DB::table('promotions')->where('id', $row->id)->update(['discount_type' => $type, 'discount_value' => $value, 'updated_at' => now()]);
                foreach ($plan['promotion']['items'] as [$kind, $slug, $quantity]) {
                    if ($id = self::find($row->organization_id, $kind, $slug)) {
                        self::addItem('promotion_items', ['promotion_id' => $row->id], $kind, $id, $quantity);
                    }
                }
            } else {
                // Entirely a package now; old receipts keep their text.
                DB::table('promotions')->where('id', $row->id)->delete();
            }
        }
    }

    /** @param  array{0: ?string, 1: int|float, 2: list<array{0: string, 1: string, 2: int}>, 3?: array<string, mixed>}  $package */
    private static function makePackage(object $row, array $package, int $index): void
    {
        [$name, $price, $items] = $package;
        $extra = $package[3] ?? [];
        $org = $row->organization_id;
        $own = $name === null;
        $name ??= $row->title;
        // "5+1" reads as 5-plus-1 in a link, not 51.
        $slug = self::slug($org, $own ? $row->slug : Str::slug(str_replace('+', ' plus ', $name)));

        $resolved = [];
        foreach ($items as [$kind, $itemSlug, $quantity]) {
            if ($id = self::find($org, $kind, $itemSlug)) {
                $resolved[] = [$kind, $id, $quantity];
            }
        }
        $firstService = collect($resolved)->firstWhere(0, 'service');

        $packageId = DB::table('packages')->insertGetId([
            'organization_id' => $org,
            'treatment_category_id' => $firstService ? DB::table('treatments')->where('id', $firstService[1])->value('treatment_category_id') : null,
            'name' => mb_substr($name, 0, 160),
            'slug' => $slug,
            'summary' => $own ? $row->summary : null,
            'description' => $row->description,
            // The offer's own lines for the row itself; derived tiers list their items instead.
            'details' => $own ? $row->details : null,
            'badge' => $extra['badge'] ?? ($row->badge === 'Package' ? null : $row->badge),
            'image' => $row->image,
            'price' => $price,
            'compare_at_price' => $extra['compare'] ?? null,
            'is_active' => $row->is_active,
            'is_public' => true,
            'sort' => ((int) $row->sort) * 10 + $index,
            'created_at' => now(),
            'updated_at' => now(),
        ] + (($extra['terms'] ?? false) ? self::PLAN_TERMS : []));

        foreach ($resolved as [$kind, $id, $quantity]) {
            self::addItem('package_items', ['package_id' => $packageId], $kind, $id, $quantity);
        }
    }

    private static function find(int $org, string $kind, string $slug): ?int
    {
        $table = ['service' => 'treatments', 'product' => 'products', 'package' => 'packages'][$kind];

        return DB::table($table)->where('organization_id', $org)->where('slug', $slug)->value('id');
    }

    /** @param  array<string, int>  $owner */
    private static function addItem(string $table, array $owner, string $kind, int $id, int $quantity): void
    {
        $column = ['service' => 'treatment_id', 'product' => 'product_id', 'package' => 'package_id'][$kind];

        DB::table($table)->insert($owner + ['kind' => $kind, $column => $id, 'quantity' => $quantity, 'created_at' => now(), 'updated_at' => now()]);
    }

    private static function slug(int $org, string $base): string
    {
        $base = $base ?: 'package';
        $slug = $base;
        for ($i = 2; DB::table('packages')->where('organization_id', $org)->where('slug', $slug)->exists(); $i++) {
            $slug = "{$base}-{$i}";
        }

        return $slug;
    }
}
