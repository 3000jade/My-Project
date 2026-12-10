# Module 4: Property Listings & Approval Workflow — Verification Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Verify all 6 functional requirements (`FR-4.1`–`FR-4.6`), all 5 UI/UX requirements (`UX-4.1`–`UX-4.5`), and every interactive UI button (`DESIGN.md` Section 5.6) across the Property Listings & Approval Workflow module using automated backend/frontend Vitest suites, ESLint design guardrails, and live Playwright browser walkthroughs, then update requirement statuses with observed evidence.

**Architecture:** Execute a 6-task verification pipeline organized by requirement boundary: (1) backend API & RBAC verification (`FR-4.1`–`FR-4.6`), (2) Multi-Step Listing Wizard buttons & UX (`FR-4.1`, `UX-4.1`, `UX-4.2`), (3) Broker Inventory Console, Archive/Delete & Status controls (`FR-4.2`, `UX-4.3`), (4) Agent Assignment & Listing Edit Approval workflow (`FR-4.3`, `FR-4.4`, `UX-4.4`), (5) Confidential Notes & Client Saved Properties (`FR-4.5`, `FR-4.6`, `UX-4.5`), and (6) Live Browser Function Verification (`Playwright` across Broker, Agent, Client, and Public views), full lint/build gates, and Matrix Sign-Off.

**Tech Stack:** Express 5 · TypeScript · Vitest 5 · React 19 · Testing Library · Tailwind CSS v4 · `shadcn/ui` · Playwright 1.63 · ESLint 10 (`design-guardrails/*`)

**Spec:** `docs/FUNCTIONAL_REQUIREMENTS_MATRIX.md` (`FR-4.1`–`FR-4.6`), `docs/UI_UX_REQUIREMENTS_MATRIX.md` (`UX-4.1`–`UX-4.5`), `docs/iso-25010-functional-requirements/04-property-listings-approval-workflow.md`, and `DESIGN.md` Section 5.6

---

## Global Constraints

- Follow `DESIGN.md` Section 5.6 (Button Protection Standards) on every inspected or updated UI control:
  1. Async action buttons disable and show a loading spinner during requests to block double-clicks.
  2. Destructive actions (Delete, Archive, Reject Edit Proposal) require a confirmation `Dialog` / `AlertDialog`.
  3. At most one solid Primary (`bg-primary`) CTA per view or modal footer.
  4. Non-submit buttons explicitly set `type="button"`.
  5. Icon-only buttons include an `aria-label`.
  6. Interactive controls meet `44px` (`h-11` / `min-h-11`) touch targets with `gap-2` spacing.
  7. Backend enforces auth, RBAC (`broker`, `agent`, `client`), and validation on every route.
- All created or modified frontend files must pass `npm --prefix frontend run lint` with `0` `design-guardrails/*` warnings, and `npm run build` must exit `0`.
- Evidence before assertions: never mark any `FR-*` or `UX-*` row as `Verified` without a passing test run or browser trace from this cycle.

## Review Focus

1. **Double-click duplicate submit on Wizard Publish / Save Draft (`FR-4.1`, `DESIGN.md` 5.6.1):** Clicking **Publish Listing** or **Save Draft** twice rapidly must disable the button immediately and trigger only one `POST /api/properties` request (pinned to Task 2).
2. **Destructive Archive / Delete without confirmation (`FR-4.2`, `DESIGN.md` 5.6.2):** Clicking **Archive** or **Delete** in `BrokerProperties.jsx` must open `ArchivePropertyModal` / `DeletePropertyModal` and never mutate the listing until confirmed (pinned to Task 3).
3. **Agent bypassing Broker Edit Approval (`FR-4.4`, `FR-4.5`):** An agent editing an assigned listing must create a pending proposal (`edit_proposals`) without mutating live listing fields until a broker approves, and confidential notes must never serialize into public `/api/properties` responses (pinned to Task 1 & Task 4).
4. **Unassigned or unverified agent assignment (`FR-4.3`):** Assigning an ineligible/unverified agent or responding to an assignment as a different agent must be rejected (`400`/`403`) with a clear inline error (pinned to Task 1 & Task 4).
5. **Client Saved Properties empty, error, and undo states (`FR-4.6`, `UX-4.5`):** Removing the last saved property must show a toast/feedback and transition cleanly to the empty state linking back to `/properties`, with zero console or 4xx/5xx errors (pinned to Task 5 & Task 6).

## Failure Handling, Rollback & Failure Report

If any test, lint check, build, or browser check fails during execution:

1. **Stop at the Current Task Gate:** Do not advance to the next task or commit broken code.
2. **Root-Cause First (`systematic-debugging`):** Inspect the exact stack trace, HTTP response, or DOM snapshot before editing any file. Never relax assertions or silence lint rules to force a pass.
3. **Fix vs. Escalate:** Small verified defects in Module 4 buttons, handlers, or tests are fixed in-task with a regression test; architectural or schema blockers are escalated cleanly.
4. **Safe Rollback:** Commit only after each task's gate passes so any failed task can be rolled back cleanly (`git checkout -- <files>`) to the last passing commit.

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

### Task 1: Backend API, RBAC & Data-Safety Verification (`FR-4.1`–`FR-4.6`)

**Files:**
- Read/Run: `backend/tests/controllers/property.controller.test.ts`, `backend/tests/controllers/property-edit-proposal.controller.test.ts`, `backend/tests/services/property.service.test.ts`, `backend/tests/services/property-assignment-confirmation.test.ts`, `backend/tests/services/property-security-audit.test.ts`, `backend/tests/property.publicView.test.ts`
- Modify (if gap found): `backend/tests/controllers/property.controller.test.ts`

**Interfaces:**
- Consumes: `backend/src/routes/property.routes.ts`, `backend/src/controllers/property.controller.ts`, `backend/src/services/property.service.ts`.
- Produces: Passing backend Module 4 test run covering listing creation, status transitions, assignment confirmation, edit approval, confidential notes redaction, and saved-property scoping.

- [ ] **Step 1: Run all existing Module 4 backend tests**

Run:
```powershell
Set-Location backend; npx vitest run tests/controllers/property.controller.test.ts tests/controllers/property-edit-proposal.controller.test.ts tests/services/property.service.test.ts tests/services/property-assignment-confirmation.test.ts tests/services/property-security-audit.test.ts tests/property.publicView.test.ts
```
Expected: All test files pass (`0` failed).

- [ ] **Step 2: Audit RBAC & confidential-note edge cases**

Verify existing tests assert:
- Unauthenticated/public calls to `GET /api/properties` and `GET /api/properties/:id` strip confidential seller/lockbox notes (`FR-4.5`).
- Agents cannot directly overwrite live listings without `edit_proposals` (`FR-4.4`) and cannot respond to another agent's assignment (`FR-4.3`).
- If any assertion is missing, write a failing test first in `backend/tests/controllers/property.controller.test.ts`, verify it fails, add/verify the guard, and re-run.

- [ ] **Step 3: Re-run backend Module 4 suite to confirm green**

Run:
```powershell
Set-Location backend; npx vitest run tests/controllers/property.controller.test.ts tests/controllers/property-edit-proposal.controller.test.ts tests/services/property.service.test.ts tests/services/property-assignment-confirmation.test.ts tests/services/property-security-audit.test.ts tests/property.publicView.test.ts
```
Expected: `PASS` across all 6 test files.

- [ ] **Step 4: Commit (if any test or fix was added)**

```powershell
git add backend/tests/controllers/property.controller.test.ts
git commit -m "test(module-4): verify property RBAC and confidential notes coverage"
```

---

### Task 2: Multi-Step Listing Wizard Buttons & UX Verification (`FR-4.1`, `UX-4.1`, `UX-4.2`)

**Files:**
- Read/Verify: `frontend/src/pages/portals/broker/BrokerCreateListings.jsx`, `frontend/src/pages/portals/broker/components/property-form/*`
- Test: `frontend/tests/pages/portals/broker/BrokerCreateListings.test.jsx`, `frontend/tests/ListingStepSpecsFeatures.test.jsx`, `frontend/tests/ListingStepCredentialsReview.role.test.jsx`, `frontend/tests/broker/ListingStepCustomSpecs.test.jsx`

**Interfaces:**
- Consumes: `BrokerCreateListings` step navigation (`Next`, `Back`, `Save Draft`, `Publish Listing`, Ready-to-Publish checklist jump buttons, `Use My Profile` autofill).
- Produces: Verified button protection (`type="button"`, disabled + loading spinner during submit, single primary CTA) and dynamic field/counter UX.

- [ ] **Step 1: Run existing Listing Wizard component tests**

Run:
```powershell
Set-Location frontend; npx vitest run tests/pages/portals/broker/BrokerCreateListings.test.jsx tests/ListingStepSpecsFeatures.test.jsx tests/ListingStepCredentialsReview.role.test.jsx tests/broker/ListingStepCustomSpecs.test.jsx
```
Expected: All 4 test files pass.

- [ ] **Step 2: Write a failing test (if missing) for double-submit lock & non-submit button types**

In `frontend/tests/pages/portals/broker/BrokerCreateListings.test.jsx`, assert that:
- Clicking **Save Draft** or **Publish Listing** disables action buttons while the async promise is pending (preventing duplicate `createProperty` calls).
- Step navigation (**Back**, **Next**, checklist jump buttons) have `type="button"` and do not accidentally submit the form.

- [ ] **Step 3: Run test to verify fail (if added), fix any unprotected button in `BrokerCreateListings.jsx` or step components, and verify pass**

Run:
```powershell
Set-Location frontend; npx vitest run tests/pages/portals/broker/BrokerCreateListings.test.jsx
```
Expected: `PASS`.

- [ ] **Step 4: Commit**

```powershell
git add frontend/src/pages/portals/broker/ frontend/tests/pages/portals/broker/BrokerCreateListings.test.jsx
git commit -m "test(module-4): verify listing wizard buttons and double-submit protection"
```

---

### Task 3: Broker Inventory Console, Views & Destructive Modals (`FR-4.2`, `UX-4.3`)

**Files:**
- Read/Verify: `frontend/src/pages/portals/broker/BrokerProperties.jsx`, `frontend/src/components/ui/modals/ArchivePropertyModal.jsx`, `frontend/src/components/ui/modals/DeletePropertyModal.jsx`
- Test: `frontend/tests/pages/portals/broker/BrokerProperties.test.jsx`, `frontend/tests/components/ui/modals/ArchivePropertyModal.test.jsx`, `frontend/tests/components/ui/modals/DeletePropertyModal.test.jsx`, `frontend/tests/archivedPropertyUi.test.jsx`

**Interfaces:**
- Consumes: `BrokerProperties` Table/Grid/Map view toggles, search & status filter controls, row action menus (`Edit`, `Assign Agent`, `View Audit`, `Archive`, `Delete`), and bulk selection controls.
- Produces: Verified confirmation gates on Archive/Delete and responsive `overflow-x-auto` / `min-w-0` table wrappers.

- [ ] **Step 1: Run existing Broker Inventory & modal tests**

Run:
```powershell
Set-Location frontend; npx vitest run tests/pages/portals/broker/BrokerProperties.test.jsx tests/components/ui/modals/ArchivePropertyModal.test.jsx tests/components/ui/modals/DeletePropertyModal.test.jsx tests/archivedPropertyUi.test.jsx
```
Expected: All 4 test files pass.

- [ ] **Step 2: Verify button protections in `BrokerProperties.jsx`**

Check via test or code audit + regression test in `BrokerProperties.test.jsx`:
- View switcher buttons (`Table`, `Grid`, `Map`), filter reset, and row action triggers have explicit `type="button"` and `aria-label` on icon-only buttons.
- Clicking **Archive** or **Delete** opens the confirmation modal (`ArchivePropertyModal` / `DeletePropertyModal`) and disables confirm while submitting.

- [ ] **Step 3: Re-run `BrokerProperties.test.jsx` and modal tests**

Run:
```powershell
Set-Location frontend; npx vitest run tests/pages/portals/broker/BrokerProperties.test.jsx tests/components/ui/modals/ArchivePropertyModal.test.jsx tests/components/ui/modals/DeletePropertyModal.test.jsx
```
Expected: `PASS`.

- [ ] **Step 4: Commit (if updated)**

```powershell
git add frontend/src/pages/portals/broker/BrokerProperties.jsx frontend/tests/pages/portals/broker/BrokerProperties.test.jsx
git commit -m "test(module-4): verify broker inventory console buttons and modal gates"
```

---

### Task 4: Agent Assignment & Listing Edit Approval UI (`FR-4.3`, `FR-4.4`, `UX-4.4`)

**Files:**
- Read/Verify: `frontend/src/pages/portals/agent/AgentProperties.jsx`, `frontend/src/pages/portals/agent/AgentPropertyDetail.jsx`, `frontend/src/pages/portals/broker/BrokerProperties.jsx` (assignment & `ProposalReviewDrawer`)
- Test: `frontend/tests/pages/portals/agent/AgentProperties.test.jsx`, `frontend/tests/property-audit-fixes.test.jsx`

**Interfaces:**
- Consumes: Agent assignment **Accept** / **Decline** buttons, **Propose Edit** action, and Broker **Approve** / **Reject** edit proposal drawer buttons.
- Produces: Verified state transitions (`PENDING` → `ACCEPTED` / `DECLINED`) and before/after diff visibility with rejection reason requirement.

- [ ] **Step 1: Run existing Agent Properties & proposal tests**

Run:
```powershell
Set-Location frontend; npx vitest run tests/pages/portals/agent/AgentProperties.test.jsx tests/property-audit-fixes.test.jsx
```
Expected: All tests pass.

- [ ] **Step 2: Write failing test (if missing) for Assignment Accept/Decline & Proposal Approve/Reject buttons**

Verify in `AgentProperties.test.jsx` (and `BrokerProperties.test.jsx`) that:
- Clicking **Accept** or **Decline** disables both buttons during the API call so an agent cannot double-respond.
- Clicking **Reject** on a pending edit proposal requires/validates a rejection reason before submitting.

- [ ] **Step 3: Re-run tests to verify green**

Run:
```powershell
Set-Location frontend; npx vitest run tests/pages/portals/agent/AgentProperties.test.jsx tests/pages/portals/broker/BrokerProperties.test.jsx tests/property-audit-fixes.test.jsx
```
Expected: `PASS`.

- [ ] **Step 4: Commit (if updated)**

```powershell
git add frontend/src/pages/portals/agent/ frontend/tests/pages/portals/agent/AgentProperties.test.jsx
git commit -m "test(module-4): verify agent assignment and edit proposal approval buttons"
```

---

### Task 5: Client Saved Properties & Public Bookmark Toggle (`FR-4.5`, `FR-4.6`, `UX-4.5`)

**Files:**
- Read/Verify: `frontend/src/pages/portals/client/ClientSavedProperties.jsx`, `frontend/src/components/ui/cards/PropertyCard.jsx`, `frontend/src/pages/public/PropertyListingView.jsx`
- Test: `frontend/tests/components/ui/cards/PropertyCard.test.jsx`, `frontend/tests/pages/public/PropertyListingView.test.jsx`, `frontend/tests/pages/portals/client/ClientSavedProperties.test.jsx` (create if missing)

**Interfaces:**
- Consumes: `PropertyCard` bookmark toggle button (`aria-label`), `ClientSavedProperties` remove/unsave button, loading/empty/error/success states.
- Produces: Verified bookmark toggle feedback, removal toast, and empty-state CTA linking to `/properties`.

- [ ] **Step 1: Run existing `PropertyCard` and `PropertyListingView` tests**

Run:
```powershell
Set-Location frontend; npx vitest run tests/components/ui/cards/PropertyCard.test.jsx tests/pages/public/PropertyListingView.test.jsx
```
Expected: Both test files pass.

- [ ] **Step 2: Write `ClientSavedProperties.test.jsx` (if not present) covering all 4 UI states & remove button**

Test assertions:
- **Loading:** renders skeleton cards while fetching.
- **Empty:** renders empty state with link/CTA to `/properties`.
- **Error:** renders `<Alert variant="destructive">` with working **Retry** button.
- **Success + Remove:** renders saved property card, clicking remove disables the button while pending, updates list, and shows feedback toast/notice.

- [ ] **Step 3: Run `ClientSavedProperties.test.jsx` and verify pass**

Run:
```powershell
Set-Location frontend; npx vitest run tests/pages/portals/client/ClientSavedProperties.test.jsx
```
Expected: `PASS`.

- [ ] **Step 4: Commit**

```powershell
git add frontend/tests/pages/portals/client/ClientSavedProperties.test.jsx frontend/src/pages/portals/client/ClientSavedProperties.jsx
git commit -m "test(module-4): verify client saved properties states and remove button"
```

---

### Task 6: Integration, Live Browser Function Verification & Matrix Sign-Off

**Files:**
- Read/Run: `frontend/e2e/property.spec.ts`, `frontend/e2e/property-agent-assignment-decoupling.spec.ts`, `frontend/e2e/house-and-lot-property-intake.spec.ts`, `frontend/e2e/broker-create-listings-map.spec.ts`
- Modify: `docs/FUNCTIONAL_REQUIREMENTS_MATRIX.md` (`FR-4.1`–`FR-4.6` `Status` column), `docs/UI_UX_REQUIREMENTS_MATRIX.md` (`UX-4.1`–`UX-4.5` `Status` column)

**Interfaces:**
- Consumes: Running local backend (`http://localhost:5000`) and frontend (`http://localhost:5173`), Playwright E2E runner, ESLint, and monorepo build.
- Produces: Verified Playwright walkthroughs across Broker, Agent, Client, and Public flows with zero console/network errors, green lint/build gates, and updated `Status` columns in both matrices.

- [ ] **Step 1: Run full ESLint design-guardrails check and monorepo build**

Run:
```powershell
Set-Location frontend; npm run lint
Set-Location ..; npm run build
```
Expected: `0` ESLint errors and `0` `design-guardrails/*` warnings on touched files; `npm run build` exits `0`.

- [ ] **Step 2: Run Module 4 Playwright E2E specs against the live app**

Run:
```powershell
Set-Location frontend; npx playwright test e2e/property.spec.ts e2e/property-agent-assignment-decoupling.spec.ts e2e/house-and-lot-property-intake.spec.ts e2e/broker-create-listings-map.spec.ts
```
Expected: All specs pass with zero uncaught console errors and zero failed `5xx` API responses.

- [ ] **Step 3: Run Live Browser Function Verification (interactive walkthrough)**

Using Playwright / `browser` subagent on the live UI (`375px` mobile and `1440px` desktop):
1. **Broker:** Open `/broker/properties`, switch Table/Grid/Map views, open `/broker/properties/create`, verify dynamic fields/counters, save or validate a listing, and verify Archive/Delete confirmation modal cancels cleanly.
2. **Agent:** Open `/agent/properties`, verify assignment response buttons and **Propose Edit** flow.
3. **Client & Public:** Open `/properties`, toggle bookmark, visit `/client/saved-properties`, remove saved property, and verify empty state link + zero console/API errors.

- [ ] **Step 4: Update `Status` columns in both matrices**

Update `FR-4.1`–`FR-4.6` in `docs/FUNCTIONAL_REQUIREMENTS_MATRIX.md` and confirm `UX-4.1`–`UX-4.5` in `docs/UI_UX_REQUIREMENTS_MATRIX.md` reflect the exact observed verification status (`Verified (Automated + Browser)` or `Partial` with exact gap details).

- [ ] **Step 5: Commit verification artifacts and matrix sign-off**

```powershell
git add docs/FUNCTIONAL_REQUIREMENTS_MATRIX.md docs/UI_UX_REQUIREMENTS_MATRIX.md
git commit -m "docs(qa): sign off Module 4 FR and UX verification results"
```
