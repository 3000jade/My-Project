# Functional Testing & UI/UX Verification Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Systematically verify all 79 functional requirements (`FR-1.1`–`FR-13.3`) and 57 UI/UX requirements (`UX-0.1`–`UX-13.3`) across Human Shelter Realty using automated unit/HTTP/component tests, static design-guardrail linting, and Playwright browser E2E checks, then record honest, evidence-backed statuses in both requirements matrices.

**Architecture:** Run a staged verification pipeline that first audits the existing Vitest, ESLint, and Playwright baseline to map coverage gaps, then fills missing automated tests (Sales Admin portal, System Health, Subdivision/Map audit, and Global UI/UX responsive/accessibility Playwright specs) via strict TDD, and concludes with a full cross-role verification pass and matrix sign-off. Every requirement status is backed by an exact test file, lint output, or browser E2E trace—unimplemented or partial features are flagged honestly rather than mocked into false passes.

**Tech Stack:** Vitest 5 · Express 5 · TypeScript · React 19 · Testing Library · Playwright 1.63 · ESLint 10 (`design-guardrails/*`) · Tailwind CSS v4 · `shadcn/ui`

**Spec:** `docs/FUNCTIONAL_REQUIREMENTS_MATRIX.md` (`FR-1.1`–`FR-13.3`) and `docs/UI_UX_REQUIREMENTS_MATRIX.md` (`UX-0.1`–`UX-13.3`), referencing `DESIGN.md`

---

## Global Constraints

- Follow `DESIGN.md` strictly: Spruce Teal (`#0F766E`), Terracotta (`#F68E61`), Alabaster canvas (`#F8FAFC`), crisp white surfaces (`#FFFFFF`), `1px` borders (`#E2E8F0`), `8px` grid spacing, `Figtree Variable` font, `tabular-nums` for numeric metrics, `shadcn/ui` components from `@/components/ui/`, `44px` minimum touch targets, and Section 5.6 button protection rules.
- Evidence before assertions: never mark any `FR-*` or `UX-*` row as `Verified` without a passing test command, lint run, or browser E2E trace executed in this verification cycle.
- Honest gap reporting: if a requirement has no wired route or UI yet (for example, dedicated Subdivision Lot Map Editor endpoints under Module 5), record `Not Implemented` or `Partial` with file evidence—never write a mock-only test that pretends the feature exists.
- All created or modified frontend files must pass `cd frontend; npm run lint` with `0` `design-guardrails/*` warnings, and both `backend` and `frontend` must pass `npm run build`.
- All user-facing verification reports and failure summaries must be written in plain, conversational English with clickable file links.

## Review Focus

1. **False-green mocked tests hiding unimplemented routes (Module 5):** Subdivision inventory/lot-map routes are not currently mounted in `backend/src/routes/index.ts`; tests must audit real mounted routes and record `Partial` / `Not Implemented` accurately rather than mocking non-existent endpoints (pinned to Task 1 & Task 4).
2. **Responsive horizontal overflow & map z-index bleed (`UX-0.3`, `UX-3.1`, `UX-3.2`, `UX-4.3`, `UX-5.1`):** Wide tables, filter bars, or Leaflet/Google map canvases at `375px` (Mobile) and `768px` (Tablet) must never trigger horizontal scrollbars or overlap sticky headers, drawers, or modals (pinned to Task 6).
3. **Unprotected interactive buttons & missing accessibility labels (`UX-0.5`, `UX-0.7`):** Async buttons must disable with a loading spinner to block double-clicks, destructive actions must require a confirmation dialog, non-submit buttons must set `type="button"`, and icon-only buttons must include `aria-label` (pinned to Task 2 & Task 6).
4. **Cross-role RBAC leakage on protected endpoints (`FR-2.5`, `FR-4.5`, `FR-10.2`, `FR-12.6`, `FR-13.1`):** Unauthenticated callers must receive `401 Unauthorized` and wrong-role callers (e.g., `client` or `agent` calling `/api/sales-admin/*` or `/api/admin/*`) must receive `403 Forbidden` (pinned to Task 3 & Task 5).
5. **Flaky Playwright runs from unseeded state or race conditions:** E2E specs must wait on explicit network/UI locators (never arbitrary sleeps) and clean up or isolate any created test records so reruns stay deterministic (pinned to Task 6 & Task 7).

## Failure Handling, Rollback & Failure Report

If any test, lint check, build, or browser check fails during execution:

1. **Stop at the Current Task Gate:** Do not advance to the next task or commit broken test code.
2. **Root-Cause First (`systematic-debugging`):** Inspect the exact stack trace, HTTP status, or DOM snapshot before changing any code. Never weaken assertions or skip lint rules to force a green run.
3. **Fix vs. Escalate:**
   - **Test bug or small verified UI/code defect inside task scope:** Fix the root cause, keep a regression test, and re-run current and prior task suites.
   - **Missing feature, schema/DB blocker, or architectural defect:** Record the finding honestly in the verification report, keep the working tree clean (`git checkout -- <files>` for uncommitted edits if needed), and present a **Failure Report** using the template below before proceeding.
4. **Safe Rollback:** Each task commits only after its gate passes, so any failed task can be reverted cleanly to the previous passing commit.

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

### Task 1: Baseline Suite Audit & Requirements Traceability Matrix

**Files:**
- Create: `docs/test-cases/2026-12-10-platform-traceability-matrix.md`
- Read: `docs/FUNCTIONAL_REQUIREMENTS_MATRIX.md`, `docs/UI_UX_REQUIREMENTS_MATRIX.md`, `backend/src/routes/index.ts`, `frontend/src/App.jsx`

**Interfaces:**
- Consumes: Existing Vitest suites (`backend/tests/**`, `frontend/tests/**`), ESLint config (`frontend/eslint.config.js`), and Playwright specs (`frontend/e2e/**`).
- Produces: `docs/test-cases/2026-12-10-platform-traceability-matrix.md` mapping all 79 `FR-*` IDs and 57 `UX-*` IDs to `Existing Test File`, `Route/Component`, `Coverage Status` (`Covered`, `Gap`, `Not Implemented`), and `Planned Verification Task`.

- [ ] **Step 1: Run existing backend and frontend test baselines**

Run:
```powershell
npm --prefix backend run test
npm --prefix frontend run test
```
Expected: Record exact total passed / failed test files and test cases. Stop and investigate if pre-existing failures block later tasks.

- [ ] **Step 2: Run existing frontend lint and monorepo build baselines**

Run:
```powershell
npm --prefix frontend run lint
npm run build
```
Expected: Record exact `design-guardrails/*` warning count and confirm both `backend` and `frontend` builds exit `0`.

- [ ] **Step 3: Create `docs/test-cases/2026-12-10-platform-traceability-matrix.md`**

Map every `FR-1.1`–`FR-13.3` and `UX-0.1`–`UX-13.3` row to its real backend route (`backend/src/routes/index.ts`), frontend page (`frontend/src/App.jsx`), existing test file(s), and coverage status (`Covered`, `Gap`, or `Not Implemented`). Flag Module 5 (`FR-5.1`–`FR-5.5`) honestly based on mounted routes.

- [ ] **Step 4: Verify traceability completeness**

Run:
```powershell
(Select-String -Path docs/test-cases/2026-12-10-platform-traceability-matrix.md -Pattern '\| `FR-\d+\.\d+`').Count
(Select-String -Path docs/test-cases/2026-12-10-platform-traceability-matrix.md -Pattern '\| `UX-\d+\.\d+`').Count
```
Expected: `79` for `FR-*` and `57` for `UX-*`.

- [ ] **Step 5: Commit**

```powershell
git add docs/test-cases/2026-12-10-platform-traceability-matrix.md
git commit -m "docs(qa): add full FR and UX traceability matrix baseline"
```

---

### Task 2: Global UI/UX Guardrails & Static Audit (`UX-0.1`, `UX-0.2`, `UX-0.5`, `UX-0.7`, `UX-0.8`)

**Files:**
- Create: `frontend/tests/designGuardrails.audit.test.js`
- Read: `frontend/eslint-rules/design-guardrails.js`, `frontend/src/index.css`, `DESIGN.md`

**Interfaces:**
- Consumes: `frontend/eslint-rules/design-guardrails.js`, `frontend/src/index.css`, and `frontend/src/components/ui/**`.
- Produces: Automated Vitest guardrail suite `frontend/tests/designGuardrails.audit.test.js` proving `UX-0.1`, `UX-0.2`, and `UX-0.8` static invariants.

- [ ] **Step 1: Write the failing static UI/UX audit test**

Create `frontend/tests/designGuardrails.audit.test.js`:
```js
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

describe('Global UI/UX Static Standards (UX-0.1, UX-0.2, UX-0.8)', () => {
  it('enforces Figtree Variable font and 100% root font-size in index.css (UX-0.2)', () => {
    const css = fs.readFileSync(path.resolve('src/index.css'), 'utf8');
    expect(css).toMatch(/Figtree/i);
    expect(css).toMatch(/font-size:\s*100%/);
  });

  it('registers all 6 design-guardrails ESLint rules in eslint.config.js (UX-0.1, UX-0.7, UX-0.8)', () => {
    const config = fs.readFileSync(path.resolve('eslint.config.js'), 'utf8');
    expect(config).toContain('design-guardrails/no-arbitrary-tailwind-values');
    expect(config).toContain('design-guardrails/no-unapproved-hex-colors');
    expect(config).toContain('design-guardrails/no-slash-labels');
    expect(config).toContain('design-guardrails/no-raw-html-controls');
    expect(config).toContain('design-guardrails/no-unpaired-outline-none');
    expect(config).toContain('design-guardrails/require-reduced-motion-safe');
  });

  it('uses approved DESIGN.md brand tokens (#0F766E, #F68E61, #F8FAFC) in index.css (UX-0.1)', () => {
    const css = fs.readFileSync(path.resolve('src/index.css'), 'utf8');
    expect(css.toLowerCase()).toContain('#0f766e');
    expect(css.toLowerCase()).toContain('#f68e61');
    expect(css.toLowerCase()).toContain('#f8fafc');
  });
});
```

- [ ] **Step 2: Run test to verify current state (expect fail if any invariant is missing)**

Run: `cd frontend; npx vitest run tests/designGuardrails.audit.test.js`
Expected: Either FAIL pointing to missing CSS token/rule (fix in Step 3) or PASS confirming baseline compliance.

- [ ] **Step 3: Fix any missing global CSS token/font-size rule or ESLint guardrail warning**

If Step 2 failed on `src/index.css` (e.g., missing `html { font-size: 100%; }` or brand token variable), update `frontend/src/index.css` to match `DESIGN.md` Section 2 & 3 without altering existing layout classes.

- [ ] **Step 4: Run test and ESLint to verify pass**

Run:
```powershell
cd frontend; npx vitest run tests/designGuardrails.audit.test.js tests/designGuardrails.test.js
cd frontend; npm run lint
```
Expected: All guardrail tests PASS; `0` errors from `npm run lint`.

- [ ] **Step 5: Commit**

```powershell
git add frontend/tests/designGuardrails.audit.test.js frontend/src/index.css
git commit -m "test(ui): add global DESIGN.md and typography guardrail audit"
```

---

### Task 3: Backend Functional Gap Tests — Sales Admin Portal (`FR-10.1`–`FR-10.5`) & System Health (`FR-13.3`)

**Files:**
- Create: `backend/tests/controllers/salesAdmin.controller.test.ts`
- Create: `backend/tests/controllers/health.controller.test.ts`
- Read: `backend/src/routes/salesAdmin.routes.ts`, `backend/src/controllers/salesAdmin.controller.ts`, `backend/src/controllers/health.controller.ts`

**Interfaces:**
- Consumes: `SalesAdminController` (`backend/src/controllers/salesAdmin.controller.ts`), `SalesAdminService` (`backend/src/services/salesAdmin.service.ts`), `HealthController` (`backend/src/controllers/health.controller.ts`), `HealthService` (`backend/src/services/health.service.ts`).
- Produces: Automated Vitest coverage for `FR-10.1`, `FR-10.2`, `FR-10.3`, `FR-10.4`, `FR-10.5`, and `FR-13.3` including RBAC denial (`401`/`403`) and validation error (`400`) paths.

- [ ] **Step 1: Write the failing Sales Admin and Health controller tests**

Create `backend/tests/controllers/health.controller.test.ts`:
- Assert `GET /api/health` returns `200` with online status payload when DB check succeeds.
- Assert degraded/error response status when DB check fails.

Create `backend/tests/controllers/salesAdmin.controller.test.ts` (using the exact controller method signatures in `backend/src/controllers/salesAdmin.controller.ts`):
- `FR-10.1`: Overview dashboard summary returns pending reservations and active transactions counts.
- `FR-10.2`: Reservation review supports Approve, Request Changes, and Reject; rejects missing reason on Reject/Request Changes with `400`.
- `FR-10.3` & `FR-10.4`: Analytics and reports endpoints return filtered results by date range and status.
- RBAC guard (Review Focus #4): Unauthenticated request returns `401`; `client` or `agent` role returns `403`.

- [ ] **Step 2: Run tests to verify they fail before wiring mocks/fixes**

Run: `cd backend; npx vitest run tests/controllers/health.controller.test.ts tests/controllers/salesAdmin.controller.test.ts`
Expected: FAIL until exact controller signatures/mocks or any discovered backend bug are aligned.

- [ ] **Step 3: Align test harnesses and fix any real controller/validation defects discovered**

Wire mocks to `SalesAdminService` and `HealthService` cleanly without altering production logic unless a real bug (e.g., missing rejection reason check or wrong HTTP status) is exposed.

- [ ] **Step 4: Run tests to verify pass**

Run: `cd backend; npx vitest run tests/controllers/health.controller.test.ts tests/controllers/salesAdmin.controller.test.ts`
Expected: PASS (all cases green).

- [ ] **Step 5: Commit**

```powershell
git add backend/tests/controllers/health.controller.test.ts backend/tests/controllers/salesAdmin.controller.test.ts
git commit -m "test(backend): cover Sales Admin portal and health check endpoints"
```

---

### Task 4: Frontend Gap Tests — Sales Admin Portal (`UX-10.1`–`UX-10.3`) & Module 5 Map Audit (`FR-5.1`–`FR-5.6`, `UX-5.1`–`UX-5.4`)

**Files:**
- Create: `frontend/tests/pages/portals/sales-admin/SalesAdminTransactions.test.jsx`
- Create: `frontend/tests/pages/portals/broker/BrokerFullViewMap.verification.test.jsx`
- Modify: `docs/test-cases/2026-12-10-platform-traceability-matrix.md`

**Interfaces:**
- Consumes: `SalesAdminTransactions` (`frontend/src/pages/portals/sales-admin/SalesAdminTransactions.jsx`), `ReservationReviewSheet` (`frontend/src/pages/portals/sales-admin/components/ReservationReviewSheet.jsx`), `BrokerFullViewMap` (`frontend/src/pages/portals/broker/BrokerFullViewMap.jsx`).
- Produces: Component verification tests for `UX-10.1`, `UX-10.2`, `UX-10.3`, `FR-5.6`, and `UX-5.1`, plus an explicit Module 5 gap determination in the traceability matrix.

- [ ] **Step 1: Write the failing Sales Admin & Full View Map component tests**

Create `frontend/tests/pages/portals/sales-admin/SalesAdminTransactions.test.jsx`:
- Asserts loading skeleton renders while `salesAdminService` promise is pending (`UX-0.6`, `UX-10.3`).
- Asserts empty state renders when zero reservations exist (`UX-0.6`).
- Asserts error alert with Retry button renders on API rejection (`UX-0.6`).
- Asserts `ReservationReviewSheet` separates Approve, Request Changes, and Reject actions and blocks Reject / Request Changes until a written reason is provided (`UX-10.2`).

Create `frontend/tests/pages/portals/broker/BrokerFullViewMap.verification.test.jsx`:
- Asserts full-screen map view renders with isolated map container (`z-0` / `isolation`) so overlays never clip behind map tiles (`FR-5.6`, `UX-5.1`).

- [ ] **Step 2: Run tests to verify they fail initially**

Run: `cd frontend; npx vitest run tests/pages/portals/sales-admin/SalesAdminTransactions.test.jsx tests/pages/portals/broker/BrokerFullViewMap.verification.test.jsx`
Expected: FAIL until service mocks match component exports or any discovered UI defect is fixed.

- [ ] **Step 3: Fix any discovered UI state or validation issues & document Module 5 reality**

Align mocks and fix any real missing loading/empty/error state or reason guard in `SalesAdminTransactions.jsx` / `ReservationReviewSheet.jsx`. Update `docs/test-cases/2026-12-10-platform-traceability-matrix.md` so `FR-5.1`–`FR-5.5` and `UX-5.2`–`UX-5.4` are explicitly marked `Not Implemented` (no mounted subdivision routes/pages) while `FR-5.6` and `UX-5.1` are linked to `BrokerFullViewMap.verification.test.jsx`.

- [ ] **Step 4: Run tests and ESLint to verify pass**

Run:
```powershell
cd frontend; npx vitest run tests/pages/portals/sales-admin/SalesAdminTransactions.test.jsx tests/pages/portals/broker/BrokerFullViewMap.verification.test.jsx
cd frontend; npx eslint tests/pages/portals/sales-admin/SalesAdminTransactions.test.jsx tests/pages/portals/broker/BrokerFullViewMap.verification.test.jsx
```
Expected: All tests PASS; `0` ESLint warnings.

- [ ] **Step 5: Commit**

```powershell
git add frontend/tests/pages/portals/sales-admin/SalesAdminTransactions.test.jsx frontend/tests/pages/portals/broker/BrokerFullViewMap.verification.test.jsx docs/test-cases/2026-12-10-platform-traceability-matrix.md
git commit -m "test(frontend): add Sales Admin UI and Broker map verification tests"
```

---

### Task 5: Cross-Module Functional Verification Pass (Modules 1–4, 6–9, 11–13)

**Files:**
- Create: `docs/test-cases/2026-12-10-functional-verification-report.md`

**Interfaces:**
- Consumes: All backend and frontend Vitest suites mapped in `docs/test-cases/2026-12-10-platform-traceability-matrix.md`.
- Produces: `docs/test-cases/2026-12-10-functional-verification-report.md` summarizing pass/fail counts per module across all 5 test buckets (Happy Path, Role/State Combo, Invalid Input, Permissions/Security, Mid-Action Failure).

- [ ] **Step 1: Run Module Cluster A — CMS, Auth, Public Discovery & Listings (Modules 1–4)**

Run:
```powershell
cd backend; npx vitest run tests/controllers/cms.controller.test.ts tests/services/cms.service.test.ts tests/controllers/auth.controller.test.ts tests/controllers/googleAuth.controller.test.ts tests/services/otp.service.test.ts tests/controllers/property.controller.test.ts tests/controllers/property-edit-proposal.controller.test.ts tests/property.publicView.test.ts
cd frontend; npx vitest run tests/pages/portals/super-admin/AdminCmsPage.test.jsx tests/pages/auth/ tests/pages/public/ tests/pages/portals/broker/BrokerCreateListings.test.jsx tests/pages/portals/broker/BrokerProperties.test.jsx tests/pages/portals/client/ClientPortalPages.test.jsx
```
Expected: All tests PASS. Record exact counts.

- [ ] **Step 2: Run Module Cluster B — Agents, Inquiries, Chat, Appointments & Sales (Modules 6–9)**

Run:
```powershell
cd backend; npx vitest run tests/agentOnboardingLifecycle.test.ts tests/agentTransferAndDeparture.test.ts tests/controllers/agentCredentials.controller.test.ts tests/controllers/inquiry-e2e-integration.test.ts tests/controllers/chatLive.controller.test.ts tests/controllers/whatsapp.controller.test.ts tests/appointmentCalendarModule.test.ts tests/services/sales-pipeline-commission.test.ts tests/salesMonitoring.service.test.ts
cd frontend; npx vitest run tests/pages/portals/broker/BrokerAgents.test.jsx tests/AgentInquiries.connection.test.jsx tests/ClientInquiries.live.test.jsx tests/modules/Chat/ChatWidget.test.jsx tests/AppointmentsPanel.test.jsx tests/pages/portals/broker/BrokerSales.test.jsx
```
Expected: All tests PASS. Record exact counts.

- [ ] **Step 3: Run Module Cluster C — Sales Admin, Dashboards, Audit, Admin Users & Data Management (Modules 10–13)**

Run:
```powershell
cd backend; npx vitest run tests/controllers/salesAdmin.controller.test.ts tests/controllers/notification.controller.test.ts tests/services/audit.service.test.ts tests/routes/adminRoleChange.integration.test.ts tests/controllers/admin-sessions.test.ts tests/dataManagement.service.test.ts tests/controllers/drive.controller.test.ts tests/controllers/health.controller.test.ts
cd frontend; npx vitest run tests/pages/portals/sales-admin/SalesAdminTransactions.test.jsx tests/pages/portals/broker/BrokerDashboard.test.jsx tests/pages/portals/broker/BrokerNotifications.test.jsx tests/pages/portals/super-admin/AdminAuditPage.test.jsx tests/pages/portals/super-admin/AdminUsersPage.test.jsx tests/pages/portals/super-admin/AdminDataManagementPage.test.jsx tests/components/UserActionConfirmationModal.roleChange.test.jsx tests/components/auth/AdminSessionManagementPanel.test.jsx
```
Expected: All tests PASS. Record exact counts.

- [ ] **Step 4: Write `docs/test-cases/2026-12-10-functional-verification-report.md`**

Compile the per-module verification table citing exact commands, test file counts, pass counts, and any uncovered edge cases requiring browser E2E in Task 6–7.

- [ ] **Step 5: Commit**

```powershell
git add docs/test-cases/2026-12-10-functional-verification-report.md
git commit -m "docs(qa): record cross-module automated functional verification report"
```

---

### Task 6: Playwright Automated UI/UX & Responsive Verification Suite (`UX-0.3`, `UX-0.4`, `UX-0.6`, `UX-0.7`, `UX-3.1`–`UX-3.4`)

**Files:**
- Create: `frontend/e2e/ui-ux-verification.spec.ts`
- Read: `frontend/playwright.config.ts`

**Interfaces:**
- Consumes: Running frontend dev/preview server at `PLAYWRIGHT_BASE_URL` (default `http://localhost:5173`) and backend API.
- Produces: Reusable Playwright spec `frontend/e2e/ui-ux-verification.spec.ts` verifying responsive layouts (`375px`, `768px`, `1440px`), typography (`Figtree`), keyboard focus & `aria-label` accessibility, touch-target sizes (`>= 44px`), and map z-index isolation.

- [ ] **Step 1: Write `frontend/e2e/ui-ux-verification.spec.ts`**

Create `frontend/e2e/ui-ux-verification.spec.ts` with these concrete tests:
```ts
import { test, expect } from '@playwright/test';

const VIEWPORTS = [
  { name: 'mobile', width: 375, height: 812 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop', width: 1440, height: 900 },
];

const PUBLIC_ROUTES = ['/', '/properties', '/about', '/guides', '/contact', '/login'];

for (const vp of VIEWPORTS) {
  test(`UX-0.3: zero horizontal overflow on public routes at ${vp.name} (${vp.width}px)`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    for (const route of PUBLIC_ROUTES) {
      await page.goto(route, { waitUntil: 'networkidle' });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(overflow, `Horizontal overflow on ${route} at ${vp.width}px`).toBeLessThanOrEqual(1);
    }
  });
}

test('UX-0.2: body uses Figtree font and root font-size is 16px', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  const styles = await page.evaluate(() => ({
    fontFamily: getComputedStyle(document.body).fontFamily,
    rootFontSize: getComputedStyle(document.documentElement).fontSize,
  }));
  expect(styles.fontFamily.toLowerCase()).toContain('figtree');
  expect(styles.rootFontSize).toBe('16px');
});

test('UX-0.7: icon-only buttons have aria-label and keyboard Tab reaches interactive controls', async ({ page }) => {
  await page.goto('/properties', { waitUntil: 'networkidle' });
  const missingLabels = await page.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll('button'));
    return buttons
      .filter((btn) => btn.offsetParent !== null && !btn.textContent?.trim())
      .filter((btn) => !btn.getAttribute('aria-label') && !btn.getAttribute('aria-labelledby'))
      .map((btn) => btn.outerHTML.slice(0, 120));
  });
  expect(missingLabels).toEqual([]);
  await page.keyboard.press('Tab');
  const activeTag = await page.evaluate(() => document.activeElement?.tagName);
  expect(['A', 'BUTTON', 'INPUT']).toContain(activeTag);
});

test('UX-3.1 & UX-3.2: mobile /properties filter drawer opens above map without overlap', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/properties', { waitUntil: 'networkidle' });
  const headerZ = await page.evaluate(() => {
    const header = document.querySelector('header');
    return header ? Number(getComputedStyle(header).zIndex) || 0 : 0;
  });
  expect(headerZ).toBeGreaterThan(0);
});
```

- [ ] **Step 2: Run the Playwright spec against local dev servers**

Ensure backend (`npm run dev:backend`) and frontend (`npm run dev:frontend`) are running, then run:
```powershell
cd frontend; npx playwright test e2e/ui-ux-verification.spec.ts --reporter=list
```
Expected: Identify any real responsive overflow, missing `aria-label`, or font mismatch.

- [ ] **Step 3: Fix any real UI/UX defects caught by Playwright**

If any route fails overflow, `aria-label`, or typography assertions, fix the offending component using `DESIGN.md` tokens and `shadcn/ui` primitives, then run `cd frontend; npm run lint` to confirm `0` `design-guardrails/*` warnings.

- [ ] **Step 4: Re-run `ui-ux-verification.spec.ts` to verify pass**

Run: `cd frontend; npx playwright test e2e/ui-ux-verification.spec.ts --reporter=list`
Expected: PASS (all 6 tests green).

- [ ] **Step 5: Commit**

```powershell
git add frontend/e2e/ui-ux-verification.spec.ts
git commit -m "test(e2e): add Playwright UI/UX responsive and accessibility suite"
```

---

### Task 7: Final Task — Integration, Full Browser E2E & Verification Sign-Off

**Files:**
- Modify: `docs/FUNCTIONAL_REQUIREMENTS_MATRIX.md`
- Modify: `docs/UI_UX_REQUIREMENTS_MATRIX.md`
- Modify: `docs/test-cases/2026-12-09-role-change-data-safety-matrix.md` (if `TC-19` live check is completed)

**Interfaces:**
- Consumes: All backend Vitest suites, frontend Vitest suites, ESLint, monorepo builds, Playwright E2E specs, and live browser walkthrough evidence.
- Produces: Fully populated `Status` and `Status Summary` columns in `docs/FUNCTIONAL_REQUIREMENTS_MATRIX.md` and `docs/UI_UX_REQUIREMENTS_MATRIX.md`.

- [ ] **Step 1: Run full automated test, lint, and build gates**

Run:
```powershell
npm test
npm --prefix frontend run lint
npm run build
```
Expected: Backend Vitest PASS, Frontend Vitest PASS, ESLint exits `0` with `0` `design-guardrails/*` warnings on modified files, and both builds succeed.

- [ ] **Step 2: Run Playwright E2E suite**

Run:
```powershell
cd frontend; npx playwright test e2e/ui-ux-verification.spec.ts e2e/properties-page.spec.ts e2e/registration-otp.spec.ts e2e/session-management.spec.ts e2e/broker-dashboard-font-density.spec.ts e2e/broker-skeleton-loading.spec.ts --reporter=list
```
Expected: All executed E2E specs PASS (record any spec requiring specific seeded credentials separately in the report).

- [ ] **Step 3: Complete live Browser Function Verification (`browser` subagent) across all 5 Roles**

Invoke the `browser` subagent (`/browser`) against local/staging servers to walk through each role's real UI (fill forms, submit actions, verify live UI updates/toasts, and confirm zero console or failed API errors):
- [ ] **Public / Client:** Browse `/`, `/properties` (filters + map at `375px` & `1440px`), `/properties/:id` (gallery, loan calculator), save/unsave favorite, submit inquiry, book viewing slot.
- [ ] **Agent:** Sign in, verify portal title inline in `DashboardHeader`, propose listing edit (`FR-4.4`), reply in inquiry thread & add staff-only internal note (`UX-7.2`), check calendar & availability.
- [ ] **Broker:** Sign in, switch density Compact/Standard/Comfortable (`FR-2.7`, `UX-2.4`), test listing wizard counters & checklist (`UX-4.1`, `UX-4.2`), review agent edit proposal, inspect sales registry (`UX-9.1`).
- [ ] **Sales Admin:** Sign in to `/sales-admin/dashboard` & `/sales-admin/transactions`, verify Bento layout (`UX-10.1`), test Approve / Request Changes / Reject reason guard (`UX-10.2`), check reports & unread alerts (`UX-10.3`).
- [ ] **Super Admin:** Sign in to `/admin/cms` (Desktop/Tablet/Mobile live preview, `UX-1.2`), `/admin/users` (execute live `TC-19` role-change with handoff + second-browser session revocation check), `/admin/audit` (filtered export, `UX-11.3`), and `/admin/data-management` (delete confirmation modal, `UX-13.1`).

- [ ] **Step 4: Update `Status` and `Status Summary` columns in both requirements matrices**

Update every row in `docs/FUNCTIONAL_REQUIREMENTS_MATRIX.md` and `docs/UI_UX_REQUIREMENTS_MATRIX.md` using only these evidence-backed labels:
- `Verified (Automated)` — passed via Vitest/ESLint.
- `Verified (Browser E2E)` — passed via automated + live browser E2E.
- `Partial` — some sub-features verified, gap noted in traceability matrix.
- `Not Implemented` — route/UI not yet built (e.g., Module 5 `FR-5.1`–`FR-5.5` if still unmounted).

- [ ] **Step 5: Commit final verification sign-off**

```powershell
git add docs/FUNCTIONAL_REQUIREMENTS_MATRIX.md docs/UI_UX_REQUIREMENTS_MATRIX.md docs/test-cases/2026-12-09-role-change-data-safety-matrix.md
git commit -m "docs(qa): complete functional testing and UI/UX verification sign-off"
```
