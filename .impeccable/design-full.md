---
name: Aesthetic Clinic
description: A five-star spa's treatment menu for the website, and a quiet linen-and-hunter office behind it.
colors:
  hunter: "#35422e"
  hunter-deep: "#252f20"
  ink: "#1f271b"
  sage: "#727a6b"
  sage-ink: "#545b4e"
  sand: "#cdc0b0"
  sand-deep: "#a8977f"
  linen: "#ede3d9"
  eggshell: "#f9f6f1"
  white: "#ffffff"
  office-muted: "#f3eee7"
  office-muted-ink: "#5c6355"
  office-border: "#e6ddd2"
  office-input: "#d6cbbe"
  office-sidebar-accent: "#e8dfd3"
  destructive: "#a3392b"
  success: "#3f6b3a"
  warning: "#9a6a1f"
  office-dark-background: "#11150f"
  office-dark-card: "#181d15"
  office-dark-sidebar: "#0d110c"
  office-dark-foreground: "#ece6dc"
  office-dark-primary: "#d8ccbb"
  office-dark-muted-ink: "#a7a99a"
  office-dark-border: "#2a3226"
  chart-1: "#4a7a35"
  chart-2: "#3a6db0"
  chart-3: "#c76a2e"
  chart-4: "#9a4f86"
  chart-5: "#a8892a"
typography:
  display:
    fontFamily: "Gloock, Times New Roman, Georgia, serif"
    fontSize: "clamp(2.6rem, 5.2vw, 4.6rem)"
    fontWeight: 400
    lineHeight: 0.98
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Gloock, Times New Roman, Georgia, serif"
    fontSize: "clamp(2.2rem, 4.4vw, 3.6rem)"
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Gloock, Times New Roman, Georgia, serif"
    fontSize: "1.25rem"
    fontWeight: 400
    lineHeight: 1.25
  body:
    fontFamily: "Hanken Grotesk Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.7
  body-small:
    fontFamily: "Hanken Grotesk Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.625
  label:
    fontFamily: "Hanken Grotesk Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.72rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0.2em"
  nav:
    fontFamily: "Hanken Grotesk Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.82rem"
    fontWeight: 500
    letterSpacing: "0.03em"
  button:
    fontFamily: "Hanken Grotesk Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 500
    lineHeight: 1.25rem
    letterSpacing: "0.01em"
  office-title:
    fontFamily: "Hanken Grotesk Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 500
    lineHeight: 1.4
rounded:
  none: "0"
  full: "9999px"
spacing:
  gutter-sm: "1rem"
  gutter-md: "2rem"
  gutter-lg: "max(3rem, calc((100% - 100rem) / 2))"
  section: "5rem"
  section-lg: "7rem"
  grid-gap: "2.5rem"
  grid-gap-lg: "3rem"
components:
  button-primary:
    backgroundColor: "{colors.hunter}"
    textColor: "{colors.white}"
    typography: "{typography.button}"
    rounded: "{rounded.none}"
    padding: "0.8rem 1.6rem"
  button-primary-hover:
    backgroundColor: "{colors.hunter-deep}"
  button-outline:
    textColor: "{colors.hunter}"
    typography: "{typography.button}"
    rounded: "{rounded.none}"
    padding: "0.8rem 1.6rem"
  button-outline-hover:
    backgroundColor: "{colors.hunter}"
    textColor: "{colors.white}"
  button-on-hunter:
    backgroundColor: "{colors.sand}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "0.8rem 1.6rem"
  button-on-hunter-hover:
    backgroundColor: "{colors.white}"
    textColor: "{colors.hunter}"
  menu-card:
    backgroundColor: "{colors.linen}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "2.5rem"
  plate:
    backgroundColor: "{colors.hunter-deep}"
    rounded: "{rounded.none}"
  menu-heading:
    textColor: "{colors.sage-ink}"
    typography: "{typography.label}"
  menu-link:
    textColor: "{colors.ink}"
    typography: "{typography.nav}"
    padding: "0.4rem 0"
  menu-link-active:
    textColor: "{colors.hunter}"
  time-chip:
    backgroundColor: "{colors.eggshell}"
    textColor: "{colors.hunter}"
    rounded: "{rounded.none}"
    height: "3rem"
    padding: "0 0.875rem"
  office-empty-state:
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "2.5rem 2rem"
  office-skeleton:
    backgroundColor: "#ece5db"
    rounded: "{rounded.none}"
---

# Design System: Aesthetic Clinic

## Overview

**Creative North Star: "The Spa Menu"**

The website reads as the treatment menu a five-star spa hands you. Linen and eggshell card stock lies on hunter green table fields that own whole sections. Courses (categories), signatures and prices are set like a fine-dining card: Gloock headings, Hanken Grotesk lines, dotted leaders running to tabular prices, and booking as the menu's last working line. Photographs and film are tipped in beside the card as plates, never framed in rounded boxes or floating cards.

The office (staff dashboard) is the same paper in working clothes. It keeps the palette and the square corners but drops the display face: every office heading is Hanken Grotesk, panels are flat card white on eggshell, and the brand appears as hunter primary actions, a sand active marker in the sidebar and sage focus rings. At night the office turns to hunter pushed near black with sand as the light; the public site never goes dark.

Density follows the surface. The site is generous (5 to 7rem between sections, 12-column grid, 54 to 64ch measures). The office is compact and scannable, with small type, tabular figures and motion that confirms rather than performs.

**Key Characteristics:**
- Two brand colours only: hunter (primary) and sand (accent), on linen and eggshell grounds.
- Full-bleed bands with the `.gutter` inset; content never sits in a boxed page container.
- Square corners everywhere; only avatars and status dots are round.
- Gloock display at large sizes, Hanken Grotesk for everything read or tapped.
- Dotted price leaders and tabular numerals as the signature device.
- Motion under 300 ms on custom ease-out curves, with a reduced-motion path for every animation.

## Colors

A warm paper-and-forest palette: two brand colours on two paper grounds, with ink and sage as the reading inks.

### Primary
- **Hunter Green** (hunter): headings, prices, solid buttons, active links and the full-bleed table fields (hero, offers, footer). 10.6:1 on eggshell.
- **Deep Hunter** (hunter-deep): the hover state of the solid button and of hunter tiles, the plate behind every photo and film, the film section ground.

### Secondary
- **Warm Sand** (sand): the single accent. Hairlines and dividers on the card (often at 60 to 70 percent), selection highlight, the sidebar's active-item marker, and the solid button on hunter fields, always with ink text on it.
- **Deep Sand** (sand-deep): dotted price leaders, time-chip borders and course-row dividers; the darker hairline where sand would vanish on linen.

### Neutral
- **Ink** (ink): body copy on paper grounds (14:1).
- **Sage** (sage): focus rings, icons and large UI accents only (4.3:1, too light for small text).
- **Sage Ink** (sage-ink): secondary reading text, menu headings, ledes and meta lines (6.6:1).
- **Linen** (linen): the menu card stock and alternating section bands.
- **Eggshell** (eggshell): the page ground, the lighter alternate band and selected time chips.
- **White** (white): office cards and popovers; also the text colour on solid hunter buttons as built.
- **Office paper** (office-muted, office-sidebar-accent, office-border, office-input, office-muted-ink): the light office's tinted panels, sidebar hover, hairlines, input strokes and secondary text.
- **Night office** (office-dark-*): background, card, sidebar, foreground, sand primary, muted ink and border for `.dark`.
- **Status** (destructive, success, warning): form errors, done states, pending figures. Each has a lifted dark variant in the sidecar.

### Chart palette
- **chart-1 to chart-5** (leaf green, blue, orange, plum, ochre): data series only, in this order. Validated for colour-blind separation in both themes; the dark set (in the sidecar) is a lifted version of the same hues. These are the only colours outside the brand pair and never appear on chrome, buttons or text.

### Named Rules
**The Two-Voice Rule.** Hunter speaks and sand underlines. No third brand hue enters the interface; chart colours stay inside charts.

**The Sand-Carries-Ink Rule.** Text on a sand fill is always ink or hunter, never white.

**The Site-Stays-Light Rule.** Dark mode exists for the office only: `html[data-surface=office]` with the `.dark` class, set before first paint from the appearance cookie. Marketing, sign-in and kiosk pages always render light.

## Typography

**Display Font:** Gloock (with Times New Roman, Georgia, serif)
**Body Font:** Hanken Grotesk Variable (with ui-sans-serif, system-ui)

**Character:** Gloock is a high-contrast, slightly theatrical serif that sets the menu's courses and headlines like an engraved card; Hanken Grotesk is a calm, open grotesk that keeps prices, times and forms easy to read.

### Hierarchy
- **Display** (Gloock 400, clamp(2.6rem, 5.2vw, 4.6rem), 0.98): the hero headline on the menu card, capped at 14ch. Inner pages use clamp(2.4rem, 4.6vw, 4.2rem) at 1.02 in the page head.
- **Headline** (Gloock 400, clamp(2.2rem, 4.4vw, 3.6rem), 1): section titles, sitting on a 1px hunter rule.
- **Title** (Gloock 400, 1.125 to 1.5rem): menu lines, practitioner names, branch names, FAQ questions.
- **Body** (Hanken 400, 17px, 1.7): base reading size. Ledes and answers step down to 15px at relaxed leading in sage ink, held to 40 to 64ch.
- **Label** (Hanken 600, 0.72rem, 0.2em tracking, uppercase): menu headings that name the list beneath them (a course, a footer column, the signature list).
- **Office** (Hanken throughout): `[data-shell=admin]` swaps the display face for the sans, and a heading without a size class is a 1rem panel title.

### Named Rules
**The Tabular Price Rule.** Every price, duration, time and figure uses tabular lining numerals so columns of prices align.

**The Label-Heads-A-List Rule.** The tracked uppercase label only names the list or column directly under it. It never floats above a headline as a teaser line.

## Layout

Every section is a full-bleed band; the `.gutter` utility insets content at 1rem, 2rem from 40rem, and from 64rem `max(3rem, (100% - 100rem) / 2)`, so wide screens keep a 100rem measure without a boxed container. Bands alternate eggshell, linen and hunter, and the band colour itself is the section divider.

Inside a band the desktop grid is 12 columns with 2.5 to 3rem gaps: the hero card takes 7 columns over a film plate in columns 7 to 12, the menu takes 7 with a sticky plate in 4. Vertical rhythm is 5rem per section on phones and 7rem from 40rem. Below 40rem the hero plate stacks above the card and the card overlaps it by 4rem; horizontal card rows (practitioners) become snap-scrolling strips at 70vw.

The office is a sidebar shell with a folding icon rail; content panels follow the same 1rem/2rem gutters and tabular, compact rows.

## Elevation & Depth

Flat by default, with one real material: the menu card. Depth on the site comes from paper laid on a table field, not from floating UI.

### Shadow Vocabulary
- **Card stock** (`box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.45), 0 2px 4px -2px rgb(13 17 11 / 0.25), 0 40px 80px -40px rgb(13 17 11 / 0.65)`): the linen menu card and page-head card resting on hunter.
- **Plate edge** (`box-shadow: inset 0 0 0 1px rgb(249 246 241 / 0.12)`): the faint pressed edge over every photo and film plate.
- **Active marker** (`box-shadow: inset 2px 0 0 #cdc0b0`): the current page in the office sidebar.

### Named Rules
**The One-Card Rule.** Only card stock on a hunter field earns a cast shadow. Everything else is separated by hairlines or band colour.

## Shapes

Square corners throughout (radius 0; `--radius: 0` is set on both the site and the office, and the Tailwind scale `--radius-xs` to `--radius-4xl` is zeroed in `@theme`, so shadcn's `rounded-md` and `rounded-lg` draw square too; `rounded-full` is untouched). Borders are 1px: sand or sand-deep hairlines on paper, 15 to 30 percent eggshell on hunter, a 1px hunter rule under section titles, and dotted sand-deep leaders. Checkboxes and time chips are square boxes. The only round shapes are avatars, status dots and the chart legend swatches.

## Components

### Buttons
Tactile and quiet: a solid rectangle that answers a press.
- **Shape:** square (0).
- **Primary:** hunter fill, white text, 0.8rem by 1.6rem padding, 14px Hanken 500.
- **Hover / Press:** fill deepens to hunter-deep in 160 ms ease-out; press scales to 0.97 on `cubic-bezier(0.23, 1, 0.32, 1)`.
- **Outline:** 1px sage border with hunter text; fills hunter on hover.
- **On hunter fields:** sand fill with ink text, turning white with hunter text on hover; outline becomes 40 percent white.
- **Office buttons** (shadcn `data-slot=button`) share the 150 ms transition and 0.97 press, removed under reduced motion.

### Menu Card
Heavy linen stock on a hunter table: card-stock shadow, generous padding (1.75 to 3.5rem by breakpoint). Holds a masthead (brand name in Gloock beside branch names as a label), the headline, the signature lines and the booking line. Lands once (260 ms rise from 14px).

### Menu Line (signature component)
Name in Gloock, a dotted sand-deep leader filling the gap, the price in tabular hunter on the baseline, a meta line in 13px sage ink. Orderable lines carry a 20px square check box that fills hunter when chosen, with a tick that lands (180 ms from 0.6 scale). Leaders draw in one by one as the card lands (240 ms, 50 ms stagger).

### Time Chips
Square 3rem chips on 70 percent eggshell with a sand-deep border; day in 11px sage ink, time in tabular hunter. Hover moves the border to hunter. Loading shows skeleton chips.

### Plates
Photographs and film in a hunter-deep frame, object-fit cover, with the plate edge. Film loops muted and pauses on its poster under reduced motion.

### Navigation
- **Site:** 4.5rem bar; links in 0.82rem Hanken 500 at 72 percent ink, turning hunter with a 1px underline that draws from the left (200 ms). The mobile menu is a hunter sheet with Gloock links.
- **Office sidebar:** sections fold open (200 ms) and shut (160 ms), remember their state, and open by themselves when they hold the current screen. A folded section with waiting items shows a dot. The current item carries the sand inset marker.

### Office Empty State
A dashed 1px border on 60 percent card, a 40px square icon tile (muted, or success tint when done), a title, a sentence of guidance and one hunter action. Four kinds: start, empty, locked, done. A compact variant drops the frame for slots inside cards.

### Skeletons
Square blocks in the skeleton tone with a slow sheen (1.6 s); under reduced motion the sheen stops and the block stays still.

### Charts
Series coloured from chart-1 to chart-5 in order. Lines and areas wipe in from the left (280 ms), bars grow from the baseline (240 ms, 14 to 35 ms stagger), the ring settles from 0.96 (260 ms). Fill mode backwards, nothing for reduced motion.

## Do's and Don'ts

### Do:
- **Do** run every band full width with the `.gutter` inset (1rem, 2rem, then max(3rem, (100% - 100rem) / 2)).
- **Do** keep corners square; round only avatars and status dots.
- **Do** set prices, durations, times and figures in tabular numerals with a dotted leader where a name meets a price.
- **Do** keep motion under 300 ms on `cubic-bezier(0.23, 1, 0.32, 1)` (or the in-out `cubic-bezier(0.77, 0, 0.175, 1)` for image reveals), animate transform and opacity, and give every animation a reduced-motion path.
- **Do** read brand values from `config/clinic.php` and colours from the `@theme` tokens in `resources/css/app.css`.
- **Do** use real royalty-free photographs and film stored in `public/media`, credited in `public/media/photos/credits.json` and `public/media/video/CREDITS.md`.
- **Do** put ink or hunter text on sand fills.

### Don't:
- **Don't** box the page in a centred container or rounded card.
- **Don't** use em-dashes in UI copy.
- **Don't** make medical result claims ("guaranteed", "permanent", "100% safe"); label before/after images illustrative.
- **Don't** introduce a third brand hue; chart colours stay inside charts.
- **Don't** hard-code a hex or rgb value in a component; use a token.
- **Don't** put a tracked uppercase teaser line above a headline.
- **Don't** give the public site a dark mode.
