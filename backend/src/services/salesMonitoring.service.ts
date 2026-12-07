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
      reasons.push(`agents average ${avgLoadPerAgent} active leads and listings each`);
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
    periodKey: string,
    brokerId?: string | null
  ): Promise<SalesTargetRecord | null> {
    if (!periodType) return null;

    if (isSupabaseConfigured) {
      try {
        let builder = supabaseAdmin
          .from('sales_targets')
          .select('*')
          .eq('period_type', periodType)
          .eq('period_key', periodKey);

        if (brokerId) {
          builder = builder.eq('broker_id', brokerId);
        }

        const { data, error } = await builder.limit(1).maybeSingle();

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

    const cacheKey = brokerId ? `${brokerId}:${periodType}:${periodKey}` : `${periodType}:${periodKey}`;
    return inMemoryTargets.get(cacheKey) || null;
  }

  public static async upsertSalesTarget(
    input: UpsertSalesTargetInput,
    userId?: string,
    brokerId?: string | null
  ): Promise<SalesTargetRecord> {
    const nowIso = new Date().toISOString();
    const effectiveBrokerId = brokerId || userId || null;
    const record: SalesTargetRecord = {
      id: `target-${effectiveBrokerId || 'global'}-${input.periodType}-${input.periodKey}`,
      period_type: input.periodType,
      period_key: input.periodKey,
      target_amount: Number(input.targetAmount),
      updated_by: userId || null,
      updated_at: nowIso,
    };

    if (isSupabaseConfigured && effectiveBrokerId) {
      try {
        const { data, error } = await supabaseAdmin
          .from('sales_targets')
          .upsert(
            {
              broker_id: effectiveBrokerId,
              period_type: input.periodType,
              period_key: input.periodKey,
              target_amount: Number(input.targetAmount),
              updated_by: userId || null,
              updated_at: nowIso,
            },
            { onConflict: 'broker_id,period_type,period_key' }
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

    const cacheKey = effectiveBrokerId
      ? `${effectiveBrokerId}:${input.periodType}:${input.periodKey}`
      : `${input.periodType}:${input.periodKey}`;
    inMemoryTargets.set(cacheKey, record);
    return record;
  }

  public static async getMonitoringSummary(
    period: MonitoringPeriod = 'quarter',
    brokerId?: string | null
  ): Promise<BrokerSalesMonitoringPayload> {
    const now = new Date();
    const { periodType, periodKey } = getPeriodWindow(period, now);
    const effectiveBrokerId = brokerId || undefined;

    const [sales, propRes, inquiries, appointments, agents, target] = await Promise.all([
      SaleService.listSales({ status: 'ALL', limit: 500, brokerId: effectiveBrokerId } as any, 'broker', undefined, effectiveBrokerId),
      PropertyService.findProperties({ limit: 500, role: effectiveBrokerId ? 'broker' : 'admin', brokerId: effectiveBrokerId } as any),
      InquiryService.listInquiries({ brokerId: effectiveBrokerId }),
      AppointmentService.listAppointments({ brokerId: effectiveBrokerId } as any),
      AgentService.listAgents(effectiveBrokerId ? { supervising_broker_id: effectiveBrokerId } as any : undefined),
      this.getTarget(periodType, periodKey, effectiveBrokerId),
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
