# Offerings, clients, payment plans, roles, blog (2026-10-27)

Owner request of 2026-10-27, broken into phases. Each phase: tests green, docs, commit, push.
Calls marked (call) are the builder's defaults, not the owner's words.

## Decisions

- **Offerings** replaces "Catalogue" (call): one screen, four tabs: Services, Products, Packages, Promotions. Group by category in collapsible panels, search, filters, order by (name, price, category, newest, best selling) and direction.
- **Packages** (`packages`, `package_items`): a recipe of products and/or services (with session counts), a price, optional staff (blank = anyone), category, photo, website copy, payment terms. Products in a package leave the shelf when sold; service sessions become the client's sessions and each session redeemed takes that service's recipe off the shelf.
- **Promotions** (existing `promotions` table, extended): items can be packages, services and products; optional start and end dates (none = open ended); optional participant limit (counted from sales); advertised discount as a percent or a fixed promo price; payment terms; optional staff.
- **Existing rows converted** (owner, 2026-10-27): each of the current promotion rows is sorted into a package (a bundle at one price, e.g. "5+1" drips) or a promotion (a discount or sale), with its items matched to the menu and its price, dates and copy carried over. The old Promotions & packages content screen goes.
- **Payment terms** on packages and promotions: none, deferred (pay later by a date) or installments (up to N, minimum down payment %). Staff with `pos.payment_plan` may offer a plan on anything.
- **Clients** (`clients`, call): the person who buys. Separate from leads (plan.md 15). Backfilled from leads that have sales. Sales get `client_id`. Photo, VIP flag, points ledger (`client_points`, earn rate in clinic settings, call: 1 point per PHP 100 paid), sessions (`client_sessions` + `session_redemptions`), payment plans.
- **Client portal** (`/my`, guard `client`): sign in with email or phone and password. Staff switch access on and set a temporary password; forgot-password by email. Shows visits, sessions left, purchases, payments, plans and balance, points, profile.
- **Payment plans** (`payment_plans`, `plan_installments`): monitored under Point of sale > Payment plans (overdue, due this week, all; branch, search). Paying an installment is a normal payment on the sale, allocated to installments oldest first.
- **POS overrides**: `pos.price_override` (change a line price, add a custom line), `pos.discount` (any discount; over the limit still goes to the owner), `pos.payment_plan`. Packages and promotions sell from the till like services.
- **Roles & permissions**: Super Admin screen with a matrix per role: features x actions (view, create, edit, delete, plus special rights). New roles: Clinic Manager, Patient Coordinator, Content Editor. Seeding never overwrites what the Super Admin set: new permissions get their default roles once.
- **Client profile**: Facebook-style page (cover, photo, stats, tabs: timeline, treatments, sessions, payments, points, details). Access by `clients.view`; money by `pos.view`; contacts by `clients.contacts`.
- **Sales report**: Reports > Sales. Day, week, month or a custom range; totals, by kind, item, branch, cashier, payment method; CSV.
- **Blog** replaces Journal: `/blog` (301 from `/journal`). Admin like a simplified WordPress: All / Published / Drafts / Scheduled, search, categories and tags, editor with Markdown toolbar and preview, featured image, excerpt, SEO fields, schedule a date.
- **Website**: Treatments page in collapsible category panels, with a Packages category; package detail page.
- **Lightbox** on dashboard photos. **QA** with Playwright at 390 / 768 / 1440.

## Phases

1. Permissions registry, safe seeder, roles matrix screen, new roles.
2. Clients: table, backfill, profile page, photo, points.
3. Offerings: packages, promotions restructure, conversion of the current rows, catalogue screen rebuild, old promotions screen removed.
4. Till: packages/promotions in the cart, overrides, sessions and redemption, payment plans at checkout.
5. Payment plans monitor.
6. Client portal.
7. Sales report.
8. Blog.
9. Website packages + collapsible treatments.
10. Lightbox, Playwright QA, docs, deploy.

## Not now (call)

- Spending points at the till (points are earned, adjusted by staff and shown).
- Online payment of installments from the portal (the clinic takes them at the counter).
