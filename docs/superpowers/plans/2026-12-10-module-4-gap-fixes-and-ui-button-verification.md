# Module 4 Gap Fixes & UI Button/Function Verification — Distributed Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix all 3 Module 4 verification gaps (`ClientSavedProperties.jsx` UI/accessibility/tokens, 4 drifted unit test suites, and 4 failing Playwright E2E specs), verify every interactive UI button and function (`DESIGN.md` Section 5.6), and record all automated and live-browser test evidence in a persistent test record.

**Architecture:** Split the work into 6 independently testable, distributed TDD tasks: (1) `ClientSavedProperties.jsx` states, button protections & `DESIGN.md` tokens, (2) `BrokerProperties.test.jsx` triage & button verification, (3) `PropertyCard.test.jsx` & `PropertyListingView.test.jsx` triage & button verification, (4) `property-audit-fixes.test.jsx` (`InspectionScheduleModal`) real-bug check & fix, (5) Module 4 Playwright E2E auth & 5-step selector fixes, and (6) Final Integration, Live Browser Function Verification, Test Recording (`docs/test-cases/2026-12-10-module-4-gap-fix-test-record.md`), and Matrix Sign-Off.

**Tech Stack:** React 19 · Tailwind CSS v4 · `shadcn/ui` · Vitest 5 · Testing Library · Playwright 1.63 · ESLint 10 (`design-guardrails/*`) · Express 5

**Spec:** `docs/FUNCTIONAL_REQUIREMENTS_MATRIX.md` (`FR-4.1`–`FR-4.6`), `docs/UI_UX_REQUIREMENTS_MATRIX.md` (`UX-4.1`–`UX-4.5`), and `DESIGN.md` Section 5.6

---

## Global Constraints

- **Ponytail rule:** Make the smallest complete change per task; do not refactor files outside the 3 agreed Module 4 gaps (leave pre-existing `AgentPropertyDetail.jsx` warnings untouched).
- **Button Protection Standards (`DESIGN.md` Section 5.6):** Every button touched or verified must enforce:
  1. Async actions disable with a loading spinner to prevent double-clicks.
  2. Destructive actions (Archive, Delete) require confirmation dialogs.
  3. At most one solid Primary (`bg-primary`) CTA per view/footer.
  4. Explicit `type="button"` on all non-submit buttons.
  5. `aria-label` on every icon-only button.
  6. `44px` (`h-11` / `min-h-11`) touch targets with `gap-2` spacing.
- **Triage integrity:** If a failing test reveals a real app bug, fix the app component (never weaken assertions to hide a bug); update test assertions only when confirming intentional UI redesigns.
- **Lint & Build Gates:** `npx eslint` must report `0` errors and `0` `design-guardrails/*` warnings on `ClientSavedProperties.jsx` and any edited UI files; `npm run build` must exit `0`.
- **Test Recording:** Every task's command, pass/fail count, and verified UI buttons/functions must be logged in `docs/test-cases/2026-12-10-module-4-gap-fix-test-record.md`.

## Review Focus

1. **Loading vs. Empty flash in `ClientSavedProperties.jsx` (`FR-4.6`, `UX-4.5`):** While `loading === true`, shimmer `Skeleton` cards must render—never `"No saved properties found"` (pinned to Task 1).
2. **Error + Retry recovery and double-click lock in `ClientSavedProperties.jsx` (`UX-4.5`, `DESIGN.md` 5.6.1):** Failed `getSavedProperties()` must show `<Alert variant="destructive">` with a working **Retry** button, and Remove/Undo buttons must disable while async requests are in flight (pinned to Task 1).
3. **`BrokerProperties.jsx` pagination, view-switch, and modal buttons (`FR-4.2`, `UX-4.3`):** Table/Grid/Map buttons, status badges, and Archive/Delete confirmation triggers must match current component behavior without regressions (pinned to Task 2).
4. **`InspectionScheduleModal` error handling (`property-audit-fixes.test.jsx`):** Failed `createAppointment` must display a real `role="alert"` error and never show a fake confirmation screen (pinned to Task 4).
5. **Playwright auth & two-click `PropertyCard` navigation (`FR-4.1`–`FR-4.3`):** E2E specs must authenticate deterministically against `broker@pt.com` and exercise real Step 1–5 wizard and listing buttons with zero `5xx` or uncaught console errors (pinned to Task 5 & Task 6).

## Failure Handling, Rollback & Failure Report

If any test, lint check, build, or browser check fails during execution:

1. **Stop at the Current Task Gate:** Do not start the next task on failing tests.
2. **Root-Cause First (`systematic-debugging`):** Inspect the exact DOM output, stack trace, or network response before editing.
3. **Clean Rollback:** Commit only after each task's verification gate passes; revert uncommitted edits (`git checkout -- <files>`) if blocked.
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

### Task 1: Fix `ClientSavedProperties.jsx` States, Buttons & Design Tokens (`FR-4.6`, `UX-4.5`)

**Files:**
- Modify: `frontend/src/pages/portals/client/ClientSavedProperties.jsx`
- Modify: `frontend/tests/pages/portals/client/ClientSavedProperties.test.jsx`

**Interfaces:**
- Consumes: `clientUserService.getSavedProperties()`, `clientUserService.removeSavedProperty(id)`, `clientUserService.saveProperty(id)`, and `shadcn/ui` (`Card`, `Button`, `Input`, `Badge`, `Alert`, `Skeleton`).
- Produces: `ClientSavedProperties` covering **Loading** (`Skeleton` cards), **Error** (`<Alert variant="destructive">` + **Retry**), **Empty** (link to `/properties`), and **Success** (search + disabled-while-pending **Remove** / **Undo** + `aria-label` on icon-only remove button + `0` `design-guardrails/*` lint warnings).

- [ ] **Step 1: Write failing tests in `frontend/tests/pages/portals/client/ClientSavedProperties.test.jsx`**

Add tests asserting:
- Loading state renders `data-testid="saved-properties-skeleton"` while `getSavedProperties` is pending and does not show `"No saved properties found"`.
- Error state renders `role="alert"` and clicking **Retry** calls `getSavedProperties` again and recovers.
- Icon-only remove button has `aria-label` matching `/Remove Skyline Residence BGC from saved properties/i` and `type="button"`.
- Clicking **Remove** disables the button while `removeSavedProperty` is pending.

- [ ] **Step 2: Run test to verify it fails**

Run: `Set-Location frontend; npx vitest run tests/pages/portals/client/ClientSavedProperties.test.jsx`
Expected: `FAIL` on skeleton, error alert, and `aria-label` assertions.

- [ ] **Step 3: Implement `ClientSavedProperties.jsx` updates**

Update `frontend/src/pages/portals/client/ClientSavedProperties.jsx` to:
- Add `error`, `pendingId`, `undoing` state and a `loadSavedProperties` `useCallback`.
- Render `Skeleton` grid while `loading` and `<Alert variant="destructive">` + **Retry** button on error.
- Replace raw `<button>`/`<input>` and off-token hex colors/arbitrary sizes (`#0D4446`, `#D8DFDF`, `#FBFBF9`, `h-[46px]`, `h-[38px]`, `text-[9px]`) with `shadcn/ui` components and `DESIGN.md` tokens (`bg-primary`, `bg-surface`, `bg-background`, `border-outline`, `h-11`, `text-xs`, `motion-reduce:transition-none`).
- Keep title inline via `DashboardHeader` (no stacked subtitle).

- [ ] **Step 4: Run test and ESLint to verify pass**

Run:
```powershell
Set-Location frontend; npx vitest run tests/pages/portals/client/ClientSavedProperties.test.jsx
Set-Location frontend; npx eslint src/pages/portals/client/ClientSavedProperties.jsx
```
Expected: All tests `PASS`; ESLint exits `0` with `0` errors and `0` warnings.

- [ ] **Step 5: Commit**

```powershell
git add frontend/src/pages/portals/client/ClientSavedProperties.jsx frontend/tests/pages/portals/client/ClientSavedProperties.test.jsx
git commit -m "fix(client): add loading/error states, button protections, and DESIGN tokens to ClientSavedProperties"
```

---

### Task 2: Triage & Fix `BrokerProperties.test.jsx` (`FR-4.2`, `UX-4.3`)

**Files:**
- Read: `frontend/src/pages/portals/broker/BrokerProperties.jsx`
- Modify: `frontend/tests/pages/portals/broker/BrokerProperties.test.jsx` (and `BrokerProperties.jsx` only if a real button/pagination bug is found)

**Interfaces:**
- Consumes: `BrokerProperties` Table/Grid/Map view buttons, status badges (`Published`, `Draft`, `Awaiting Agent`, `Off Market`, `Agent Declined`, `Reserved`), pagination controls, and inline **Approve** / **Archive** / **Delete** actions.
- Produces: Green `BrokerProperties.test.jsx` suite with verified button types and status rendering.

- [ ] **Step 1: Run `BrokerProperties.test.jsx` to capture all 6 failures**

Run: `Set-Location frontend; npx vitest run tests/pages/portals/broker/BrokerProperties.test.jsx`
Expected: `FAIL` (6 failing assertions recorded).

- [ ] **Step 2: Inspect `BrokerProperties.jsx` status badge and pagination rendering**

Check whether the 6 failures are intentional `DESIGN.md` dot+text badge updates and pagination label changes, or a real regression.

- [ ] **Step 3: Fix any real component defect or align outdated assertions in `BrokerProperties.test.jsx`**

Ensure tests still assert exact status text, distinct visual status classes/dots, pagination behavior, and `type="button"` on view-switcher and action buttons.

- [ ] **Step 4: Re-run `BrokerProperties.test.jsx` to verify pass**

Run: `Set-Location frontend; npx vitest run tests/pages/portals/broker/BrokerProperties.test.jsx`
Expected: `PASS` (`0` failed).

- [ ] **Step 5: Commit**

```powershell
git add frontend/tests/pages/portals/broker/BrokerProperties.test.jsx frontend/src/pages/portals/broker/BrokerProperties.jsx
git commit -m "test(broker): align BrokerProperties tests with current status badges and pagination"
```

---

### Task 3: Triage & Fix `PropertyCard.test.jsx` & `PropertyListingView.test.jsx` (`FR-4.5`, `UX-4.4`)

**Files:**
- Read: `frontend/src/components/ui/cards/PropertyCard.jsx`, `frontend/src/pages/public/PropertyListingView.jsx`
- Modify: `frontend/tests/components/ui/cards/PropertyCard.test.jsx`, `frontend/tests/pages/public/PropertyListingView.test.jsx` (and component only if a real bug is found)

**Interfaces:**
- Consumes: `PropertyCard` click-to-select/navigate, bookmark button, price/badge display; `PropertyListingView` RESO detail layout, section jump bar, and action buttons.
- Produces: Green `PropertyCard.test.jsx` and `PropertyListingView.test.jsx` suites.

- [ ] **Step 1: Run both test files to capture exact failures**

Run: `Set-Location frontend; npx vitest run tests/components/ui/cards/PropertyCard.test.jsx tests/pages/public/PropertyListingView.test.jsx`
Expected: `FAIL` (4 failures in `PropertyCard.test.jsx`, 4 in `PropertyListingView.test.jsx`).

- [ ] **Step 2: Inspect `PropertyCard.jsx` and `PropertyListingView.jsx` against each failing assertion**

Confirm intentional label/layout changes (e.g., subtitle/price label updates, RESO fetch mock setup in `PropertyListingView.test.jsx`) vs. any real UI bug.

- [ ] **Step 3: Apply minimal fix to components (if bug) and align drifted test assertions**

Keep confidential-notes redaction and button click assertions intact.

- [ ] **Step 4: Re-run both test files to verify pass**

Run: `Set-Location frontend; npx vitest run tests/components/ui/cards/PropertyCard.test.jsx tests/pages/public/PropertyListingView.test.jsx`
Expected: `PASS` (`0` failed).

- [ ] **Step 5: Commit**

```powershell
git add frontend/tests/components/ui/cards/PropertyCard.test.jsx frontend/tests/pages/public/PropertyListingView.test.jsx
git commit -m "test(public): align PropertyCard and PropertyListingView tests with current UI"
```

---

### Task 4: Triage & Fix `InspectionScheduleModal` Failure in `property-audit-fixes.test.jsx` (`FR-4.5`)

**Files:**
- Read: `frontend/src/components/ui/modals/InspectionScheduleModal.jsx` (or locate exact path)
- Modify: `frontend/tests/property-audit-fixes.test.jsx` and/or `InspectionScheduleModal.jsx`

**Interfaces:**
- Consumes: `InspectionScheduleModal` form inputs (`Full Name`, `Mobile Number`), submit button (`Confirm Free Site Viewing`), and `appointmentService.createAppointment`.
- Produces: Verified error alert (`role="alert"`) on failed submission with no fake confirmation state.

- [ ] **Step 1: Run `property-audit-fixes.test.jsx` to inspect exact failure**

Run: `Set-Location frontend; npx vitest run tests/property-audit-fixes.test.jsx`
Expected: `FAIL` (1 failure on `InspectionScheduleModal`).

- [ ] **Step 2: Inspect `InspectionScheduleModal` source for root cause**

Determine whether `InspectionScheduleModal` regressed on error display or changed input/button labels.

- [ ] **Step 3: Fix root cause in `InspectionScheduleModal` (if bug) or update test selector**

Ensure the submit button disables during async request and renders `role="alert"` on rejection.

- [ ] **Step 4: Re-run `property-audit-fixes.test.jsx` to verify pass**

Run: `Set-Location frontend; npx vitest run tests/property-audit-fixes.test.jsx`
Expected: `PASS` (`5/5` passed).

- [ ] **Step 5: Commit**

```powershell
git add frontend/tests/property-audit-fixes.test.jsx frontend/src/
git commit -m "fix(properties): resolve InspectionScheduleModal failure in property-audit-fixes test"
```

---

### Task 5: Fix the 4 Failing Module 4 Playwright E2E Specs (`FR-4.1`–`FR-4.3`)

**Files:**
- Modify: `frontend/e2e/property.spec.ts`
- Modify: `frontend/e2e/property-agent-assignment-decoupling.spec.ts`
- Modify: `frontend/e2e/house-and-lot-property-intake.spec.ts`
- Modify: `frontend/e2e/broker-create-listings-map.spec.ts`

**Interfaces:**
- Consumes: Live backend (`http://localhost:5000/api/auth/login`) and live frontend (`http://localhost:5173`), using seeded `broker@pt.com` / `brokerPassword123!`.
- Produces: 4 green Playwright E2E specs verifying real browser navigation, Create Listing 5-step wizard buttons, Step 2 map controls, agent assignment modal, and public property card navigation.

- [ ] **Step 1: Inspect the 4 failing E2E specs to list every broken selector/auth step**

Check login calls, `Step 1 of 7` → `Step 1 of 5`, `Add New Property` button selector, and `property.spec.ts` card click flow.

- [ ] **Step 2: Update the 4 E2E specs with API-backed broker auth and current UI selectors**

Use `POST http://localhost:5000/api/auth/login` → `localStorage.setItem('cp_auth_token', ...)` + `cp_user` (matching `broker-skeleton-loading.spec.ts`), and click the real UI buttons on each flow.

- [ ] **Step 3: Run all 4 Module 4 Playwright E2E specs**

Run:
```powershell
Set-Location frontend; npx playwright test e2e/property.spec.ts e2e/property-agent-assignment-decoupling.spec.ts e2e/house-and-lot-property-intake.spec.ts e2e/broker-create-listings-map.spec.ts
```
Expected: All specs `PASS` with `0` failed and `0` uncaught console/`5xx` errors.

- [ ] **Step 4: Commit**

```powershell
git add frontend/e2e/property.spec.ts frontend/e2e/property-agent-assignment-decoupling.spec.ts frontend/e2e/house-and-lot-property-intake.spec.ts frontend/e2e/broker-create-listings-map.spec.ts
git commit -m "test(e2e): fix broker auth and 5-step wizard selectors in Module 4 Playwright specs"
```

---

### Task 6: Final Integration, Live Browser Verification, Test Recording & Sign-Off

**Files:**
- Create: `docs/test-cases/2026-12-10-module-4-gap-fix-test-record.md`
- Modify: `docs/UI_UX_REQUIREMENTS_MATRIX.md` (`UX-4.1`–`UX-4.5` `Status` column)
- Modify: `<Artifact Directory>/walkthrough.md`

**Interfaces:**
- Consumes: All Module 4 backend + frontend Vitest suites, ESLint, monorepo build, Playwright E2E runner, and `graphify update .`.
- Produces: Complete recorded test log (`docs/test-cases/2026-12-10-module-4-gap-fix-test-record.md`), updated `UI_UX_REQUIREMENTS_MATRIX.md`, and final walkthrough.

- [ ] **Step 1: Run full Module 4 backend & frontend unit suites**

Run:
```powershell
Set-Location backend; npx vitest run tests/controllers/property.controller.test.ts tests/controllers/property-edit-proposal.controller.test.ts tests/services/property.service.test.ts tests/services/property-assignment-confirmation.test.ts tests/services/property-security-audit.test.ts tests/property.publicView.test.ts
Set-Location ..\frontend; npx vitest run tests/pages/portals/client/ClientSavedProperties.test.jsx tests/pages/portals/broker/BrokerProperties.test.jsx tests/pages/portals/broker/BrokerCreateListings.test.jsx tests/ListingStepSpecsFeatures.test.jsx tests/ListingStepCredentialsReview.role.test.jsx tests/pages/portals/agent/AgentProperties.test.jsx tests/components/ui/cards/PropertyCard.test.jsx tests/pages/public/PropertyListingView.test.jsx tests/property-audit-fixes.test.jsx tests/components/ui/modals/ArchivePropertyModal.test.jsx tests/components/ui/modals/DeletePropertyModal.test.jsx tests/archivedPropertyUi.test.jsx
```
Expected: `100% PASS` across all backend and frontend Module 4 test files.

- [ ] **Step 2: Run ESLint on touched UI files, full `npm run build`, and all 4 Playwright E2E specs**

Run:
```powershell
Set-Location frontend; npx eslint src/pages/portals/client/ClientSavedProperties.jsx
Set-Location ..; npm run build
Set-Location frontend; npx playwright test e2e/property.spec.ts e2e/property-agent-assignment-decoupling.spec.ts e2e/house-and-lot-property-intake.spec.ts e2e/broker-create-listings-map.spec.ts
```
Expected: `0` lint errors/warnings on edited UI files, `npm run build` exits `0`, all Playwright specs pass.

- [ ] **Step 3: Record all test results and verified UI buttons/functions**

Create `docs/test-cases/2026-12-10-module-4-gap-fix-test-record.md` logging:
- Date/time, environment, and exact commands run.
- Pass/fail counts for every backend, frontend, lint, build, and Playwright suite.
- Button & function checklist (`ClientSavedProperties` Remove/Undo/Retry/Browse Catalog; `BrokerCreateListings` Step nav/Save Draft/Publish Listing/Reset; `BrokerProperties` Table/Grid/Map/Archive/Delete; `AgentProperties` Accept/Decline; `PropertyCard` & `PropertyListingView` actions; `InspectionScheduleModal` error handling).
- Update `UX-4.1`–`UX-4.5` statuses in `docs/UI_UX_REQUIREMENTS_MATRIX.md` and run `graphify update .`.

- [ ] **Step 4: Commit test record and sign-off**

```powershell
git add docs/test-cases/2026-12-10-module-4-gap-fix-test-record.md docs/UI_UX_REQUIREMENTS_MATRIX.md
git commit -m "docs(qa): record Module 4 gap-fix test evidence and UI/UX sign-off"
```
