import { AsyncLocalStorage } from 'node:async_hooks';
import { supabaseAdmin, isSupabaseConfigured } from '../config/supabase';
import logger from '../utils/logger';
import type { AuditEventRecord } from '../../../shared/types/inquiry';

export const auditRequestContext = new AsyncLocalStorage<{ recorded: boolean }>();

export interface RecordAuditEventInput {
  eventType: string;
  actorId?: string | null;
  actorName?: string;
  actorType: 'human' | 'guest' | 'system' | 'integration';
  actorRole?: string;
  brokerageId?: string;
  inquiryId?: string;
  targetType: string;
  targetId: string;
  outcome: 'success' | 'failure' | 'denied';
  reason?: string;
  correlationId?: string;
  previousValues?: Record<string, any>;
  newValues?: Record<string, any>;
}

export interface ActivityTimelineItem {
  id: string;
  eventType: string;
  title: string;
  description: string;
  actorName: string;
  actorType: string;
  timestamp: string;
  internalReason?: string;
}

export interface AuditFilterQuery {
  inquiryId?: string;
  targetType?: string;
  targetId?: string;
  eventType?: string;
  actorId?: string;
  outcome?: string;
  brokerageId?: string;
  limit?: number;
  offset?: number;
}

const SENSITIVE_KEY_PATTERN = /password|token|secret|authorization|cookie|credential|raw_session|^otp$|otp_code|pin/i;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const GENERIC_ACTOR_NAMES = new Set(['human', 'system', 'guest', 'staff']);

function isGenericOrRawActorName(name?: string | null): boolean {
  const trimmed = String(name || '').trim();
  if (!trimmed) return true;
  if (GENERIC_ACTOR_NAMES.has(trimmed.toLowerCase())) return true;
  if (UUID_PATTERN.test(trimmed)) return true;
  if (trimmed.includes('@')) return true;
  return false;
}

async function enrichAuditActors(events: AuditEventRecord[]): Promise<AuditEventRecord[]> {
  if (!Array.isArray(events) || events.length === 0) return events;

  const actorIds = Array.from(
    new Set(
      events
        .map((e) => (e.actorId ? String(e.actorId).trim() : ''))
        .filter((id) => UUID_PATTERN.test(id))
    )
  );

  const actorEmails = Array.from(
    new Set(
      events
        .map((e) => {
          const raw = String(e.actorName || '').trim().toLowerCase();
          return raw.includes('@') ? raw : '';
        })
        .filter(Boolean)
    )
  );

  const profileById = new Map<string, { full_name?: string | null; email?: string | null; role?: string | null }>();
  const profileByEmail = new Map<string, { full_name?: string | null; email?: string | null; role?: string | null }>();

  if (isSupabaseConfigured && (actorIds.length > 0 || actorEmails.length > 0)) {
    try {
      const lookups: Promise<any>[] = [];
      if (actorIds.length > 0) {
        lookups.push(
          Promise.resolve(
            supabaseAdmin.from('profiles').select('id, full_name, email, role').in('id', actorIds)
          )
        );
      }
      if (actorEmails.length > 0) {
        lookups.push(
          Promise.resolve(
            supabaseAdmin.from('profiles').select('id, full_name, email, role').in('email', actorEmails)
          )
        );
      }

      const results = await Promise.all(lookups);
      for (const res of results) {
        if (!res?.error && Array.isArray(res.data)) {
          for (const row of res.data) {
            const info = { full_name: row.full_name, email: row.email, role: row.role };
            if (row?.id) profileById.set(String(row.id), info);
            if (row?.email) profileByEmail.set(String(row.email).trim().toLowerCase(), info);
          }
        }
      }
    } catch (err: any) {
      logger.warn('[AuditService] Profile enrichment lookup skipped:', err.message);
    }
  }

  return events.map((event) => {
    const rawName = String(event.actorName || '').trim();
    const profile =
      (event.actorId ? profileById.get(String(event.actorId).trim()) : undefined) ||
      (rawName.includes('@') ? profileByEmail.get(rawName.toLowerCase()) : undefined);

    const fallbackEmail =
      profile?.email ||
      event.actorEmail ||
      (rawName.includes('@') ? rawName : null) ||
      (typeof event.newValues?.email === 'string' ? event.newValues.email : null) ||
      (typeof event.previousValues?.email === 'string' ? event.previousValues.email : null) ||
      null;

    const resolvedName =
      profile?.full_name && isGenericOrRawActorName(rawName)
        ? profile.full_name.trim()
        : rawName || profile?.full_name?.trim() || (event.actorType === 'guest' ? 'Guest Visitor' : 'System');

    const resolvedRole =
      (!event.actorRole || event.actorRole === 'guest') && profile?.role
        ? profile.role
        : event.actorRole;

    return {
      ...event,
      actorName: resolvedName,
      actorEmail: fallbackEmail,
      actorRole: resolvedRole,
    };
  });
}

function sanitizeObject(obj?: Record<string, any>): Record<string, any> | undefined {
  if (!obj || typeof obj !== 'object') return undefined;
  const cleaned: Record<string, any> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      continue;
    }
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      cleaned[key] = sanitizeObject(val);
    } else {
      cleaned[key] = val;
    }
  }
  return cleaned;
}

let inMemoryAuditStore: AuditEventRecord[] = [];

export class AuditService {
  public static resetForTesting(): void {
    inMemoryAuditStore = [];
  }

  /**
   * Atomically record an immutable audit event with sensitive-field redaction (AUD-01)
   */
  public static async recordEvent(input: RecordAuditEventInput): Promise<AuditEventRecord> {
    const reqCtx = auditRequestContext.getStore();
    if (reqCtx) {
      reqCtx.recorded = true;
    }
    const isGuest = input.actorType === 'guest';
    const record: AuditEventRecord = {
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      eventType: input.eventType,
      actorId: isGuest ? null : input.actorId || null,
      actorName: input.actorName || (isGuest ? 'Guest Visitor' : input.actorType),
      actorType: input.actorType,
      actorRole: isGuest ? 'guest' : input.actorRole,
      brokerageId: input.brokerageId || '',
      inquiryId: input.inquiryId,
      targetType: input.targetType,
      targetId: input.targetId,
      outcome: input.outcome,
      reason: input.reason,
      correlationId: input.correlationId || `corr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      previousValues: sanitizeObject(input.previousValues),
      newValues: sanitizeObject(input.newValues),
      createdAt: new Date().toISOString(),
    };

    if (isSupabaseConfigured) {
      try {
        const isBrokerUuid = Boolean(record.brokerageId && UUID_PATTERN.test(record.brokerageId));
        const safeInquiryId =
          record.inquiryId && UUID_PATTERN.test(record.inquiryId) ? record.inquiryId : null;
        const basePayload: Record<string, any> = {
          event_type: record.eventType,
          actor_id: record.actorId,
          actor_name: record.actorName,
          actor_type: record.actorType,
          actor_role: record.actorRole,
          brokerage_id: record.brokerageId || 'workspace',
          inquiry_id: safeInquiryId,
          target_type: record.targetType,
          target_id: record.targetId,
          outcome: record.outcome,
          reason: record.reason,
          correlation_id: record.correlationId,
          previous_values: record.previousValues || null,
          new_values: record.newValues || null,
        };
        const payload = isBrokerUuid ? { ...basePayload, broker_id: record.brokerageId } : basePayload;

        let { error } = await supabaseAdmin.from('audit_events').insert(payload);
        if (error && (error.code === '42703' || error.code === 'PGRST204') && 'broker_id' in payload) {
          ({ error } = await supabaseAdmin.from('audit_events').insert(basePayload));
        }
        if (error) {
          logger.warn('[AuditService] Supabase insert failed:', error.message);
        }
      } catch (err: any) {
        logger.warn('[AuditService] Supabase insert error:', err.message);
      }
    }

    // Store frozen copy so callers cannot mutate audit evidence in place
    const frozen = Object.freeze({
      ...record,
      previousValues: record.previousValues ? Object.freeze({ ...record.previousValues }) : undefined,
      newValues: record.newValues ? Object.freeze({ ...record.newValues }) : undefined,
    });
    inMemoryAuditStore.unshift(frozen);
    return frozen;
  }

  /**
   * Enforce immutability: ordinary users or staff cannot alter existing audit records (AUD-02)
   */
  public static async attemptModifyAuditRecord(
    eventId: string,
    actor: { actorId?: string; actorName?: string; actorRole?: string }
  ): Promise<never> {
    await this.recordEvent({
      eventType: 'audit.tamper_denied',
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorType: 'human',
      actorRole: actor.actorRole,
      targetType: 'audit_event',
      targetId: eventId,
      outcome: 'denied',
      reason: 'Audit records are immutable and cannot be altered or deleted.',
    });
    throw new Error('Forbidden: Audit records are immutable; corrections must generate additional audit events.');
  }

  /**
   * Simplified Activity Timeline for inquiry participants (separates internal notes/reasons from clients)
   */
  public static async getInquiryActivityTimeline(
    inquiryId: string,
    viewerRole: string = 'client'
  ): Promise<ActivityTimelineItem[]> {
    const events = inMemoryAuditStore.filter((e) => e.inquiryId === inquiryId && e.outcome === 'success');
    const isStaff = ['agent', 'broker', 'admin'].includes(viewerRole);

    const CLIENT_HIDDEN_EVENTS = new Set([
      'inquiry.note_added',
      'inquiry.note_updated',
      'inquiry.ai_summary_generated',
      'inquiry.ai_summary_reviewed',
      'notification.failed',
      'notification.retried',
    ]);

    return events
      .filter((e) => isStaff || !CLIENT_HIDDEN_EVENTS.has(e.eventType))
      .map((e) => {
        let title = e.eventType.replace(/[._]/g, ' ');
        let description = `Recorded by ${e.actorName || e.actorType}`;

        if (e.eventType === 'inquiry.created') {
          title = 'Inquiry Submitted';
          description = `Inquiry opened by ${e.actorName || 'Client'}.`;
        } else if (e.eventType === 'inquiry.assigned' || e.eventType === 'inquiry.reassigned') {
          title = 'Advisor Assigned';
          description = `Assigned to ${e.newValues?.assignedToName || e.newValues?.assignedTo || 'Advisory Specialist'}.`;
        } else if (e.eventType === 'inquiry.status_changed') {
          title = 'Status Updated';
          description = `Status transitioned to ${e.newValues?.status || e.newValues?.businessStatus || 'updated'}.`;
        } else if (e.eventType === 'inquiry.note_added') {
          title = 'Internal Dossier Note Added';
          description = `Staff note recorded by ${e.actorName}.`;
        } else if (e.eventType === 'inquiry.viewing_scheduled') {
          title = 'Private Viewing Scheduled';
          description = `Viewing scheduled for ${e.newValues?.appointmentTime || 'requested date'}.`;
        } else if (e.eventType === 'inquiry.form_sent') {
          title = 'Inquiry Form Sent';
          description = `${e.newValues?.formTitle || 'Inquiry form'} shared by ${e.actorName || 'your advisor'}.`;
        } else if (e.eventType === 'inquiry.form_submitted') {
          const ft = String(e.newValues?.formType || 'general');
          title = ft === 'schedule' ? 'Schedule Form Submitted' : ft === 'reservation' ? 'Reservation Form Submitted' : 'Client Details Submitted';
          description = e.newValues?.formStatus === 'pending_review'
            ? 'Submitted for broker/agent review.'
            : 'Completed and saved to your inquiry.';
        } else if (e.eventType === 'inquiry.reservation_kyc_submitted') {
          title = 'Reservation KYC Submitted';
          description = 'Buyer KYC details submitted for broker review.';
        } else if (e.eventType === 'inquiry.reservation_kyc_reviewed') {
          title = 'Reservation Reviewed';
          description = `Review status updated to ${e.newValues?.reviewStatus || 'reviewed'}.`;
        } else if (e.eventType === 'inquiry.closed') {
          title = 'Inquiry Closed';
          description = e.newValues?.closureReason || 'Transaction inquiry completed.';
        }

        const item: ActivityTimelineItem = {
          id: e.id,
          eventType: e.eventType,
          title,
          description,
          actorName: e.actorName || 'System',
          actorType: e.actorType,
          timestamp: e.createdAt,
        };

        if (isStaff && e.reason) {
          item.internalReason = e.reason;
        }

        return item;
      });
  }

  /**
   * Self-scoped recent activity for any authenticated portal user (Client, Agent, Broker, Sales Admin, Admin)
   */
  public static async listMyAuditEvents(userId: string, rawLimit = 50): Promise<AuditEventRecord[]> {
    const limit = Math.min(Math.max(Number(rawLimit) || 50, 1), 100);

    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabaseAdmin
          .from('audit_events')
          .select('*')
          .eq('actor_id', userId)
          .order('created_at', { ascending: false })
          .limit(limit);

        if (!error && Array.isArray(data)) {
          const mapped: AuditEventRecord[] = data.map((row: any) => ({
            id: String(row.id),
            eventType: row.event_type,
            actorId: row.actor_id,
            actorName: row.actor_name,
            actorEmail: row.actor_email || null,
            actorType: row.actor_type,
            actorRole: row.actor_role,
            brokerageId: row.broker_id || row.brokerage_id,
            inquiryId: row.inquiry_id,
            targetType: row.target_type,
            targetId: row.target_id,
            outcome: row.outcome,
            reason: row.reason,
            correlationId: row.correlation_id,
            previousValues: row.previous_values || undefined,
            newValues: row.new_values || undefined,
            createdAt: row.created_at,
          }));
          return enrichAuditActors(mapped);
        }
        if (error) {
          logger.warn('[AuditService] listMyAuditEvents query error:', error.message);
        }
      } catch (err: any) {
        logger.warn('[AuditService] listMyAuditEvents fallback:', err.message);
      }
    }

    const own = inMemoryAuditStore.filter((e) => e.actorId === userId).slice(0, limit);
    return enrichAuditActors(own);
  }

  /**
   * Broker / Admin protected audit viewer query
   */
  public static async listAuditEvents(
    filters: AuditFilterQuery,
    actor: { actorId?: string; actorRole?: string; brokerageId?: string }
  ): Promise<AuditEventRecord[]> {
    if (!actor.actorRole || !['broker', 'admin'].includes(actor.actorRole)) {
      await this.recordEvent({
        eventType: 'audit.access_denied',
        actorId: actor.actorId,
        actorType: 'human',
        actorRole: actor.actorRole,
        targetType: 'audit_store',
        targetId: 'all',
        outcome: 'denied',
        reason: 'Unauthorized role attempted to access protected audit store.',
      });
      throw new Error('Unauthorized: Only Brokers and Administrators may view protected audit records.');
    }

    const enforcedBrokerId = actor.actorRole === 'broker' ? (actor.brokerageId || filters.brokerageId) : filters.brokerageId;

    const limit = Math.min(Math.max(Number(filters.limit) || 200, 1), 1000);
    const offset = Math.max(Number(filters.offset) || 0, 0);

    if (isSupabaseConfigured) {
      try {
        const buildQuery = (withBrokerFilter: boolean) => {
          let dbQuery = supabaseAdmin
            .from('audit_events')
            .select('*')
            .order('created_at', { ascending: false })
            .range(offset, offset + limit - 1);

          if (withBrokerFilter && enforcedBrokerId) {
            dbQuery = dbQuery.eq('broker_id', enforcedBrokerId);
          }
          if (filters.inquiryId) dbQuery = dbQuery.eq('inquiry_id', filters.inquiryId);
          if (filters.targetType) dbQuery = dbQuery.eq('target_type', filters.targetType);
          if (filters.targetId) dbQuery = dbQuery.eq('target_id', filters.targetId);
          if (filters.eventType) dbQuery = dbQuery.eq('event_type', filters.eventType);
          if (filters.actorId) dbQuery = dbQuery.eq('actor_id', filters.actorId);
          if (filters.outcome) dbQuery = dbQuery.eq('outcome', filters.outcome);
          return dbQuery;
        };

        let { data, error } = await buildQuery(true);
        if (error && (error.code === '42703' || String(error.message || '').includes('broker_id')) && enforcedBrokerId) {
          ({ data, error } = await buildQuery(false));
        }

        if (!error && Array.isArray(data)) {
          const mapped: AuditEventRecord[] = data.map((row: any) => ({
            id: String(row.id),
            eventType: row.event_type,
            actorId: row.actor_id,
            actorName: row.actor_name,
            actorEmail: row.actor_email || null,
            actorType: row.actor_type,
            actorRole: row.actor_role,
            brokerageId: row.broker_id || row.brokerage_id,
            inquiryId: row.inquiry_id,
            targetType: row.target_type,
            targetId: row.target_id,
            outcome: row.outcome,
            reason: row.reason,
            correlationId: row.correlation_id,
            previousValues: row.previous_values || undefined,
            newValues: row.new_values || undefined,
            createdAt: row.created_at,
          }));
          return enrichAuditActors(mapped);
        }
        if (error) {
          logger.warn('[AuditService] Supabase listAuditEvents query error:', error.message);
        }
      } catch (err: any) {
        logger.warn('[AuditService] Supabase listAuditEvents fallback:', err.message);
      }
    }

    let results = [...inMemoryAuditStore];

    if (enforcedBrokerId) {
      results = results.filter((e) => e.brokerageId === enforcedBrokerId);
    }
    if (filters.inquiryId) {
      results = results.filter((e) => e.inquiryId === filters.inquiryId);
    }
    if (filters.targetType) {
      results = results.filter((e) => e.targetType === filters.targetType);
    }
    if (filters.targetId) {
      results = results.filter((e) => e.targetId === filters.targetId);
    }
    if (filters.eventType) {
      results = results.filter((e) => e.eventType === filters.eventType);
    }
    if (filters.actorId) {
      results = results.filter((e) => e.actorId === filters.actorId);
    }
    if (filters.outcome) {
      results = results.filter((e) => e.outcome === filters.outcome);
    }
    results = results.slice(offset, offset + limit);

    return enrichAuditActors(results);
  }

  /**
   * Exact database counts for /admin/audit KPI cards without downloading every row
   */
  public static async getAuditSummaryCounts(
    filters: AuditFilterQuery,
    actor: { actorId?: string; actorRole?: string; brokerageId?: string }
  ): Promise<{ totalCount: number; propertyUpdatesCount: number; blockedCount: number }> {
    const enforcedBrokerId =
      actor.actorRole === 'broker' ? (actor.brokerageId || filters.brokerageId) : filters.brokerageId;

    if (isSupabaseConfigured) {
      const countQuery = async (withBrokerFilter: boolean, extra?: (q: any) => any) => {
        let q: any = supabaseAdmin.from('audit_events').select('id', { count: 'exact', head: true });
        if (withBrokerFilter && enforcedBrokerId) {
          q = q.eq('broker_id', enforcedBrokerId);
        }
        if (extra) q = extra(q);
        return q;
      };

      try {
        let [totalRes, propRes, blockedRes] = await Promise.all([
          countQuery(true),
          countQuery(true, (q) => q.like('event_type', 'property.%')),
          countQuery(true, (q) => q.eq('outcome', 'denied')),
        ]);

        if (
          totalRes.error &&
          (totalRes.error.code === '42703' || String(totalRes.error.message || '').includes('broker_id')) &&
          enforcedBrokerId
        ) {
          [totalRes, propRes, blockedRes] = await Promise.all([
            countQuery(false),
            countQuery(false, (q) => q.like('event_type', 'property.%')),
            countQuery(false, (q) => q.eq('outcome', 'denied')),
          ]);
        }

        if (!totalRes.error) {
          return {
            totalCount: totalRes.count ?? 0,
            propertyUpdatesCount: propRes.count ?? 0,
            blockedCount: blockedRes.count ?? 0,
          };
        }
      } catch (err: any) {
        logger.warn('[AuditService] getAuditSummaryCounts fallback:', err.message);
      }
    }

    const scoped = enforcedBrokerId
      ? inMemoryAuditStore.filter((e) => e.brokerageId === enforcedBrokerId)
      : inMemoryAuditStore;

    return {
      totalCount: scoped.length,
      propertyUpdatesCount: scoped.filter((e) => e.eventType?.startsWith('property.')).length,
      blockedCount: scoped.filter((e) => e.outcome === 'denied').length,
    };
  }

  /**
   * Authorized audit log export for Brokers/Admins (AUD-02)
   */
  public static async exportAuditEvents(
    filters: AuditFilterQuery,
    actor: { actorId?: string; actorName?: string; actorRole?: string; brokerageId?: string }
  ): Promise<{ exportedAt: string; exportedBy: string; count: number; events: AuditEventRecord[] }> {
    if (!actor.actorRole || !['broker', 'admin'].includes(actor.actorRole)) {
      await this.recordEvent({
        eventType: 'audit.export_denied',
        actorId: actor.actorId,
        actorName: actor.actorName,
        actorType: 'human',
        actorRole: actor.actorRole,
        targetType: 'audit_export',
        targetId: filters.inquiryId || 'brokerage',
        outcome: 'denied',
        reason: 'Unauthorized role attempted to export audit logs.',
      });
      throw new Error('Unauthorized: Only Brokers and Administrators can export audit evidence.');
    }

    const events = await this.listAuditEvents(filters, actor);

    await this.recordEvent({
      eventType: 'audit.exported',
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorType: 'human',
      actorRole: actor.actorRole,
      inquiryId: filters.inquiryId,
      targetType: 'audit_export',
      targetId: filters.inquiryId || 'brokerage',
      outcome: 'success',
      newValues: { exportedCount: events.length },
    });

    return {
      exportedAt: new Date().toISOString(),
      exportedBy: actor.actorName || actor.actorId || 'Broker',
      count: events.length,
      events,
    };
  }
}

export default AuditService;
