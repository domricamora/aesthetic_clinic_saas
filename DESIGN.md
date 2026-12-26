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

<!-- impeccable:design-map -->
Name: Aesthetic Clinic
Colors: primary: hunter #35422e; secondary: sand #cdc0b0; neutral: ink #1f271b; status: destructive #a3392b; data: chart-1 #4a7a35; primary: hunter-deep #252f20; primary: office-dark-primary #d8ccbb (+23 more in the sidecar)
Fonts: Gloock (display, headline, title); Hanken Grotesk Variable (body, body-small, label, nav, button, office-title)
Spacing: gutter-sm 1rem, gutter-md 2rem, gutter-lg max(3rem, calc((100% - 100rem) / 2)), section 5rem, section-lg 7rem, grid-gap 2.5rem, grid-gap-lg 3rem
Radius: none 0, full 9999px
North Star: "The Spa Menu"
Rules:
- The Two-Voice Rule. Hunter speaks and sand underlines.
- The Sand-Carries-Ink Rule. Text on a sand fill is always ink or hunter, never white.
- The Site-Stays-Light Rule. Dark mode exists for the office only: `html[data-surface=office]` with the `.dark` class, set before first paint from the appearance cookie.
- The Tabular Price Rule. Every price, duration, time and figure uses tabular lining numerals so columns of prices align.
- The Label-Heads-A-List Rule. The tracked uppercase label only names the list or column directly under it.
- The One-Card Rule. Only card stock on a hunter field earns a cast shadow.
Elevation:
- Card stock: inset 0 0 0 1px rgb(255 255 255 / 0.45), 0 2px 4px -2px rgb(13 17 11 / 0.25), 0 40px 80px -40px rgb(13 17 11 / 0.65)
- Plate edge: inset 0 0 0 1px rgb(249 246 241 / 0.12)
- Active marker: inset 2px 0 0 #cdc0b0
Don't:
- Don't box the page in a centred container or rounded card.
- Don't use em-dashes in UI copy.
- Don't make medical result claims ("guaranteed", "permanent", "100% safe"); label before/after images illustrative.
- Don't introduce a third brand hue; chart colours stay inside charts.
- Don't hard-code a hex or rgb value in a component; use a token.
- Don't put a tracked uppercase teaser line above a headline.
- Don't give the public site a dark mode.
Do:
- Do run every band full width with the `.gutter` inset (1rem, 2rem, then max(3rem, (100% - 100rem) / 2)).
- Do keep corners square; round only avatars and status dots.
- (+5 more)
Map: config/clinic.php
Map: resources/css/app.css
Map: public/media
Map: public/media/photos/credits.json
Map: public/media/video/CREDITS.md
Full: .impeccable/design-full.md (read a section when you need its detail)
