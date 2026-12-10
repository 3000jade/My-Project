# Property Listing View — Impeccable Polish, `#sec-payment` Cleanup & Interactive Verification Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Polish and de-slop the Property Listing View (`/properties/:id`), remove the cluttered `Est. Monthly (from)` rounded box inside `#sec-payment`, and thoroughly test and verify the **Brochure Sections** sticky navigation, **Schedule Viewing**, and **Inquire Now** flows via automated Vitest tests and a live Playwright browser walkthrough on `/properties/caa0e38c-c68c-403d-82d7-cac2d48af4d4`.

**Architecture:** Split into 5 independently testable TDD tasks: (1) Impeccable polish & de-slop of `PropertyBrochureGallery.jsx` and `PropertyListingView.jsx` chrome (remove eyebrow kickers per `craft-floor.md`, remove decorative glass blur and badge clutter, standardize `DESIGN.md` tokens & spacing), (2) Remove and clean the `Est. Monthly (from)` rounded box (`lowestMonthlyPlan` block) inside `#sec-payment` while preserving Pricing rows, Partnered Banks, and the full `#sec-amortization` calculator, (3) Unit-test and verify `Brochure Sections` sticky nav scrolling, active-section `aria-current`, Save, and Share buttons, (4) Unit-test and verify `PropertyAgentCard` **Schedule Viewing** (`InspectionScheduleModal`) and **Inquire Now** (`PropertyInquiryModal`) flows, and (5) Live Playwright browser walkthrough on `/properties/caa0e38c-c68c-403d-82d7-cac2d48af4d4` at desktop (`1920×901`) & mobile (`375×812`), ESLint, build, recorded test log, and Matrix Sign-Off.

**Tech Stack:** React 19 · Tailwind CSS v4 · `shadcn/ui` · Vitest 5 · Testing Library · Playwright 1.63 · ESLint 10 (`design-guardrails/*`)

**Spec:** `docs/FUNCTIONAL_REQUIREMENTS_MATRIX.md` (`FR-3.4`, `FR-4.5`, `FR-4.6`, `FR-7.1`, `FR-8.1`), `docs/UI_UX_REQUIREMENTS_MATRIX.md` (`UX-3.2`, `UX-4.4`, `UX-4.5`), `DESIGN.md`, and `.agents/skills/impeccable/reference/craft-floor.md`

---

## Global Constraints

- **Impeccable Craft Floor & `DESIGN.md`:**
  - Remove eyebrow kickers above section headings (`SectionHeading` in `PropertyListingView.jsx`) — the heading carries its own weight.
  - Eliminate decorative glass blur (`backdrop-blur-md` / `backdrop-blur-xs`) and redundant badge/shadow clutter; declare elevation cleanly once (`border-outline` + `shadow-xs`).
  - Use semantic tokens (`bg-surface`, `bg-background`, `border-outline`, `text-on-surface`, `text-on-surface-variant`, `text-primary`, `bg-primary`) and `tabular-nums` for prices/numbers.
  - Enforce `DESIGN.md` Section 5.6 Button Protection Standards: explicit `type="button"` on non-submit buttons, `44px` (`min-h-11` / `h-11`) touch targets, `gap-2` spacing, `aria-label` on icon-only buttons, disabled + loading state during async submits, single primary CTA per view/footer.
- **Scope Control:** Keep `#sec-payment` Pricing rows, Partnered Banks, and `#sec-amortization` calculator intact; remove only the `Est. Monthly (from)` rounded box (`lowestMonthlyPlan` block).
- **Lint & Build Gates:** `npx eslint` on edited files must pass with `0` errors and `0` `design-guardrails/*` warnings; `npm run build` must exit `0`.

## Review Focus

1. **No dead code after removing `lowestMonthlyPlan` (`#sec-payment`):** Removing the `Est. Monthly (from)` rounded box must also remove the now-unused `lowestMonthlyPlan` `useMemo` cleanly without breaking `#sec-amortization` or `hasPaymentContent` (pinned to Task 2).
2. **`Brochure Sections` sticky nav & active state (`nav[aria-label="Brochure Sections"]`):** Clicking any section tab must call smooth scroll to the target `#sec-*` ID, update `aria-current="location"`, and stay reachable beneath the sticky site header without overlapping content (pinned to Task 3 & Task 5).
3. **Hero Gallery badge & price overlay contrast on dark/light photos:** Removing decorative glass blur must preserve ≥4.5:1 text contrast on the status badges and Selling Price plinth across both photo and no-photo empty states (pinned to Task 1 & Task 5).
4. **Schedule Viewing (`InspectionScheduleModal`) validation & submission:** Clicking **Schedule Viewing** in `PropertyAgentCard` must open the dialog pre-filled with listing & agent context, block invalid submits, show `role="alert"` on API failure, and show confirmation on success (pinned to Task 4 & Task 5).
5. **Inquire Now (`PropertyInquiryModal`) validation & submission:** Clicking **Inquire Now** in `PropertyAgentCard` must open the inquiry dialog, disable submit while sending, and show clear error or success feedback with zero uncaught console or `5xx` errors (pinned to Task 4 & Task 5).

## Failure Handling, Rollback & Failure Report

If any test, lint check, build, or browser check fails during execution:

1. **Stop at the Current Task Gate:** Do not start the next task on failing tests.
2. **Root-Cause First (`systematic-debugging`):** Inspect exact DOM/Playwright/API output before editing.
3. **Clean Rollback:** Commit only after each task's gate passes; revert uncommitted changes (`git checkout -- <files>`) if blocked.
4. **Failure Report Template:**

```markdown
### Failure Report
- **Task & Step:** Task X, Step Y
- **Command Run:** `<exact command>`
- **Observed Error:** `<exact error output>`
- **Root Cause:** <plain-English explanation of why it failed>
- **Rollback Status:** <reverted uncommitted changes / safe on last passing commit>
- **Options to Proceed:**
  1. <Recommended option>
  2. <Alternative option>
```

---

### Task 1: Impeccable Polish & De-Slop of Hero Gallery & Page Chrome (`PropertyBrochureGallery.jsx`, `PropertyListingView.jsx`)

**Files:**
- Modify: `frontend/src/components/ui/sections/PropertyBrochureGallery.jsx`
- Modify: `frontend/src/pages/public/PropertyListingView.jsx` (lines 77–92 `SectionHeading`, lines 1075–1165 Hero & sticky nav)
- Test: `frontend/tests/components/ui/sections/PropertyBrochureGallery.test.jsx`, `frontend/tests/pages/public/PropertyListingView.test.jsx`

**Interfaces:**
- Consumes: `PropertyBrochureGallery` props (`photos`, `title`, `transactionLabel`, `propertyCondition`, `isFeatured`, `standardStatus`, `isStatusPending`, `formattedPriceDisplay`, `pricePerSqm`, `onOpenGallery`).
- Produces: Clean, de-slopped Hero Gallery and `SectionHeading` (no eyebrow kickers, solid crisp surfaces instead of decorative `backdrop-blur`, semantic `DESIGN.md` tokens, `shadcn/ui` `Button` in `Brochure Sections` nav, `tabular-nums` pricing).

- [ ] **Step 1: Write failing test assertions in `PropertyBrochureGallery.test.jsx` and `PropertyListingView.test.jsx`**

Assert:
- `SectionHeading` renders section titles without uppercase eyebrow kickers above headings.
- `PropertyBrochureGallery` renders crisp solid price overlay (`data-testid="reso-list-price"`) with `tabular-nums` and accessible gallery button (`type="button"`, `aria-label`).

- [ ] **Step 2: Run tests to verify fail**

Run: `Set-Location frontend; npx vitest run tests/components/ui/sections/PropertyBrochureGallery.test.jsx tests/pages/public/PropertyListingView.test.jsx`
Expected: `FAIL` on new assertions.

- [ ] **Step 3: Apply Impeccable polish to `PropertyBrochureGallery.jsx` and `PropertyListingView.jsx`**

- In `PropertyBrochureGallery.jsx`: replace off-token hexes and decorative `backdrop-blur-xs` with crisp `bg-surface` / `border-outline` / `text-on-surface` / `text-primary` / `tabular-nums`; keep status badges restrained and readable; ensure `motion-reduce:transition-none` and `44px` touch targets on gallery buttons.
- In `PropertyListingView.jsx`: remove eyebrow kicker rendering from `SectionHeading`; replace decorative `backdrop-blur-md` on `nav[aria-label="Brochure Sections"]` with solid `bg-surface border-outline`; replace raw `<button>` tabs in `Brochure Sections` with `shadcn/ui` `Button` (`type="button"`, `min-h-11`).

- [ ] **Step 4: Run tests and ESLint to verify pass**

Run:
```powershell
Set-Location frontend; npx vitest run tests/components/ui/sections/PropertyBrochureGallery.test.jsx tests/pages/public/PropertyListingView.test.jsx
Set-Location frontend; npx eslint src/components/ui/sections/PropertyBrochureGallery.jsx
```
Expected: All tests `PASS`; `PropertyBrochureGallery.jsx` has `0` errors and `0` `design-guardrails/*` warnings.

- [ ] **Step 5: Commit**

```powershell
git add frontend/src/components/ui/sections/PropertyBrochureGallery.jsx frontend/src/pages/public/PropertyListingView.jsx frontend/tests/components/ui/sections/PropertyBrochureGallery.test.jsx frontend/tests/pages/public/PropertyListingView.test.jsx
git commit -m "style(properties): polish hero gallery and remove eyebrow/blur clutter on PropertyListingView"
```

---

### Task 2: Remove & Clean `Est. Monthly (from)` Rounded Box in `#sec-payment`

**Files:**
- Modify: `frontend/src/pages/public/PropertyListingView.jsx` (remove `lowestMonthlyPlan` `useMemo` and `#sec-payment` rounded box lines ~1605–1631)
- Test: `frontend/tests/pages/public/PropertyListingView.test.jsx`

**Interfaces:**
- Consumes: `#sec-payment` (`Pricing & Partnered Banks`) and `#sec-amortization` (kept intact).
- Produces: Clean `#sec-payment` showing Pricing breakdown rows + Partnered Banks with zero `Est. Monthly (from)` rounded summary box.

- [ ] **Step 1: Write failing test in `PropertyListingView.test.jsx`**

Assert that even when `financingPlans` are populated on a property, `#sec-payment` renders Selling Price and Partnered Banks, and does **not** render `Est. Monthly (from)` or the nested `Estimate` button.

- [ ] **Step 2: Run test to verify it fails**

Run: `Set-Location frontend; npx vitest run tests/pages/public/PropertyListingView.test.jsx`
Expected: `FAIL` because `Est. Monthly (from)` is currently rendered.

- [ ] **Step 3: Remove the `lowestMonthlyPlan` rounded box and dead `lowestMonthlyPlan` memo in `PropertyListingView.jsx`**

Verify `#sec-amortization` continues to work independently without referencing `lowestMonthlyPlan`.

- [ ] **Step 4: Run `PropertyListingView.test.jsx` to verify pass**

Run: `Set-Location frontend; npx vitest run tests/pages/public/PropertyListingView.test.jsx`
Expected: `PASS` (`0` failed).

- [ ] **Step 5: Commit**

```powershell
git add frontend/src/pages/public/PropertyListingView.jsx frontend/tests/pages/public/PropertyListingView.test.jsx
git commit -m "refactor(properties): remove Est. Monthly rounded box from Pricing & Partnered Banks"
```

---

### Task 3: Verify `Brochure Sections` Sticky Navigation Functions

**Files:**
- Read: `frontend/src/pages/public/PropertyListingView.jsx` (`navItems`, `scrollToSection`, `activeSection`, `handleSaveToggle`, `handleShare`)
- Modify: `frontend/tests/pages/public/PropertyListingView.test.jsx`

**Interfaces:**
- Consumes: `nav[aria-label="Brochure Sections"]` tab buttons, `Save` button, `Share` button.
- Produces: Automated unit test coverage proving every section tab scrolls to its target `#sec-*` section, updates `aria-current="location"`, and `Save` / `Share` buttons trigger their handlers with proper `aria-label` and `type="button"`.

- [ ] **Step 1: Write test in `PropertyListingView.test.jsx` exercising every `Brochure Sections` button**

Assert:
- Clicking each rendered nav button calls `scrollIntoView` (or Lenis `scrollTo`) on the matching `#sec-*` element and sets `aria-current="location"` on the active tab.
- Clicking **Save** toggles saved state (`aria-label` flips between `Save property` and `Remove from saved properties`).
- All nav and utility buttons have `type="button"`.

- [ ] **Step 2: Run `PropertyListingView.test.jsx` and fix any defect found in `scrollToSection` or nav buttons**

Run: `Set-Location frontend; npx vitest run tests/pages/public/PropertyListingView.test.jsx`
Expected: `PASS`.

- [ ] **Step 3: Commit**

```powershell
git add frontend/tests/pages/public/PropertyListingView.test.jsx frontend/src/pages/public/PropertyListingView.jsx
git commit -m "test(properties): verify Brochure Sections nav scrolling, active state, and utility buttons"
```

---

### Task 4: Verify `PropertyAgentCard` **Schedule Viewing** & **Inquire Now** Functions

**Files:**
- Read: `frontend/src/components/ui/sections/PropertyAgentCard.jsx`, `frontend/src/components/ui/modals/InspectionScheduleModal.jsx`, `frontend/src/pages/public/PropertyListingView.jsx`
- Modify: `frontend/tests/pages/public/PropertyListingView.test.jsx` (and component if any button/modal bug is found)

**Interfaces:**
- Consumes: `PropertyAgentCard` **Schedule Viewing** button → `InspectionScheduleModal`; **Inquire Now** button → inquiry modal/drawer.
- Produces: Automated test proving both buttons open their respective dialogs with listing & agent context, enforce validation/disabled states, and handle submit + close cleanly.

- [ ] **Step 1: Write tests in `PropertyListingView.test.jsx` for both `PropertyAgentCard` CTAs**

Assert:
- Clicking **Schedule Viewing** opens the `Schedule Viewing` dialog (`role="dialog"`) with the listing title and agent name, and closing/cancelling dismisses it cleanly.
- Clicking **Inquire Now** opens the inquiry dialog (`role="dialog"`), displays required form fields, and submits/closes cleanly.
- Both buttons have explicit `type="button"` and `44px` (`min-h-11` / `h-11`) touch targets.

- [ ] **Step 2: Run `PropertyListingView.test.jsx` and fix any bug uncovered**

Run: `Set-Location frontend; npx vitest run tests/pages/public/PropertyListingView.test.jsx`
Expected: `PASS`.

- [ ] **Step 3: Commit**

```powershell
git add frontend/tests/pages/public/PropertyListingView.test.jsx frontend/src/components/ui/sections/PropertyAgentCard.jsx frontend/src/pages/public/PropertyListingView.jsx
git commit -m "test(properties): verify PropertyAgentCard Schedule Viewing and Inquire Now flows"
```

---

### Task 5: Live Playwright Browser Walkthrough, Lint/Build Gates & Test Recording

**Files:**
- Create: `frontend/e2e/property-listing-view-verification.spec.ts`
- Create: `docs/test-cases/2026-12-10-property-listing-view-test-record.md`
- Modify: `docs/UI_UX_REQUIREMENTS_MATRIX.md` (confirm `UX-3.2`, `UX-4.4`, `UX-4.5` status)

**Interfaces:**
- Consumes: Live app at `http://localhost:5173/properties/caa0e38c-c68c-403d-82d7-cac2d48af4d4` (with fallback to first `/properties` listing if that UUID is absent), Playwright Chromium at `1920×901` and `375×812`.
- Produces: Passing Playwright E2E spec verifying Hero Gallery, `#sec-payment` cleanup, `Brochure Sections` nav, **Schedule Viewing**, and **Inquire Now** with zero console or `5xx` errors, plus a recorded test log.

- [ ] **Step 1: Write `frontend/e2e/property-listing-view-verification.spec.ts`**

Walk through `/properties/caa0e38c-c68c-403d-82d7-cac2d48af4d4` (tracking `pageerror`, `console.error`, and HTTP `>= 500` responses):
1. Verify `Property Hero Gallery` renders cleanly with no horizontal overflow at `1920×901` and `375×812`.
2. Verify `#sec-payment` (if present) does **not** render `Est. Monthly (from)`.
3. Click every tab inside `nav[aria-label="Brochure Sections"]` and confirm `aria-current="location"` updates.
4. Click **Schedule Viewing** in `PropertyAgentCard`, verify `role="dialog"` opens with form inputs, and close cleanly.
5. Click **Inquire Now** in `PropertyAgentCard`, verify `role="dialog"` opens with inquiry inputs, and close cleanly.
6. Assert `0` uncaught page errors and `0` `5xx` API responses.

- [ ] **Step 2: Run Playwright E2E spec, Vitest suites, ESLint, and `npm run build`**

Run:
```powershell
Set-Location frontend; npx vitest run tests/components/ui/sections/PropertyBrochureGallery.test.jsx tests/pages/public/PropertyListingView.test.jsx tests/property-audit-fixes.test.jsx
Set-Location frontend; npx eslint src/components/ui/sections/PropertyBrochureGallery.jsx src/components/ui/sections/PropertyAgentCard.jsx
Set-Location frontend; npx playwright test e2e/property-listing-view-verification.spec.ts
Set-Location ..; npm run build
graphify update .
```
Expected: All unit tests, ESLint, Playwright E2E, and `npm run build` pass with exit code `0`.

- [ ] **Step 3: Record all test evidence in `docs/test-cases/2026-12-10-property-listing-view-test-record.md`**

Log exact commands, pass/fail counts, viewports tested (`1920×901` and `375×812`), verified UI buttons/functions, and console/network error counts (`0`).

- [ ] **Step 4: Commit**

```powershell
git add frontend/e2e/property-listing-view-verification.spec.ts docs/test-cases/2026-12-10-property-listing-view-test-record.md docs/UI_UX_REQUIREMENTS_MATRIX.md
git commit -m "test(e2e): add PropertyListingView Playwright verification and test record"
```
