---
module: 04-sales-and-reports
date: 2026-12-02
status: DRAFT
title: Broker Sales Monitoring Module — Scope & Design Specification
---

# Broker Sales Monitoring Module — Design Specification

## 1. Purpose & Business Goal

Upgrade the existing Broker Sales page (`/broker/sales`) from a passive transaction list into an actionable **Sales Monitoring & Decision-Support Hub**.

The goal is to give the broker clear, live operational signals so they can make timely administrative decisions using data the platform already collects:
1. **Hiring / Inviting More Agents** — Detect when buyer demand or listing load exceeds current agent capacity.
2. **Running Sales Campaigns / Promotions** — Identify slow-moving locations, property types, or aged listings that need marketing attention.
3. **Hosting Sales Events / Open Houses** — Highlight high-interest properties or locations with strong inquiry/viewing volume that have not yet converted to closed sales.
4. **Tracking Sales Goals & Brokerage Commission** — Measure closed sales and net brokerage commission against editable monthly, quarterly, or yearly targets.

---

## 2. Scope Boundaries

### In Scope
- Upgrading `/broker/sales` into a **2-tab workspace**:
  - **Tab 1: Sales Monitoring** (default) — Executive KPIs, automatic Decision Signals with direct shortcuts, Location/Property-Type Demand breakdown, Sales Funnel, Team Capacity snapshot, date range filter, target editor, and CSV/Print export.
  - **Tab 2: Sales Registry** — Preserves the existing sales conveyance table, filters, and audit dialog (`COMPLETED` / `CANCELLED` status updates).
- Adding a dedicated backend monitoring aggregation service and endpoint (`GET /api/sales/monitoring`).
- Adding persistent brokerage sales targets (`sales_targets` table + `PUT /api/sales/targets` endpoint).
- Adding client-side CSV export and print-ready executive report view.

### Out of Scope
- Built-in marketing campaign builders, email/SMS campaign blasters, or event registration forms (signals link to existing pages like `/broker/agents` and `/broker/properties`).
- Individual agent HR scorecards, disciplinary tracking, or micromanagement tools (only team-level workload metrics are shown to inform hiring decisions).
- Payment gateway processing, invoicing, or accounting ledgers (remains supervisory real estate monitoring per existing compliance notice).

---

## 3. Metrics & Decision Signal Rules

All metrics are computed dynamically for the selected period (`month`, `quarter`, `year`, or `all`).

### 3.1 Executive KPIs
| KPI | Formula / Source | Display Notes |
|---|---|---|
| **Closed Sales vs. Target** | Sum of `property_value` where `status = 'COMPLETED'` in period vs. saved `sales_targets.target_amount` | Shows PHP value, progress bar, and `%` achieved. If no target is set, prompts broker to set one. |
| **Brokerage Net Commission** | Sum of `(gross_commission - agent_net_commission)` across completed sales (earned) and active non-cancelled pending sales (projected) | Clearly separates **Earned** vs. **Projected** commission. |
| **Active Pipeline** | Count and sum of `property_value` for deals where `status = 'PENDING'` (stages `IN_NEGOTIATION`, `UNDER_CONTRACT`, `CONVEYANCE`) | Shows deal count and total PHP value. |
| **Lead-to-Sale Conversion** | `(closedDealsInPeriod / totalInquiriesInPeriod) * 100` | Safely displays `0%` when inquiries = 0. Paired with average first human response time (minutes). |

### 3.2 Sales Funnel
1. **Inquiries** — Total buyer inquiries created in the period.
2. **Scheduled / Completed Tours** — Viewing appointments in the period (`CONFIRMED`, `COMPLETED`, `REQUESTED`).
3. **Pending Deals** — Sales currently in `PENDING` status in the period.
4. **Closed Sales** — Sales with `status = 'COMPLETED'` in the period.

### 3.3 Decision Signal Rules
Each rule evaluates live cross-domain data and returns structured signal objects (`severity: 'warning' | 'info'`, `category`, `title`, `reason`, `metrics`, `actionLabel`, `actionPath`):

1. **Hiring / Agent Capacity Signal (`hiring`)**
   - **Triggers when ANY of the following is true:**
     - `unassignedInquiries + overdueInquiries >= 4` OR `(unassignedInquiries + overdueInquiries) / activeInquiries > 0.20` (when `activeInquiries > 0`)
     - `avgFirstHumanResponseMinutes > 60`
     - `activeAgents > 0` AND `(activeInquiries + availableListings) / activeAgents > 8`
   - **Action shortcut:** `Invite Agent` → `/broker/agents`

2. **Sales Campaign / Promotion Signal (`campaign`)**
   - **Triggers when ANY of the following is true:**
     - One or more `available` properties have been listed for `>= 45` days with `< 2` inquiries.
     - A location or property type has `>= 3` available listings and `< 2` total inquiries in the selected period.
   - **Action shortcut:** `View Slow Listings` → `/broker/properties`

3. **Sales Event / Open House Signal (`event`)**
   - **Triggers when:**
     - A location or property has `>= 5` inquiries OR `>= 3` scheduled/completed tours in the selected period, AND `0` completed sales in that same location/property during the period.
   - **Action shortcut:** `View Hot Properties` → `/broker/properties`

4. **Healthy State**
   - When none of the 3 signals trigger, display a single calm confirmation state: *"All Clear — No Urgent Bottlenecks"*.

### 3.4 Location & Property-Type Demand Classification
Each location (and property type) row aggregates `availableListings`, `inquiries`, `tours`, `closedSales`, and `closedVolume`, and receives one status tag:
- **Hot (Event):** Matches Sales Event rule (`inquiries >= 5` or `tours >= 3`, and `closedSales === 0`).
- **Slow (Campaign):** Matches Campaign rule (`availableListings >= 3` and `inquiries < 2`, or has aged slow listings).
- **Balanced:** Default when neither extreme applies.

---

## 4. UI Architecture & User Experience

Follows `DESIGN.md` and `AGENTS.md` (Teal `#0F766E`, Coral `#FF6B6B`, `shadcn/ui` primitives, title inline in `DashboardHeader` with no subtitle below it, `PageContainer` / `SectionStack` / `BentoGrid`).

### 4.1 Route & Tab Structure
- Route: `/broker/sales` (unchanged; no extra sidebar item).
- Top-level `Tabs` switching between:
  - `monitoring` — **Sales Monitoring** (default active tab)
  - `registry` — **Sales Registry** (existing conveyance table + audit dialog)

### 4.2 Controls (Monitoring Tab Toolbar)
- **Period Filter:** Segmented selector or dropdown (`This Month`, `This Quarter`, `This Year`, `All Time`).
- **Set Target:** Opens `SalesTargetDialog` to save a PHP goal for the current `MONTHLY`, `QUARTERLY`, or `YEARLY` period.
- **Export Menu:**
  - `Export CSV` — Downloads `sales-monitoring-<period>-<YYYY-MM-DD>.csv` containing KPIs, active decision signals, and location demand rows.
  - `Print / Save PDF` — Triggers a clean `@media print` executive report view (hides navigation chrome and action buttons).
- **Refresh:** Re-fetches live monitoring data.

### 4.3 Frontend Component Breakdown
Under `frontend/src/pages/portals/broker/components/sales/`:
- `SalesMonitoringView.jsx` — Orchestrates period filter, toolbar actions, KPI strip, and responsive layout.
- `DecisionSignalsPanel.jsx` — Renders active Hiring, Campaign, and Event signal cards with shortcut navigation, or the All Clear state.
- `LocationDemandTable.jsx` — Displays Location & Property-Type demand breakdown with `Hot (Event)` / `Slow (Campaign)` / `Balanced` badges, plus the Sales Funnel & Team Capacity side card.
- `SalesTargetDialog.jsx` — Modal form to create/update the period sales target with numeric validation.
- `SalesRegistryTab.jsx` — Houses the existing conveyance registry table, filters, status breakdown card, and audit modal extracted cleanly from `BrokerSales.jsx`.
- `salesExportUtils.js` — Pure helper functions for CSV generation/escaping and download triggering.

---

## 5. Data Model & Backend Architecture

### 5.1 Database Migration (`sales_targets`)
New Supabase migration creating `public.sales_targets`:
- `id` (`uuid`, primary key, default `gen_random_uuid()`)
- `period_type` (`text`, check constraint: `'MONTHLY' | 'QUARTERLY' | 'YEARLY'`, not null)
- `period_key` (`text`, not null — e.g., `'2026-12'`, `'2026-Q4'`, `'2026'`)
- `target_amount` (`numeric(15,2)`, check `target_amount > 0`, not null)
- `updated_by` (`uuid`, references `auth.users(id)`, nullable)
- `updated_at` (`timestamptz`, default `now()`, not null)
- Unique index on `(period_type, period_key)` for idempotent upserts.
- RLS enabled: `SELECT`, `INSERT`, `UPDATE` restricted to authenticated users whose profile role is `'broker'` or `'admin'`.

### 5.2 Backend Endpoints & Service
1. **`backend/src/services/salesMonitoring.service.ts`**
   - Fetches data in parallel from `SaleService`, `PropertyService`, `InquiryService`, `AppointmentService`, `AgentService`, and `sales_targets` (with graceful in-memory fallback when Supabase is unavailable).
   - Filters records to the requested period window (`month`, `quarter`, `year`, `all`).
   - Exports pure calculation helpers (`computeMonitoringSummary`, `evaluateDecisionSignals`, `buildLocationDemand`) so business rules can be unit-tested without database dependencies.
2. **`GET /api/sales/monitoring`**
   - Query params: `period` (`month` | `quarter` | `year` | `all`, default `quarter`).
   - Auth: Required; role must be `broker` or `admin`.
   - Returns: `{ period, periodKey, kpis, target, funnel, teamCapacity, locationDemand, propertyTypeDemand, signals, generatedAt }`.
3. **`PUT /api/sales/targets`**
   - Body (Zod-validated): `{ periodType: 'MONTHLY' | 'QUARTERLY' | 'YEARLY', periodKey: string, targetAmount: number (> 0) }`.
   - Auth: Required; role must be `broker` or `admin`.
   - Upserts target record and writes an audit event via `AuditService.recordEvent`.

### 5.3 Frontend Service Extensions
Add two methods to `frontend/src/services/saleService.js`:
- `getBrokerMonitoring(period = 'quarter')` → `GET /api/sales/monitoring`
- `saveSalesTarget({ periodType, periodKey, targetAmount })` → `PUT /api/sales/targets`

---

## 6. Error Handling & Edge Cases

- **Zero-data periods:** Conversion rates, averages, and percentages guard against division by zero and return `0` (never `NaN` or `Infinity`).
- **Missing target:** `target` returns `null`; UI displays an inline prompt to set a goal instead of `0%`.
- **API failure:** Displays a non-blocking error banner with a **Retry** button rather than silently showing misleading fallback numbers.
- **CSV safety:** Escapes commas, quotes, and leading formula characters (`=`, `+`, `-`, `@`) to prevent spreadsheet injection.

---

## 7. Verification & Testing Plan

1. **Backend Unit Tests:**
   - Decision signal rule tests (Hiring, Campaign, Sales Event trigger thresholds, boundary values, and healthy/all-clear state).
   - Funnel, brokerage net commission, and zero-data edge-case calculations.
   - Zod validation tests for `PUT /api/sales/targets` (rejects `<= 0` or invalid `periodType`).
2. **Frontend Unit Tests:**
   - CSV export helper tests (valid structure, proper escaping, empty data handling).
3. **Quality & Browser Verification:**
   - Run `npm run lint` in `frontend/` and resolve all `design-guardrails/*` warnings.
   - Run `npm run build` in `frontend/` and `backend/`.
   - Verify `/broker/sales` in the browser across both tabs, period switching, setting a target, and CSV/Print export.
