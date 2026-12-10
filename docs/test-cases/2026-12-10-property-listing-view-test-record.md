# Test Record — PropertyListingView Polish & UI Verification

**Date:** 2026-12-10
**Scope:**
- `frontend/src/components/ui/sections/PropertyBrochureGallery.jsx`
- `frontend/src/pages/public/PropertyListingView.jsx`
- `frontend/tests/components/ui/sections/PropertyBrochureGallery.test.jsx`
- `frontend/tests/pages/public/PropertyListingView.test.jsx`
- `frontend/e2e/property-listing-view-verification.spec.ts`

## Summary of Changes Verified
1. **Hero Gallery & Brochure Chrome Polish:**
   - Removed decorative uppercase eyebrow kickers above section headings in `SectionHeading`.
   - Removed `backdrop-blur-*` glass effects from the Hero price plinth and sticky `Brochure Sections` bar.
   - Standardized semantic `DESIGN.md` tokens (`bg-surface`, `bg-surface-variant`, `border-outline`, `text-on-surface`, `text-on-surface-variant`, `text-primary`, `bg-secondary text-on-secondary`) and `tabular-nums` price formatting.
   - Replaced raw `<button>` tabs in `nav[aria-label="Brochure Sections"]` with `shadcn/ui` `Button` (`type="button"`).
   - Replaced `lg:h-[440px]` with `lg:h-110` to eliminate arbitrary Tailwind spacing warnings.
2. **`#sec-payment` Cleanup:**
   - Removed the `Est. Monthly (from)` rounded summary card (`lowestMonthlyPlan` block and unused `lowestMonthlyPlan` memo) while preserving Pricing rows, Partnered Banks, and the full `#sec-amortization` calculator.
3. **Interactive Controls:**
   - Verified `nav[aria-label="Brochure Sections"]` sticky tabs (`Specifications`, `Location & Map`, `Agent`, `Pricing & Banks`), `aria-current="location"` updates, `Save` button toggle, and `Share` modal.
   - Verified `PropertyAgentCard` **Schedule Viewing** opens `InspectionScheduleModal` and closes cleanly.
   - Verified `PropertyAgentCard` **Inquire Now** opens the contact inquiry modal with `Send Inquiry` and form controls, and closes cleanly.

## Executed Checks

| Check | Command | Scope | Result |
| :--- | :--- | :--- | :--- |
| Vitest Unit & Component Tests | `cd frontend; npx vitest run tests/components/ui/sections/PropertyBrochureGallery.test.jsx tests/pages/public/PropertyListingView.test.jsx` | 2 files, 13 tests | **PASS** (13 passed) |
| Playwright Live Browser Walkthrough | `cd frontend; npx playwright test e2e/property-listing-view-verification.spec.ts --reporter=list` | Desktop `1920×901` & Mobile `375×812` against live app (`/properties/caa0e38c-c68c-403d-82d7-cac2d48af4d4` with `/properties` fallback), 0 `pageerror`s, 0 `5xx` responses | **PASS** (2 passed in 10.4s) |
| ESLint Design Guardrails | `cd frontend; npx eslint src/components/ui/sections/PropertyBrochureGallery.jsx` | `PropertyBrochureGallery.jsx` | **PASS** (0 errors, 0 warnings) |
| Production Build | `cd frontend; npm run build` | `vite build && node scripts/prerender-legal.mjs` | **PASS** (built in 7.43s) |
