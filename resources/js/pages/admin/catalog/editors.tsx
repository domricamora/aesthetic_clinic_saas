import { useForm } from '@inertiajs/react';
import { Camera, Plus, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import InputError from '@/components/input-error';
import { Zoomable } from '@/components/lightbox';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { usePhotoUpload } from '@/lib/photo';
import { money } from '@/lib/pos';
import { cn } from '@/lib/utils';
import catalog from '@/routes/admin/catalog';
import offerings from '@/routes/admin/offerings';
import { RecipeEditor } from './recipe-editor';
import type { RecipeProduct, StaffOption } from './recipe-editor';

export type ItemKind = 'product' | 'service' | 'package';
export type Item = {
    kind: ItemKind;
    id: number;
    quantity: number;
    label?: string;
};

export type ProductRow = {
    id: number;
    name: string;
    sku: string | null;
    category: string | null;
    description: string | null;
    price: number;
    price_option: 'fixed' | 'range' | 'scheduled';
    price_from: number | null;
    price_to: number | null;
    price_schedule: { from: string; to: string; price: number }[] | null;
    cost: number;
    is_active: boolean;
    on_hand: number;
    margin: number | null;
    image: string | null;
    sold: number;
    created_at: string | null;
};

export type ServiceRow = {
    id: number;
    name: string;
    summary: string | null;
    description: string | null;
    price: number;
    promo_price: number | null;
    duration_minutes: number;
    sessions: number;
    category_id: number;
    category: string | null;
    subcategory: string | null;
    preparation: string | null;
    aftercare: string | null;
    is_active: boolean;
    sold: number;
    booked: number;
    image: string | null;
    recipe: { product_id: number; quantity: number }[];
    recipe_cost: number;
    staff_ids: number[];
    created_at: string | null;
};

type Terms = {
    payment_option: string;
    max_installments: number | null;
    min_down_percent: number | null;
    deferred_days: number | null;
};

export type PackageRow = Terms & {
    id: number;
    name: string;
    slug: string;
    category_id: number | null;
    category: string | null;
    summary: string | null;
    description: string | null;
    details: string[];
    badge: string | null;
    image: string | null;
    price: number;
    compare_at_price: number | null;
    value: number;
    cost: number;
    valid_days: number | null;
    is_active: boolean;
    is_public: boolean;
    items: Item[];
    staff_ids: number[];
    sold: number;
    created_at: string | null;
};

export type PromotionRow = Terms & {
    id: number;
    name: string;
    slug: string;
    category_id: number | null;
    category: string | null;
    summary: string | null;
    description: string | null;
    details: string[];
    badge: string | null;
    image: string | null;
    starts_on: string | null;
    ends_on: string | null;
    max_participants: number | null;
    participants: number;
    discount_type: string | null;
    discount_value: number | null;
    discount: string | null;
    regular: number;
    price: number;
    state: 'off' | 'scheduled' | 'ended' | 'full' | 'running';
    is_active: boolean;
    is_public: boolean;
    items: Item[];
    staff_ids: number[];
    sold: number;
    created_at: string | null;
};

/** What an item picker can choose from, with the price each one counts at. */
export type Options = Record<
    ItemKind,
    { id: number; name: string; price: number; cost?: number }[]
>;

export type Shared = {
    categories: { id: number; name: string }[];
    productCategories: string[];
    recipeProducts: RecipeProduct[];
    staff: StaffOption[];
    options: Options;
    paymentOptions: Record<string, string>;
    discounts: Record<string, string>;
};

const field = 'h-9 w-full border border-border bg-background px-2 text-sm';
const KIND_LABEL: Record<ItemKind, string> = {
    service: 'Service (sessions)',
    product: 'Product (units)',
    package: 'Package',
};

function Field({
    id,
    label,
    error,
    hint,
    children,
    wide,
}: {
    id: string;
    label: string;
    error?: string;
    hint?: string;
    children: ReactNode;
    wide?: boolean;
}) {
    return (
        <div className={`grid gap-1 ${wide ? 'sm:col-span-2' : ''}`}>
            <Label htmlFor={id}>{label}</Label>
            {children}
            {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
            <InputError message={error} />
        </div>
    );
}

const NEW_CATEGORY = '__new__';

/** A category list ending in "New category", which reveals a box; the typed name goes up as new_category. */
function CategoryPicker({
    id,
    label,
    categories,
    value,
    newName,
    error,
    optional,
    onPick,
    onNew,
}: {
    id: string;
    label: string;
    categories: { id: number; name: string }[];
    value: string;
    newName: string;
    error?: string;
    optional?: boolean;
    onPick: (v: string) => void;
    onNew: (v: string) => void;
}) {
    const [adding, setAdding] = useState(!optional && categories.length === 0);

    return (
        <Field id={id} label={label} error={error}>
            <select
                id={id}
                className={field}
                value={adding ? NEW_CATEGORY : value}
                onChange={(ev) => {
                    const next = ev.target.value === NEW_CATEGORY;
                    setAdding(next);
                    if (!next) {
                        onNew('');
                        onPick(ev.target.value);
                    }
                }}
            >
                {optional && <option value="">None</option>}
                {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                        {c.name}
                    </option>
                ))}
                <option value={NEW_CATEGORY}>+ New category</option>
            </select>
            {adding && (
                <Input
                    aria-label="Name of the new category"
                    placeholder="Name of the new category"
                    autoFocus
                    required
                    maxLength={80}
                    value={newName}
                    onChange={(ev) => onNew(ev.target.value)}
                />
            )}
        </Field>
    );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="space-y-3 border-t border-border pt-5">
            <h3 className="text-sm font-semibold">{title}</h3>
            {children}
        </section>
    );
}

function Toggle({
    checked,
    onChange,
    children,
}: {
    checked: boolean;
    onChange: (v: boolean) => void;
    children: ReactNode;
}) {
    return (
        <label className="flex items-center gap-2 text-sm">
            <input
                type="checkbox"
                checked={checked}
                onChange={(e) => onChange(e.target.checked)}
            />
            {children}
        </label>
    );
}

/** Upload or remove the photo of a saved item; a new one gets its photo after it is saved. */
export function PhotoControl({
    uploadUrl,
    removeUrl,
    current,
    name,
}: {
    uploadUrl: string;
    removeUrl: string;
    current: string | null;
    name: string;
}) {
    const input = useRef<HTMLInputElement>(null);
    const photo = usePhotoUpload(uploadUrl, removeUrl, current);

    return (
        <div className="flex items-center gap-4">
            <div className="size-20 shrink-0 overflow-hidden border border-border bg-muted">
                {photo.photo ? (
                    <Zoomable
                        src={photo.photo}
                        alt={name}
                        className="block size-full"
                    />
                ) : (
                    <span className="grid size-full place-items-center text-xs text-muted-foreground">
                        No photo
                    </span>
                )}
            </div>
            <div className="space-y-1">
                <div className="flex flex-wrap gap-2">
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={photo.busy}
                        onClick={() => input.current?.click()}
                    >
                        {photo.busy ? (
                            <Spinner />
                        ) : (
                            <Camera className="size-4" />
                        )}
                        {photo.photo ? 'Replace photo' : 'Upload a photo'}
                    </Button>
                    {photo.photo && (
                        <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={photo.busy}
                            onClick={photo.remove}
                        >
                            Remove
                        </Button>
                    )}
                </div>
                <p className="text-xs text-muted-foreground">
                    JPG, PNG or WebP. Saved straight away, as WebP.
                </p>
                <InputError message={photo.error} />
            </div>
            <input
                ref={input}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) photo.send(file);
                    e.target.value = '';
                }}
            />
        </div>
    );
}

/** The contents of a package or a promotion: each line a catalogue item and a quantity. */
function ItemsEditor({
    kinds,
    items,
    options,
    onChange,
    errors,
}: {
    kinds: ItemKind[];
    items: Item[];
    options: Options;
    onChange: (items: Item[]) => void;
    errors: Record<string, string>;
}) {
    const set = (i: number, patch: Partial<Item>) =>
        onChange(
            items.map((line, j) => (j === i ? { ...line, ...patch } : line)),
        );
    const value = items.reduce(
        (sum, l) =>
            sum +
            (options[l.kind].find((o) => o.id === l.id)?.price ?? 0) *
                (l.quantity || 0),
        0,
    );

    return (
        <div className="space-y-2">
            {items.length === 0 && (
                <p className="text-sm text-muted-foreground">
                    Nothing in it yet.
                </p>
            )}
            <ul className="space-y-2">
                {items.map((line, i) => (
                    <li
                        key={i}
                        className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[10rem_1fr_5rem_auto]"
                    >
                        <select
                            aria-label="Kind"
                            className={`${field} col-span-2 sm:col-span-1`}
                            value={line.kind}
                            onChange={(e) =>
                                set(i, {
                                    kind: e.target.value as ItemKind,
                                    id: 0,
                                })
                            }
                        >
                            {kinds.map((k) => (
                                <option key={k} value={k}>
                                    {KIND_LABEL[k]}
                                </option>
                            ))}
                        </select>
                        <select
                            aria-label="Item"
                            className={field}
                            value={line.id || ''}
                            required
                            onChange={(e) =>
                                set(i, { id: Number(e.target.value) })
                            }
                        >
                            <option value="">Choose</option>
                            {options[line.kind].map((o) => (
                                <option key={o.id} value={o.id}>
                                    {o.name}
                                    {o.price > 0
                                        ? ` (${money(o.price)})`
                                        : ' (price on consultation)'}
                                </option>
                            ))}
                        </select>
                        <Input
                            aria-label={
                                line.kind === 'service'
                                    ? 'Sessions'
                                    : 'Quantity'
                            }
                            type="number"
                            min={1}
                            max={1000}
                            step={1}
                            required
                            value={line.quantity}
                            onChange={(e) =>
                                set(i, { quantity: Number(e.target.value) })
                            }
                            className="h-9 text-right tabular-nums"
                        />
                        <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            aria-label="Remove line"
                            onClick={() =>
                                onChange(items.filter((_, j) => j !== i))
                            }
                        >
                            <Trash2 className="size-4 text-destructive" />
                        </Button>
                        <InputError
                            className="col-span-full"
                            message={
                                errors[`items.${i}.id`] ??
                                errors[`items.${i}.quantity`]
                            }
                        />
                    </li>
                ))}
            </ul>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                        onChange([
                            ...items,
                            { kind: kinds[0], id: 0, quantity: 1 },
                        ])
                    }
                >
                    <Plus className="size-3" /> Add item
                </Button>
                <p className="text-sm text-muted-foreground tabular-nums">
                    Worth {money(value)} bought one by one
                </p>
            </div>
            <InputError message={errors.items} />
        </div>
    );
}

function StaffPicker({
    staff,
    value,
    onChange,
}: {
    staff: StaffOption[];
    value: number[];
    onChange: (ids: number[]) => void;
}) {
    return (
        <>
            <p className="text-xs text-muted-foreground">
                Who may give it. Leave all unticked for anyone at the branch.
            </p>
            <ul className="grid gap-1 sm:grid-cols-2">
                {staff.map((s) => (
                    <li key={s.id}>
                        <label className="flex cursor-pointer items-start gap-2 py-1 text-sm">
                            <input
                                type="checkbox"
                                className="mt-1"
                                checked={value.includes(s.id)}
                                onChange={() =>
                                    onChange(
                                        value.includes(s.id)
                                            ? value.filter((x) => x !== s.id)
                                            : [...value, s.id],
                                    )
                                }
                            />
                            <span>
                                {s.name}
                                <span className="block text-xs text-muted-foreground">
                                    {s.title}
                                    {s.branches ? `, ${s.branches}` : ''}
                                </span>
                            </span>
                        </label>
                    </li>
                ))}
            </ul>
        </>
    );
}

type TermsData = {
    payment_option: string;
    max_installments: string;
    min_down_percent: string;
    deferred_days: string;
};

function TermsFields<T extends TermsData>({
    data,
    set,
    errors,
    options,
    prefix,
}: {
    data: T;
    set: (key: keyof TermsData, value: string) => void;
    errors: Record<string, string>;
    options: Record<string, string>;
    prefix: string;
}) {
    const installments = ['installment', 'both'].includes(data.payment_option);
    const deferred = ['deferred', 'both'].includes(data.payment_option);

    return (
        <div className="grid gap-4 sm:grid-cols-2">
            <Field
                id={`${prefix}-pay`}
                label="How it can be paid"
                error={errors.payment_option}
                wide
            >
                <select
                    id={`${prefix}-pay`}
                    className={field}
                    value={data.payment_option}
                    onChange={(e) => set('payment_option', e.target.value)}
                >
                    {Object.entries(options).map(([k, label]) => (
                        <option key={k} value={k}>
                            {label}
                        </option>
                    ))}
                </select>
            </Field>
            {installments && (
                <Field
                    id={`${prefix}-inst`}
                    label="Installments, at most"
                    error={errors.max_installments}
                >
                    <Input
                        id={`${prefix}-inst`}
                        type="number"
                        min={2}
                        max={24}
                        required
                        value={data.max_installments}
                        onChange={(e) =>
                            set('max_installments', e.target.value)
                        }
                    />
                </Field>
            )}
            {deferred && (
                <Field
                    id={`${prefix}-days`}
                    label="Balance due within (days)"
                    error={errors.deferred_days}
                >
                    <Input
                        id={`${prefix}-days`}
                        type="number"
                        min={1}
                        max={365}
                        required
                        value={data.deferred_days}
                        onChange={(e) => set('deferred_days', e.target.value)}
                    />
                </Field>
            )}
            {data.payment_option !== 'none' && (
                <Field
                    id={`${prefix}-down`}
                    label="Down payment, at least (%)"
                    error={errors.min_down_percent}
                    hint="Optional. Blank means no minimum."
                >
                    <Input
                        id={`${prefix}-down`}
                        type="number"
                        min={0}
                        max={100}
                        step="0.01"
                        value={data.min_down_percent}
                        onChange={(e) =>
                            set('min_down_percent', e.target.value)
                        }
                    />
                </Field>
            )}
        </div>
    );
}

const str = (v: number | string | null | undefined) =>
    v === null || v === undefined ? '' : String(v);

const terms = (row?: Terms) => ({
    payment_option: row?.payment_option ?? 'none',
    max_installments: str(row?.max_installments),
    min_down_percent: str(row?.min_down_percent),
    deferred_days: str(row?.deferred_days),
});

function Actions({
    processing,
    saved,
    onCancel,
}: {
    processing: boolean;
    saved: boolean;
    onCancel: () => void;
}) {
    return (
        <div className="sticky bottom-0 -mx-5 flex gap-2 border-t border-border bg-background px-5 py-3">
            <Button
                type="submit"
                disabled={processing}
                className="bg-plum text-white hover:bg-plum-deep"
            >
                {processing && <Spinner />}
                {saved ? 'Save' : 'Add'}
            </Button>
            <Button type="button" variant="outline" onClick={onCancel}>
                Cancel
            </Button>
        </div>
    );
}

export function ProductEditor({
    row,
    shared,
    onDone,
}: {
    row?: ProductRow;
    shared: Shared;
    onDone: () => void;
}) {
    const form = useForm({
        name: row?.name ?? '',
        sku: row?.sku ?? '',
        category: row?.category ?? '',
        description: row?.description ?? '',
        price: str(row?.price),
        price_option: row?.price_option ?? 'fixed',
        price_from: str(row?.price_from),
        price_to: str(row?.price_to),
        price_schedule: (row?.price_schedule ?? []).map((s) => ({
            from: s.from ?? '',
            to: s.to ?? '',
            price: str(s.price),
        })),
        cost: str(row?.cost),
        is_active: row?.is_active ?? true,
    });
    const e = form.errors as Record<string, string>;

    const setSchedule = (
        i: number,
        field: 'from' | 'to' | 'price',
        value: string,
    ) => {
        form.setData(
            'price_schedule',
            form.data.price_schedule.map((r, j) =>
                j === i ? { ...r, [field]: value } : r,
            ),
        );
    };

    return (
        <form
            className="space-y-5"
            onSubmit={(ev) => {
                ev.preventDefault();
                const options = { preserveScroll: true, onSuccess: onDone };
                if (row) form.patch(catalog.update(row.id).url, options);
                else form.post(catalog.store().url, options);
            }}
        >
            {row && (
                <PhotoControl
                    uploadUrl={catalog.products.photo(row.id).url}
                    removeUrl={catalog.products.photo.destroy(row.id).url}
                    current={row.image}
                    name={row.name}
                />
            )}
            <div className="grid gap-4 sm:grid-cols-2">
                <Field id="p-name" label="Name" error={e.name} wide>
                    <Input
                        id="p-name"
                        required
                        maxLength={120}
                        value={form.data.name}
                        onChange={(ev) => form.setData('name', ev.target.value)}
                    />
                </Field>
                <Field id="p-sku" label="SKU (optional)" error={e.sku}>
                    <Input
                        id="p-sku"
                        maxLength={40}
                        value={form.data.sku}
                        onChange={(ev) => form.setData('sku', ev.target.value)}
                    />
                </Field>
                <Field
                    id="p-cat"
                    label="Category (optional)"
                    error={e.category}
                >
                    <Input
                        id="p-cat"
                        list="product-categories"
                        maxLength={60}
                        value={form.data.category}
                        onChange={(ev) =>
                            form.setData('category', ev.target.value)
                        }
                    />
                    <datalist id="product-categories">
                        {shared.productCategories.map((c) => (
                            <option key={c} value={c} />
                        ))}
                    </datalist>
                </Field>
                <Field
                    id="p-option"
                    label="How it is priced"
                    error={e.price_option}
                >
                    <div className="grid gap-2 sm:grid-cols-3">
                        <Button
                            key="fixed"
                            type="button"
                            onClick={() =>
                                form.setData('price_option', 'fixed')
                            }
                            className={cn(
                                'w-full justify-start border px-3 text-sm',
                                form.data.price_option === 'fixed'
                                    ? 'border-plum bg-plum text-white'
                                    : 'border-border bg-background text-foreground hover:bg-mist',
                            )}
                        >
                            Fixed price
                        </Button>
                        <Button
                            key="range"
                            type="button"
                            onClick={() =>
                                form.setData('price_option', 'range')
                            }
                            className={cn(
                                'w-full justify-start border px-3 text-sm',
                                form.data.price_option === 'range'
                                    ? 'border-plum bg-plum text-white'
                                    : 'border-border bg-background text-foreground hover:bg-mist',
                            )}
                        >
                            Price range
                        </Button>
                        <Button
                            key="scheduled"
                            type="button"
                            onClick={() =>
                                form.setData('price_option', 'scheduled')
                            }
                            className={cn(
                                'w-full justify-start border px-3 text-sm',
                                form.data.price_option === 'scheduled'
                                    ? 'border-plum bg-plum text-white'
                                    : 'border-border bg-background text-foreground hover:bg-mist',
                            )}
                        >
                            Price by date
                        </Button>
                    </div>
                    <p className="text-xs text-muted-foreground">
                        {form.data.price_option === 'fixed'
                            ? 'One price, always. A fixed price wins over any range or date price.'
                            : form.data.price_option === 'range'
                              ? 'Advertise a from-to band; the register charges the set price.'
                              : 'The price changes inside the date windows you set.'}
                    </p>
                </Field>

                <Field id="p-price" label="Price" error={e.price}>
                    <Input
                        id="p-price"
                        type="number"
                        min={0}
                        step="0.01"
                        required
                        value={form.data.price}
                        onChange={(ev) =>
                            form.setData('price', ev.target.value)
                        }
                    />
                </Field>

                {form.data.price_option === 'range' && (
                    <>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <Field
                                id="p-price-from"
                                label="Price from"
                                error={e.price_from}
                            >
                                <Input
                                    id="p-price-from"
                                    type="number"
                                    min={0}
                                    step="0.01"
                                    value={form.data.price_from}
                                    onChange={(ev) =>
                                        form.setData(
                                            'price_from',
                                            ev.target.value,
                                        )
                                    }
                                />
                            </Field>
                            <Field
                                id="p-price-to"
                                label="Price to"
                                error={e.price_to}
                            >
                                <Input
                                    id="p-price-to"
                                    type="number"
                                    min={0}
                                    step="0.01"
                                    value={form.data.price_to}
                                    onChange={(ev) =>
                                        form.setData(
                                            'price_to',
                                            ev.target.value,
                                        )
                                    }
                                />
                            </Field>
                        </div>
                        <p className="text-xs text-muted-foreground">
                            The register charges the set price; from/to show the
                            band clients see.
                        </p>
                    </>
                )}
                {form.data.price_option === 'scheduled' && (
                    <>
                        <Section title="Priced by date">
                            <div className="space-y-2">
                                <table className="w-full border border-border text-sm">
                                    <thead>
                                        <tr>
                                            <th className="border-b border-border bg-muted px-2 py-1 text-left text-xs text-muted-foreground">
                                                From
                                            </th>
                                            <th className="border-b border-border bg-muted px-2 py-1 text-left text-xs text-muted-foreground">
                                                To
                                            </th>
                                            <th className="border-b border-border bg-muted px-2 py-1 text-left text-xs text-muted-foreground">
                                                Price
                                            </th>
                                            <th className="w-12 border-b border-border bg-muted text-center"></th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border">
                                        {form.data.price_schedule.map(
                                            (row, i) => (
                                                <tr
                                                    key={i}
                                                    className="text-left"
                                                >
                                                    <td className="px-2 py-2">
                                                        <Input
                                                            id={`sched-from-${i}`}
                                                            type="date"
                                                            value={row.from}
                                                            onChange={(ev) =>
                                                                setSchedule(
                                                                    i,
                                                                    'from',
                                                                    ev.target
                                                                        .value,
                                                                )
                                                            }
                                                            className="w-full"
                                                        />
                                                    </td>
                                                    <td className="px-2 py-2">
                                                        <Input
                                                            id={`sched-to-${i}`}
                                                            type="date"
                                                            value={row.to}
                                                            onChange={(ev) =>
                                                                setSchedule(
                                                                    i,
                                                                    'to',
                                                                    ev.target
                                                                        .value,
                                                                )
                                                            }
                                                            className="w-full"
                                                        />
                                                    </td>
                                                    <td className="px-2 py-2">
                                                        <Input
                                                            id={`sched-price-${i}`}
                                                            type="number"
                                                            min={0}
                                                            step="0.01"
                                                            value={row.price}
                                                            onChange={(ev) =>
                                                                setSchedule(
                                                                    i,
                                                                    'price',
                                                                    ev.target
                                                                        .value,
                                                                )
                                                            }
                                                            className="w-full"
                                                        />
                                                    </td>
                                                    <td className="px-2 py-2">
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="destructive"
                                                            onClick={() =>
                                                                form.setData(
                                                                    'price_schedule',
                                                                    form.data.price_schedule.filter(
                                                                        (
                                                                            _,
                                                                            j,
                                                                        ) =>
                                                                            j !==
                                                                            i,
                                                                    ),
                                                                )
                                                            }
                                                        >
                                                            <Trash2 className="size-4" />
                                                        </Button>
                                                    </td>
                                                </tr>
                                            ),
                                        )}
                                    </tbody>
                                </table>
                                <Button
                                    type="button"
                                    onClick={() => {
                                        form.setData('price_schedule', [
                                            ...form.data.price_schedule,
                                            { from: '', to: '', price: '' },
                                        ]);
                                    }}
                                >
                                    <Plus className="mr-2 size-4" /> Add a date
                                    window
                                </Button>
                            </div>
                        </Section>
                        <p className="text-xs text-muted-foreground">
                            Inside a window the dated price wins; outside it,
                            the base price applies.
                        </p>
                    </>
                )}
                <Field
                    id="p-cost"
                    label="Cost"
                    error={e.cost}
                    hint="What the shelves are valued at."
                >
                    <Input
                        id="p-cost"
                        type="number"
                        min={0}
                        step="0.01"
                        required
                        value={form.data.cost}
                        onChange={(ev) => form.setData('cost', ev.target.value)}
                    />
                </Field>
                <Field
                    id="p-desc"
                    label="Description (optional)"
                    error={e.description}
                    wide
                >
                    <Textarea
                        id="p-desc"
                        rows={3}
                        maxLength={1000}
                        value={form.data.description}
                        onChange={(ev) =>
                            form.setData('description', ev.target.value)
                        }
                    />
                </Field>
                <Toggle
                    checked={form.data.is_active}
                    onChange={(v) => form.setData('is_active', v)}
                >
                    On sale at the till
                </Toggle>
            </div>
            {!row && (
                <p className="text-sm text-muted-foreground">
                    There is nothing on the shelf until stock is received.
                </p>
            )}
            <Actions
                processing={form.processing}
                saved={!!row}
                onCancel={onDone}
            />
        </form>
    );
}

export function ServiceEditor({
    row,
    shared,
    onDone,
}: {
    row?: ServiceRow;
    shared: Shared;
    onDone: () => void;
}) {
    const form = useForm({
        name: row?.name ?? '',
        treatment_category_id: str(
            row?.category_id ?? shared.categories[0]?.id,
        ),
        new_category: '',
        subcategory: row?.subcategory ?? '',
        summary: row?.summary ?? '',
        description: row?.description ?? '',
        duration_minutes: str(row?.duration_minutes ?? 60),
        sessions: str(row?.sessions ?? 1),
        price: str(row?.price),
        promo_price: str(row?.promo_price || ''),
        preparation: row?.preparation ?? '',
        aftercare: row?.aftercare ?? '',
        is_active: row?.is_active ?? true,
    });
    const e = form.errors as Record<string, string>;

    return (
        <div className="space-y-6">
            <form
                className="space-y-5"
                onSubmit={(ev) => {
                    ev.preventDefault();
                    const options = {
                        preserveScroll: true,
                        onSuccess: row ? undefined : onDone,
                    };
                    if (row)
                        form.patch(
                            catalog.services.update(row.id).url,
                            options,
                        );
                    else form.post(catalog.services.store().url, options);
                }}
            >
                {row && (
                    <PhotoControl
                        uploadUrl={catalog.services.photo(row.id).url}
                        removeUrl={catalog.services.photo.destroy(row.id).url}
                        current={row.image}
                        name={row.name}
                    />
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                    <Field id="s-name" label="Name" error={e.name} wide>
                        <Input
                            id="s-name"
                            required
                            maxLength={120}
                            value={form.data.name}
                            onChange={(ev) =>
                                form.setData('name', ev.target.value)
                            }
                        />
                    </Field>
                    <CategoryPicker
                        id="s-cat"
                        label="Category"
                        categories={shared.categories}
                        value={form.data.treatment_category_id}
                        newName={form.data.new_category}
                        error={e.treatment_category_id ?? e.new_category}
                        onPick={(v) => form.setData('treatment_category_id', v)}
                        onNew={(v) => form.setData('new_category', v)}
                    />
                    <Field
                        id="s-sub"
                        label="Heading within it (optional)"
                        error={e.subcategory}
                    >
                        <Input
                            id="s-sub"
                            maxLength={80}
                            placeholder="Botox Procedures"
                            value={form.data.subcategory}
                            onChange={(ev) =>
                                form.setData('subcategory', ev.target.value)
                            }
                        />
                    </Field>
                    <Field
                        id="s-price"
                        label="Price"
                        error={e.price}
                        hint="0 shows as price on consultation and keeps it off the till."
                    >
                        <Input
                            id="s-price"
                            type="number"
                            min={0}
                            step="0.01"
                            required
                            value={form.data.price}
                            onChange={(ev) =>
                                form.setData('price', ev.target.value)
                            }
                        />
                    </Field>
                    <Field
                        id="s-promo"
                        label="Promo price (optional)"
                        error={e.promo_price}
                    >
                        <Input
                            id="s-promo"
                            type="number"
                            min={0}
                            step="0.01"
                            value={form.data.promo_price}
                            onChange={(ev) =>
                                form.setData('promo_price', ev.target.value)
                            }
                        />
                    </Field>
                    <Field
                        id="s-sessions"
                        label="Sessions per purchase"
                        error={e.sessions}
                        hint="1 for a single visit. More, such as 6 for a laser course: the first is used at the sale and the rest go on the client's profile and the session tracker."
                    >
                        <Input
                            id="s-sessions"
                            type="number"
                            min={1}
                            max={100}
                            step={1}
                            required
                            value={form.data.sessions}
                            onChange={(ev) =>
                                form.setData('sessions', ev.target.value)
                            }
                        />
                    </Field>
                    <Field
                        id="s-min"
                        label="Minutes"
                        error={e.duration_minutes}
                    >
                        <Input
                            id="s-min"
                            type="number"
                            min={5}
                            max={600}
                            required
                            value={form.data.duration_minutes}
                            onChange={(ev) =>
                                form.setData(
                                    'duration_minutes',
                                    ev.target.value,
                                )
                            }
                        />
                    </Field>
                    <Field
                        id="s-sum"
                        label="Short line for the website"
                        error={e.summary}
                        wide
                    >
                        <Input
                            id="s-sum"
                            required
                            maxLength={200}
                            value={form.data.summary}
                            onChange={(ev) =>
                                form.setData('summary', ev.target.value)
                            }
                        />
                    </Field>
                    <Field
                        id="s-desc"
                        label="Description"
                        error={e.description}
                        wide
                    >
                        <Textarea
                            id="s-desc"
                            required
                            rows={4}
                            maxLength={5000}
                            value={form.data.description}
                            onChange={(ev) =>
                                form.setData('description', ev.target.value)
                            }
                        />
                    </Field>
                    <Field
                        id="s-prep"
                        label="Before the visit (optional)"
                        error={e.preparation}
                        wide
                    >
                        <Textarea
                            id="s-prep"
                            rows={2}
                            maxLength={1000}
                            value={form.data.preparation}
                            onChange={(ev) =>
                                form.setData('preparation', ev.target.value)
                            }
                        />
                    </Field>
                    <Field
                        id="s-after"
                        label="Aftercare (optional)"
                        error={e.aftercare}
                        wide
                    >
                        <Textarea
                            id="s-after"
                            rows={2}
                            maxLength={1000}
                            value={form.data.aftercare}
                            onChange={(ev) =>
                                form.setData('aftercare', ev.target.value)
                            }
                        />
                    </Field>
                    <Toggle
                        checked={form.data.is_active}
                        onChange={(v) => form.setData('is_active', v)}
                    >
                        On the menu
                    </Toggle>
                </div>
                <Actions
                    processing={form.processing}
                    saved={!!row}
                    onCancel={onDone}
                />
            </form>
            {row ? (
                <Section title="Recipe and staff">
                    <RecipeEditor
                        service={row}
                        products={shared.recipeProducts}
                        staff={shared.staff}
                        onClose={() => undefined}
                    />
                </Section>
            ) : (
                <p className="text-sm text-muted-foreground">
                    Add the recipe (products used per session) and the staff who
                    give it once the service is saved.
                </p>
            )}
        </div>
    );
}

export function PackageEditor({
    row,
    shared,
    onDone,
}: {
    row?: PackageRow;
    shared: Shared;
    onDone: () => void;
}) {
    const form = useForm({
        name: row?.name ?? '',
        treatment_category_id: str(row?.category_id),
        new_category: '',
        summary: row?.summary ?? '',
        description: row?.description ?? '',
        details: (row?.details ?? []).join('\n'),
        badge: row?.badge ?? '',
        price: str(row?.price),
        compare_at_price: str(row?.compare_at_price),
        valid_days: str(row?.valid_days),
        is_active: row?.is_active ?? true,
        is_public: row?.is_public ?? true,
        items: (row?.items ?? []).map(({ kind, id, quantity }) => ({
            kind,
            id,
            quantity,
        })) as Item[],
        staff: row?.staff_ids ?? [],
        ...terms(row),
    });
    const e = form.errors as Record<string, string>;
    const value = form.data.items.reduce(
        (s, l) =>
            s +
            (shared.options[l.kind].find((o) => o.id === l.id)?.price ?? 0) *
                l.quantity,
        0,
    );
    const cost = form.data.items.reduce(
        (s, l) =>
            s +
            (shared.options[l.kind].find((o) => o.id === l.id)?.cost ?? 0) *
                l.quantity,
        0,
    );
    const price = Number(form.data.price) || 0;

    return (
        <form
            className="space-y-5"
            onSubmit={(ev) => {
                ev.preventDefault();
                const options = { preserveScroll: true, onSuccess: onDone };
                if (row)
                    form.patch(offerings.packages.update(row.id).url, options);
                else form.post(offerings.packages.store().url, options);
            }}
        >
            {row && (
                <PhotoControl
                    uploadUrl={offerings.packages.photo(row.id).url}
                    removeUrl={offerings.packages.photo.destroy(row.id).url}
                    current={row.image}
                    name={row.name}
                />
            )}
            <div className="grid gap-4 sm:grid-cols-2">
                <Field id="k-name" label="Name" error={e.name} wide>
                    <Input
                        id="k-name"
                        required
                        maxLength={160}
                        placeholder="Platinum Drip: 5+1"
                        value={form.data.name}
                        onChange={(ev) => form.setData('name', ev.target.value)}
                    />
                </Field>
                <Field id="k-price" label="Package price" error={e.price}>
                    <Input
                        id="k-price"
                        type="number"
                        min={1}
                        step="0.01"
                        required
                        value={form.data.price}
                        onChange={(ev) =>
                            form.setData('price', ev.target.value)
                        }
                    />
                </Field>
                <Field
                    id="k-reg"
                    label="Regular price (optional)"
                    error={e.compare_at_price}
                    hint="Shown struck through. Blank uses what the items are worth."
                >
                    <Input
                        id="k-reg"
                        type="number"
                        min={0}
                        step="0.01"
                        value={form.data.compare_at_price}
                        onChange={(ev) =>
                            form.setData('compare_at_price', ev.target.value)
                        }
                    />
                </Field>
                <CategoryPicker
                    id="k-cat"
                    label="Category (optional)"
                    optional
                    categories={shared.categories}
                    value={form.data.treatment_category_id}
                    newName={form.data.new_category}
                    error={e.treatment_category_id ?? e.new_category}
                    onPick={(v) => form.setData('treatment_category_id', v)}
                    onNew={(v) => form.setData('new_category', v)}
                />
                <Field id="k-badge" label="Badge (optional)" error={e.badge}>
                    <Input
                        id="k-badge"
                        maxLength={40}
                        placeholder="Bermonths promo"
                        value={form.data.badge}
                        onChange={(ev) =>
                            form.setData('badge', ev.target.value)
                        }
                    />
                </Field>
            </div>

            <Section title="What is in it">
                <ItemsEditor
                    kinds={['service', 'product']}
                    items={form.data.items}
                    options={shared.options}
                    onChange={(items) => form.setData('items', items)}
                    errors={e}
                />
                <dl className="grid grid-cols-3 gap-3 border border-border p-3 text-sm tabular-nums">
                    <div>
                        <dt className="text-xs text-muted-foreground">
                            Client saves
                        </dt>
                        <dd>
                            {value > price && price > 0
                                ? money(value - price)
                                : 'Nothing'}
                        </dd>
                    </div>
                    <div>
                        <dt className="text-xs text-muted-foreground">
                            Products and recipes cost
                        </dt>
                        <dd>{money(cost)}</dd>
                    </div>
                    <div>
                        <dt className="text-xs text-muted-foreground">
                            Margin
                        </dt>
                        <dd>
                            {price > 0
                                ? `${(((price - cost) / price) * 100).toFixed(1)}%`
                                : 'Set a price'}
                        </dd>
                    </div>
                </dl>
                <p className="text-xs text-muted-foreground">
                    Products leave the shelf when the package is sold. Sessions
                    go on the client&rsquo;s profile, and each one used takes
                    that service&rsquo;s recipe off the shelf.
                </p>
                <Field
                    id="k-valid"
                    label="Sessions expire after (days, optional)"
                    error={e.valid_days}
                >
                    <Input
                        id="k-valid"
                        type="number"
                        min={1}
                        max={3650}
                        value={form.data.valid_days}
                        onChange={(ev) =>
                            form.setData('valid_days', ev.target.value)
                        }
                    />
                </Field>
            </Section>

            <Section title="Staff">
                <StaffPicker
                    staff={shared.staff}
                    value={form.data.staff}
                    onChange={(ids) => form.setData('staff', ids)}
                />
            </Section>

            <Section title="Payment">
                <TermsFields
                    data={form.data}
                    set={(k, v) => form.setData(k, v)}
                    errors={e}
                    options={shared.paymentOptions}
                    prefix="k"
                />
            </Section>

            <Section title="On the website">
                <div className="grid gap-4 sm:grid-cols-2">
                    <Field
                        id="k-sum"
                        label="Short line (optional)"
                        error={e.summary}
                        wide
                    >
                        <Input
                            id="k-sum"
                            maxLength={255}
                            value={form.data.summary}
                            onChange={(ev) =>
                                form.setData('summary', ev.target.value)
                            }
                        />
                    </Field>
                    <Field
                        id="k-desc"
                        label="Description (optional)"
                        error={e.description}
                        wide
                    >
                        <Textarea
                            id="k-desc"
                            rows={3}
                            maxLength={5000}
                            value={form.data.description}
                            onChange={(ev) =>
                                form.setData('description', ev.target.value)
                            }
                        />
                    </Field>
                    <Field
                        id="k-det"
                        label="Also included, one per line (optional)"
                        error={e.details}
                        wide
                        hint="For inclusions that are not on the menu, such as a free consultation."
                    >
                        <Textarea
                            id="k-det"
                            rows={3}
                            maxLength={5000}
                            value={form.data.details}
                            onChange={(ev) =>
                                form.setData('details', ev.target.value)
                            }
                        />
                    </Field>
                    <Toggle
                        checked={form.data.is_active}
                        onChange={(v) => form.setData('is_active', v)}
                    >
                        On sale
                    </Toggle>
                    <Toggle
                        checked={form.data.is_public}
                        onChange={(v) => form.setData('is_public', v)}
                    >
                        Shown on the website
                    </Toggle>
                </div>
            </Section>
            <Actions
                processing={form.processing}
                saved={!!row}
                onCancel={onDone}
            />
        </form>
    );
}

export function PromotionEditor({
    row,
    shared,
    onDone,
}: {
    row?: PromotionRow;
    shared: Shared;
    onDone: () => void;
}) {
    const form = useForm({
        title: row?.name ?? '',
        treatment_category_id: str(row?.category_id),
        new_category: '',
        summary: row?.summary ?? '',
        description: row?.description ?? '',
        details: (row?.details ?? []).join('\n'),
        badge: row?.badge ?? '',
        starts_on: row?.starts_on ?? '',
        ends_on: row?.ends_on ?? '',
        max_participants: str(row?.max_participants),
        discount_type: row?.discount_type ?? 'percent',
        discount_value: str(row?.discount_value),
        is_active: row?.is_active ?? true,
        is_public: row?.is_public ?? true,
        items: (row?.items ?? []).map(({ kind, id, quantity }) => ({
            kind,
            id,
            quantity,
        })) as Item[],
        staff: row?.staff_ids ?? [],
        ...terms(row),
    });
    const e = form.errors as Record<string, string>;
    const regular = form.data.items.reduce(
        (s, l) =>
            s +
            (shared.options[l.kind].find((o) => o.id === l.id)?.price ?? 0) *
                l.quantity,
        0,
    );
    const v = Number(form.data.discount_value) || 0;
    const price = Math.max(
        0,
        form.data.discount_type === 'percent'
            ? regular * (1 - Math.min(v, 100) / 100)
            : form.data.discount_type === 'amount'
              ? regular - v
              : v,
    );

    return (
        <form
            className="space-y-5"
            onSubmit={(ev) => {
                ev.preventDefault();
                const options = { preserveScroll: true, onSuccess: onDone };
                if (row)
                    form.patch(
                        offerings.promotions.update(row.id).url,
                        options,
                    );
                else form.post(offerings.promotions.store().url, options);
            }}
        >
            {row && (
                <PhotoControl
                    uploadUrl={offerings.promotions.photo(row.id).url}
                    removeUrl={offerings.promotions.photo.destroy(row.id).url}
                    current={row.image}
                    name={row.name}
                />
            )}
            <div className="grid gap-4 sm:grid-cols-2">
                <Field id="m-title" label="Title" error={e.title} wide>
                    <Input
                        id="m-title"
                        required
                        maxLength={160}
                        value={form.data.title}
                        onChange={(ev) =>
                            form.setData('title', ev.target.value)
                        }
                    />
                </Field>
                <CategoryPicker
                    id="m-cat"
                    label="Category (optional)"
                    optional
                    categories={shared.categories}
                    value={form.data.treatment_category_id}
                    newName={form.data.new_category}
                    error={e.treatment_category_id ?? e.new_category}
                    onPick={(v) => form.setData('treatment_category_id', v)}
                    onNew={(v) => form.setData('new_category', v)}
                />
                <Field id="m-sum" label="Short line" error={e.summary} wide>
                    <Input
                        id="m-sum"
                        required
                        maxLength={255}
                        value={form.data.summary}
                        onChange={(ev) =>
                            form.setData('summary', ev.target.value)
                        }
                    />
                </Field>
            </div>

            <Section title="What is in it">
                <ItemsEditor
                    kinds={['package', 'service', 'product']}
                    items={form.data.items}
                    options={shared.options}
                    onChange={(items) => form.setData('items', items)}
                    errors={e}
                />
            </Section>

            <Section title="Advertised discount">
                <div className="grid gap-4 sm:grid-cols-2">
                    <Field id="m-dt" label="Discount" error={e.discount_type}>
                        <select
                            id="m-dt"
                            className={field}
                            value={form.data.discount_type}
                            onChange={(ev) =>
                                form.setData('discount_type', ev.target.value)
                            }
                        >
                            {Object.entries(shared.discounts).map(
                                ([k, label]) => (
                                    <option key={k} value={k}>
                                        {label}
                                    </option>
                                ),
                            )}
                        </select>
                    </Field>
                    <Field
                        id="m-dv"
                        label={
                            form.data.discount_type === 'percent'
                                ? 'Percent off'
                                : form.data.discount_type === 'amount'
                                  ? 'Pesos off'
                                  : 'Promo price'
                        }
                        error={e.discount_value}
                    >
                        <Input
                            id="m-dv"
                            type="number"
                            min={0.01}
                            max={
                                form.data.discount_type === 'percent'
                                    ? 100
                                    : 1000000
                            }
                            step="0.01"
                            required
                            value={form.data.discount_value}
                            onChange={(ev) =>
                                form.setData('discount_value', ev.target.value)
                            }
                        />
                    </Field>
                </div>
                <p className="text-sm tabular-nums">
                    Regular {money(regular)}, promo {money(price)}
                    {regular > price && ` (saves ${money(regular - price)})`}
                </p>
            </Section>

            <Section title="When and how many">
                <div className="grid gap-4 sm:grid-cols-3">
                    <Field
                        id="m-start"
                        label="Starts (optional)"
                        error={e.starts_on}
                    >
                        <Input
                            id="m-start"
                            type="date"
                            value={form.data.starts_on}
                            onChange={(ev) =>
                                form.setData('starts_on', ev.target.value)
                            }
                        />
                    </Field>
                    <Field id="m-end" label="Ends (optional)" error={e.ends_on}>
                        <Input
                            id="m-end"
                            type="date"
                            min={form.data.starts_on || undefined}
                            value={form.data.ends_on}
                            onChange={(ev) =>
                                form.setData('ends_on', ev.target.value)
                            }
                        />
                    </Field>
                    <Field
                        id="m-max"
                        label="Places (optional)"
                        error={e.max_participants}
                        hint="Blank is no limit."
                    >
                        <Input
                            id="m-max"
                            type="number"
                            min={1}
                            value={form.data.max_participants}
                            onChange={(ev) =>
                                form.setData(
                                    'max_participants',
                                    ev.target.value,
                                )
                            }
                        />
                    </Field>
                </div>
                <p className="text-xs text-muted-foreground">
                    No dates means it runs until switched off.{' '}
                    {row &&
                        row.max_participants !== null &&
                        `${row.participants} of ${row.max_participants} places taken.`}
                </p>
            </Section>

            <Section title="Staff">
                <StaffPicker
                    staff={shared.staff}
                    value={form.data.staff}
                    onChange={(ids) => form.setData('staff', ids)}
                />
            </Section>

            <Section title="Payment">
                <TermsFields
                    data={form.data}
                    set={(k, v2) => form.setData(k, v2)}
                    errors={e}
                    options={shared.paymentOptions}
                    prefix="m"
                />
            </Section>

            <Section title="On the website">
                <div className="grid gap-4 sm:grid-cols-2">
                    <Field
                        id="m-badge"
                        label="Badge (optional)"
                        error={e.badge}
                    >
                        <Input
                            id="m-badge"
                            maxLength={40}
                            placeholder="20% off"
                            value={form.data.badge}
                            onChange={(ev) =>
                                form.setData('badge', ev.target.value)
                            }
                        />
                    </Field>
                    <Field
                        id="m-desc"
                        label="Description (optional)"
                        error={e.description}
                        wide
                    >
                        <Textarea
                            id="m-desc"
                            rows={3}
                            maxLength={5000}
                            value={form.data.description}
                            onChange={(ev) =>
                                form.setData('description', ev.target.value)
                            }
                        />
                    </Field>
                    <Field
                        id="m-det"
                        label="Conditions, one per line (optional)"
                        error={e.details}
                        wide
                    >
                        <Textarea
                            id="m-det"
                            rows={3}
                            maxLength={5000}
                            value={form.data.details}
                            onChange={(ev) =>
                                form.setData('details', ev.target.value)
                            }
                        />
                    </Field>
                    <Toggle
                        checked={form.data.is_active}
                        onChange={(v2) => form.setData('is_active', v2)}
                    >
                        Switched on
                    </Toggle>
                    <Toggle
                        checked={form.data.is_public}
                        onChange={(v2) => form.setData('is_public', v2)}
                    >
                        Shown on the website
                    </Toggle>
                </div>
            </Section>
            <Actions
                processing={form.processing}
                saved={!!row}
                onCancel={onDone}
            />
        </form>
    );
}
