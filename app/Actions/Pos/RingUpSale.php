<?php

namespace App\Actions\Pos;

use App\Actions\Accounting\PostEntry;
use App\Actions\Accounting\PostSale;
use App\Actions\Inventory\ManageStock;
use App\Models\Branch;
use App\Models\Client;
use App\Models\ClientSession;
use App\Models\ClinicSetting;
use App\Models\Lead;
use App\Models\Package;
use App\Models\PackageItem;
use App\Models\Payment;
use App\Models\PaymentPlan;
use App\Models\Product;
use App\Models\ProductStock;
use App\Models\Promotion;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Models\Treatment;
use App\Models\User;
use App\Payments\Charge;
use App\Payments\PaymentManager;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/** What the register needs afterwards: the sale, the cash handed back, the receipt reference. */
final readonly class CompletedSale
{
    public function __construct(
        public Sale $sale,
        public float $tendered,
        public float $change,
        public ?string $paymentReference = null,
    ) {}
}

/**
 * Rings up a sale (plan.md 19). Prices, discounts, stock and the payment status
 * all come from the server: the browser says what was rung up and how much was
 * handed over, never what it is worth or whether it was paid.
 *
 * A line is a service, a product, a package, a promotion, or (for staff who
 * may override prices) a custom line. Packages and promotions are opened up
 * into what they contain: products leave the shelf now, service sessions go
 * on the client's profile to be used later (App\Actions\Pos\RedeemSession).
 *
 * Two flags in $data are set by the controller from the cashier's permissions,
 * and travel with an approval so the owner's yes rings up the same sale:
 * `_price_override` (pos.price_override) and `_plan_override` (pos.payment_plan).
 */
class RingUpSale
{
    public function __construct(
        private readonly PaymentManager $payments,
        private readonly ManageStock $stock,
        private readonly PostSale $ledger,
    ) {}

    /**
     * The cart priced from the catalogue without selling anything, for
     * checking a discount against the limit before the sale is rung up.
     *
     * @param  array<string, mixed>  $data
     * @return array{subtotal: float, discount: float}
     */
    public function quote(array $data): array
    {
        [$subtotal, $discount] = $this->totals($this->resolveLines($data['items'] ?? [], (bool) ($data['_price_override'] ?? false)), $data);

        return ['subtotal' => $subtotal, 'discount' => $discount];
    }

    /**
     * @param  array<string, mixed>  $data  validated cart, discount, client, payment and plan
     *
     * @throws ValidationException
     */
    public function __invoke(array $data, User $cashier): CompletedSale
    {
        $lines = $this->resolveLines($data['items'] ?? [], (bool) ($data['_price_override'] ?? false));

        if ($lines === []) {
            throw ValidationException::withMessages(['items' => 'Add at least one item to the sale.']);
        }

        [$subtotal, $discount] = $this->totals($lines, $data);
        $total = max(0, round($subtotal - $discount, 2));
        $tendered = round((float) ($data['amount'] ?? $total), 2);
        $method = (string) $data['method'];

        // Cash may be handed over in excess and the till keeps the change. A card
        // or wallet payment is the amount due and never more, so what is applied
        // to the balance is capped at the total either way.
        $applied = min(max($tendered, 0), $total);

        $hasClient = filled($data['client_id'] ?? null) || filled($data['lead_id'] ?? null) || filled($data['client_phone'] ?? null);
        $courses = fn ($l) => $l['treatment'] && (int) $l['treatment']->sessions > 1;
        if (! $hasClient && collect($lines)->contains(fn ($l) => $this->components($l)['sessions'] !== [] || $courses($l))) {
            throw ValidationException::withMessages(['client' => 'Pick the client, or enter their name and mobile: the sessions go on their profile.']);
        }

        $plan = $data['plan'] ?? null;
        if ($plan) {
            $this->checkPlan($plan, $lines, $total, $applied, $hasClient, (bool) ($data['_plan_override'] ?? false));
        }

        $sale = DB::transaction(function () use ($data, $cashier, $lines, $subtotal, $discount, $total, $applied, $method, $plan) {
            $client = Client::forSale(
                $data['client_id'] ?? null,
                filled($data['lead_id'] ?? null) ? Lead::find((int) $data['lead_id']) : null,
                $data['client_name'] ?? null,
                $data['client_phone'] ?? null,
                (int) $data['branch_id'],
            );

            $sale = Sale::create([
                'reference' => Sale::nextReference(),
                'branch_id' => $data['branch_id'],
                'user_id' => $cashier->id,
                'lead_id' => $data['lead_id'] ?? null,
                'client_id' => $client?->id,
                'promotion_id' => $data['promotion_id'] ?? collect($lines)->firstWhere('kind', 'promotion')['promotion']->id ?? null,
                'client_name' => ($data['client_name'] ?? null) ?: $client?->fullName(),
                'client_phone' => $data['client_phone'] ?? null,
                'subtotal' => $subtotal,
                'discount_type' => $data['discount_type'] ?? 'none',
                'discount_value' => (float) ($data['discount_value'] ?? 0),
                'discount_amount' => $discount,
                'total' => $total,
                'amount_paid' => 0,
                'status' => 'unpaid',
                'note' => $data['note'] ?? null,
            ]);

            foreach ($lines as $i => $line) {
                $lines[$i]['item'] = SaleItem::create([
                    'sale_id' => $sale->id,
                    'kind' => $line['kind'],
                    'treatment_id' => $line['treatment']?->id,
                    'product_id' => $line['product']?->id,
                    'package_id' => $line['package']?->id,
                    'promotion_id' => $line['promotion']?->id,
                    'description' => $line['description'],
                    'quantity' => $line['quantity'],
                    'unit_price' => $line['unit_price'],
                    'list_price' => $line['list_price'],
                    'price_set_by' => $line['list_price'] !== null || $line['kind'] === 'custom' ? $cashier->id : null,
                    'line_total' => $line['line_total'],
                    'cost' => $line['cost'],
                ]);
            }

            $branch = Branch::findOrFail((int) $data['branch_id']);
            $this->takeStock($lines, $branch, $sale->reference, $cashier);
            $this->grantSessions($lines, $client, $branch, $cashier);

            if ($applied > 0) {
                $result = $this->payments->charge($method, Charge::pesos($applied, $sale->reference, $method, $data['note'] ?? null));

                if (! $result->approved) {
                    throw ValidationException::withMessages(['method' => $result->message ?: 'That payment was not approved.']);
                }

                $this->recordPayment($sale, $method, $applied, $cashier, $result->providerReference);
            }

            if ($plan) {
                $this->makePlan($sale->refresh(), $plan, $applied, $client, $branch, $cashier);
            }

            return $sale->refresh();
        });

        // Booked after the sale stands: a closed month must not undo a sale.
        ($this->ledger)($sale, $cashier);

        return new CompletedSale(
            sale: $sale,
            tendered: $tendered,
            change: max(0, round($tendered - $sale->total, 2)),
            paymentReference: $sale->payments()->where('type', 'payment')->value('reference'),
        );
    }

    /**
     * Returns stock and records the money as a negative payment. Stock movements
     * get their own ledger with inventory (plan.md 21). A sale refunded in full
     * also closes the sessions it put on the client's profile.
     */
    public function refund(Sale $sale, float $amount, string $method, string $reason, User $user): Sale
    {
        // Only money that was actually collected can be handed back, so
        // amount_paid can never go negative. A fully paid sale is refundable:
        // the cap is what was taken, not the balance still owed.
        $amount = round(min(max($amount, 0), $sale->amount_paid), 2);

        if ($amount <= 0) {
            throw ValidationException::withMessages(['amount' => 'There is nothing on this sale to refund.']);
        }

        $result = $this->payments->refund($method, Charge::pesos($amount, $sale->reference, $method, $reason));

        if (! $result->approved) {
            throw ValidationException::withMessages(['amount' => $result->message ?: 'That refund was not approved.']);
        }

        DB::transaction(function () use ($sale, $amount, $method, $reason, $user, $result) {
            $branch = $sale->load('branch')->branch;

            foreach ($sale->items()->whereNotNull('product_id')->with('product')->get() as $item) {
                // Back on the shelf as a fresh undated lot: the lot it came off
                // is history, and guessing its expiry would be worse.
                $this->stock->returnStock($item->product, $branch, $item->quantity, $sale->reference, $user);
            }

            $this->recordPayment($sale, $method, $amount, $user, $result->providerReference, 'refund', $reason);

            if ($sale->refresh()->status === 'refunded') {
                ClientSession::whereIn('sale_item_id', $sale->items()->select('id'))->update(['total' => DB::raw('used')]);
                $sale->plan?->update(['status' => 'cancelled']);
            }
        });

        ($this->ledger)($sale->refresh(), $user, 'pos_refund', 'Refund');

        return $sale->refresh();
    }

    /**
     * Takes a later payment on a sale's balance (an installment, a deferred
     * balance, or a part-paid sale settled another day). The books move it
     * from receivables to cash.
     */
    public function collect(Sale $sale, float $amount, string $method, User $user, ?string $note = null): Sale
    {
        $amount = round(min(max($amount, 0), $sale->balance), 2);

        if ($amount <= 0 || in_array($sale->status, ['void', 'refunded'], true)) {
            throw ValidationException::withMessages(['amount' => 'Nothing is owed on this sale.']);
        }

        $result = $this->payments->charge($method, Charge::pesos($amount, $sale->reference, $method, $note));
        if (! $result->approved) {
            throw ValidationException::withMessages(['method' => $result->message ?: 'That payment was not approved.']);
        }

        $payment = DB::transaction(function () use ($sale, $amount, $method, $user, $result, $note) {
            $this->recordPayment($sale, $method, $amount, $user, $result->providerReference, 'payment', $note);

            return $sale->payments()->latest('id')->first();
        });

        try {
            app(PostEntry::class)([
                ['account' => '1000', 'debit' => $amount, 'memo' => $sale->reference],
                ['account' => '1200', 'credit' => $amount, 'memo' => 'Paid on '.$sale->reference],
            ], ['entry_date' => now()->toDateString(), 'memo' => 'Payment on '.$sale->reference, 'source_type' => 'pos_payment', 'source_id' => (string) $payment->id], $user);
        } catch (ValidationException) {
            // A closed month: the payment stands, the sale says why the books do not show it.
            $sale->update(['note' => trim(($sale->note ?? '').' A later payment was not posted to the books (closed period).')]);
        }

        return $sale->refresh();
    }

    /**
     * Merge duplicate lines and price them from the catalogue. A price typed
     * at the till counts only with $override (pos.price_override); the
     * published price is kept on the line beside it.
     *
     * @param  array<int, array<string, mixed>>  $items
     * @return array<int, array<string, mixed>>
     */
    private function resolveLines(array $items, bool $override): array
    {
        $merged = [];

        foreach ($items as $index => $item) {
            $price = $override && isset($item['price']) && $item['price'] !== '' ? round((float) $item['price'], 2) : null;
            // Custom lines never merge; the rest merge when they are the same thing at the same price.
            $key = $item['kind'] === 'custom'
                ? 'custom:'.$index
                : $item['kind'].':'.$item['id'].':'.($item['kind'] === 'service' ? (string) ($item['option'] ?? '') : '').':'.($price ?? '');
            $merged[$key] ??= ['item' => $item, 'price' => $price, 'quantity' => 0];
            $merged[$key]['quantity'] += max(1, (int) $item['quantity']);
        }

        $lines = [];

        foreach ($merged as ['item' => $item, 'price' => $typed, 'quantity' => $quantity]) {
            $line = match ($item['kind']) {
                'service' => $this->serviceLine($item),
                'product' => $this->productLine($item),
                'package' => $this->packageLine($item),
                'promotion' => $this->promotionLine($item),
                'custom' => $this->customLine($item, $typed),
                default => throw ValidationException::withMessages(['items' => 'That item cannot be sold here.']),
            };

            if ($typed !== null && $item['kind'] !== 'custom' && abs($typed - $line['unit_price']) > 0.001) {
                $line['list_price'] = $line['unit_price'];
                $line['unit_price'] = $typed;
            }

            if ($line['unit_price'] <= 0 && $item['kind'] !== 'product') {
                throw ValidationException::withMessages(['items' => "{$line['description']} has no price yet. Set one in Offerings, or type the agreed price."]);
            }

            $lines[] = $line + [
                'kind' => $item['kind'],
                'quantity' => $quantity,
                'line_total' => round($line['unit_price'] * $quantity, 2),
                'cost' => round($line['unit_cost'] * $quantity, 2),
            ];
        }

        return $lines;
    }

    /** @return array<string, null> */
    private function blank(): array
    {
        return ['treatment' => null, 'product' => null, 'package' => null, 'promotion' => null, 'list_price' => null];
    }

    /**
     * @param  array<string, mixed>  $item
     * @return array<string, mixed>
     */
    private function serviceLine(array $item): array
    {
        $model = Treatment::where('is_active', true)->with('products')->find((int) $item['id'])
            ?? throw ValidationException::withMessages(['items' => 'One of the items is no longer sold. Refresh the register.']);

        // A promo price on a treatment wins over the list price.
        $price = $model->currentPrice();
        $description = $model->name;
        $option = (string) ($item['option'] ?? '');

        if ($option !== '') {
            // Priced from the catalogue, never from the request.
            $row = collect($model->sellableOptions())->firstWhere('label', $option)
                ?? throw ValidationException::withMessages(['items' => "{$model->name} no longer has a \"{$option}\" price. Refresh the register."]);
            $price = $row['price'];
            $description = "{$model->name} ({$option})";
        }

        // Cost of goods: one recipe per session.
        return ['treatment' => $model, 'description' => $description, 'unit_price' => (float) $price, 'unit_cost' => $model->recipeCost()] + $this->blank();
    }

    /**
     * @param  array<string, mixed>  $item
     * @return array<string, mixed>
     */
    private function productLine(array $item): array
    {
        $model = Product::sellable()->find((int) $item['id'])
            ?? throw ValidationException::withMessages(['items' => 'One of the items is no longer sold. Refresh the register.']);

        // The server prices the item from its pricing option; a fixed price
        // always wins, a dated schedule wins inside its window. Receipts keep
        // the price they were sold at (snapshot below), so later changes don't
        // rewrite history.
        return [
            'product' => $model,
            'description' => $model->name,
            'unit_price' => (float) $model->resolvePrice(now()->toDateString()),
            'unit_cost' => (float) $model->cost,
        ] + $this->blank();
    }

    /**
     * @param  array<string, mixed>  $item
     * @return array<string, mixed>
     */
    private function packageLine(array $item): array
    {
        $model = Package::where('is_active', true)->with(['items.treatment.products', 'items.product'])->find((int) $item['id']);

        if (! $model) {
            throw ValidationException::withMessages(['items' => 'That package is no longer sold. Refresh the register.']);
        }

        // Its products are a cost now; the sessions' recipes are a cost when each is used.
        $cost = (float) $model->items->where('kind', 'product')->sum(fn (PackageItem $i) => (float) $i->product?->cost * $i->quantity);

        return ['package' => $model, 'description' => $model->name, 'unit_price' => (float) $model->price, 'unit_cost' => round($cost, 2)] + $this->blank();
    }

    /**
     * @param  array<string, mixed>  $item
     * @return array<string, mixed>
     */
    private function promotionLine(array $item): array
    {
        $model = Promotion::with(['items.package.items.treatment.products', 'items.package.items.product', 'items.treatment.products', 'items.product'])->find((int) $item['id'])
            ?? throw ValidationException::withMessages(['items' => 'That promotion is no longer offered. Refresh the register.']);

        $participants = $model->participants();
        $state = $model->state($participants);
        if ($state !== 'running') {
            throw ValidationException::withMessages(['items' => match ($state) {
                'scheduled' => "{$model->title} has not started yet.",
                'ended' => "{$model->title} has ended.",
                'full' => "All the places on {$model->title} are taken.",
                default => "{$model->title} is switched off.",
            }]);
        }

        $cost = 0.0;
        foreach ($model->items as $i) {
            $cost += match ($i->kind) {
                'product' => (float) $i->product?->cost * $i->quantity,
                'package' => (float) $i->package?->items->where('kind', 'product')->sum(fn (PackageItem $p) => (float) $p->product?->cost * $p->quantity) * $i->quantity,
                default => 0.0,
            };
        }

        return ['promotion' => $model, 'description' => $model->title, 'unit_price' => $model->price(), 'unit_cost' => round($cost, 2)] + $this->blank();
    }

    /**
     * @param  array<string, mixed>  $item
     * @return array<string, mixed>
     */
    private function customLine(array $item, ?float $price): array
    {
        if ($price === null) {
            throw ValidationException::withMessages(['items' => 'Only staff who may change prices can add a custom line.']);
        }

        $description = trim((string) ($item['description'] ?? ''));
        if ($description === '') {
            throw ValidationException::withMessages(['items' => 'Say what the custom line is for.']);
        }

        return ['description' => mb_substr($description, 0, 120), 'unit_price' => $price, 'unit_cost' => 0.0] + $this->blank();
    }

    /**
     * What a package or promotion line hands over: products (now) and
     * sessions (for later), each multiplied out by the line's quantity.
     *
     * @param  array<string, mixed>  $line
     * @return array{products: list<array{0: Product, 1: int}>, sessions: list<array{0: Treatment, 1: int, 2: string, 3: ?int}>}
     */
    private function components(array $line): array
    {
        $out = ['products' => [], 'sessions' => []];
        $times = (int) $line['quantity'];

        $openPackage = function (Package $package, int $count) use (&$out) {
            foreach ($package->items as $i) {
                if ($i->kind === 'product' && $i->product) {
                    $out['products'][] = [$i->product, $i->quantity * $count];
                } elseif ($i->treatment) {
                    $out['sessions'][] = [$i->treatment, $i->quantity * $count, "{$i->treatment->name} ({$package->name})", $package->valid_days];
                }
            }
        };

        if ($line['package']) {
            $openPackage($line['package'], $times);
        }

        foreach ($line['promotion']?->items ?? [] as $i) {
            if ($i->kind === 'package' && $i->package) {
                $openPackage($i->package, $i->quantity * $times);
            } elseif ($i->kind === 'product' && $i->product) {
                $out['products'][] = [$i->product, $i->quantity * $times];
            } elseif ($i->kind === 'service' && $i->treatment) {
                $out['sessions'][] = [$i->treatment, $i->quantity * $times, "{$i->treatment->name} ({$line['promotion']->title})", null];
            }
        }

        return $out;
    }

    /**
     * @param  array<int, array<string, mixed>>  $lines
     * @param  array<string, mixed>  $data
     * @return array{0: float, 1: float} subtotal, discount amount
     */
    private function totals(array $lines, array $data): array
    {
        $subtotal = round(array_sum(array_column($lines, 'line_total')), 2);
        $type = (string) ($data['discount_type'] ?? 'none');
        $value = (float) ($data['discount_value'] ?? 0);

        $discount = match ($type) {
            'percent' => round($subtotal * min(max($value, 0), 100) / 100, 2),
            'fixed' => round(min(max($value, 0), $subtotal), 2),
            default => 0.0,
        };

        return [$subtotal, $discount];
    }

    /**
     * Draws each product off the shelf of the branch selling it, soonest expiry
     * first, and records it in the stock ledger. A product sold over the counter
     * (alone or in a package) must be on the shelf: the action throws, and the
     * whole sale rolls back.
     *
     * A service takes its recipe instead. The service has already been given,
     * so a client is never held at the counter over the records: what the shelf
     * shows is taken, and the gap is written on the line for a stock count
     * (owner, 2026-10-24). The line's cost is the full recipe either way.
     *
     * @param  array<int, array<string, mixed>>  $lines
     */
    private function takeStock(array $lines, Branch $branch, string $reference, User $cashier): void
    {
        foreach ($lines as $line) {
            if ($line['treatment']) {
                $shortfall = $this->useRecipe($line['treatment'], (int) $line['quantity'], $branch, $reference, $cashier);
                if ($shortfall !== []) {
                    $line['item']->update(['stock_shortfall' => $shortfall]);
                }

                continue;
            }

            $products = $line['product'] ? [[$line['product'], (int) $line['quantity']]] : $this->components($line)['products'];

            foreach ($products as [$product, $quantity]) {
                try {
                    $this->stock->consume($product, $branch, $quantity, 'sale', $cashier, $reference, $line['product'] ? null : 'In '.$line['description']);
                } catch (ValidationException $e) {
                    // The message belongs to the cart, not to the quantity field.
                    throw ValidationException::withMessages(['items' => $e->validator->errors()->first('quantity')]);
                }
            }
        }
    }

    /**
     * Takes one service's recipe, times $sessions, off a branch's shelf. Used
     * at the till and when a prepaid session is used (RedeemSession).
     *
     * @return list<array{product_id: int, name: string, needed: int, taken: int}> what the shelf was short of
     */
    public function useRecipe(Treatment $treatment, int $sessions, Branch $branch, string $reference, User $user): array
    {
        $shortfall = [];

        foreach ($treatment->products as $product) {
            $needed = (int) $product->pivot->quantity * $sessions;
            $onHand = (int) ProductStock::where('product_id', $product->id)->where('branch_id', $branch->id)->value('on_hand');
            $taken = min($needed, $onHand);

            if ($taken > 0) {
                $this->stock->consume($product, $branch, $taken, 'service', $user, $reference, 'Used in '.$treatment->name);
            }

            if ($taken < $needed) {
                $shortfall[] = ['product_id' => $product->id, 'name' => $product->name, 'needed' => $needed, 'taken' => $taken];
            }
        }

        return $shortfall;
    }

    /** @param  array<int, array<string, mixed>>  $lines */
    private function grantSessions(array $lines, ?Client $client, ?Branch $branch = null, ?User $cashier = null): void
    {
        foreach ($lines as $line) {
            // A service sold as a course: today's session is given now (its
            // recipe left the shelf with the sale), the rest wait on the profile.
            $per = (int) ($line['treatment']?->sessions ?? 1);
            if ($line['treatment'] && $per > 1 && $client) {
                $course = ClientSession::create([
                    'client_id' => $client->id,
                    'sale_item_id' => $line['item']->id,
                    'treatment_id' => $line['treatment']->id,
                    'name' => mb_substr("{$line['treatment']->name} (course of {$per})", 0, 255),
                    'total' => $per * (int) $line['quantity'],
                    'used' => (int) $line['quantity'],
                ]);
                $course->redemptions()->create([
                    'branch_id' => $branch?->id,
                    'user_id' => $cashier?->id,
                    'quantity' => (int) $line['quantity'],
                    'cost' => (float) $line['cost'],
                    'note' => 'Given at the sale',
                    'redeemed_at' => now(),
                ]);
            }

            foreach ($this->components($line)['sessions'] as [$treatment, $count, $name, $validDays]) {
                ClientSession::create([
                    'client_id' => $client?->id,
                    'sale_item_id' => $line['item']->id,
                    'treatment_id' => $treatment->id,
                    'name' => mb_substr($name, 0, 255),
                    'total' => $count,
                    'used' => 0,
                    'expires_on' => $validDays ? now()->addDays($validDays)->toDateString() : null,
                ]);
            }
        }
    }

    /**
     * A deferred or installment plan is allowed when every line is a package
     * or promotion that offers it, within the strictest of their terms, or
     * when the cashier may offer plans on anything (pos.payment_plan).
     *
     * @param  array<string, mixed>  $plan
     * @param  array<int, array<string, mixed>>  $lines
     */
    private function checkPlan(array $plan, array $lines, float $total, float $applied, bool $hasClient, bool $override): void
    {
        $fail = fn (string $message) => throw ValidationException::withMessages(['plan' => $message]);
        $type = $plan['type'];
        $count = $type === 'deferred' ? 1 : (int) $plan['installments'];
        $first = CarbonImmutable::parse($plan['first_due_on']);

        if (! $hasClient) {
            $fail('A payment plan needs the client: pick them, or enter their name and mobile.');
        }
        if ($total - $applied < 0.01) {
            $fail('Nothing is left to pay later.');
        }

        if ($override) {
            return;
        }

        $offers = collect($lines)->map(fn ($l) => $l['package'] ?? $l['promotion']);
        if ($offers->contains(null)) {
            $fail('Only packages and promotions can be paid later or in installments. A manager can offer a plan on the rest.');
        }

        $refused = $offers->first(fn ($o) => ! in_array($o->payment_option, [$type, 'both'], true));
        if ($refused) {
            $fail(sprintf('%s is not offered %s.', $refused->name ?? $refused->title, $type === 'deferred' ? 'to pay later' : 'in installments'));
        }

        if ($type === 'installment' && $count > (int) $offers->min('max_installments')) {
            $fail('At most '.$offers->min('max_installments').' installments on this sale.');
        }

        $down = (float) $offers->max('min_down_percent');
        if ($down > 0 && $applied + 0.001 < $total * $down / 100) {
            $fail(sprintf('A down payment of at least %s%% (%s) is needed today.', rtrim(rtrim(number_format($down, 2), '0'), '.'), number_format($total * $down / 100, 2)));
        }

        $days = (int) $offers->min('deferred_days');
        if ($type === 'deferred' && $days > 0 && $first->isAfter(now()->addDays($days)->endOfDay())) {
            $fail("The balance has to be paid within {$days} days.");
        }
    }

    /** @param  array<string, mixed>  $plan */
    private function makePlan(Sale $sale, array $plan, float $applied, ?Client $client, Branch $branch, User $cashier): void
    {
        $count = $plan['type'] === 'deferred' ? 1 : (int) $plan['installments'];
        $financed = round($sale->total - $applied, 2);

        $model = PaymentPlan::create([
            'sale_id' => $sale->id,
            'client_id' => $client?->id,
            'branch_id' => $branch->id,
            'type' => $plan['type'],
            'down_payment' => $applied,
            'financed' => $financed,
            'installments' => $count,
            'frequency' => $plan['frequency'] ?? 'monthly',
            'status' => 'active',
            'note' => $plan['note'] ?? null,
            'user_id' => $cashier->id,
        ]);

        foreach (PaymentPlan::split($financed, $count, $plan['frequency'] ?? 'monthly', CarbonImmutable::parse($plan['first_due_on'])) as $row) {
            $model->schedule()->create($row);
        }
    }

    /** Records money and keeps the sale's running total in step, in the caller's transaction. */
    public function recordPayment(Sale $sale, string $method, float $amount, User $user, ?string $reference = null, string $type = 'payment', ?string $note = null): void
    {
        $signed = $type === 'refund' ? -abs($amount) : abs($amount);

        Payment::create([
            'sale_id' => $sale->id,
            'method' => $method,
            'type' => $type,
            'amount' => $signed,
            'reference' => $reference,
            'note' => $note,
            'user_id' => $user->id,
            'paid_at' => now(),
        ]);

        $sale->refresh();
        $paid = round((float) $sale->payments()->sum('amount'), 2);

        $sale->update([
            'amount_paid' => $paid,
            'status' => $this->statusFor($sale, $paid),
            'paid_at' => $paid > 0 ? ($sale->paid_at ?? now()) : null,
        ]);

        $sale->plan?->syncPaid();
        $this->awardPoints($sale, $signed, $user);
    }

    /**
     * Points follow the money: earned on what is paid, taken back on what is
     * refunded (clinic setting points.pesos_per_point, 0 = no points).
     */
    private function awardPoints(Sale $sale, float $amount, User $user): void
    {
        $per = (float) ClinicSetting::get('points.pesos_per_point', 100);
        $client = $sale->client;

        if ($per <= 0 || ! $client) {
            return;
        }

        $points = (int) ($amount > 0 ? floor($amount / $per) : -floor(abs($amount) / $per));
        $client->addPoints($points, ($amount > 0 ? 'Paid on ' : 'Refunded on ').$sale->reference, $sale, $user);
    }

    private function statusFor(Sale $sale, float $paid): string
    {
        if ($sale->status === 'void') {
            return 'void';
        }

        $wasRefunded = $sale->payments()->where('type', 'refund')->exists();

        return match (true) {
            $paid <= 0 && $wasRefunded => 'refunded',
            $paid <= 0 => 'unpaid',
            $paid + 0.001 >= $sale->total => 'paid',
            default => 'partial',
        };
    }
}
