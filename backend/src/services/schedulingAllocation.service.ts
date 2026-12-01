import crypto from 'crypto';
import { isSupabaseConfigured, supabaseAdmin } from '../config/supabase';
import { SchedulingResourceService } from './schedulingResource.service';
import {
  computeBufferedWindow,
  validateAllocationPolicy,
} from './schedulingPolicy.service';
import type {
  AllocationStatus,
  SchedulingAllocationDTO,
  SchedulingErrorCode,
  SchedulingOutboxEventDTO,
} from '../../../shared/types/scheduling';

export class SchedulingServiceError extends Error {
  status: number;
  code: SchedulingErrorCode;
  details?: Record<string, unknown>;

  constructor(
    status: number,
    code: SchedulingErrorCode,
    message: string,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const useInMemory = () => !isSupabaseConfigured || Boolean(process.env.VITEST);

const memAllocations = new Map<string, SchedulingAllocationDTO>();
const memOutbox: SchedulingOutboxEventDTO[] = [];

function mapPgError(error: any): SchedulingServiceError {
  if (error?.code === '23P01') {
    return new SchedulingServiceError(
      409,
      'SLOT_TAKEN',
      'This time slot was just booked by another user.'
    );
  }
  if (error?.code === '40001' || String(error?.message || '').includes('VERSION_CONFLICT')) {
    return new SchedulingServiceError(
      409,
      'VERSION_CONFLICT',
      'This booking was modified by someone else. Please refresh and try again.'
    );
  }
  if (error?.code === 'P0002' || String(error?.message || '').includes('NOT_FOUND')) {
    return new SchedulingServiceError(404, 'NOT_FOUND', 'Booking not found.');
  }
  return new SchedulingServiceError(500, 'VALIDATION_ERROR', error?.message || 'Unexpected scheduling error.');
}

export const SchedulingAllocationService = {
  resetInMemoryStoreForTests(): void {
    memAllocations.clear();
    memOutbox.length = 0;
  },

  getOutboxEventsForTests(): SchedulingOutboxEventDTO[] {
    return [...memOutbox];
  },

  async listAllocations(filters?: {
    resource_id?: string;
    status?: AllocationStatus;
    start?: string;
    end?: string;
  }): Promise<SchedulingAllocationDTO[]> {
    if (useInMemory()) {
      return Array.from(memAllocations.values())
        .filter((a) => {
          if (filters?.resource_id && a.resource_id !== filters.resource_id) return false;
          if (filters?.status && a.status !== filters.status) return false;
          if (filters?.start && new Date(a.ends_at) <= new Date(filters.start)) return false;
          if (filters?.end && new Date(a.starts_at) >= new Date(filters.end)) return false;
          return true;
        })
        .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
    }

    let query = supabaseAdmin
      .from('scheduling_allocations')
      .select('*')
      .order('starts_at', { ascending: true });
    if (filters?.resource_id) query = query.eq('resource_id', filters.resource_id);
    if (filters?.status) query = query.eq('status', filters.status);
    if (filters?.start) query = query.gt('ends_at', filters.start);
    if (filters?.end) query = query.lt('starts_at', filters.end);

    const { data, error } = await query;
    if (error) throw mapPgError(error);
    return (data || []) as SchedulingAllocationDTO[];
  },

  async getAllocationById(id: string): Promise<SchedulingAllocationDTO | null> {
    if (useInMemory()) return memAllocations.get(id) ?? null;
    const { data, error } = await supabaseAdmin
      .from('scheduling_allocations')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) throw mapPgError(error);
    return (data as SchedulingAllocationDTO) ?? null;
  },

  async createAllocation(
    payload: {
      resource_id: string;
      title: string;
      notes?: string;
      status?: 'CONFIRMED' | 'PENDING';
      starts_at: string;
      ends_at: string;
      timezone?: string;
    },
    ctx: { actorId: string; idempotencyKey?: string | null; now?: Date }
  ): Promise<SchedulingAllocationDTO> {
    if (ctx.idempotencyKey && useInMemory()) {
      const existing = Array.from(memAllocations.values()).find(
        (a) => a.created_by === ctx.actorId && a.idempotency_key === ctx.idempotencyKey
      );
      if (existing) return existing;
    }

    const resource = await SchedulingResourceService.getResourceById(payload.resource_id);
    if (!resource) {
      throw new SchedulingServiceError(404, 'NOT_FOUND', 'Scheduling resource not found.');
    }
    if (!resource.is_active) {
      throw new SchedulingServiceError(422, 'RESOURCE_INACTIVE', 'This resource is currently inactive.');
    }

    const [availability, policy, existingAllocations] = await Promise.all([
      SchedulingResourceService.getAvailability(resource.id),
      SchedulingResourceService.getEffectivePolicy(resource.id),
      this.listAllocations({ resource_id: resource.id }),
    ]);

    const startsAt = new Date(payload.starts_at);
    const endsAt = new Date(payload.ends_at);
    const check = validateAllocationPolicy({
      startsAt,
      endsAt,
      resourceTimezone: resource.timezone,
      availability,
      policy,
      existingAllocations,
      action: 'create',
      now: ctx.now,
    });
    if (!check.ok) {
      throw new SchedulingServiceError(check.status, check.code, check.message, check.details);
    }

    const { bufferedStartsAt, bufferedEndsAt } = computeBufferedWindow(startsAt, endsAt, policy);

    if (useInMemory()) {
      const nowIso = (ctx.now ?? new Date()).toISOString();
      const created: SchedulingAllocationDTO = {
        id: crypto.randomUUID(),
        resource_id: resource.id,
        title: payload.title,
        notes: payload.notes ?? '',
        status: payload.status ?? 'CONFIRMED',
        starts_at: startsAt.toISOString(),
        ends_at: endsAt.toISOString(),
        buffered_starts_at: bufferedStartsAt.toISOString(),
        buffered_ends_at: bufferedEndsAt.toISOString(),
        timezone: payload.timezone || resource.timezone,
        version: 1,
        idempotency_key: ctx.idempotencyKey ?? null,
        created_by: ctx.actorId,
        updated_by: null,
        created_at: nowIso,
        updated_at: nowIso,
      };
      memAllocations.set(created.id, created);
      memOutbox.push({
        id: crypto.randomUUID(),
        aggregate_id: created.id,
        event_type: 'AllocationCreated',
        payload: { ...created },
        status: 'PENDING',
        attempts: 0,
        created_at: nowIso,
        dispatched_at: null,
      });
      return created;
    }

    const { data, error } = await supabaseAdmin.rpc('create_scheduling_allocation', {
      p_resource_id: resource.id,
      p_title: payload.title,
      p_notes: payload.notes ?? '',
      p_status: payload.status ?? 'CONFIRMED',
      p_starts_at: startsAt.toISOString(),
      p_ends_at: endsAt.toISOString(),
      p_buffered_starts_at: bufferedStartsAt.toISOString(),
      p_buffered_ends_at: bufferedEndsAt.toISOString(),
      p_timezone: payload.timezone || resource.timezone,
      p_idempotency_key: ctx.idempotencyKey ?? null,
      p_created_by: ctx.actorId,
    });
    if (error) throw mapPgError(error);
    return data as SchedulingAllocationDTO;
  },

  async rescheduleAllocation(
    id: string,
    patch: {
      starts_at?: string;
      ends_at?: string;
      status?: AllocationStatus;
      title?: string;
      notes?: string;
      expected_version?: number;
    },
    ctx: { actorId: string; now?: Date }
  ): Promise<SchedulingAllocationDTO> {
    const existing = await this.getAllocationById(id);
    if (!existing) {
      throw new SchedulingServiceError(404, 'NOT_FOUND', 'Booking not found.');
    }
    if (patch.expected_version !== undefined && existing.version !== patch.expected_version) {
      throw new SchedulingServiceError(
        409,
        'VERSION_CONFLICT',
        'This booking was modified by someone else. Please refresh and try again.'
      );
    }

    if (patch.status === 'CANCELLED') {
      return this.cancelAllocation(id, ctx);
    }

    const resource = await SchedulingResourceService.getResourceById(existing.resource_id);
    if (!resource) {
      throw new SchedulingServiceError(404, 'NOT_FOUND', 'Scheduling resource not found.');
    }

    const [availability, policy, allForResource] = await Promise.all([
      SchedulingResourceService.getAvailability(resource.id),
      SchedulingResourceService.getEffectivePolicy(resource.id),
      this.listAllocations({ resource_id: resource.id }),
    ]);

    const startsAt = new Date(patch.starts_at ?? existing.starts_at);
    const endsAt = new Date(patch.ends_at ?? existing.ends_at);
    const check = validateAllocationPolicy({
      startsAt,
      endsAt,
      resourceTimezone: resource.timezone,
      availability,
      policy,
      existingAllocations: allForResource,
      excludeAllocationId: existing.id,
      originalStartsAt: new Date(existing.starts_at),
      action: 'reschedule',
      now: ctx.now,
    });
    if (!check.ok) {
      throw new SchedulingServiceError(check.status, check.code, check.message, check.details);
    }

    const { bufferedStartsAt, bufferedEndsAt } = computeBufferedWindow(startsAt, endsAt, policy);

    if (useInMemory()) {
      const nowIso = (ctx.now ?? new Date()).toISOString();
      const updated: SchedulingAllocationDTO = {
        ...existing,
        starts_at: startsAt.toISOString(),
        ends_at: endsAt.toISOString(),
        buffered_starts_at: bufferedStartsAt.toISOString(),
        buffered_ends_at: bufferedEndsAt.toISOString(),
        status: patch.status ?? existing.status,
        title: patch.title ?? existing.title,
        notes: patch.notes ?? existing.notes,
        version: existing.version + 1,
        updated_by: ctx.actorId,
        updated_at: nowIso,
      };
      memAllocations.set(id, updated);
      memOutbox.push({
        id: crypto.randomUUID(),
        aggregate_id: updated.id,
        event_type: 'AllocationRescheduled',
        payload: { before: existing, after: updated },
        status: 'PENDING',
        attempts: 0,
        created_at: nowIso,
        dispatched_at: null,
      });
      return updated;
    }

    const { data, error } = await supabaseAdmin.rpc('reschedule_scheduling_allocation', {
      p_id: id,
      p_starts_at: startsAt.toISOString(),
      p_ends_at: endsAt.toISOString(),
      p_buffered_starts_at: bufferedStartsAt.toISOString(),
      p_buffered_ends_at: bufferedEndsAt.toISOString(),
      p_status: patch.status ?? null,
      p_title: patch.title ?? null,
      p_notes: patch.notes ?? null,
      p_expected_version: patch.expected_version ?? null,
      p_updated_by: ctx.actorId,
    });
    if (error) throw mapPgError(error);
    return data as SchedulingAllocationDTO;
  },

  async cancelAllocation(
    id: string,
    ctx: { actorId: string; now?: Date }
  ): Promise<SchedulingAllocationDTO> {
    const existing = await this.getAllocationById(id);
    if (!existing) {
      throw new SchedulingServiceError(404, 'NOT_FOUND', 'Booking not found.');
    }

    const [availability, policy] = await Promise.all([
      SchedulingResourceService.getAvailability(existing.resource_id),
      SchedulingResourceService.getEffectivePolicy(existing.resource_id),
    ]);

    const check = validateAllocationPolicy({
      startsAt: new Date(existing.starts_at),
      endsAt: new Date(existing.ends_at),
      resourceTimezone: existing.timezone,
      availability,
      policy,
      existingAllocations: [],
      originalStartsAt: new Date(existing.starts_at),
      action: 'cancel',
      now: ctx.now,
    });
    if (!check.ok) {
      throw new SchedulingServiceError(check.status, check.code, check.message, check.details);
    }

    if (useInMemory()) {
      const nowIso = (ctx.now ?? new Date()).toISOString();
      const updated: SchedulingAllocationDTO = {
        ...existing,
        status: 'CANCELLED',
        version: existing.version + 1,
        updated_by: ctx.actorId,
        updated_at: nowIso,
      };
      memAllocations.set(id, updated);
      memOutbox.push({
        id: crypto.randomUUID(),
        aggregate_id: updated.id,
        event_type: 'AllocationCancelled',
        payload: { before: existing, after: updated },
        status: 'PENDING',
        attempts: 0,
        created_at: nowIso,
        dispatched_at: null,
      });
      return updated;
    }

    const { data, error } = await supabaseAdmin.rpc('cancel_scheduling_allocation', {
      p_id: id,
      p_updated_by: ctx.actorId,
    });
    if (error) throw mapPgError(error);
    return data as SchedulingAllocationDTO;
  },
};
