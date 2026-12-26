<?php

namespace App\Support;

use App\Models\Package;
use App\Models\Promotion;
use App\Models\Treatment;
use Illuminate\Validation\ValidationException;

/**
 * What can be booked (owner, 2026-10-27): every service on the menu, every
 * package and every running promotion, each at the price it is sold for.
 * A package or promotion books the time of its first service (with that
 * service's staff); one with no service in it books a 60-minute visit with
 * anyone at the branch.
 */
final class Bookable
{
    public const VISIT_MINUTES = 60;

    /**
     * One list for the booking forms. `key` is "service:12", "package:3", "promotion:5".
     * The website ($public) lists only what is live there: services on the
     * menu, packages on sale and shown on the website, promotions running
     * and shown. The desk also gets packages sold at the till only.
     *
     * @return list<array<string, mixed>>
     */
    public static function options(bool $public = true): array
    {
        $services = Treatment::where('is_active', true)->orderBy('sort')->with('category:id,name')->get()
            ->map(fn (Treatment $t) => [
                'key' => "service:{$t->id}",
                'kind' => 'service',
                'id' => $t->id,
                'name' => $t->name,
                'group' => $t->category?->name ?? 'Other',
                'price' => $t->currentPrice(),
                'regular' => $t->isOnPromo() ? (float) $t->price : null,
                'treatment_id' => $t->id,
                'duration_minutes' => (int) $t->duration_minutes,
                'image' => $t->publicImageUrl(),
            ]);

        $packages = Package::where('is_active', true)->when($public, fn ($q) => $q->where('is_public', true))->with('items.treatment')->orderBy('sort')->get()
            ->map(function (Package $p) {
                $timing = self::timingOf($p->items);

                return [
                    'key' => "package:{$p->id}",
                    'kind' => 'package',
                    'id' => $p->id,
                    'name' => $p->name,
                    'group' => 'Packages',
                    'price' => $p->price,
                    'regular' => $p->regularPrice(),
                    'treatment_id' => $timing?->id,
                    'duration_minutes' => (int) ($timing->duration_minutes ?? self::VISIT_MINUTES),
                    'image' => $p->image,
                ];
            });

        $promotions = Promotion::where('is_active', true)->where('is_public', true)->with(['items.treatment', 'items.package.items.treatment'])->orderBy('sort')->get()
            ->filter(fn (Promotion $p) => $p->state() === 'running')
            ->map(function (Promotion $p) {
                $timing = self::timingOf($p->items);
                $price = $p->price();

                return [
                    'key' => "promotion:{$p->id}",
                    'kind' => 'promotion',
                    'id' => $p->id,
                    'name' => $p->title,
                    'group' => 'Promotions',
                    'price' => $price,
                    'regular' => $p->regularTotal() > $price ? $p->regularTotal() : null,
                    'treatment_id' => $timing?->id,
                    'duration_minutes' => (int) ($timing->duration_minutes ?? self::VISIT_MINUTES),
                    'image' => $p->image,
                ];
            });

        return $packages->concat($promotions)->concat($services)->values()->all();
    }

    /**
     * The service that sets the time and the staff for a booking, the package
     * or promotion booked, and the name the diary shows.
     *
     * With $public, only what the website lists can be booked: a request
     * naming anything else is refused, whatever was posted.
     *
     * @param  array<string, mixed>  $data  treatment_id, or package_id / promotion_id
     * @return array{treatment: Treatment, package: ?Package, promotion: ?Promotion, name: string}
     */
    public static function resolve(array $data, bool $public = false): array
    {
        if (! empty($data['package_id'])) {
            $package = Package::where('is_active', true)->when($public, fn ($q) => $q->where('is_public', true))->with('items.treatment')->find((int) $data['package_id'])
                ?? throw ValidationException::withMessages(['package_id' => 'That package is no longer offered.']);

            return ['treatment' => self::timingOf($package->items) ?? self::visit($package->name), 'package' => $package, 'promotion' => null, 'name' => $package->name];
        }

        if (! empty($data['promotion_id'])) {
            $promotion = Promotion::with(['items.treatment', 'items.package.items.treatment'])->find((int) $data['promotion_id']);
            if (! $promotion || $promotion->state() !== 'running' || ($public && ! $promotion->is_public)) {
                throw ValidationException::withMessages(['promotion_id' => 'That promotion is not running.']);
            }

            return ['treatment' => self::timingOf($promotion->items) ?? self::visit($promotion->title), 'package' => null, 'promotion' => $promotion, 'name' => $promotion->title];
        }

        $treatment = Treatment::when($public, fn ($q) => $q->where('is_active', true))->find((int) ($data['treatment_id'] ?? 0))
            ?? throw ValidationException::withMessages(['treatment_id' => $public ? 'That treatment is not on the menu.' : 'Choose a treatment.']);

        return ['treatment' => $treatment, 'package' => null, 'promotion' => null, 'name' => $treatment->name];
    }

    /** The first service in a package or promotion (looking inside its packages too). */
    private static function timingOf(iterable $items): ?Treatment
    {
        foreach ($items as $item) {
            if ($item->kind === 'service' && $item->treatment) {
                return $item->treatment;
            }
            if ($item->kind === 'package' && $item->package) {
                $inner = self::timingOf($item->package->items);
                if ($inner) {
                    return $inner;
                }
            }
        }

        return null;
    }

    /** An unsaved stand-in: a visit of the standard length, open to anyone at the branch. */
    private static function visit(string $name): Treatment
    {
        return new Treatment(['name' => $name, 'duration_minutes' => self::VISIT_MINUTES]);
    }
}
