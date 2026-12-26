export type Category = {
    id: number;
    name: string;
    slug: string;
    description: string | null;
    image: string | null;
    treatments_count?: number;
    treatments?: Treatment[];
};

export type Treatment = {
    id: number;
    treatment_category_id?: number;
    subcategory?: string | null;
    name: string;
    slug: string;
    summary?: string;
    description?: string;
    duration_minutes: number;
    price: number;
    promo_price: number | null;
    popularity?: number;
    price_list?: { label: string; price: number; unit: string | null }[] | null;
    image: string | null;
    recommended_sessions?: string | null;
    is_featured?: boolean;
    preparation?: string | null;
    aftercare?: string | null;
    contraindications?: string | null;
    category?: { id: number; name: string; slug?: string };
};

export type Specialist = {
    id: number;
    name: string;
    slug?: string;
    title: string;
    credentials?: string | null;
    bio?: string;
    photo: string | null;
    focus?: string[];
    branches?: string[];
    branch_ids?: number[];
    treatment_ids?: number[];
};

export type Branch = {
    id: number;
    online_booking?: boolean;
    name: string;
    slug: string;
    address: string | null;
    city: string | null;
    phone?: string | null;
    email?: string | null;
    image?: string | null;
    /** Index = day of week, Sunday first; null = closed. */
    hours?: ([string, string] | null)[] | null;
    map_url?: string | null;
    /** Y-m-d; while in the future the branch is announced, not bookable. */
    opens_on?: string | null;
};

export type Testimonial = {
    id: number;
    author_name: string;
    author_meta: string | null;
    quote: string;
    rating: number;
};

export type Faq = { id: number; question: string; answer: string };

export type MembershipTier = {
    id: number;
    name: string;
    slug?: string;
    tagline: string;
    price_monthly: number;
    benefits: string[];
    note?: string | null;
    is_featured?: boolean;
};

export type Promotion = {
    id: number;
    title: string;
    slug: string;
    summary: string;
    description: string;
    details: string[] | null;
    badge: string | null;
    group: string;
    group_slug: string;
    group_order: number;
    starts_on: string | null;
    ends_on: string | null;
    image: string | null;
    discount: string | null;
    price: number | null;
    regular: number | null;
    spots_left: number | null;
    items: { label: string; url: string | null }[];
    popularity?: number;
};

/** Something that can be booked: a service, a package or a running promotion (App\Support\Bookable). */
export type BookOption = {
    key: string;
    kind: 'service' | 'package' | 'promotion';
    id: number;
    name: string;
    group: string;
    price: number;
    regular: number | null;
    /** The service that sets the time and the staff; null books a standard visit. */
    treatment_id: number | null;
    duration_minutes: number;
    image: string | null;
};

/** What a booking form posts for an option. */
export const offerFields = (o: BookOption | undefined) => ({
    treatment_id: o?.kind === 'service' ? o.id : (o?.treatment_id ?? null),
    package_id: o?.kind === 'package' ? o.id : null,
    promotion_id: o?.kind === 'promotion' ? o.id : null,
});

/** A package as the website lists it. */
export type PackageCard = {
    id: number;
    name: string;
    slug: string;
    badge: string | null;
    image: string | null;
    price: number;
    regular: number | null;
    includes: string;
    installments: string | null;
    group: string;
    group_slug: string;
    group_order: number;
    popularity?: number;
};

export type Post = {
    id: number;
    title: string;
    slug: string;
    category: string;
    excerpt: string;
    image: string | null;
    author_name: string;
    read_minutes: number;
    tags: string[];
    published_at: string;
};

export type PostDetail = Post & {
    /** Rendered on the server from Markdown, raw HTML stripped. */
    html: string;
    takeaways: string[];
};

export type LegalSection = { heading: string; paragraphs: string[] };

export type LegalPage = {
    title: string;
    slug: string;
    summary: string | null;
    sections: LegalSection[];
    reviewed_on: string | null;
};

export type CompareCase = {
    id: number;
    name: string;
    slug: string;
    summary: string;
    image: string | null;
    category: string | null;
};
