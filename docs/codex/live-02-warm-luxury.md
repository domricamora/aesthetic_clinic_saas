# Codex task live-02: warm luxury, from the owner's reference

Round 1 (live-01) is in the working tree: glass system, motion, live next-open chip, pinned chapters, word-highlight, Albert Sans. The owner reviewed it and found the site still generic. They picked a reference they like: the Figma Make file "Luxury Aesthetic Clinic Website" (James Parker). Build on round 1; change what this brief says. Read `AGENTS.md` first (updated: soft corners now).

## What the reference does (take these qualities, never its copy, layout or exact components)

- Warm, golden photography everywhere: amber skin, hands, product bottles in soft window light. Nothing cool or clinical.
- A big high-contrast editorial serif for headings; on the dark photo hero a two-tone headline, the first line cream, the second caramel.
- One caramel accent on cream grounds with dark text; generous white space; centred section heads with a small caramel label above.
- A frosted glass header over the hero.
- Treatments as tall photo cards in a row of four, offset in height (the 1st and 3rd sit higher), the name in the serif on a dark warm gradient at the foot.
- A full-bleed warm photo band for the current offer.
- Soft rounded corners and soft shadows.

Do not copy: its fonts (Playfair and Inter are banned here), "Board certified", "Real results", "Beautiful transformations" or any result claim, its phone number or its section order.

## Owner decisions (2026-12-27)

- **Soft corners** on the marketing site and the office. Tokens: `--radius-sm 6px`, `--radius-md 8px`, `--radius-lg 10px` (buttons, inputs, tabs, menu items), `--radius-xl 14px`, `--radius-2xl 16px` (cards, photos), `--radius-3xl 20px` (large panels, hero card). The office: `--glass-radius: 14px` and `--control-radius: 10px` on `html[data-surface='office']` (office-glass.css reads them). Pills only for the next-open chip and status chips. Avatars and dots round. Remove the zeroed radius scale from `app.css`.
- **Caramel blended into the owner's palette.** Grounds stay Eggshell `#F9F6F1` and Linen `#EDE3D9`; text stays Hunter `#35422E` (muted text `#5c6655`); Sand `#CDC0B0` for hairlines. Add `--color-caramel #C9A27A` (fills), `--color-caramel-ink #8A6239` (caramel text and links on light grounds, 5.0:1 on eggshell), `--color-caramel-soft #E8D5BF` (tints). Primary buttons: caramel fill with **Hunter text** (4.5:1; never white or eggshell text on caramel, it fails contrast); hover lightens to `#D4B38F`; press scale(0.97). Secondary buttons: glass on photos, a Hunter hairline outline on light grounds. Sage stays for small accents only. The office keeps its colours (Hunter primary); only its corners change.

## Type

- Display: **Gloock** (`@fontsource/gloock` is in package.json; add it back if round 1 removed it) at weight 400 for h1, h2, h3 and big figures, tracking -0.01em, line-height 1.05. Gloock has no italic: never italicise it.
- Text: Albert Sans Variable (round 1) for everything else.
- Two-tone headlines: the second line in caramel (`#C9A27A` on dark photos, `#8A6239` on light grounds), set with a span, never a gradient.
- Section labels: 13px, Albert Sans 500, caramel-ink, sentence case, letter-spacing 0.02em (no all-caps, no wide tracking).
- Keep round 1's scale and rules (body 17/1.6, 65ch, balance and pretty wrapping, tabular figures only on prices, times and figures).

## Photographs

Claude is adding warm photographs to `public/media/photos/site/`: `warm-hero.jpg`, `warm-facial.jpg`, `warm-lips.jpg`, `warm-laser.jpg`, `warm-body.jpg`, `warm-serum.jpg`, `warm-consult.jpg`, `warm-room.jpg`, `warm-glow.jpg` (credited in `public/media/photos/credits.json`). Use these names directly: they are being downloaded while you work, and Claude checks every one exists before the build. Do not use a masked or gloved close-up anywhere on the home page. No photograph twice on a page. `object-fit: cover` with a sensible `object-position` so faces are never cut.

## Home, section by section

1. **Hero:** full-bleed (edge to edge, no frame), `warm-hero.jpg` with a warm dark gradient on the side where the text sits (`linear-gradient(90deg, rgb(28 22 16 / .72), rgb(28 22 16 / .2) 60%, transparent)`). Two-tone Gloock h1 (eggshell, then caramel), one lead line, caramel primary button and glass secondary button, the glass next-open card (round 1's, now with soft corners). The frosted glass header sits over it. The film moves out of the hero (drop it from the home page unless a section genuinely needs it).
2. **Treatments:** small label, Gloock h2 "Signature treatments" (not "82 treatments"), one line under it, then four tall photo cards (3:4.4) in a row, the 1st and 3rd raised by 40px (on phones: a 2-column grid without offsets, then 1 column under 390). Each card: the warm photo, a dark warm gradient foot, the category name in Gloock, the from-price from the database, an arrow link to that category; hover lifts 4px and zooms the photo 1.03. Use the four categories with the most treatments; link "See all treatments" to the treatments page. Replace the native `<details>` triangles and checkbox squares of round 1 entirely.
3. **Book a time:** the booking line (choose a treatment, branch tabs, the next three live open times, book) as one glass panel over `warm-room.jpg`, with a proper select and radio-style time buttons (soft corners, caramel selected state), never browser-default controls.
4. **First visit:** round 1's pinned chapters with `warm-consult.jpg`, `warm-facial.jpg` and `warm-glow.jpg`.
5. **Offer band:** full-bleed `warm-serum.jpg` with a caramel-tinted overlay, a Gloock headline and a glass card showing the current promotion from the database (title, what it includes, its real price or discount, a link). If no promotion is active, show the packages link instead. Invent nothing.
6. **Doctors:** round 1's, portraits with 16px corners, Gloock names.
7. **Statement:** round 1's word-highlight, set in Gloock on Linen.
8. **Branches:** photo cards with 16px corners, hours, open-now status, booking link.
9. **Close:** Gloock line and one caramel booking button on Eggshell, or on `warm-room.jpg` if not used above.
10. **Footer:** footer-columns on Hunter `#35422E` with eggshell text and caramel links on hover.

## Also

- Inner pages pick up the new type, buttons and corners through `app.css` and `page-head.tsx` (Gloock title, caramel label). Do not rework their bodies.
- The sign-in page's demo panel (`resources/js/pages/auth/login.tsx`) only gets the new corners and button style; leave its logic.
- Keep round 1's motion and its rules (under 300ms per element, transform and opacity, reduced motion rests and shows everything).

## Done means

- `npm run types:check` passes; `npx vp check --fix <every file you touched>` passes. Do not run the PHP test suite (Claude runs it; two runs at once break each other's databases).
- Do not run `npm run build`, `npm run dev`, `npm install` or `scripts/deploy.ps1`, and do not commit.
- End with a short report: files changed, each home section as built, any photo slot that fell back, anything you are unsure of.
