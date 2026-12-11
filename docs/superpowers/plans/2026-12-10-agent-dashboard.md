# Agent Dashboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task inline. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the placeholder `/agent/dashboard` screen with a minimalist, action-first daily workspace showing 4 workload KPIs, a Needs Attention queue (pending assignments pinned above unread/active inquiries), and Upcoming Tours.

**Architecture:** Frontend-only implementation inside `frontend/src/pages/portals/agent/AgentDashboard.jsx` consuming the existing `dashboardService.getDashboardSummary({ role: 'agent', agentId })` endpoint and reusing `LayoutPrimitives` (`PageContainer`, `SectionStack`, `BentoGrid`, `BentoMain`, `BentoRail`), `KpiCard`, `Card`, `Badge`, `Button`, `Alert`, `EmptyState`, `StatusBadge`, and `MetricCardsSkeleton` / `Skeleton`.

**Tech Stack:** React 19, React Router v7, Tailwind CSS v4, `shadcn/ui`, `lucide-react`, Vitest + Testing Library.

**Spec:** [`docs/superpowers/specs/2026-12-10-agent-dashboard-design.md`](../specs/2026-12-10-agent-dashboard-design.md) · **Requirements:** `FR-11.1`, `FR-4.3` (`docs/FUNCTIONAL_REQUIREMENTS_MATRIX.md`) · `UX-0.4`, `UX-0.5`, `UX-0.6`, `UX-11.1` (`docs/UI_UX_REQUIREMENTS_MATRIX.md`).

## Global Constraints
- Follow `DESIGN.md` semantic tokens strictly (`bg-surface`, `border-outline`, `text-on-surface`, `text-on-surface-variant`, `bg-primary`, `bg-accent`); zero arbitrary pixel utilities or off-token hexes.
- Reuse `shadcn/ui` primitives and shared helpers (`ACTION_LABELS` from `@/constants/uiLabels`, `LayoutPrimitives`, `KpiCard`, `EmptyState`, `StatusBadge`).
- Render page title inline via `useDashboardHeaderTitle('Dashboard')` with no subtitle (`AGENTS.md`).
- Button protection: `type="button"` on non-submit buttons, spinner + disabled during refresh, `focus-visible:ring-2 focus-visible:ring-primary/20`, max one primary CTA per view.
- Must pass `npm test`, `npm run lint` (zero `design-guardrails/*` warnings), and `npm run build` in `frontend/`.

## Review Focus
1. **API failure / rejected promise:** `dashboardService.getDashboardSummary` rejects or throws — show a clear `Alert` with a working `Retry` button (`ACTION_LABELS.retry`) instead of a blank screen or silent zeroes.
2. **Empty / all-caught-up agent:** Zero pending assignments, zero active inquiries, and zero upcoming tours — both `Needs Attention` and `Upcoming Tours` render calm `EmptyState` views with links to `/agent/properties` and `/agent/appointments`.
3. **Mixed pending assignments + inquiries ordering:** Pending confirmation properties (`assignment_status === 'PENDING_CONFIRMATION'` or `standard_status === 'Pending Confirmation'`) must always appear pinned above client inquiries, capped cleanly at 5 total rows.
4. **Appointment status variants & sorting:** Include `PENDING_APPROVAL`, `REQUESTED`, and `CONFIRMED` tours sorted by soonest date/time first, while excluding `CANCELLED`, `REJECTED`, and `COMPLETED` tours.
5. **Missing or unauthenticated `user.id`:** Guard safely when `AuthContext` has no `user.id` yet without crashing or throwing uncaught errors.

## Failure Handling, Rollback & Failure Report
- **Stop-at-gate rule:** Never start the next task while any test, lint, or build command is failing.
- **Root-cause first:** Diagnose the actual error before editing; never silence assertions or disable lint rules.
- **Clean rollback:** If blocked beyond recovery, revert only the touched files cleanly and report status using the Failure Report template below.

```markdown
### Failure Report
- **Task & Step:**
- **Command Run:**
- **Observed Error:**
- **Root Cause:**
- **Rollback Status:**
- **Options to Proceed:**
```

---

### Task 1: Agent Dashboard Unit & State Tests (TDD)

**Files:**
- Create: `frontend/tests/pages/portals/agent/AgentDashboard.test.jsx`

**Interfaces:**
- Consumes: `AgentDashboard` default export from `@/pages/portals/agent/AgentDashboard`, `dashboardService.getDashboardSummary` from `@/services/dashboardService`, `AuthContext` from `@/context/AuthContext`.
- Produces: Automated test suite covering all 4 UI states (Loading, Empty, Error + Retry, Success) and all 5 Review Focus edge cases.

- [ ] **Step 1: Write failing tests in `frontend/tests/pages/portals/agent/AgentDashboard.test.jsx`**
- [ ] **Step 2: Run `npx vitest run tests/pages/portals/agent/AgentDashboard.test.jsx` in `frontend/` and verify it fails against the current placeholder page**

---

### Task 2: Implement Minimalist Action-First Agent Dashboard

**Files:**
- Modify: `frontend/src/pages/portals/agent/AgentDashboard.jsx`

**Interfaces:**
- Consumes: `dashboardService.getDashboardSummary({ role: 'agent', agentId })`, `useDashboardHeaderTitle`, `PageContainer`, `SectionStack`, `BentoGrid`, `BentoMain`, `BentoRail`, `KpiCard`, `Card`, `Badge`, `Button`, `Alert`, `EmptyState`, `StatusBadge`, `MetricCardsSkeleton`, `Skeleton`, `ACTION_LABELS`.
- Produces: `AgentDashboard` page component rendering inline title, 4 workload KPI cards, `Needs Attention` queue (max 5 rows, pending assignments pinned above active inquiries), `Upcoming Tours` card (max 5 rows, soonest first), and all 4 UI states.

- [ ] **Step 1: Implement `AgentDashboard.jsx` following `DESIGN.md` and `craft-floor.md`**
- [ ] **Step 2: Run `npx vitest run tests/pages/portals/agent/AgentDashboard.test.jsx` in `frontend/` and verify all tests pass**

---

### Task 3: Integration, Static Gates, Browser Verification & Sign-Off

**Files:**
- Verify: `frontend/src/pages/portals/agent/AgentDashboard.jsx`
- Update (if needed): `docs/UI_UX_REQUIREMENTS_MATRIX.md`

- [ ] **Step 1: Run `npm run lint` in `frontend/` and confirm 0 errors / 0 `design-guardrails/*` warnings on `AgentDashboard.jsx`**
- [ ] **Step 2: Run `npx vitest run tests/pages/portals/agent/AgentDashboard.test.jsx` and `npm run build` in `frontend/`**
- [ ] **Step 3: Run Live Browser Function Verification on `/agent/dashboard` (verify desktop & mobile layout, click navigation, zero console/API errors) and update `graphify update .`**
