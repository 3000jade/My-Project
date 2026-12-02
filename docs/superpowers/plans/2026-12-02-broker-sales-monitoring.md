# Broker Sales Monitoring Module Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade `/broker/sales` into a 2-tab Broker Sales Hub (**Sales Monitoring** + **Sales Registry**) backed by a dedicated monitoring endpoint and saved sales targets so the broker can act on Hiring, Sales Campaign, Sales Event, and Revenue Goal signals.

**Architecture:** A new `sales_targets` Supabase table stores brokerage sales goals per period. A new `salesMonitoring.service.ts` aggregates live data from existing Sales, Properties, Inquiries, Appointments, and Agents services, computes executive KPIs, funnel counts, location/property-type demand, and evaluates the 3 administrative decision signal rules (`hiring`, `campaign`, `event`). The frontend splits `/broker/sales` into modular components under `frontend/src/pages/portals/broker/components/sales/`, keeping the existing Sales Registry intact in Tab 2 while delivering interactive period filters, target editing, and CSV/Print reporting in Tab 1.

**Tech Stack:** Express 5 + TypeScript + Zod 4 + Supabase Postgres + Vitest (backend); React 19 + Vite + Tailwind CSS v4 + shadcn/ui + lucide-react + Vitest (frontend).

**Spec:** `docs/superpowers/specs/2026-12-02-broker-sales-monitoring-design.md`

## Global Constraints

- Follow `DESIGN.md` and `AGENTS.md`: Teal `#0F766E`, Coral `#FF6B6B`, reuse `shadcn/ui` primitives in `frontend/src/components/ui/`, render portal page title inline inside `DashboardHeader` with NO subtitle under the page title.
- Run `npm run lint` in `frontend/` and resolve all `design-guardrails/*` warnings on created/edited files.
- Keep `GET /api/sales/monitoring` and `PUT /api/sales/targets` restricted to `broker` and `admin` roles only.
- Place static routes (`/monitoring`, `/targets`) **before** `/:id` in `backend/src/routes/sale.routes.ts` so Express does not match them as sale IDs.
- Guard all divisions (conversion rate, averages, target progress) against zero denominators so `NaN` / `Infinity` never appear.
- Escape CSV cells against commas, quotes, newlines, and spreadsheet formula injection (`=`, `+`, `-`, `@`).

---

## File Structure

| Action | Path | Responsibility |
|---|---|---|
| Create | `supabase/migrations/20261202000000_create_sales_targets.sql` | `public.sales_targets` table, unique `(period_type, period_key)` index, and `broker`/`admin` RLS policies |
| Modify | `backend/src/schemas/sale.schema.ts` | Add `monitoringPeriodSchema`, `monitoringQuerySchema`, `upsertSalesTargetSchema`, and inferred TS types |
| Create | `backend/src/services/salesMonitoring.service.ts` | Pure aggregation helpers (`computeMonitoringSummary`, `evaluateDecisionSignals`, `buildLocationDemand`) + live cross-domain fetch & `sales_targets` upsert |
| Create | `backend/src/services/__tests__/salesMonitoring.service.test.ts` | Unit tests for KPIs, funnel, location demand tags, all 3 decision signal thresholds, zero-data edge cases, and schema validation |
| Modify | `backend/src/controllers/sale.controller.ts` | Add `SaleController.getMonitoring` and `SaleController.upsertTarget` (with `AuditService.recordEvent`) |
| Modify | `backend/src/routes/sale.routes.ts` | Register `GET /monitoring` and `PUT /targets` before `/:id` with `requireAuth` + `requireRole(['broker', 'admin'])` |
| Modify | `frontend/src/services/saleService.js` | Add `getBrokerMonitoring(period)` and `saveSalesTarget(payload)` |
| Create | `frontend/src/pages/portals/broker/components/sales/salesExportUtils.js` | Pure CSV formatting/escaping and browser download helper |
| Create | `frontend/tests/salesExportUtils.test.js` | Unit tests for CSV generation, formula-injection escaping, and empty states |
| Create | `frontend/src/pages/portals/broker/components/sales/SalesTargetDialog.jsx` | Modal dialog for creating/updating a monthly, quarterly, or yearly PHP sales target |
| Create | `frontend/src/pages/portals/broker/components/sales/DecisionSignalsPanel.jsx` | Actionable Hiring, Campaign, and Sales Event signal cards + All Clear state |
| Create | `frontend/src/pages/portals/broker/components/sales/LocationDemandTable.jsx` | Location/Property-Type demand table with Hot/Slow/Balanced badges + Sales Funnel & Team Capacity card |
| Create | `frontend/src/pages/portals/broker/components/sales/SalesMonitoringView.jsx` | Top toolbar (period filter, Set Target, Export CSV / Print, Refresh), 4 KPI cards, and grid layout |
| Create | `frontend/src/pages/portals/broker/components/sales/SalesRegistryTab.jsx` | Extracted existing sales conveyance registry table, filters, status breakdown, and audit modal |
| Modify | `frontend/src/pages/portals/broker/BrokerSales.jsx` | Upgrade into 2-tab workspace (`Sales Monitoring` + `Sales Registry`) |

---

### Task 1: Supabase Migration for `sales_targets`

**Files:**
- Create: `supabase/migrations/20261202000000_create_sales_targets.sql`

**Interfaces:**
- Consumes: `public.is_broker_or_admin()` (already defined in `supabase/migrations/20261125020000_restrict_profiles_select_rls.sql`)
- Produces: Table `public.sales_targets(id, period_type, period_key, target_amount, updated_by, updated_at)` with unique constraint `sales_targets_period_unique(period_type, period_key)`

- [ ] **Step 1: Create the migration SQL file**

Create `supabase/migrations/20261202000000_create_sales_targets.sql`:

```sql
-- Brokerage sales targets for Broker Sales Monitoring module
-- Stores editable monthly, quarterly, and yearly PHP sales goals.

CREATE TABLE IF NOT EXISTS public.sales_targets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period_type text NOT NULL CHECK (period_type IN ('MONTHLY', 'QUARTERLY', 'YEARLY')),
  period_key text NOT NULL,
  target_amount numeric(15, 2) NOT NULL CHECK (target_amount > 0),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sales_targets_period_unique UNIQUE (period_type, period_key)
);

CREATE INDEX IF NOT EXISTS idx_sales_targets_period
  ON public.sales_targets (period_type, period_key);

ALTER TABLE public.sales_targets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Brokers and admins can read sales targets" ON public.sales_targets;
CREATE POLICY "Brokers and admins can read sales targets"
  ON public.sales_targets FOR SELECT
  TO authenticated
  USING (public.is_broker_or_admin());

DROP POLICY IF EXISTS "Brokers and admins can insert sales targets" ON public.sales_targets;
CREATE POLICY "Brokers and admins can insert sales targets"
  ON public.sales_targets FOR INSERT
  TO authenticated
  WITH CHECK (public.is_broker_or_admin());

DROP POLICY IF EXISTS "Brokers and admins can update sales targets" ON public.sales_targets;
CREATE POLICY "Brokers and admins can update sales targets"
  ON public.sales_targets FOR UPDATE
  TO authenticated
  USING (public.is_broker_or_admin())
  WITH CHECK (public.is_broker_or_admin());
```

- [ ] **Step 2: Verify SQL syntax and review against Postgres best practices**

Confirm:
- Primary key is `uuid`, `target_amount` is `numeric(15,2)` with `CHECK (target_amount > 0)`.
- RLS is enabled and uses `public.is_broker_or_admin()` (already `SECURITY DEFINER` with `SET search_path = public`).
- Migration is idempotent (`IF NOT EXISTS` + `DROP POLICY IF EXISTS`).

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/20261202000000_create_sales_targets.sql
git commit -m "feat(db): add sales_targets table with broker/admin RLS"
```

---

### Task 2: Backend Validation Schemas for Sales Monitoring & Targets

**Files:**
- Modify: `backend/src/schemas/sale.schema.ts:50-64`
- Test: `backend/src/services/__tests__/salesMonitoring.service.test.ts` (schema test section)

**Interfaces:**
- Produces:
  - `MonitoringPeriodEnum` (`'month' | 'quarter' | 'year' | 'all'`)
  - `TargetPeriodTypeEnum` (`'MONTHLY' | 'QUARTERLY' | 'YEARLY'`)
  - `monitoringQuerySchema`
  - `upsertSalesTargetSchema`
  - Types `MonitoringPeriod`, `TargetPeriodType`, `UpsertSalesTargetInput`

- [ ] **Step 1: Write failing schema validation tests**

Create `backend/src/services/__tests__/salesMonitoring.service.test.ts` with the schema tests first:

```ts
import { describe, it, expect } from 'vitest';
import {
  monitoringQuerySchema,
  upsertSalesTargetSchema,
} from '../../schemas/sale.schema';

describe('sales monitoring schemas', () => {
  it('defaults monitoring period to quarter and accepts valid periods', () => {
    expect(monitoringQuerySchema.parse({}).period).toBe('quarter');
    expect(monitoringQuerySchema.parse({ period: 'month' }).period).toBe('month');
    expect(monitoringQuerySchema.parse({ period: 'year' }).period).toBe('year');
    expect(monitoringQuerySchema.parse({ period: 'all' }).period).toBe('all');
  });

  it('rejects invalid monitoring period', () => {
    const res = monitoringQuerySchema.safeParse({ period: 'weekly' });
    expect(res.success).toBe(false);
  });

  it('validates sales target payload and rejects non-positive amounts', () => {
    const valid = upsertSalesTargetSchema.safeParse({
      periodType: 'QUARTERLY',
      periodKey: '2026-Q4',
      targetAmount: 500000000,
    });
    expect(valid.success).toBe(true);

    const zero = upsertSalesTargetSchema.safeParse({
      periodType: 'MONTHLY',
      periodKey: '2026-12',
      targetAmount: 0,
    });
    expect(zero.success).toBe(false);

    const negative = upsertSalesTargetSchema.safeParse({
      periodType: 'YEARLY',
      periodKey: '2026',
      targetAmount: -100,
    });
    expect(negative.success).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run (in `backend/`): `npx vitest run src/services/__tests__/salesMonitoring.service.test.ts`
Expected: FAIL because `monitoringQuerySchema` and `upsertSalesTargetSchema` are not exported from `sale.schema.ts`.

- [ ] **Step 3: Add schemas to `backend/src/schemas/sale.schema.ts`**

Append to `backend/src/schemas/sale.schema.ts`:

```ts
export const MonitoringPeriodEnum = z.enum(['month', 'quarter', 'year', 'all']);
export const TargetPeriodTypeEnum = z.enum(['MONTHLY', 'QUARTERLY', 'YEARLY']);

export const monitoringQuerySchema = z.object({
  period: MonitoringPeriodEnum.optional().default('quarter'),
});

export const upsertSalesTargetSchema = z.object({
  periodType: TargetPeriodTypeEnum,
  periodKey: z.string().trim().min(4, 'Period key is required.').max(16),
  targetAmount: z.coerce
    .number()
    .finite('Target amount must be a valid number.')
    .positive('Target amount must be greater than zero.'),
});

export type MonitoringPeriod = z.infer<typeof MonitoringPeriodEnum>;
export type TargetPeriodType = z.infer<typeof TargetPeriodTypeEnum>;
export type UpsertSalesTargetInput = z.infer<typeof upsertSalesTargetSchema>;
```

- [ ] **Step 4: Run test to verify it passes**

Run (in `backend/`): `npx vitest run src/services/__tests__/salesMonitoring.service.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add backend/src/schemas/sale.schema.ts backend/src/services/__tests__/salesMonitoring.service.test.ts
git commit -m "feat(backend): add Zod schemas for sales monitoring and targets"
```

---

### Task 3: Backend `SalesMonitoringService` (Aggregation Engine + Decision Signals + Targets)

**Files:**
- Create: `backend/src/services/salesMonitoring.service.ts`
- Test: `backend/src/services/__tests__/salesMonitoring.service.test.ts`

**Interfaces:**
- Consumes: `SaleService.listSales`, `PropertyService.findProperties`, `InquiryService.listInquiries`, `AppointmentService.listAppointments`, `AgentService.listAgents`, `supabaseAdmin`, `isSupabaseConfigured`
- Produces:
  - `getPeriodKey(period: MonitoringPeriod, now?: Date): { periodType: TargetPeriodType | null; periodKey: string; startDate: Date | null }`
  - `evaluateDecisionSignals(input): DecisionSignal[]`
  - `computeMonitoringSummary(input): BrokerSalesMonitoringPayload`
  - `SalesMonitoringService.getMonitoringSummary(period: MonitoringPeriod): Promise<BrokerSalesMonitoringPayload>`
  - `SalesMonitoringService.upsertSalesTarget(input: UpsertSalesTargetInput, userId?: string): Promise<SalesTargetRecord>`

- [ ] **Step 1: Add failing unit tests for KPIs, funnel, location demand, and all 3 decision signals**

Append to `backend/src/services/__tests__/salesMonitoring.service.test.ts`:

```ts
import {
  computeMonitoringSummary,
  getPeriodWindow,
} from '../salesMonitoring.service';

describe('computeMonitoringSummary', () => {
  const now = new Date('2026-12-02T12:00:00Z');

  it('handles empty datasets safely without NaN or Infinity', () => {
    const result = computeMonitoringSummary({
      period: 'quarter',
      now,
      sales: [],
      properties: [],
      inquiries: [],
      appointments: [],
      agents: [],
      target: null,
    });

    expect(result.kpis.closedSalesValue).toBe(0);
    expect(result.kpis.conversionRate).toBe(0);
    expect(result.kpis.avgFirstHumanResponseMinutes).toBe(0);
    expect(result.kpis.targetProgressPercent).toBeNull();
    expect(result.signals).toEqual([]);
    expect(result.locationDemand).toEqual([]);
  });

  it('computes brokerage net commission, funnel, and target progress accurately', () => {
    const result = computeMonitoringSummary({
      period: 'quarter',
      now,
      sales: [
        {
          id: 's1',
          property_id: 'p1',
          property_title: 'BGC Suite',
          property_location: 'BGC, Taguig',
          client_name: 'Buyer A',
          agent_id: 'a1',
          agent_name: 'Agent 1',
          sale_date: '2026-11-10',
          property_value: 100000000,
          status: 'COMPLETED',
          deal_stage: 'COMPLETED',
          commission_rate: 5,
          gross_commission: 5000000,
          agent_split_percentage: 60,
          agent_net_commission: 3000000,
          payout_status: 'PAID',
          notes: '',
          created_at: '2026-11-10T00:00:00Z',
        },
        {
          id: 's2',
          property_id: 'p2',
          property_title: 'Makati Loft',
          property_location: 'Makati City',
          client_name: 'Buyer B',
          agent_id: 'a1',
          agent_name: 'Agent 1',
          sale_date: '2026-11-20',
          property_value: 50000000,
          status: 'PENDING',
          deal_stage: 'CONVEYANCE',
          commission_rate: 5,
          gross_commission: 2500000,
          agent_split_percentage: 60,
          agent_net_commission: 1500000,
          payout_status: 'UNPAID',
          notes: '',
          created_at: '2026-11-20T00:00:00Z',
        },
      ],
      properties: [],
      inquiries: [
        { id: 'i1', status: 'active', createdAt: '2026-11-01T10:00:00Z', firstHumanResponseAt: '2026-11-01T10:30:00Z', agentId: 'a1' },
        { id: 'i2', status: 'closed', createdAt: '2026-11-02T10:00:00Z', firstHumanResponseAt: '2026-11-02T10:20:00Z', agentId: 'a1' },
      ],
      appointments: [
        { id: 'ap1', status: 'COMPLETED', date: '2026-11-05' },
      ],
      agents: [{ id: 'a1', name: 'Agent 1', status: 'ACTIVE' }],
      target: {
        id: 't1',
        period_type: 'QUARTERLY',
        period_key: '2026-Q4',
        target_amount: 200000000,
        updated_at: '2026-11-01T00:00:00Z',
      },
    });

    expect(result.kpis.closedSalesValue).toBe(100000000);
    expect(result.kpis.earnedBrokerageCommission).toBe(2000000);
    expect(result.kpis.projectedBrokerageCommission).toBe(1000000);
    expect(result.kpis.activePipelineValue).toBe(50000000);
    expect(result.kpis.activePipelineCount).toBe(1);
    expect(result.kpis.conversionRate).toBe(50);
    expect(result.kpis.avgFirstHumanResponseMinutes).toBe(25);
    expect(result.kpis.targetProgressPercent).toBe(50);
    expect(result.funnel).toEqual({
      inquiries: 2,
      tours: 1,
      pendingDeals: 1,
      closedSales: 1,
    });
  });

  it('triggers hiring, campaign, and event decision signals when thresholds are crossed', () => {
    const result = computeMonitoringSummary({
      period: 'quarter',
      now,
      sales: [],
      properties: [
        { id: 'p-slow-1', title: 'Old Villa', location: 'Alabang', propertyType: 'House', status: 'available', createdAt: '2026-09-01T00:00:00Z' },
        { id: 'p-slow-2', title: 'Old Lot', location: 'Alabang', propertyType: 'Lot', status: 'available', createdAt: '2026-09-05T00:00:00Z' },
        { id: 'p-slow-3', title: 'Old House', location: 'Alabang', propertyType: 'House', status: 'available', createdAt: '2026-09-10T00:00:00Z' },
        { id: 'p-hot-1', title: 'Hot Condo', location: 'Makati', propertyType: 'Condo', status: 'available', createdAt: '2026-11-15T00:00:00Z' },
      ],
      inquiries: [
        { id: 'i1', propertyId: 'p-hot-1', propertyLocation: 'Makati', businessStatus: 'active', operationalStatus: 'unassigned', createdAt: '2026-11-16T08:00:00Z' },
        { id: 'i2', propertyId: 'p-hot-1', propertyLocation: 'Makati', businessStatus: 'active', operationalStatus: 'unassigned', createdAt: '2026-11-17T08:00:00Z' },
        { id: 'i3', propertyId: 'p-hot-1', propertyLocation: 'Makati', businessStatus: 'active', operationalStatus: 'overdue', createdAt: '2026-11-18T08:00:00Z' },
        { id: 'i4', propertyId: 'p-hot-1', propertyLocation: 'Makati', businessStatus: 'active', operationalStatus: 'overdue', createdAt: '2026-11-19T08:00:00Z' },
        { id: 'i5', propertyId: 'p-hot-1', propertyLocation: 'Makati', businessStatus: 'active', agentId: 'a1', createdAt: '2026-11-20T08:00:00Z', firstHumanResponseAt: '2026-11-20T09:30:00Z' },
      ],
      appointments: [],
      agents: [{ id: 'a1', name: 'Agent 1', status: 'ACTIVE' }],
      target: null,
    });

    const categories = result.signals.map((s) => s.category);
    expect(categories).toContain('hiring');
    expect(categories).toContain('campaign');
    expect(categories).toContain('event');

    const makati = result.locationDemand.find((l) => l.name === 'Makati');
    const alabang = result.locationDemand.find((l) => l.name === 'Alabang');
    expect(makati?.tag).toBe('HOT_EVENT');
    expect(alabang?.tag).toBe('SLOW_CAMPAIGN');
  });

  it('computes period keys for month, quarter, year, and all', () => {
    expect(getPeriodWindow('month', now).periodKey).toBe('2026-12');
    expect(getPeriodWindow('quarter', now).periodKey).toBe('2026-Q4');
    expect(getPeriodWindow('year', now).periodKey).toBe('2026');
    expect(getPeriodWindow('all', now).periodKey).toBe('ALL');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run (in `backend/`): `npx vitest run src/services/__tests__/salesMonitoring.service.test.ts`
Expected: FAIL because `salesMonitoring.service.ts` does not exist.

- [ ] **Step 3: Implement `backend/src/services/salesMonitoring.service.ts`**

Create `backend/src/services/salesMonitoring.service.ts`:

```ts
import { supabaseAdmin, isSupabaseConfigured } from '../config/supabase';
import logger from '../utils/logger';
import { SaleService, type SaleItem } from './sale.service';
import { PropertyService } from './property.service';
import { InquiryService } from './inquiry.service';
import { AppointmentService } from './appointment.service';
import { AgentService } from './agent.service';
import type {
  MonitoringPeriod,
  TargetPeriodType,
  UpsertSalesTargetInput,
} from '../schemas/sale.schema';

export interface SalesTargetRecord {
  id: string;
  period_type: TargetPeriodType;
  period_key: string;
  target_amount: number;
  updated_by?: string | null;
  updated_at: string;
}

export type SignalCategory = 'hiring' | 'campaign' | 'event';
export type DemandTag = 'HOT_EVENT' | 'SLOW_CAMPAIGN' | 'BALANCED';

export interface DecisionSignal {
  id: string;
  category: SignalCategory;
  severity: 'warning' | 'info';
  title: string;
  reason: string;
  actionLabel: string;
  actionPath: string;
  metrics: Record<string, number | string>;
}

export interface DemandBreakdownRow {
  name: string;
  availableListings: number;
  inquiries: number;
  tours: number;
  closedSales: number;
  closedVolume: number;
  agedSlowListings: number;
  tag: DemandTag;
}

export interface BrokerSalesMonitoringPayload {
  period: MonitoringPeriod;
  periodType: TargetPeriodType | null;
  periodKey: string;
  kpis: {
    closedSalesValue: number;
    closedDealsCount: number;
    earnedBrokerageCommission: number;
    projectedBrokerageCommission: number;
    activePipelineValue: number;
    activePipelineCount: number;
    conversionRate: number;
    avgFirstHumanResponseMinutes: number;
    targetAmount: number | null;
    targetProgressPercent: number | null;
  };
  target: SalesTargetRecord | null;
  funnel: {
    inquiries: number;
    tours: number;
    pendingDeals: number;
    closedSales: number;
  };
  teamCapacity: {
    activeAgents: number;
    activeInquiries: number;
    unassignedInquiries: number;
    overdueInquiries: number;
    availableListings: number;
    avgLoadPerAgent: number;
  };
  locationDemand: DemandBreakdownRow[];
  propertyTypeDemand: DemandBreakdownRow[];
  signals: DecisionSignal[];
  generatedAt: string;
}

const inMemoryTargets = new Map<string, SalesTargetRecord>();

export function getPeriodWindow(
  period: MonitoringPeriod,
  now: Date = new Date()
): { periodType: TargetPeriodType | null; periodKey: string; startDate: Date | null } {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();

  if (period === 'month') {
    const mm = String(month + 1).padStart(2, '0');
    return {
      periodType: 'MONTHLY',
      periodKey: `${year}-${mm}`,
      startDate: new Date(Date.UTC(year, month, 1, 0, 0, 0)),
    };
  }

  if (period === 'quarter') {
    const q = Math.floor(month / 3) + 1;
    const startMonth = (q - 1) * 3;
    return {
      periodType: 'QUARTERLY',
      periodKey: `${year}-Q${q}`,
      startDate: new Date(Date.UTC(year, startMonth, 1, 0, 0, 0)),
    };
  }

  if (period === 'year') {
    return {
      periodType: 'YEARLY',
      periodKey: String(year),
      startDate: new Date(Date.UTC(year, 0, 1, 0, 0, 0)),
    };
  }

  return { periodType: null, periodKey: 'ALL', startDate: null };
}

function isWithinPeriod(dateStr: string | undefined | null, startDate: Date | null): boolean {
  if (!startDate) return true;
  if (!dateStr) return false;
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.getTime() >= startDate.getTime();
}

function normalizeLabel(value: string | undefined | null, fallback: string): string {
  const trimmed = String(value || '').trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

function classifyDemandRow(row: Omit<DemandBreakdownRow, 'tag'>): DemandTag {
  if ((row.inquiries >= 5 || row.tours >= 3) && row.closedSales === 0) {
    return 'HOT_EVENT';
  }
  if ((row.availableListings >= 3 && row.inquiries < 2) || row.agedSlowListings > 0) {
    return 'SLOW_CAMPAIGN';
  }
  return 'BALANCED';
}

export function computeMonitoringSummary(input: {
  period: MonitoringPeriod;
  now?: Date;
  sales: SaleItem[];
  properties: any[];
  inquiries: any[];
  appointments: any[];
  agents: any[];
  target: SalesTargetRecord | null;
}): BrokerSalesMonitoringPayload {
  const now = input.now || new Date();
  const { periodType, periodKey, startDate } = getPeriodWindow(input.period, now);

  const periodSales = input.sales.filter((s) => isWithinPeriod(s.sale_date || s.created_at, startDate));
  const periodInquiries = input.inquiries.filter((i) =>
    isWithinPeriod(i.createdAt || i.created_at, startDate)
  );
  const periodAppointments = input.appointments.filter((a) =>
    isWithinPeriod(a.date || a.appointment_date || a.created_at, startDate)
  );

  // KPI calculations
  let closedSalesValue = 0;
  let closedDealsCount = 0;
  let earnedBrokerageCommission = 0;
  let projectedBrokerageCommission = 0;
  let activePipelineValue = 0;
  let activePipelineCount = 0;

  for (const sale of periodSales) {
    const status = String(sale.status || '').toUpperCase();
    const brokerageShare = Math.max(0, Number(sale.gross_commission || 0) - Number(sale.agent_net_commission || 0));
    if (status === 'COMPLETED') {
      closedDealsCount += 1;
      closedSalesValue += Number(sale.property_value || 0);
      earnedBrokerageCommission += brokerageShare;
    } else if (status === 'PENDING') {
      activePipelineCount += 1;
      activePipelineValue += Number(sale.property_value || 0);
      projectedBrokerageCommission += brokerageShare;
    }
  }

  const toursCount = periodAppointments.filter((a) =>
    ['REQUESTED', 'CONFIRMED', 'COMPLETED'].includes(String(a.status || '').toUpperCase())
  ).length;

  const conversionRate =
    periodInquiries.length > 0
      ? Math.round((closedDealsCount / periodInquiries.length) * 1000) / 10
      : 0;

  // Response time (minutes)
  const responseMinutes: number[] = [];
  for (const inq of periodInquiries) {
    const firstResp = inq.firstHumanResponseAt || inq.first_human_response_at;
    const created = inq.createdAt || inq.created_at;
    if (firstResp && created) {
      const diff = (new Date(firstResp).getTime() - new Date(created).getTime()) / 60000;
      if (Number.isFinite(diff) && diff >= 0) responseMinutes.push(diff);
    }
  }
  const avgFirstHumanResponseMinutes =
    responseMinutes.length > 0
      ? Math.round((responseMinutes.reduce((a, b) => a + b, 0) / responseMinutes.length) * 10) / 10
      : 0;

  // Team capacity (always uses current active backlog across portfolio)
  const activeAgents = input.agents.filter(
    (a) => String(a.status || 'ACTIVE').toUpperCase() !== 'INACTIVE' && String(a.status || '').toUpperCase() !== 'SUSPENDED'
  ).length;

  const activeInquiriesList = input.inquiries.filter((i) => {
    const biz = i.businessStatus || (String(i.status || '').toLowerCase() === 'closed' ? 'inactive' : 'active');
    return biz === 'active';
  });

  const unassignedInquiries = activeInquiriesList.filter(
    (i) => i.operationalStatus === 'unassigned' || !(i.agentId || i.agent_id)
  ).length;
  const overdueInquiries = activeInquiriesList.filter((i) => i.operationalStatus === 'overdue').length;

  const availableProps = input.properties.filter(
    (p) => String(p.status || '').toLowerCase() === 'available'
  );
  const avgLoadPerAgent =
    activeAgents > 0
      ? Math.round(((activeInquiriesList.length + availableProps.length) / activeAgents) * 10) / 10
      : 0;

  // Property inquiry counts (for aged slow-listing check)
  const propertyInquiryCounts = new Map<string, number>();
  for (const inq of input.inquiries) {
    const pid = String(inq.propertyId || inq.property_id || '');
    if (pid) propertyInquiryCounts.set(pid, (propertyInquiryCounts.get(pid) || 0) + 1);
  }

  const propertyById = new Map<string, any>();
  for (const prop of input.properties) {
    propertyById.set(String(prop.id), prop);
  }

  const FORTY_FIVE_DAYS_MS = 45 * 24 * 60 * 60 * 1000;
  let totalAgedSlowListings = 0;

  const locMap = new Map<string, Omit<DemandBreakdownRow, 'tag'>>();
  const typeMap = new Map<string, Omit<DemandBreakdownRow, 'tag'>>();

  const ensureRow = (map: Map<string, Omit<DemandBreakdownRow, 'tag'>>, key: string) => {
    if (!map.has(key)) {
      map.set(key, {
        name: key,
        availableListings: 0,
        inquiries: 0,
        tours: 0,
        closedSales: 0,
        closedVolume: 0,
        agedSlowListings: 0,
      });
    }
    return map.get(key)!;
  };

  for (const prop of availableProps) {
    const loc = normalizeLabel(prop.location || prop.city, 'Unspecified Location');
    const pType = normalizeLabel(prop.propertyType || prop.property_type || prop.type, 'Other');
    const createdStr = prop.createdAt || prop.created_at;
    const ageMs = createdStr ? now.getTime() - new Date(createdStr).getTime() : 0;
    const isAgedSlow = ageMs >= FORTY_FIVE_DAYS_MS && (propertyInquiryCounts.get(String(prop.id)) || 0) < 2;
    if (isAgedSlow) totalAgedSlowListings += 1;

    const lRow = ensureRow(locMap, loc);
    lRow.availableListings += 1;
    if (isAgedSlow) lRow.agedSlowListings += 1;

    const tRow = ensureRow(typeMap, pType);
    tRow.availableListings += 1;
    if (isAgedSlow) tRow.agedSlowListings += 1;
  }

  for (const inq of periodInquiries) {
    const prop = propertyById.get(String(inq.propertyId || inq.property_id || ''));
    const loc = normalizeLabel(inq.propertyLocation || inq.property_location || prop?.location || prop?.city, 'Unspecified Location');
    const pType = normalizeLabel(prop?.propertyType || prop?.property_type || prop?.type, 'Other');
    ensureRow(locMap, loc).inquiries += 1;
    ensureRow(typeMap, pType).inquiries += 1;
  }

  for (const appt of periodAppointments) {
    if (!['REQUESTED', 'CONFIRMED', 'COMPLETED'].includes(String(appt.status || '').toUpperCase())) continue;
    const prop = propertyById.get(String(appt.property_id || appt.propertyId || ''));
    const loc = normalizeLabel(appt.property_location || prop?.location || prop?.city, 'Unspecified Location');
    const pType = normalizeLabel(prop?.propertyType || prop?.property_type || prop?.type, 'Other');
    ensureRow(locMap, loc).tours += 1;
    ensureRow(typeMap, pType).tours += 1;
  }

  for (const sale of periodSales) {
    if (String(sale.status || '').toUpperCase() !== 'COMPLETED') continue;
    const prop = propertyById.get(String(sale.property_id || ''));
    const loc = normalizeLabel(sale.property_location || prop?.location || prop?.city, 'Unspecified Location');
    const pType = normalizeLabel(prop?.propertyType || prop?.property_type || prop?.type, 'Other');

    const lRow = ensureRow(locMap, loc);
    lRow.closedSales += 1;
    lRow.closedVolume += Number(sale.property_value || 0);

    const tRow = ensureRow(typeMap, pType);
    tRow.closedSales += 1;
    tRow.closedVolume += Number(sale.property_value || 0);
  }

  const locationDemand: DemandBreakdownRow[] = Array.from(locMap.values())
    .map((row) => ({ ...row, tag: classifyDemandRow(row) }))
    .sort((a, b) => b.inquiries + b.closedSales * 3 - (a.inquiries + a.closedSales * 3));

  const propertyTypeDemand: DemandBreakdownRow[] = Array.from(typeMap.values())
    .map((row) => ({ ...row, tag: classifyDemandRow(row) }))
    .sort((a, b) => b.inquiries + b.closedSales * 3 - (a.inquiries + a.closedSales * 3));

  // Evaluate 3 Decision Signals
  const signals: DecisionSignal[] = [];

  const backlogCount = unassignedInquiries + overdueInquiries;
  const backlogRatio = activeInquiriesList.length > 0 ? backlogCount / activeInquiriesList.length : 0;
  const needsHiring =
    backlogCount >= 4 ||
    backlogRatio > 0.2 ||
    avgFirstHumanResponseMinutes > 60 ||
    (activeAgents > 0 && avgLoadPerAgent > 8);

  if (needsHiring) {
    const reasons: string[] = [];
    if (backlogCount >= 4 || backlogRatio > 0.2) {
      reasons.push(`${backlogCount} active inquiries are unassigned or overdue`);
    }
    if (avgFirstHumanResponseMinutes > 60) {
      reasons.push(`average response time is ${avgFirstHumanResponseMinutes} mins`);
    }
    if (activeAgents > 0 && avgLoadPerAgent > 8) {
      reasons.push(`agents average ${avgLoadPerAgent} active leads/listings each`);
    }
    signals.push({
      id: 'signal-hiring',
      category: 'hiring',
      severity: 'warning',
      title: 'Consider Inviting More Agents',
      reason: `${reasons.join('; ')}. Adding agents can speed up buyer follow-ups.`,
      actionLabel: 'Invite Agent',
      actionPath: '/broker/agents',
      metrics: {
        unassignedInquiries,
        overdueInquiries,
        avgFirstHumanResponseMinutes,
        avgLoadPerAgent,
      },
    });
  }

  const slowLocations = locationDemand.filter((r) => r.tag === 'SLOW_CAMPAIGN');
  if (totalAgedSlowListings > 0 || slowLocations.length > 0) {
    const topSlowNames = slowLocations.slice(0, 2).map((r) => r.name).join(', ');
    signals.push({
      id: 'signal-campaign',
      category: 'campaign',
      severity: 'info',
      title: 'Sales Campaign Opportunity',
      reason:
        totalAgedSlowListings > 0
          ? `${totalAgedSlowListings} available listing(s) have sat 45+ days with fewer than 2 inquiries${topSlowNames ? ` (notably in ${topSlowNames})` : ''}. Consider a targeted promotion.`
          : `Inventory in ${topSlowNames} has high availability but low buyer inquiries. Consider a sales campaign.`,
      actionLabel: 'View Slow Listings',
      actionPath: '/broker/properties',
      metrics: {
        agedSlowListings: totalAgedSlowListings,
        slowLocationsCount: slowLocations.length,
      },
    });
  }

  const hotLocations = locationDemand.filter((r) => r.tag === 'HOT_EVENT');
  if (hotLocations.length > 0) {
    const topHot = hotLocations[0];
    signals.push({
      id: 'signal-event',
      category: 'event',
      severity: 'info',
      title: `Host a Sales Event in ${topHot.name}`,
      reason: `${topHot.name} has ${topHot.inquiries} inquiries and ${topHot.tours} tours with 0 closed sales in this period — strong interest ready for an open house or sales event.`,
      actionLabel: 'View Hot Properties',
      actionPath: '/broker/properties',
      metrics: {
        location: topHot.name,
        inquiries: topHot.inquiries,
        tours: topHot.tours,
      },
    });
  }

  const targetAmount = input.target ? Number(input.target.target_amount) : null;
  const targetProgressPercent =
    targetAmount && targetAmount > 0
      ? Math.min(999, Math.round((closedSalesValue / targetAmount) * 1000) / 10)
      : null;

  return {
    period: input.period,
    periodType,
    periodKey,
    kpis: {
      closedSalesValue,
      closedDealsCount,
      earnedBrokerageCommission,
      projectedBrokerageCommission,
      activePipelineValue,
      activePipelineCount,
      conversionRate,
      avgFirstHumanResponseMinutes,
      targetAmount,
      targetProgressPercent,
    },
    target: input.target,
    funnel: {
      inquiries: periodInquiries.length,
      tours: toursCount,
      pendingDeals: activePipelineCount,
      closedSales: closedDealsCount,
    },
    teamCapacity: {
      activeAgents,
      activeInquiries: activeInquiriesList.length,
      unassignedInquiries,
      overdueInquiries,
      availableListings: availableProps.length,
      avgLoadPerAgent,
    },
    locationDemand,
    propertyTypeDemand,
    signals,
    generatedAt: now.toISOString(),
  };
}

export class SalesMonitoringService {
  public static async getTarget(
    periodType: TargetPeriodType | null,
    periodKey: string
  ): Promise<SalesTargetRecord | null> {
    if (!periodType) return null;

    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabaseAdmin
          .from('sales_targets')
          .select('*')
          .eq('period_type', periodType)
          .eq('period_key', periodKey)
          .maybeSingle();

        if (!error && data) {
          return {
            id: String(data.id),
            period_type: data.period_type,
            period_key: data.period_key,
            target_amount: Number(data.target_amount),
            updated_by: data.updated_by,
            updated_at: data.updated_at,
          };
        }
      } catch (err: any) {
        logger.warn('[SalesMonitoringService] getTarget Supabase fallback:', err.message);
      }
    }

    return inMemoryTargets.get(`${periodType}:${periodKey}`) || null;
  }

  public static async upsertSalesTarget(
    input: UpsertSalesTargetInput,
    userId?: string
  ): Promise<SalesTargetRecord> {
    const nowIso = new Date().toISOString();
    const record: SalesTargetRecord = {
      id: `target-${input.periodType}-${input.periodKey}`,
      period_type: input.periodType,
      period_key: input.periodKey,
      target_amount: Number(input.targetAmount),
      updated_by: userId || null,
      updated_at: nowIso,
    };

    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabaseAdmin
          .from('sales_targets')
          .upsert(
            {
              period_type: input.periodType,
              period_key: input.periodKey,
              target_amount: Number(input.targetAmount),
              updated_by: userId || null,
              updated_at: nowIso,
            },
            { onConflict: 'period_type,period_key' }
          )
          .select()
          .single();

        if (!error && data) {
          return {
            id: String(data.id),
            period_type: data.period_type,
            period_key: data.period_key,
            target_amount: Number(data.target_amount),
            updated_by: data.updated_by,
            updated_at: data.updated_at,
          };
        }
      } catch (err: any) {
        logger.warn('[SalesMonitoringService] upsertSalesTarget Supabase fallback:', err.message);
      }
    }

    inMemoryTargets.set(`${input.periodType}:${input.periodKey}`, record);
    return record;
  }

  public static async getMonitoringSummary(
    period: MonitoringPeriod = 'quarter'
  ): Promise<BrokerSalesMonitoringPayload> {
    const now = new Date();
    const { periodType, periodKey } = getPeriodWindow(period, now);

    const [sales, propRes, inquiries, appointments, agents, target] = await Promise.all([
      SaleService.listSales({ status: 'ALL', limit: 500 }, 'broker'),
      PropertyService.findProperties({ limit: 500 }),
      InquiryService.listInquiries({}),
      AppointmentService.listAppointments({}),
      AgentService.listAgents(),
      this.getTarget(periodType, periodKey),
    ]);

    return computeMonitoringSummary({
      period,
      now,
      sales,
      properties: propRes.properties || [],
      inquiries,
      appointments,
      agents,
      target,
    });
  }
}

export default SalesMonitoringService;
```

- [ ] **Step 4: Run tests to verify all pass**

Run (in `backend/`): `npx vitest run src/services/__tests__/salesMonitoring.service.test.ts`
Expected: PASS (7 tests).

- [ ] **Step 5: Commit**

```bash
git add backend/src/services/salesMonitoring.service.ts backend/src/services/__tests__/salesMonitoring.service.test.ts
git commit -m "feat(backend): add SalesMonitoringService with decision signals and target persistence"
```

---

### Task 4: Backend Controller & Routes (`GET /api/sales/monitoring` & `PUT /api/sales/targets`)

**Files:**
- Modify: `backend/src/controllers/sale.controller.ts`
- Modify: `backend/src/routes/sale.routes.ts`

**Interfaces:**
- Consumes: `SalesMonitoringService.getMonitoringSummary`, `SalesMonitoringService.upsertSalesTarget`, `monitoringQuerySchema`, `upsertSalesTargetSchema`, `AuditService.recordEvent`
- Produces:
  - `GET /api/sales/monitoring?period=month|quarter|year|all` (broker/admin only)
  - `PUT /api/sales/targets` (broker/admin only)

- [ ] **Step 1: Add `getMonitoring` and `upsertTarget` to `backend/src/controllers/sale.controller.ts`**

Import `SalesMonitoringService`, `monitoringQuerySchema`, and `AuditService` at top of `backend/src/controllers/sale.controller.ts`, and add these two methods to `SaleController`:

```ts
  /**
   * GET /api/sales/monitoring
   */
  public static async getMonitoring(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const parsed = monitoringQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: parsed.error.issues[0]?.message || 'Invalid monitoring period.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const summary = await SalesMonitoringService.getMonitoringSummary(parsed.data.period);

      res.status(200).json({
        success: true,
        data: summary,
        message: 'Broker sales monitoring summary retrieved.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to compute sales monitoring summary.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * PUT /api/sales/targets
   */
  public static async upsertTarget(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const user = req.user as any;
      const saved = await SalesMonitoringService.upsertSalesTarget(req.body, user?.id);

      await AuditService.recordEvent({
        eventType: 'sales.target_updated',
        actorId: user?.id || 'broker',
        actorName: user?.name || user?.email || 'Broker',
        actorType: 'human',
        actorRole: user?.role || 'broker',
        targetType: 'sales_target',
        targetId: saved.id,
        summary: `Updated ${saved.period_type} sales target (${saved.period_key}) to ₱${saved.target_amount.toLocaleString()}`,
      }).catch(() => {});

      res.status(200).json({
        success: true,
        data: saved,
        message: 'Sales target saved.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to save sales target.',
        timestamp: new Date().toISOString(),
      });
    }
  }
```

- [ ] **Step 2: Register routes BEFORE `/:id` in `backend/src/routes/sale.routes.ts`**

Import `upsertSalesTargetSchema` from `../schemas/sale.schema` and add right after `/pipeline-metrics` (and strictly **before** `router.get('/:id', ...)`):

```ts
/**
 * GET /api/sales/monitoring
 * Broker sales monitoring KPIs, funnel, location demand, and decision signals
 */
router.get('/monitoring', requireAuth, requireRole(['broker', 'admin']), SaleController.getMonitoring);

/**
 * PUT /api/sales/targets
 * Create or update brokerage sales target for a period
 */
router.put(
  '/targets',
  requireAuth,
  requireRole(['broker', 'admin']),
  validateBody(upsertSalesTargetSchema),
  SaleController.upsertTarget
);
```

- [ ] **Step 3: Run backend build and unit tests**

Run (in `backend/`): `npm run build && npm test`
Expected: TypeScript compiles cleanly with 0 errors and all Vitest tests pass.

- [ ] **Step 4: Commit**

```bash
git add backend/src/controllers/sale.controller.ts backend/src/routes/sale.routes.ts
git commit -m "feat(backend): expose broker sales monitoring and targets endpoints"
```

---

### Task 5: Frontend Service Extensions & CSV Export Utility

**Files:**
- Modify: `frontend/src/services/saleService.js`
- Create: `frontend/src/pages/portals/broker/components/sales/salesExportUtils.js`
- Test: `frontend/tests/salesExportUtils.test.js`

**Interfaces:**
- Produces:
  - `saleService.getBrokerMonitoring(period)` → `Promise<BrokerSalesMonitoringPayload>`
  - `saleService.saveSalesTarget({ periodType, periodKey, targetAmount })` → `Promise<SalesTargetRecord>`
  - `escapeCsvCell(value)`
  - `buildMonitoringCsv(monitoringData)`
  - `downloadMonitoringCsv(monitoringData)`

- [ ] **Step 1: Write failing unit tests for `salesExportUtils.js`**

Create `frontend/tests/salesExportUtils.test.js`:

```js
import { describe, it, expect } from 'vitest';
import {
  escapeCsvCell,
  buildMonitoringCsv,
} from '../src/pages/portals/broker/components/sales/salesExportUtils';

describe('salesExportUtils', () => {
  it('escapes commas, quotes, and leading formula characters', () => {
    expect(escapeCsvCell('BGC, Taguig')).toBe('"BGC, Taguig"');
    expect(escapeCsvCell('Say "Hi"')).toBe('"Say ""Hi"""');
    expect(escapeCsvCell('=SUM(A1:A5)')).toBe('"\'=SUM(A1:A5)"');
    expect(escapeCsvCell('+1234')).toBe('"\'+1234"');
  });

  it('builds a structured CSV with KPIs, signals, and location demand', () => {
    const csv = buildMonitoringCsv({
      period: 'quarter',
      periodKey: '2026-Q4',
      kpis: {
        closedSalesValue: 100000000,
        closedDealsCount: 2,
        earnedBrokerageCommission: 2000000,
        projectedBrokerageCommission: 1000000,
        activePipelineValue: 50000000,
        activePipelineCount: 1,
        conversionRate: 25,
        avgFirstHumanResponseMinutes: 30,
        targetAmount: 200000000,
        targetProgressPercent: 50,
      },
      signals: [
        { category: 'hiring', title: 'Consider Inviting More Agents', reason: '4 unassigned inquiries' },
      ],
      locationDemand: [
        { name: 'Makati, Metro Manila', availableListings: 4, inquiries: 6, tours: 3, closedSales: 0, closedVolume: 0, tag: 'HOT_EVENT' },
      ],
    });

    expect(csv).toContain('Period,2026-Q4');
    expect(csv).toContain('Closed Sales Value (PHP),100000000');
    expect(csv).toContain('Consider Inviting More Agents');
    expect(csv).toContain('"Makati, Metro Manila",4,6,3,0,0,HOT_EVENT');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run (in `frontend/`): `npx vitest run tests/salesExportUtils.test.js`
Expected: FAIL because `salesExportUtils.js` does not exist.

- [ ] **Step 3: Implement `salesExportUtils.js` and extend `saleService.js`**

Create `frontend/src/pages/portals/broker/components/sales/salesExportUtils.js`:

```js
const FORMULA_PREFIX = /^[=+\-@]/;

export function escapeCsvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = FORMULA_PREFIX.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(safe) || safe !== raw) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function row(cells) {
  return cells.map(escapeCsvCell).join(',');
}

export function buildMonitoringCsv(data) {
  if (!data) return '';
  const kpis = data.kpis || {};
  const lines = [
    row(['Broker Sales Monitoring Report']),
    row(['Period', data.periodKey || data.period || 'ALL']),
    row(['Generated At', data.generatedAt || new Date().toISOString()]),
    '',
    row(['Metric', 'Value']),
    row(['Closed Sales Value (PHP)', kpis.closedSalesValue ?? 0]),
    row(['Closed Deals Count', kpis.closedDealsCount ?? 0]),
    row(['Sales Target (PHP)', kpis.targetAmount ?? 'Not Set']),
    row(['Target Progress (%)', kpis.targetProgressPercent ?? 'N/A']),
    row(['Earned Brokerage Commission (PHP)', kpis.earnedBrokerageCommission ?? 0]),
    row(['Projected Brokerage Commission (PHP)', kpis.projectedBrokerageCommission ?? 0]),
    row(['Active Pipeline Value (PHP)', kpis.activePipelineValue ?? 0]),
    row(['Active Pipeline Count', kpis.activePipelineCount ?? 0]),
    row(['Lead-to-Sale Conversion (%)', kpis.conversionRate ?? 0]),
    row(['Avg First Human Response (mins)', kpis.avgFirstHumanResponseMinutes ?? 0]),
    '',
    row(['Decision Signals']),
    row(['Category', 'Title', 'Reason']),
    ...((data.signals || []).length > 0
      ? data.signals.map((s) => row([s.category, s.title, s.reason]))
      : [row(['none', 'All Clear', 'No urgent bottlenecks detected'])]),
    '',
    row(['Location Demand Breakdown']),
    row(['Location', 'Available Listings', 'Inquiries', 'Tours', 'Closed Sales', 'Closed Volume (PHP)', 'Signal Tag']),
    ...(data.locationDemand || []).map((loc) =>
      row([
        loc.name,
        loc.availableListings,
        loc.inquiries,
        loc.tours,
        loc.closedSales,
        loc.closedVolume,
        loc.tag,
      ])
    ),
  ];

  return lines.join('\r\n');
}

export function downloadMonitoringCsv(data) {
  const csv = buildMonitoringCsv(data);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const dateStamp = new Date().toISOString().split('T')[0];
  const periodLabel = (data?.periodKey || data?.period || 'all').toLowerCase();
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `sales-monitoring-${periodLabel}-${dateStamp}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
```

Add `getBrokerMonitoring` and `saveSalesTarget` to `frontend/src/services/saleService.js` inside `saleService`:

```js
  /**
   * Fetch broker sales monitoring KPIs, funnel, demand breakdown, and decision signals
   */
  async getBrokerMonitoring(period = 'quarter') {
    const response = await apiClient.get('/sales/monitoring', { params: { period } });
    return response?.data?.data || response?.data;
  },

  /**
   * Save or update brokerage sales target for a given period
   */
  async saveSalesTarget({ periodType, periodKey, targetAmount }) {
    const response = await apiClient.put('/sales/targets', {
      periodType,
      periodKey,
      targetAmount: Number(targetAmount),
    });
    return response?.data?.data || response?.data;
  },
```

- [ ] **Step 4: Run test to verify it passes**

Run (in `frontend/`): `npx vitest run tests/salesExportUtils.test.js`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add frontend/src/services/saleService.js frontend/src/pages/portals/broker/components/sales/salesExportUtils.js frontend/tests/salesExportUtils.test.js
git commit -m "feat(frontend): add sales monitoring service methods and CSV export utility"
```

---

### Task 6: Frontend Sales Monitoring UI Components

**Files:**
- Create: `frontend/src/pages/portals/broker/components/sales/SalesTargetDialog.jsx`
- Create: `frontend/src/pages/portals/broker/components/sales/DecisionSignalsPanel.jsx`
- Create: `frontend/src/pages/portals/broker/components/sales/LocationDemandTable.jsx`
- Create: `frontend/src/pages/portals/broker/components/sales/SalesMonitoringView.jsx`
- Create: `frontend/src/pages/portals/broker/components/sales/SalesRegistryTab.jsx`

**Interfaces:**
- Consumes: `saleService.getBrokerMonitoring`, `saleService.saveSalesTarget`, `downloadMonitoringCsv`, `shadcn/ui` components (`Card`, `Button`, `Badge`, `Dialog`, `Input`, `Label`, `Select`, `Alert`, `KpiCard`, `Table`), `react-router-dom` `Link`
- Produces: Modular `SalesMonitoringView` and `SalesRegistryTab` components ready to mount in `BrokerSales.jsx`

- [ ] **Step 1: Create `SalesTargetDialog.jsx`**

Implement modal using `shadcn/ui` `Dialog`, `Input`, `Label`, `Button` that lets the broker edit the PHP target for `periodType` (`MONTHLY` | `QUARTERLY` | `YEARLY`) and `periodKey`, validates `> 0`, calls `onSave({ periodType, periodKey, targetAmount })`, and shows saving state.

- [ ] **Step 2: Create `DecisionSignalsPanel.jsx`**

Implement the Decision Signals card group:
- When `signals.length === 0`, renders a calm Emerald "All Clear — No Urgent Bottlenecks" card.
- When signals exist, renders each card with an icon (`UserPlus` for `hiring`, `Megaphone` for `campaign`, `CalendarRange` for `event`), severity badge, plain-English `reason`, and a `Button` (`asChild` with `Link` to `signal.actionPath`) showing `signal.actionLabel`.

- [ ] **Step 3: Create `LocationDemandTable.jsx`**

Implement the 2-column asymmetric row (8 cols / 4 cols on `lg:`):
- Left card: Tabs switching between **By Location** (`locationDemand`) and **By Property Type** (`propertyTypeDemand`), showing Available, Inquiries, Tours, Closed Sales, Closed Volume (₱), and a status `Badge` (`Hot (Event)` in Coral/Amber, `Slow (Campaign)` in Slate/Warning, `Balanced` in Teal/Emerald).
- Right card: **Sales Funnel** (4 clean horizontal progress bars: Inquiries → Tours → Pending Deals → Closed Sales) + **Team Capacity Snapshot** (Active Agents, Unassigned/Overdue Inquiries, Avg Load/Agent).

- [ ] **Step 4: Create `SalesMonitoringView.jsx`**

Implement the main Monitoring tab view:
- Toolbar: Period selector (`This Month`, `This Quarter`, `This Year`, `All Time`), `Set Target` button (disabled when `period === 'all'`, or defaults to current quarter), Export dropdown (`Export CSV` + `Print / Save PDF` calling `window.print()`), and `Refresh` button.
- Error `Alert` with Retry button if API fails.
- Loading skeletons (`MetricCardsSkeleton` + `TableSkeleton`).
- 4 `KpiCard` items: Closed Sales vs. Target, Brokerage Commission (Earned + Projected), Active Pipeline, Lead-to-Sale Conversion & Avg Response.
- `DecisionSignalsPanel`, `LocationDemandTable`, and `SalesTargetDialog`.
- Add `print:hidden` to interactive toolbars/buttons so `window.print()` outputs a clean executive summary.

- [ ] **Step 5: Extract existing registry UI into `SalesRegistryTab.jsx`**

Move the existing conveyance registry table, `SearchAndFilterBar`, `Status Breakdown` card, and `Sales Conveyance Record Audit` dialog from `BrokerSales.jsx` into `SalesRegistryTab.jsx` without changing any existing behavior.

- [ ] **Step 6: Run frontend lint on new components**

Run (in `frontend/`): `npx eslint src/pages/portals/broker/components/sales/`
Expected: 0 errors and 0 `design-guardrails/*` warnings.

- [ ] **Step 7: Commit**

```bash
git add frontend/src/pages/portals/broker/components/sales/
git commit -m "feat(frontend): add modular Broker Sales Monitoring UI components"
```

---

### Task 7: Wire `/broker/sales` 2-Tab Hub & Final Verification

**Files:**
- Modify: `frontend/src/pages/portals/broker/BrokerSales.jsx`

**Interfaces:**
- Consumes: `SalesMonitoringView`, `SalesRegistryTab`, `Tabs`/`TabsList`/`TabsTrigger`/`TabsContent`, `PageContainer`/`SectionStack`

- [ ] **Step 1: Refactor `BrokerSales.jsx` into the 2-tab Sales Hub**

Update `frontend/src/pages/portals/broker/BrokerSales.jsx` to:
- Remove the stacked `PageHeader` subtitle (title renders inline in `DashboardHeader` per `AGENTS.md`).
- Render `Tabs` with `defaultValue="monitoring"`:
  - `Sales Monitoring` tab → `<SalesMonitoringView />`
  - `Sales Registry` tab → `<SalesRegistryTab />`
- Keep `Toaster` mounted at the page root.

- [ ] **Step 2: Run full test suites, lint, and production builds**

Run in `backend/`:
```bash
npm test && npm run build
```
Run in `frontend/`:
```bash
npm run lint && npm test && npm run build
```
Expected: All tests pass, 0 lint errors/warnings on modified files, both builds succeed cleanly.

- [ ] **Step 3: Update knowledge graph (per `.agents/rules/graphify.md`)**

Run in workspace root:
```bash
graphify update .
```

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/portals/broker/BrokerSales.jsx
git commit -m "feat(broker): upgrade /broker/sales into 2-tab Sales Monitoring and Registry hub"
```
