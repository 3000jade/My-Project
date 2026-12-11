 # Agent Dashboard — Short Design Spec

**Date:** 2026-12-10  
**Route:** `/agent/dashboard`  
**File:** `frontend/src/pages/portals/agent/AgentDashboard.jsx`  
**Size:** Small change (single frontend portal page, zero backend changes)

## Intent & Why
Replace the current placeholder ("Under Development") screen at `/agent/dashboard` with a minimalist, action-first daily workspace so licensed agents immediately see what needs their attention when they log in—unread client inquiries, broker-assigned listings waiting for confirmation, and upcoming site tours—without visual clutter or duplicate controls.

## Goals, Non-Goals & Anti-Goals
- **Goals:**
  - Show 4 daily-workload summary cards across the top: **New Inquiries**, **Pending Assignments**, **Upcoming Tours**, and **Active Listings**.
  - Show a clean 2-card `BentoGrid` workspace below:
    - **Left (`BentoMain`, 8 cols) — Needs Attention:** Up to 5 items total, with pending property assignments pinned first, followed by unread/active client inquiries sorted newest first.
    - **Right (`BentoRail`, 4 cols) — Upcoming Tours:** Up to 5 upcoming site tours (`REQUESTED`, `PENDING_APPROVAL`, or `CONFIRMED`) sorted by soonest date/time.
  - Every card and row jumps directly to its dedicated agent page (`/agent/inquiries`, `/agent/inquiries/:id`, `/agent/properties`, `/agent/appointments`).
  - Cover all 4 UI states cleanly: Loading (`Skeleton`), Empty ("All caught up" `EmptyState`), Error (`Alert` with `Retry`), and Success.
- **Non-Goals:**
  - No inline Confirm/Decline or Accept/Decline forms/modals on the dashboard.
  - No sales volume or commission KPIs on the top row.
  - No fake/hardcoded "Recent Activity" feed (the backend currently returns mock `defaultActivities`, which we intentionally omit).
- **Anti-Goals:**
  - Do not duplicate inquiry chat or appointment scheduling logic already built on `/agent/inquiries` and `/agent/appointments`.
  - Do not add arbitrary styles, unapproved hex colors, or page subtitles outside `DESIGN.md` and `AGENTS.md`.

## Constraints
- **Design System (`DESIGN.md`):** Soft Minimalist SaaS & Architectural Real Estate Ledger tokens (`bg-background`, `bg-surface`, `border-outline`, `text-on-surface`, `text-on-surface-variant`, `bg-primary` `#0F766E`, `bg-accent` `#F68E61`). Tabular numerals (`tabular-nums`) on counts and dates.
- **Header & Layout (`AGENTS.md`):** Inline header title (`Dashboard`) via `useDashboardHeaderTitle('Dashboard')` with no subtitle; reuse `PageContainer`, `SectionStack`, `BentoGrid`, `BentoMain`, `BentoRail`, `KpiCard`, `Card`, `Badge`, `Button`, `Alert`, `EmptyState`, `StatusBadge`, and `Skeleton` primitives.
- **Button Protection:** Explicit `type="button"` on non-submit buttons, spinner + disabled state while refreshing, `44px` touch targets where applicable, `focus-visible:ring-2 focus-visible:ring-primary/20`.
- **Lint & Build Gates:** Must pass `npm run lint` (zero `design-guardrails/*` warnings) and `npm run build` in `frontend/`.

## Approaches Considered
1. **Picked — Single-Endpoint Frontend-Only (`dashboardService.getDashboardSummary`):**
   - Calls existing `GET /api/dashboard/summary?role=agent&agentId=...` once per load/refresh and derives the 4 KPI counts, Needs Attention queue, and Upcoming Tours list on the client.
   - *Trade-off:* Zero backend changes and a single network request. Capped at 100 properties per agent by the existing backend query (sufficient for individual agents; documented as a shortcut if an agent ever exceeds 100 listings).
2. **Rejected — 3 Parallel Frontend Service Calls:**
   - Calling `propertyService`, `inquiryService`, and `appointmentService` separately in `Promise.all`.
   - *Why rejected:* Triples network requests on every dashboard load and duplicates aggregation already done by `dashboard.service.ts`.

## Decisions Agreed
- **Focus:** Action-first daily workspace.
- **Interaction:** Click-through navigation to dedicated pages (no inline action modals).
- **Top 4 KPIs:** New Inquiries, Pending Assignments, Upcoming Tours, Active Listings.
- **Main Area:** Ultra-minimalist 2-card layout (`Needs Attention` on left, `Upcoming Tours` on right).

## Left to the Builder
- Exact date/time formatting helpers (Asia/Manila timezone, relative timestamps for inquiries, calendar date + time for tours).
- Exact mapping of backend status strings (`NEW`, `REOPENED`, `PENDING_CONFIRMATION`, `PENDING_APPROVAL`, `REQUESTED`, `CONFIRMED`) to existing `Badge` / `StatusBadge` variants.
- Responsive stacking behavior on mobile/tablet and unit/integration test coverage.
