---
version: 1
slug: "resources-js-pages-home-tsx"
primary_target: "resources/js/pages/home.tsx"
related_targets: ["resources/js/layouts/site-layout.tsx"]
---

# Surface: public marketing site (home first, every public page inherits)

Mode: Persuade. Brand: "Aesthetic Clinic", the generic fictional demo brand of the Recursive Frog clinic platform. Audience: clinic owners watching a sales demo, playing to prospective clients in Metro Manila and Cebu on their phones. Action: book a consultation (live open times). Proof: real treatments, durations, prices, practitioners and branches from the database; a booking that lands in the office. Owner asked for "ultra modern, chic and sexy" with every modern component, palette pinned: Eggshell #F9F6F1, Linen #EDE3D9, Sand #CDC0B0, Sage #727A6B, Hunter #35422E. Constraints: full width never boxed, square corners, motion under 300 ms ease-out with reduced-motion fallbacks, no em-dashes in copy, no result claims, royalty-free credited media only.

## Direction contract

THESIS: The site is the treatment menu a five-star spa hands you: signature courses, durations and prices set like a fine-dining card, with booking as the menu's last line. Refuses the model portrait over a beige card grid.

OWN-WORLD: Linen and eggshell card stock laid on hunter green table fields that own whole sections. Hunter ink, sage secondary ink, sand hairlines and dotted price leaders, tabular numerals. Gloock display set large, Hanken Grotesk for reading and small tracked menu headings. Square corners, 1px rules. Warm, sensual photography and film tipped in like plates beside the card.

STORY: The visitor reads the menu: three signatures with duration and price, then the courses (categories) as menu sections, the practitioners, the houses (branches) with live open state, membership and journal; any line can be ordered onto the booking line, which follows them to /book.

FIRST VIEWPORT: Full-bleed hunter field. Left 7/12: a linen menu card almost the viewport's height: clinic name as masthead, headline, three signature lines (name, duration, dotted leader, price), and the last line as the working action: chosen treatment, next three open times, Book. Right 5/12: a tall film plate (hero.mp4) running behind the card's right edge.

FORM: Spa Menu, candidate 1 of 7 (the pick card, chosen by the owner after one re-roll). seed:d510fff865fbcf35

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Signature interaction and motion

Ordering a menu line ticks it and rewrites the booking line with that treatment's live open times. Dotted leaders draw in once as the card lands (opacity and transform, 220 ms ease-out); everything is visible by default and static under reduced motion.
