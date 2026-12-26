# Product

<!-- impeccable:product-schema 1 -->

> Source: owner's master plan (`plan.md`) and standing rules. Updated 2026-12-27: the platform now carries every glutarepubliq feature and a generic demo brand, "Aesthetic Clinic", for Recursive Frog. Facts marked _(inferred)_ come from plan.md, not a confirmed answer.

## Platform

web

## Users

- **Clinic owners evaluating the product (primary for Phase 1).** Owners and managers of Philippine aesthetic clinics watching a sales demo. Their job: judge in a few minutes whether this looks like an established premium clinic platform and whether a patient could book through it.
- **Prospective patients (the audience the demo site plays to).** Adults in Metro Manila and Cebu considering facial, injectable, body, hair or wellness treatments. They browse on a phone, compare treatments and prices, and want to book a consultation without calling.
- **Clinic staff (admin side).** Receptionists, practitioners and managers who see the leads and appointments the site creates.

## Product Purpose

Aesthetic Clinic is a deliberately generic, fictional demo brand for Recursive Frog's clinic operating platform: marketing site, booking, CRM, client records and session tracking, POS, inventory, HR, payroll, approvals and accounting. Success: a clinic owner sees a site premium enough to imagine as their own, books a fictional appointment, and watches it land in the office as a lead and an appointment.

## Positioning

One system from the first website visit to the treatment, payment and follow-up (plan.md §54), built for Philippine clinics: peso pricing, GCash/Maya, Data Privacy Act-aware handling of health data. _(inferred)_

## Operating Context

- The demo is shown live on a laptop and on phones, on localhost now and later on cPanel hosting.
- Patients book by treatment, branch (Makati, BGC, Cebu; Alabang opening soon), practitioner, date and time, as a guest if they prefer.
- Every website conversion creates a CRM lead with UTM and source data.

## Capabilities and Constraints

- Stack: Laravel 13, Inertia 3, React 19, TypeScript, Tailwind 4, MySQL.
- Content (treatments, specialists, testimonials, FAQs, branches) is database-driven, never hard-coded.
- Brand values live in `config/clinic.php` so the clinic can be renamed.
- No medical claims: no guaranteed results, "100% safe", "permanent" or superiority claims (plan.md §83).
- Not to be advertised as BIR compliant.

## Brand Commitments

- Name: Aesthetic Clinic (short name the same). Tagline: "Skin, quietly perfected." Descriptor: Skin · Laser · Body. Fictional, generic on purpose so any clinic can picture its own name on it; made by Recursive Frog.
- Palette (from the owner's reference image): Eggshell #F9F6F1, Linen #EDE3D9, Sand #CDC0B0, Sage #727A6B, Hunter #35422E. One primary (hunter), one accent (sage); sand for hairlines and dotted leaders.
- Type: Gloock for display (single weight, no italic), Hanken Grotesk for text and UI. Avoid Inter, Geist, Instrument Sans, Playfair.
- Public site direction "Spa Menu": the site reads as a five-star spa's treatment menu, linen card stock on hunter fields, prices on dotted leaders, booking as the last line.
- Owner rules: full-width layouts, square corners (avatars round), light theme for the public site (the office may be light or dark), motion under 300 ms ease-out and reduced-motion safe, no em-dashes in UI copy.
- Media: real royalty-free photos and videos (Unsplash, Mixkit), stored in the repo and credited. Never placeholder art.

## Evidence on Hand

- No real patients, reviews, results, press or certifications exist. Testimonials and practitioner profiles are fictional demo content (stock portraits). No before/after photos are shown; the Results page explains they are shared in person with consent.
- Demo practitioners: Dr. Maya Reyes (Makati), Dr. Adrian Lim (BGC), Dr. Sofia Navarro (Cebu), plus fictional nurses and aestheticians.

## Product Principles

1. Book first: every page leads to a consultation booking in as few steps as possible, no forced sign-up.
2. Trust through restraint: calm, clinical precision over hype; claims stay modest and truthful.
3. Privacy is visible: consent and data handling are named plainly, never buried.
4. The demo is real: every screen runs on seeded data through the actual backend.

## Accessibility & Inclusion

WCAG-conscious contrast, keyboard navigation, visible focus, labelled forms, reduced-motion support (plan.md §86). English copy for a Philippine audience.
