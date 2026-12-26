# Codex task live-01: glass marketing site with motion, better hero and type

You are working in `C:\wamp64\www\aesthetic`, the Aesthetic Clinic demo that is live at aesthetic.recursive-frog.com (Laravel 13, Inertia 3, React 19, TypeScript strict, Tailwind 4, shadcn/ui, Pest). The owner finds the marketing site generic and wants: a better hero, glassmorphism, on-load transitions, on-scroll animations ("all the bells and whistles") and better typography. Claude supervises: it builds, checks in a browser and deploys. You write the code. Read `AGENTS.md` first: its rules win over this brief.

## Read before you code

- Taste skill: `C:/Users/Nick/.claude/plugins/cache/taste-skill/taste-skill/2.5.1/skills/taste-skill/SKILL.md`, then `references/layout-v4.md` (hero film), `references/sections.md` (the Service plan, sections 2 and 3), `references/moments.md` (pinned-chapters and word-highlight), `references/motion.md`, `references/copy.md`.
- Unslop skill: `C:/Users/Nick/.claude/plugins/cache/heydamir/unslop/7b01aa91a3f0/skills/unslop/SKILL.md` and `references/tokens.md`.
- The current site: `resources/js/pages/home.tsx`, `resources/js/layouts/site-layout.tsx`, `resources/js/components/site/*`, `resources/css/app.css` (the Spa Menu vocabulary and the `data-reveal` scroll system), `DESIGN.md` (a map; the full text is `.impeccable/design-full.md`).

The owner asked for glass and for scroll animation, so where the skills say no glass or no scroll fades, this brief wins.

## What stays

- The palette the owner chose: Eggshell `#F9F6F1`, Linen `#EDE3D9`, Sand `#CDC0B0`, Sage `#727A6B`, Hunter `#35422E`. Muted text on eggshell uses `#5c6655` (sage fails contrast as text). One accent: hunter.
- **Square corners** everywhere (owner rule). Only avatars and status dots are round.
- Every feature: the live booking line with the next three open times per treatment (`book/slots`), treatment courses and prices from the database, doctors, branches with hours, the chat widget, the phone booking bar with its show and hide logic.
- Brand from `config/clinic.php`; photos and films already in `public/media` (credited).

## The deal (made with the taste skill's scripts; build this)

- Kind: service (a clinic).
- Type: **Albert Sans Variable** for display and text (install is Claude's job: `@fontsource-variable/albert-sans`; import it in `app.css`). Remove Gloock and Hanken Grotesk and their imports. Headlines 400 with tracking -0.025em (-0.035em at hero size), text 400, buttons and labels 500.
- Hero: **film** (`<skill>/assets/layout/hero-film.html`, numbers in `layout-v4.md`): one frame on the container lines fills the first screen less 16px; the clinic film (`public/media/video/hero.mp4` with its poster) plays muted in it; the h1, one line and two buttons sit on its calm dark foot. h1 72px at 1440, 40px at 390, at most 3 lines, 42 characters, naming what is offered and where. A **glass card** sits on the film: the next open time, live from the booking slots code, with a small dot (the signature, see below).
- Page parts: nav `nav-split`, footer `footer-columns`, close `close-type`, rhythm `surface-pairs`, buttons `arrow` (the arrow slides 2px on hover), mark `initial`.
- Moments (both scroll-driven, each in its own section): **pinned-chapters** for how a visit works (consultation, treatment, aftercare: take the steps from what the site already says) with the picture crossfading per step; **word-highlight** for one statement.

## Direction (unslop)

- Product: a skin clinic's site where people choose a treatment and book a time with a doctor at one of its branches.
- Character: unhurried, tactile, quietly confident.
- World: a linen-and-sage treatment room in late afternoon: frosted glass, warm stone, folded towels, eucalyptus.
- Moments: the hero film with its glass next-open-time card; the treatments on one full-bleed photograph behind glass panels.
- Signature: the **live next-open-time chip** (glass, a small hunter dot, the real next slot and branch) wherever booking is offered, nowhere else.

## Glass

- Only where something real is behind it: the film or a photograph. Never glass on flat eggshell.
- Light glass: `rgb(249 246 241 / 0.6)`, `backdrop-filter: blur(20px) saturate(150%)`, a 1px hairline `rgb(255 255 255 / 0.55)` with a faint inner shade on the lower-right, one soft neutral shadow tinted toward hunter (`0 1px 2px rgb(53 66 46 / .06), 0 16px 40px -16px rgb(53 66 46 / .22)`). Dark glass on the film: `rgb(28 34 25 / 0.38)` with eggshell text.
- Text on glass reaches 4.5:1. `@supports not (backdrop-filter: blur(1px))` and `prefers-reduced-transparency: reduce` fall back to solid surfaces.
- Where: the hero card, the header (glass while over the film and once the page scrolls; it condenses from 80 to 64px on scroll with a transform, not a height change), the treatment panels over the photo, the phone booking bar, the chat launcher and panel, the pinned-chapters step list.
- Put it in a new `resources/css/site-glass.css` imported from `app.css`, scoped to the marketing site (`html:not([data-surface='office'])` or the site layout's wrapper). Do not touch `office-glass.css`.
- Glass buttons and cards may reuse the office's liquid light: extend `resources/js/lib/liquid.ts` so it also runs on the site for elements marked `data-liquid` (mouse only, rAF-throttled, as now).

## Typography

- One scale as tokens: 13, 15, 17 (body), 20 (lead), 24, 32, 44, 56, 72 (hero); phones: hero 40, h2 32.
- Body 17px, line-height 1.6, at most 65ch; leads 20/30; display line-height 1.02 to 1.1.
- `text-wrap: balance` on headings, `pretty` on paragraphs; `tabular-nums` on prices, times and figures, one price format.
- Hierarchy from size and colour, not weight. No all-caps tracked labels (replace the `.eyebrow` kickers on the pages you touch), no italic for emphasis.

## Motion ("all the bells and whistles", within the owner's rules)

Every element's own animation runs under 300ms, ease-out `cubic-bezier(0.23, 1, 0.32, 1)`, transform and opacity only; staggers may chain.

- **On load:** the header fades down 8px; the film frame settles from scale 1.03 to 1 with a fade; then the h1 lines, the lead, the buttons and the glass card rise 12px and fade in, 60ms apart. Once per visit of the page.
- **On scroll:** build on the existing `data-reveal` system (IntersectionObserver, `.reveal-ready`): section headings rise 12px and fade in as they enter; photographs reveal from scale 1.04 to 1 with a fade inside their frame; list items and cards follow 40ms apart; real figures from the database (treatments, branches, doctors) count up once when seen. Plus the two dealt moments, which are scroll-linked inside their own sections only.
- **On hover and press:** linked cards lift 2px, photos zoom 1.02 inside their frames, arrow buttons slide their arrow 2px, underlines draw from the left, buttons press to scale(0.97). Glass panels catch the liquid light.
- No parallax on text, no scroll-jacking, no carousels, no tilt, no infinite loops except the chip's dot (breathes every 2.4s).
- `prefers-reduced-motion: reduce`: nothing moves, nothing stays hidden, the film shows its poster.

## Scope

1. Tokens and type in `app.css` (keep token names that other screens use; the office must keep working in light and dark).
2. `site-glass.css`, the site motion (extend the reveal code where it lives now), `liquid.ts` for the site.
3. Site shell `resources/js/layouts/site-layout.tsx`: nav-split, glass header, footer-columns, glass phone bar.
4. Home `resources/js/pages/home.tsx`: one section per screen (1 or 2 screens tall at 1440x900), every section `main > section` with its h2 first. Order: hero film; treatments on a full-bleed photo with glass panels and the booking line; pinned-chapters (how a visit works); doctors; word-highlight statement; branches and hours; close-type with one booking action; footer. No photograph twice on the page.
5. `resources/js/components/site/page-head.tsx`, so every inner page opens in the new look.

## Copy

Facts already in the app only; invent nothing (no reviews, ratings, counts, awards or results). No em-dashes, no exclamation marks, no "guaranteed", no medical result claims, no "BIR-compliant"; before and after pictures stay labelled illustrative. Buttons are a verb and an object. Headings and buttons without a final period.

## Done means

- `npm run types:check` passes; `npx vp check --fix <every file you touched>` passes; `php artisan test --parallel` passes (440 tests: 438 pass, 2 skip).
- Do **not** run `npm run build`, `npm run dev` or `scripts/deploy.ps1`, and do not commit. Claude builds, checks the pages at 1440, 768 and 390 in a browser, commits and deploys.
- End with a short report: files changed, what each home section is now, what you could not do or are unsure of.
