<?php

namespace App\Http\Controllers\Site;

use App\Http\Controllers\Controller;
use App\Models\Branch;
use App\Models\Employee;
use App\Models\Faq;
use App\Models\MembershipTier;
use App\Models\Package;
use App\Models\Page;
use App\Models\Promotion;
use App\Models\Specialist;
use App\Models\Testimonial;
use App\Models\Treatment;
use App\Models\TreatmentCategory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class PageController extends Controller
{
    public function home(): Response
    {
        // The catalogue also shows upcoming promotions. Only feature one clients can book today.
        $offer = Promotion::showable()->orderBy('sort')->orderBy('id')
            ->lazy()->first(fn (Promotion $promotion) => $promotion->state() === 'running');

        return Inertia::render('home', [
            'categories' => TreatmentCategory::orderBy('sort')->withCount(['treatments'])->get(['id', 'name', 'slug', 'description', 'image']),
            'featured' => $this->publicTreatments($this->activeTreatments()->where('is_featured', true)->get()),
            'bookable' => $this->publicTreatments($this->activeTreatments()->get()),
            'branches' => $this->branches(),
            'specialists' => $this->specialists(),
            // Not rendered by the page: the SEO composer writes them into the FAQPage schema.
            'faqs' => Faq::orderBy('sort')->get(['id', 'question', 'answer']),
            'offers' => $offer ? [self::promotion($offer->load([
                'category', 'items.package.category', 'items.treatment.category', 'items.product',
            ]))] : [],
        ]);
    }

    public function treatments(): Response
    {
        return Inertia::render('treatments/index', [
            'categories' => TreatmentCategory::orderBy('sort')->with(['treatments' => fn ($q) => $q
                ->select(['id', 'treatment_category_id', 'subcategory', 'name', 'slug', 'summary', 'duration_minutes', 'price', 'promo_price', 'image', 'recommended_sessions'])
                ->withCount(['appointments as popularity' => fn (Builder $appointments) => $appointments->whereNotIn('status', ['cancelled', 'no_show', 'rescheduled'])])])->get(['id', 'name', 'slug', 'description', 'image'])
                ->each(function (TreatmentCategory $category) {
                    $category->setRelation('treatments', $this->publicTreatments($category->treatments));
                }),
        ]);
    }

    public function packages(): Response
    {
        return Inertia::render('packages/index', [
            'packages' => Package::where('is_active', true)->where('is_public', true)
                ->with(['category:id,name,slug,sort', 'items.treatment:id,name,price', 'items.product:id,name,price'])
                ->withCount(['appointments as popularity' => fn (Builder $appointments) => $appointments->whereNotIn('status', ['cancelled', 'no_show', 'rescheduled'])])
                ->orderBy('sort')->get()
                ->map(fn (Package $p) => self::packageCard($p))->values(),
        ]);
    }

    public function treatment(string $slug): Response
    {
        $treatment = Treatment::where('slug', $slug)->where('is_active', true)->with('category:id,name,slug')->firstOrFail();

        return Inertia::render('treatments/show', [
            'treatment' => $this->publicTreatment($treatment),
            'related' => $this->publicTreatments(Treatment::where('treatment_category_id', $treatment->treatment_category_id)->where('id', '!=', $treatment->id)->where('is_active', true)->orderBy('sort')->limit(3)->get(['id', 'name', 'slug', 'summary', 'price', 'promo_price', 'image', 'duration_minutes'])),
            'specialists' => $this->specialists(),
        ]);
    }

    /** About: who the clinic is, how it works, who looks after you (plan.md §2). */
    public function about(): Response
    {
        return Inertia::render('about', [
            'specialists' => $this->specialists(everyone: true),
            'branches' => $this->branches(),
            'testimonials' => Testimonial::where('is_published', true)->latest('id')->limit(3)->get(['id', 'author_name', 'author_meta', 'quote', 'rating']),
            'faqs' => Faq::orderBy('sort')->limit(4)->get(['id', 'question', 'answer']),
            'treatmentCount' => $this->activeTreatments()->count(),
        ]);
    }

    /** Doctors and specialists: practitioners only, the front desk stays on About. */
    /** Membership: the monthly tiers and what they include (plan.md §36). */
    public function membership(): Response|RedirectResponse
    {
        // No plan on offer: the page would sell nothing, so send people to the offers.
        if (MembershipTier::where('is_active', true)->doesntExist()) {
            return redirect()->route('promotions');
        }

        return Inertia::render('membership', [
            'tiers' => MembershipTier::where('is_active', true)->orderBy('sort')->get(['id', 'name', 'slug', 'tagline', 'price_monthly', 'benefits', 'note', 'is_featured']),
            'branches' => $this->branches(),
            'bookable' => $this->activeTreatments()->get(),
            'faqs' => Faq::orderBy('sort')->get(['id', 'question', 'answer']),
        ]);
    }

    /** Promotions and packages, each with what it includes and when it ends. */
    public function promotions(): Response
    {
        return Inertia::render('promotions', [
            'promotions' => Promotion::showable()->orderBy('sort')
                ->with([
                    'category:id,name,slug,sort',
                    'items.package.category:id,name,slug,sort',
                    'items.treatment:id,treatment_category_id,name,slug,price',
                    'items.treatment.category:id,name,slug,sort',
                    'items.product:id,name,price',
                ])
                ->withCount(['appointments as popularity' => fn (Builder $appointments) => $appointments->whereNotIn('status', ['cancelled', 'no_show', 'rescheduled'])])
                ->get()
                ->map(fn (Promotion $p) => self::promotion($p))
                ->values(),
            'tiers' => MembershipTier::where('is_active', true)->orderBy('sort')->get(['id', 'name', 'price_monthly', 'tagline']),
        ]);
    }

    /**
     * The panel an offer is listed under on the website: its category, or a plain one of its own kind.
     *
     * @return array{group: string, group_slug: string, group_order: int}
     */
    private static function group(Package|Promotion $offer): array
    {
        $category = $offer->category;
        if ($category === null && $offer instanceof Promotion) {
            foreach ($offer->items as $item) {
                $category = match ($item->kind) {
                    'service' => $item->treatment?->category,
                    'package' => $item->package?->category,
                    default => null,
                };
                if ($category !== null) {
                    break;
                }
            }
        }
        $fallback = $offer instanceof Package ? 'Packages' : 'Promotions';

        return [
            'group' => $category?->name ?? $fallback,
            'group_slug' => $category?->slug ?? Str::slug($fallback),
            'group_order' => $category ? (int) $category->sort : 999,
        ];
    }

    /** @return array<string, mixed> a package as the website lists it */
    public static function packageCard(Package $p): array
    {
        return [
            'id' => $p->id,
            'name' => $p->name,
            'slug' => $p->slug,
            'badge' => $p->badge,
            'image' => $p->image,
            ...self::group($p),
            'price' => $p->price,
            'regular' => $p->regularPrice(),
            'popularity' => (int) $p->getAttribute('popularity'),
            // What is in it: the items, or the flyer's own lines until the office adds the items.
            'includes' => $p->items->isNotEmpty() ? $p->items->map->label()->join(', ') : collect($p->details ?? [])->reject(fn ($d) => str_contains($d, 'pesos'))->join(', '),
            'installments' => match ($p->payment_option) {
                'installment', 'both' => 'Pay in up to '.$p->max_installments.' installments',
                'deferred' => 'Pay the balance later',
                default => null,
            },
        ];
    }

    /** One package: what is in it, what it costs, and how it can be paid. */
    public function package(string $slug): Response
    {
        $package = Package::where('is_active', true)->where('is_public', true)->where('slug', $slug)
            ->with(['items.treatment:id,name,slug,price,summary', 'items.product:id,name,price', 'category:id,name,slug'])
            ->firstOrFail();

        return Inertia::render('packages/show', [
            'package' => self::packageCard($package) + [
                'summary' => $package->summary,
                'description' => $package->description,
                'details' => $package->details ?? [],
                'valid_days' => $package->valid_days,
                'min_down_percent' => $package->min_down_percent,
                'deferred_days' => $package->deferred_days,
                'category' => $package->category?->only(['name', 'slug']),
                'items' => $package->items->map(fn ($i) => [
                    'label' => $i->label(),
                    'url' => $i->kind === 'service' && $i->treatment ? route('treatments.show', $i->treatment->slug) : null,
                    'summary' => $i->treatment?->summary,
                ])->values(),
            ],
            'others' => Package::where('is_active', true)->where('is_public', true)->where('id', '!=', $package->id)
                ->when($package->treatment_category_id, fn ($q) => $q->orderByRaw('treatment_category_id = ? desc', [$package->treatment_category_id]))
                ->with(['category:id,name,slug,sort', 'items.treatment:id,name,price', 'items.product:id,name,price'])->orderBy('sort')->limit(3)->get()
                ->map(fn (Package $p) => self::packageCard($p))->values(),
        ]);
    }

    /** @return array<string, mixed> a promotion as the website shows it */
    public static function promotion(Promotion $p): array
    {
        $regular = $p->regularTotal();
        $price = $p->price();
        $priced = $p->items->isNotEmpty() && $p->items->every(fn ($i) => $i->unitPrice() > 0);

        return [
            'id' => $p->id,
            'title' => $p->title,
            'slug' => $p->slug,
            'summary' => $p->summary,
            'description' => $p->description,
            'details' => $p->details,
            'badge' => $p->badge,
            ...self::group($p),
            'starts_on' => $p->starts_on?->toDateString(),
            'ends_on' => $p->ends_on?->toDateString(),
            'image' => $p->image,
            'discount' => $p->discountLabel(),
            // A price only when it can be worked out (price 0 = on consultation), or is set outright.
            'price' => $priced || ($p->discount_type === 'price' && $p->items->isNotEmpty()) ? $price : null,
            'regular' => $priced && $regular > $price ? $regular : null,
            'spots_left' => $p->max_participants !== null ? max(0, $p->max_participants - $p->participants()) : null,
            'items' => $p->items->map(fn ($i) => [
                'label' => $i->label(),
                'url' => match ($i->kind) {
                    'service' => $i->treatment ? route('treatments.show', $i->treatment->slug) : null,
                    'package' => $i->package ? route('packages.show', $i->package->slug) : null,
                    default => null,
                },
            ])->values(),
            'popularity' => (int) $p->getAttribute('popularity'),
        ];
    }

    /** Before and after: the clinic's own client photos, labelled illustrative (plan.md §18). */
    public function beforeAfter(): Response
    {
        return Inertia::render('before-after');
    }

    /** Contact: branches, hours and one form that lands in the CRM. */
    public function contact(): Response
    {
        return Inertia::render('contact', [
            'branches' => Branch::where('is_active', true)->orderBy('id')->get(['id', 'name', 'slug', 'address', 'city', 'phone', 'email', 'image', 'hours', 'map_url', 'opens_on', 'online_booking']),
            'treatments' => Treatment::where('is_active', true)->orderBy('sort')->get(['id', 'name']),
        ]);
    }

    /** Privacy policy, terms and the data privacy notice, edited in the database. */
    public function page(string $page): Response
    {
        $page = Page::where('slug', $page)->firstOrFail();

        return Inertia::render('legal', [
            'page' => [
                'title' => $page->title,
                'slug' => $page->slug,
                'summary' => $page->summary,
                'sections' => $page->sections,
                'reviewed_on' => $page->reviewed_on?->toDateString(),
            ],
            'others' => Page::where('id', '!=', $page->id)->orderBy('id')->get(['id', 'title', 'slug']),
        ]);
    }

    /** @return Builder<Treatment> */
    private function activeTreatments()
    {
        return Treatment::query()->where('is_active', true)->orderBy('sort')
            ->with('category:id,name,slug')
            ->select(['id', 'treatment_category_id', 'name', 'slug', 'summary', 'duration_minutes', 'price', 'promo_price', 'image', 'recommended_sessions', 'is_featured']);
    }

    /** @param Collection<int, Treatment> $treatments
     * @return Collection<int, Treatment>
     */
    private function publicTreatments(Collection $treatments): Collection
    {
        return $treatments->each(fn (Treatment $treatment) => $this->publicTreatment($treatment));
    }

    private function publicTreatment(Treatment $treatment): Treatment
    {
        $treatment->setAttribute('image', $treatment->publicImageUrl());

        return $treatment;
    }

    /** @return Collection<int, array<string, mixed>> */
    /**
     * The people a client can see (plan.md §2). Specialists are the clinical
     * profiles; anyone on the staff roll can be published as well, because a
     * clinic's front desk is part of who looks after you. Publishing is opt-in
     * per person, and nobody appears twice when a specialist is also staff.
     *
     * @return Collection<int, array<string, mixed>>
     */
    /**
     * The people shown on the public site.
     *
     * The staff roll is the source of truth, because it is the only one an
     * administrator can edit: a name, a photo, a title or a line of copy is
     * changed in the office rather than in a seeder. Only somebody with
     * "show on the website" ticked appears, and a resigned person appears
     * nowhere.
     *
     * A clinic may also have a visiting specialist who is not on the payroll
     * at all, and those still need somewhere to be listed, so a specialist
     * record that matches nobody on the staff roll is kept. Where the two do
     * describe the same person, the staff record wins -- the previous order
     * had it the other way round, which meant the site's roster was the
     * seeded copy and every edit made in the office was silently ignored.
     */
    private function specialists(bool $everyone = false)
    {
        $staff = Employee::where('show_on_site', true)
            ->where('status', '!=', 'resigned')
            ->when(! $everyone, fn ($q) => $q->where('practitioner', true))
            ->with('branch:id,name')
            ->orderBy('name')
            ->get()
            ->map(fn (Employee $e) => [
                'id' => 'staff-'.$e->id,
                'name' => $e->name,
                'slug' => null,
                'title' => $e->position,
                'credentials' => $e->credentials,
                'bio' => $e->notes ?: $e->focus,
                'photo' => $e->photo,
                'focus' => $e->focus ? [$e->focus] : [],
                'branches' => $e->branch ? [$e->branch->name] : [],
            ]);

        $onRoll = $staff->pluck('name')->map(fn (string $name) => mb_strtolower($name));

        $visitors = Specialist::where('is_active', true)
            ->orderBy('sort')
            ->with('branches:id,name')
            ->get()
            ->reject(fn (Specialist $s) => $onRoll->contains(mb_strtolower($s->name)))
            ->map(fn (Specialist $s) => $s->only(['id', 'name', 'slug', 'title', 'credentials', 'bio', 'photo', 'focus']) + ['branches' => $s->branches->pluck('name')]);

        return $staff->concat($visitors)->values();
    }

    /** @return \Illuminate\Database\Eloquent\Collection<int, Branch> */
    private function branches()
    {
        return Branch::where('is_active', true)->orderBy('id')->get(['id', 'name', 'slug', 'address', 'city', 'phone', 'email', 'image', 'hours', 'opens_on', 'online_booking']);
    }
}
