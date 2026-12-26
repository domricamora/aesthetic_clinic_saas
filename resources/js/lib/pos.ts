import type { Labels } from '@/lib/admin';

const peso = new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
});

/** Money always shows centavos on the counter: 2,990.00. */
export const money = (value: number): string => peso.format(value);

export type Sellable = {
    kind: 'service' | 'product' | 'package' | 'promotion' | 'custom';
    id: number;
    name: string;
    price: number;
    stock: number | null;
    /** A line of the service's price list (an area or a package). */
    option?: string;
    /** What a package or promotion contains, in words. */
    detail?: string;
    /** none | deferred | installment | both, for packages and promotions. */
    payment_option?: string;
    ends_on?: string | null;
};

/** A line in the cart. `listPrice` is set when someone with pos.price_override typed a price. */
export type CartLine = Sellable & {
    quantity: number;
    listPrice?: number;
    uid: string;
};

export type TillClient = {
    id: number;
    name: string;
    phone: string | null;
    points: number;
    is_vip: boolean;
};

export type SaleRow = {
    id: number;
    reference: string;
    client: string;
    branch: string | null;
    cashier: string | null;
    total: number;
    amount_paid: number;
    balance: number;
    status: string;
    created_at: string;
};

export type SaleDetail = {
    /** The selling branch's receipt details; empty ones fall back to the clinic's. */
    receipt?: {
        receipt_name: string | null;
        receipt_tin: string | null;
        receipt_address: string | null;
        receipt_footer: string | null;
    } | null;
    id: number;
    reference: string;
    status: string;
    client_name: string | null;
    client_phone: string | null;
    client: string;
    branch: string | null;
    cashier: string | null;
    promotion: string | null;
    note: string | null;
    subtotal: number;
    discount_type: string;
    discount_value: number;
    discount_amount: number;
    total: number;
    amount_paid: number;
    balance: number;
    paid_at: string | null;
    created_at: string;
    client_id: number | null;
    items: {
        kind: string;
        description: string;
        quantity: number;
        unit_price: number;
        list_price: number | null;
        line_total: number;
    }[];
    sessions: {
        name: string;
        total: number;
        used: number;
        expires_on: string | null;
    }[];
    plan: {
        type: string;
        status: string;
        down_payment: number;
        frequency: string;
        schedule: {
            sequence: number;
            due_on: string;
            amount: number;
            paid: number;
            state: 'paid' | 'overdue' | 'due';
        }[];
    } | null;
    payments: {
        id: number;
        method: string;
        method_label: string;
        type: string;
        amount: number;
        reference: string | null;
        note: string | null;
        taken_by: string | null;
        paid_at: string;
    }[];
};

export const statusTone = (status: string): string =>
    ({
        paid: 'border-plum/30 text-plum bg-lilac/60',
        partial: 'border-gold text-gold-deep bg-background',
        unpaid: 'border-destructive/40 text-destructive bg-background',
        refunded: 'border-border text-muted-foreground bg-muted',
        void: 'border-border text-muted-foreground line-through bg-background',
    })[status] ?? 'border-border';

/** What the register shows as it is rung up. The server has the final word. */
export function cartTotals(
    lines: CartLine[],
    discountType: string,
    discountValue: number,
): { subtotal: number; discount: number; total: number } {
    const subtotal = lines.reduce(
        (sum, line) => sum + line.price * line.quantity,
        0,
    );
    const discount =
        discountType === 'percent'
            ? (subtotal * Math.min(Math.max(discountValue, 0), 100)) / 100
            : discountType === 'fixed'
              ? Math.min(Math.max(discountValue, 0), subtotal)
              : 0;

    return { subtotal, discount, total: Math.max(0, subtotal - discount) };
}

export function splitPlan(
    financed: number,
    count: number,
    frequency: string,
    first: string,
): { due_on: string; amount: number }[] {
    if (!first || count < 1 || financed <= 0) return [];
    const each = Math.floor((financed / count) * 100) / 100;

    return Array.from({ length: count }, (_, i) => {
        const date = new Date(`${first}T12:00:00`);
        if (frequency === 'weekly') date.setDate(date.getDate() + 7 * i);
        else if (frequency === 'biweekly')
            date.setDate(date.getDate() + 14 * i);
        else {
            // Like Carbon's addMonthsNoOverflow: 31 January + 1 month is 28 February.
            const dayOfMonth = date.getDate();
            date.setDate(1);
            date.setMonth(date.getMonth() + i);
            const last = new Date(
                date.getFullYear(),
                date.getMonth() + 1,
                0,
            ).getDate();
            date.setDate(Math.min(dayOfMonth, last));
        }

        return {
            due_on: date.toISOString().slice(0, 10),
            amount:
                i === count - 1
                    ? Math.round((financed - each * (count - 1)) * 100) / 100
                    : each,
        };
    });
}

export type RegisterProps = {
    branch_id: number;
    branches: { id: number; name: string }[];
    lead: { id: number; name: string; phone: string | null } | null;
    client: TillClient | null;
    query: string;
    services: Sellable[];
    products: Sellable[];
    packages: Sellable[];
    promotions: Sellable[];
    plan_frequencies: Labels;
    methods: Labels;
    available_methods: string[];
    statuses: Labels;
};
