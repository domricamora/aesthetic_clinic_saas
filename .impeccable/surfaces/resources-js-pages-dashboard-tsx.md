---
version: 1
slug: "resources-js-pages-dashboard-tsx"
primary_target: "resources/js/pages/dashboard.tsx"
related_targets: ["resources/js/layouts/app-layout.tsx","resources/js/components/app-shell.tsx"]
---

# Office (staff dashboard and every admin screen)

- **Scope:** everything under `html[data-surface=office]`: `/dashboard`, `/admin/*`, `/settings/*`, in light and dark. The marketing site, sign-in and kiosk are out of scope and stay as they are.
- **Mode:** Operate.
- **Audience and job:** receptionists, practitioners, managers and owners running the clinic day: today's visits, enquiries, sales, stock, people and books. Clinic owners watching a sales demo judge it in minutes.
- **Constraints:** square corners (only avatars and status dots round); palette Eggshell, Linen, Sand, Sage, Hunter; Hanken Grotesk only in the office; motion under 300 ms ease-out, transform and opacity first; reduced motion keeps fades; reduced transparency gets solid surfaces; full width, never boxed; no em-dashes; every standard control stays a standard control.

## Direction contract

**THESIS:** The office is frosted glass laid over the clinic's own botanical light. Every working surface is glass lit by one sun from the top left, so depth tells staff what is resting, raised and floating. It refuses the flat grey admin with one accent colour.

**OWN-WORLD:** A real photograph (sage eucalyptus, `site/botanical.jpg`) fills the room behind the work, under an eggshell scrim by day and a hunter night scrim in dark mode. Panels, cards, tables, menus and buttons are translucent eggshell glass: backdrop blur with saturation, a glossy diagonal sheen, a 1px bright edge on the sun side and a hairline on the shade side. Ink text, hunter primary actions as tinted glass, sand underlines. Three sun shadows, all cast down and right: rest, raised, floating.

**STORY:** Staff open the dashboard and read today's visits, enquiries and takings on glass over a calm room. Every control answers the hand: buttons lift toward the sun on hover and press into the glass on click, a liquid light follows the pointer across glass, a splash spreads from the exact point of a click, and a new screen settles in as its glass clears.

**FIRST VIEWPORT:** The standard shell. Glass sidebar on the left with its folding sections; glass header bar with search, theme switch and notifications; then the dashboard: date and greeting, figure tiles, today's agenda and enquiries, analytics charts. The photograph shows in the gutters between panels. The primary action (New appointment) is a hunter glass button at the top right of the work area.

**FORM:** Operate shell, standard navigation and controls; the world lends palette, material (glass on a photograph), depth (one sun, three levels) and one signature move (the liquid splash from the pointer). seed: none (pinned) "ultra modern dashboards with glass morphism, wth a photo background, transparent glass, glass buttons, panels, cards, table and data sheets" and "button animations, transition animations, one sunm 3d shadows with 3 levels, glossy surfaces and liquid animation on mouse click or hover".

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
