import crypto from 'crypto';
import { isSupabaseConfigured, supabaseAdmin } from '../config/supabase';
import {
  DEFAULT_SCHEDULING_POLICY,
  DEFAULT_WEEKLY_HOURS,
} from './schedulingPolicy.service';
import type {
  BlackoutRangeDTO,
  SchedulingAvailabilityDTO,
  SchedulingPolicyDTO,
  SchedulingResourceDTO,
  SchedulingResourceType,
  WeeklyHoursMap,
} from '../../../shared/types/scheduling';

const useInMemory = () => !isSupabaseConfigured || Boolean(process.env.VITEST);

const memResources = new Map<string, SchedulingResourceDTO>();
const memAvailability = new Map<string, SchedulingAvailabilityDTO>();
const memPolicies = new Map<string, SchedulingPolicyDTO>([
  ['default', { ...DEFAULT_SCHEDULING_POLICY }],
]);

export const SchedulingResourceService = {
  resetInMemoryStoreForTests(): void {
    memResources.clear();
    memAvailability.clear();
    memPolicies.clear();
    memPolicies.set('default', { ...DEFAULT_SCHEDULING_POLICY });
  },

  async listResources(filters?: {
    type?: SchedulingResourceType;
    includeInactive?: boolean;
  }): Promise<SchedulingResourceDTO[]> {
    if (useInMemory()) {
      return Array.from(memResources.values()).filter((r) => {
        if (!filters?.includeInactive && !r.is_active) return false;
        if (filters?.type && r.resource_type !== filters.type) return false;
        return true;
      });
    }

    let query = supabaseAdmin.from('scheduling_resources').select('*').order('name', { ascending: true });
    if (!filters?.includeInactive) query = query.eq('is_active', true);
    if (filters?.type) query = query.eq('resource_type', filters.type);
    const { data, error } = await query;
    if (error) throw error;
    return (data || []) as SchedulingResourceDTO[];
  },

  async getResourceById(id: string): Promise<SchedulingResourceDTO | null> {
    if (useInMemory()) return memResources.get(id) ?? null;
    const { data, error } = await supabaseAdmin
      .from('scheduling_resources')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) throw error;
    return (data as SchedulingResourceDTO) ?? null;
  },

  async createResource(
    payload: {
      name: string;
      resource_type: SchedulingResourceType;
      linked_user_id?: string | null;
      timezone?: string;
      metadata?: Record<string, unknown>;
    },
    actorId: string
  ): Promise<SchedulingResourceDTO> {
    const nowIso = new Date().toISOString();
    if (useInMemory()) {
      const created: SchedulingResourceDTO = {
        id: crypto.randomUUID(),
        name: payload.name,
        resource_type: payload.resource_type,
        linked_user_id: payload.linked_user_id ?? null,
        timezone: payload.timezone || 'Asia/Manila',
        capacity: 1,
        is_active: true,
        metadata: payload.metadata ?? {},
        created_by: actorId,
        created_at: nowIso,
        updated_at: nowIso,
      };
      memResources.set(created.id, created);
      return created;
    }

    const { data, error } = await supabaseAdmin
      .from('scheduling_resources')
      .insert({
        name: payload.name,
        resource_type: payload.resource_type,
        linked_user_id: payload.linked_user_id ?? null,
        timezone: payload.timezone || 'Asia/Manila',
        metadata: payload.metadata ?? {},
        created_by: actorId,
      })
      .select('*')
      .single();
    if (error) throw error;
    return data as SchedulingResourceDTO;
  },

  async updateResource(
    id: string,
    patch: Partial<{
      name: string;
      resource_type: SchedulingResourceType;
      linked_user_id: string | null;
      timezone: string;
      is_active: boolean;
      metadata: Record<string, unknown>;
    }>
  ): Promise<SchedulingResourceDTO | null> {
    if (useInMemory()) {
      const existing = memResources.get(id);
      if (!existing) return null;
      const updated: SchedulingResourceDTO = {
        ...existing,
        ...patch,
        updated_at: new Date().toISOString(),
      };
      memResources.set(id, updated);
      return updated;
    }

    const { data, error } = await supabaseAdmin
      .from('scheduling_resources')
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select('*')
      .maybeSingle();
    if (error) throw error;
    return (data as SchedulingResourceDTO) ?? null;
  },

  async getAvailability(resourceId: string): Promise<SchedulingAvailabilityDTO> {
    if (useInMemory()) {
      return (
        memAvailability.get(resourceId) ?? {
          resource_id: resourceId,
          weekly_hours: DEFAULT_WEEKLY_HOURS,
          blackout_dates: [],
          updated_by: null,
          updated_at: new Date(0).toISOString(),
        }
      );
    }

    const { data, error } = await supabaseAdmin
      .from('scheduling_availability_rules')
      .select('*')
      .eq('resource_id', resourceId)
      .maybeSingle();
    if (error) throw error;
    if (!data) {
      return {
        resource_id: resourceId,
        weekly_hours: DEFAULT_WEEKLY_HOURS,
        blackout_dates: [],
        updated_by: null,
        updated_at: new Date(0).toISOString(),
      };
    }
    return data as SchedulingAvailabilityDTO;
  },

  async upsertAvailability(
    resourceId: string,
    payload: { weekly_hours: WeeklyHoursMap; blackout_dates: BlackoutRangeDTO[] },
    actorId: string
  ): Promise<SchedulingAvailabilityDTO> {
    const nowIso = new Date().toISOString();
    if (useInMemory()) {
      const saved: SchedulingAvailabilityDTO = {
        resource_id: resourceId,
        weekly_hours: payload.weekly_hours,
        blackout_dates: payload.blackout_dates,
        updated_by: actorId,
        updated_at: nowIso,
      };
      memAvailability.set(resourceId, saved);
      return saved;
    }

    const { data, error } = await supabaseAdmin
      .from('scheduling_availability_rules')
      .upsert(
        {
          resource_id: resourceId,
          weekly_hours: payload.weekly_hours,
          blackout_dates: payload.blackout_dates,
          updated_by: actorId,
          updated_at: nowIso,
        },
        { onConflict: 'resource_id' }
      )
      .select('*')
      .single();
    if (error) throw error;
    return data as SchedulingAvailabilityDTO;
  },

  async listPolicies(): Promise<SchedulingPolicyDTO[]> {
    if (useInMemory()) return Array.from(memPolicies.values());
    const { data, error } = await supabaseAdmin.from('scheduling_policies').select('*');
    if (error) throw error;
    return (data || []) as SchedulingPolicyDTO[];
  },

  async getEffectivePolicy(resourceId: string): Promise<SchedulingPolicyDTO> {
    if (useInMemory()) {
      return (
        memPolicies.get(resourceId) ??
        memPolicies.get('default') ?? { ...DEFAULT_SCHEDULING_POLICY }
      );
    }

    const { data, error } = await supabaseAdmin
      .from('scheduling_policies')
      .select('*')
      .or(`resource_id.eq.${resourceId},resource_id.is.null`);
    if (error) throw error;
    const rows = (data || []) as SchedulingPolicyDTO[];
    return (
      rows.find((r) => r.resource_id === resourceId) ??
      rows.find((r) => r.resource_id === null) ?? { ...DEFAULT_SCHEDULING_POLICY }
    );
  },

  async upsertPolicy(
    scope: string,
    patch: Partial<Omit<SchedulingPolicyDTO, 'id' | 'resource_id' | 'updated_by' | 'updated_at'>>,
    actorId: string
  ): Promise<SchedulingPolicyDTO> {
    const isDefault = scope === 'default';
    const key = isDefault ? 'default' : scope;
    const nowIso = new Date().toISOString();

    if (useInMemory()) {
      const base = memPolicies.get(key) ?? memPolicies.get('default') ?? { ...DEFAULT_SCHEDULING_POLICY };
      const saved: SchedulingPolicyDTO = {
        ...base,
        ...patch,
        id: base.id || crypto.randomUUID(),
        resource_id: isDefault ? null : scope,
        updated_by: actorId,
        updated_at: nowIso,
      };
      memPolicies.set(key, saved);
      return saved;
    }

    if (isDefault) {
      const { data: existing } = await supabaseAdmin
        .from('scheduling_policies')
        .select('*')
        .is('resource_id', null)
        .maybeSingle();

      if (existing) {
        const { data, error } = await supabaseAdmin
          .from('scheduling_policies')
          .update({ ...patch, updated_by: actorId, updated_at: nowIso })
          .eq('id', existing.id)
          .select('*')
          .single();
        if (error) throw error;
        return data as SchedulingPolicyDTO;
      }
    }

    const { data, error } = await supabaseAdmin
      .from('scheduling_policies')
      .upsert(
        {
          ...patch,
          resource_id: isDefault ? null : scope,
          updated_by: actorId,
          updated_at: nowIso,
        },
        { onConflict: 'resource_id' }
      )
      .select('*')
      .single();
    if (error) throw error;
    return data as SchedulingPolicyDTO;
  },
};
