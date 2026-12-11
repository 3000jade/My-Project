import crypto from 'crypto';
import { supabaseAdmin, isSupabaseConfigured } from '../config/supabase';
import logger from '../utils/logger';
import type { ClientLeadStatus, CreateClientInput, UpdateClientInput } from '../schemas/client.schema';

export interface ClientRecord {
  id: string;
  broker_id: string | null;
  assigned_agent_id: string | null;
  assigned_agent_name?: string | null;
  user_id: string | null;
  full_name: string;
  email: string | null;
  phone: string | null;
  preferred_location: string | null;
  budget: string | null;
  property_id?: string | null;
  property_title?: string | null;
  lead_status: ClientLeadStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface ClientActorScope {
  role: string;
  userId: string;
  brokerId?: string | null;
  isAdmin?: boolean;
}

export interface ListClientsQuery {
  search?: string;
  lead_status?: string;
  agentId?: string;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function toNullableUuid(val: unknown): string | null {
  const s = String(val || '').trim();
  return UUID_REGEX.test(s) ? s : null;
}

function normalizeEmail(val: unknown): string | null {
  const s = String(val || '').trim().toLowerCase();
  if (!s || s === 'confidential@client.ph') return null;
  return s;
}

const CLIENT_META_MARKER = '\n<!--CLIENT_META:';
const CLIENT_META_END = '-->';

function decodeClientNotes(rawNotes: unknown): {
  cleanNotes: string | null;
  meta: { property_id?: string | null; property_title?: string | null };
} {
  const str = typeof rawNotes === 'string' ? rawNotes : '';
  const idx = str.indexOf(CLIENT_META_MARKER);
  if (idx === -1) {
    return { cleanNotes: str.trim() ? str : null, meta: {} };
  }
  const cleanPart = str.slice(0, idx).trim();
  const endIdx = str.indexOf(CLIENT_META_END, idx + CLIENT_META_MARKER.length);
  if (endIdx === -1) {
    return { cleanNotes: cleanPart || null, meta: {} };
  }
  try {
    const parsed = JSON.parse(str.slice(idx + CLIENT_META_MARKER.length, endIdx));
    return {
      cleanNotes: cleanPart || null,
      meta: parsed && typeof parsed === 'object' ? parsed : {},
    };
  } catch {
    return { cleanNotes: cleanPart || null, meta: {} };
  }
}

function encodeClientNotes(
  notes: string | null | undefined,
  meta: { property_id?: string | null; property_title?: string | null }
): string | null {
  const clean = String(notes || '').trim();
  const hasMeta = Boolean(meta.property_id || meta.property_title);
  if (!hasMeta) return clean || null;
  const serialized = JSON.stringify({
    property_id: meta.property_id || null,
    property_title: meta.property_title || null,
  });
  return `${clean}${CLIENT_META_MARKER}${serialized}${CLIENT_META_END}`;
}

function normalizeClientRow(raw: any): ClientRecord {
  const leadStatus = String(raw.lead_status || 'NEW').toUpperCase() as ClientLeadStatus;
  const { cleanNotes, meta } = decodeClientNotes(raw.notes);
  return {
    id: String(raw.id),
    broker_id: raw.broker_id || null,
    assigned_agent_id: raw.assigned_agent_id || null,
    assigned_agent_name: raw.assigned_agent_name || raw.profiles?.full_name || null,
    user_id: raw.user_id || null,
    full_name: String(raw.full_name || 'Client').trim(),
    email: raw.email ? String(raw.email).trim().toLowerCase() : null,
    phone: raw.phone ? String(raw.phone).trim() : null,
    preferred_location: raw.preferred_location ? String(raw.preferred_location).trim() : null,
    budget: raw.budget ? String(raw.budget).trim() : null,
    property_id: raw.property_id ?? meta.property_id ?? null,
    property_title: raw.property_title ?? meta.property_title ?? null,
    lead_status: ['NEW', 'ACTIVE', 'VIEWING', 'CLOSED', 'INACTIVE'].includes(leadStatus)
      ? leadStatus
      : 'NEW',
    notes: cleanNotes,
    created_at: raw.created_at || new Date().toISOString(),
    updated_at: raw.updated_at || raw.created_at || new Date().toISOString(),
  };
}

let inMemoryClients: ClientRecord[] = [];

export class ClientService {
  public static resetStore(): void {
    inMemoryClients = [];
  }

  public static getLocalClients(): ClientRecord[] {
    return inMemoryClients;
  }

  public static async listClients(
    scope: ClientActorScope,
    query: ListClientsQuery = {}
  ): Promise<ClientRecord[]> {
    const isAgent = scope.role === 'agent';
    const effectiveBrokerId = scope.isAdmin ? null : toNullableUuid(scope.brokerId);
    const effectiveAgentId = isAgent
      ? scope.userId
      : query.agentId && query.agentId !== 'ALL'
        ? query.agentId
        : null;

    if (isSupabaseConfigured) {
      try {
        let builder = supabaseAdmin
          .from('clients')
          .select('*')
          .order('updated_at', { ascending: false });

        if (isAgent) {
          const agentUuid = toNullableUuid(scope.userId);
          if (agentUuid) builder = builder.eq('assigned_agent_id', agentUuid);
        } else if (effectiveBrokerId) {
          builder = builder.eq('broker_id', effectiveBrokerId);
        }

        if (!isAgent && effectiveAgentId) {
          if (effectiveAgentId === 'UNASSIGNED') {
            builder = builder.is('assigned_agent_id', null);
          } else {
            const agentUuid = toNullableUuid(effectiveAgentId);
            if (agentUuid) builder = builder.eq('assigned_agent_id', agentUuid);
          }
        }

        if (query.lead_status && query.lead_status !== 'ALL') {
          builder = builder.eq('lead_status', query.lead_status.toUpperCase());
        }

        const { data, error } = await builder;
        if (!error && Array.isArray(data)) {
          let results = data.map(normalizeClientRow);
          if (query.search) {
            const q = query.search.trim().toLowerCase();
            results = results.filter((c) =>
              `${c.full_name} ${c.email || ''} ${c.phone || ''} ${c.preferred_location || ''} ${c.notes || ''}`
                .toLowerCase()
                .includes(q)
            );
          }
          return results;
        }
        if (error) {
          logger.warn('[ClientService] Supabase listClients warning:', error.message);
        }
      } catch (err: any) {
        logger.warn('[ClientService] Supabase listClients error:', err?.message);
      }
    }

    let results = [...inMemoryClients];
    if (isAgent) {
      results = results.filter((c) => c.assigned_agent_id === scope.userId);
    } else if (scope.brokerId && !scope.isAdmin) {
      results = results.filter((c) => !c.broker_id || c.broker_id === scope.brokerId);
    }

    if (!isAgent && effectiveAgentId) {
      results =
        effectiveAgentId === 'UNASSIGNED'
          ? results.filter((c) => !c.assigned_agent_id)
          : results.filter((c) => c.assigned_agent_id === effectiveAgentId);
    }

    if (query.lead_status && query.lead_status !== 'ALL') {
      results = results.filter((c) => c.lead_status === query.lead_status!.toUpperCase());
    }

    if (query.search) {
      const q = query.search.trim().toLowerCase();
      results = results.filter((c) =>
        `${c.full_name} ${c.email || ''} ${c.phone || ''} ${c.preferred_location || ''} ${c.notes || ''}`
          .toLowerCase()
          .includes(q)
      );
    }

    return results.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  }

  public static async getClientById(id: string): Promise<ClientRecord | null> {
    if (isSupabaseConfigured && toNullableUuid(id)) {
      try {
        const { data, error } = await supabaseAdmin
          .from('clients')
          .select('*')
          .eq('id', id)
          .maybeSingle();
        if (!error && data) return normalizeClientRow(data);
      } catch (err: any) {
        logger.warn('[ClientService] getClientById warning:', err?.message);
      }
    }
    return inMemoryClients.find((c) => c.id === id) || null;
  }

  public static async createClient(
    input: CreateClientInput,
    scope: ClientActorScope
  ): Promise<ClientRecord> {
    const nowIso = new Date().toISOString();
    const isAgent = scope.role === 'agent';
    const assignedAgentId = isAgent
      ? scope.userId
      : input.assigned_agent_id || null;
    const brokerId = scope.brokerId || (scope.role === 'broker' ? scope.userId : null);
    const cleanEmail = normalizeEmail(input.email);

    const encodedNotes = encodeClientNotes(input.notes || null, {
      property_id: input.property_id || null,
      property_title: input.property_title || null,
    });

    const record: ClientRecord = normalizeClientRow({
      id: crypto.randomUUID(),
      broker_id: brokerId,
      assigned_agent_id: assignedAgentId,
      user_id: null,
      full_name: input.full_name,
      email: cleanEmail,
      phone: input.phone || null,
      preferred_location: input.preferred_location || null,
      budget: input.budget || null,
      property_id: input.property_id || null,
      property_title: input.property_title || null,
      lead_status: input.lead_status || 'NEW',
      notes: encodedNotes,
      created_at: nowIso,
      updated_at: nowIso,
    });

    if (isSupabaseConfigured) {
      try {
        const dbPayload = {
          broker_id: toNullableUuid(record.broker_id),
          assigned_agent_id: toNullableUuid(record.assigned_agent_id),
          user_id: null,
          full_name: record.full_name,
          email: record.email,
          phone: record.phone,
          preferred_location: record.preferred_location,
          budget: record.budget,
          lead_status: record.lead_status,
          notes: encodedNotes,
        };
        const { data, error } = await supabaseAdmin
          .from('clients')
          .insert(dbPayload)
          .select()
          .single();

        if (!error && data) {
          return normalizeClientRow(data);
        }
        if (error) {
          if (error.code === '23505') {
            throw new Error('A client with this email already exists in your brokerage.');
          }
          logger.warn('[ClientService] Supabase createClient error:', error.message);
        }
      } catch (err: any) {
        if (err?.message?.includes('already exists')) throw err;
        logger.warn('[ClientService] createClient fallback:', err?.message);
      }
    }

    if (cleanEmail) {
      const dup = inMemoryClients.find(
        (c) =>
          (c.broker_id || null) === (brokerId || null) &&
          c.email === cleanEmail
      );
      if (dup) {
        throw new Error('A client with this email already exists in your brokerage.');
      }
    }

    inMemoryClients.unshift(record);
    return record;
  }

  public static async updateClient(
    id: string,
    updates: UpdateClientInput,
    scope: ClientActorScope
  ): Promise<ClientRecord> {
    const existing = await this.getClientById(id);
    if (!existing) {
      const err: any = new Error('Client not found.');
      err.statusCode = 404;
      throw err;
    }

    const isAgent = scope.role === 'agent';
    if (isAgent) {
      if (existing.assigned_agent_id !== scope.userId) {
        const err: any = new Error('You can only edit clients assigned to you.');
        err.statusCode = 403;
        throw err;
      }
      if (
        updates.assigned_agent_id !== undefined &&
        updates.assigned_agent_id !== scope.userId
      ) {
        const err: any = new Error('Only Managing Brokers can reassign clients.');
        err.statusCode = 403;
        throw err;
      }
    } else if (!scope.isAdmin && scope.brokerId && existing.broker_id && existing.broker_id !== scope.brokerId) {
      const err: any = new Error('Access denied for this client record.');
      err.statusCode = 403;
      throw err;
    }

    const nowIso = new Date().toISOString();
    const patch: Record<string, any> = { updated_at: nowIso };
    if (updates.full_name !== undefined) patch.full_name = updates.full_name.trim();
    if (updates.email !== undefined) patch.email = normalizeEmail(updates.email);
    if (updates.phone !== undefined) patch.phone = updates.phone ? updates.phone.trim() : null;
    if (updates.preferred_location !== undefined) {
      patch.preferred_location = updates.preferred_location ? updates.preferred_location.trim() : null;
    }
    if (updates.budget !== undefined) patch.budget = updates.budget ? updates.budget.trim() : null;
    if (updates.lead_status !== undefined) patch.lead_status = updates.lead_status;
    if (
      updates.notes !== undefined ||
      updates.property_id !== undefined ||
      updates.property_title !== undefined
    ) {
      const nextNotes = updates.notes !== undefined ? updates.notes : existing.notes;
      const nextPropertyId =
        updates.property_id !== undefined ? updates.property_id : existing.property_id;
      const nextPropertyTitle =
        updates.property_title !== undefined ? updates.property_title : existing.property_title;
      patch.notes = encodeClientNotes(nextNotes, {
        property_id: nextPropertyId || null,
        property_title: nextPropertyTitle || null,
      });
    }
    if (!isAgent && updates.assigned_agent_id !== undefined) {
      patch.assigned_agent_id = updates.assigned_agent_id || null;
    }

    if (isSupabaseConfigured && toNullableUuid(id)) {
      try {
        const dbPatch = {
          ...patch,
          ...(patch.assigned_agent_id !== undefined
            ? { assigned_agent_id: toNullableUuid(patch.assigned_agent_id) }
            : {}),
        };
        const { data, error } = await supabaseAdmin
          .from('clients')
          .update(dbPatch)
          .eq('id', id)
          .select()
          .single();

        if (!error && data) {
          return normalizeClientRow(data);
        }
        if (error) {
          if (error.code === '23505') {
            const dupErr: any = new Error('Another client in your brokerage already uses this email.');
            dupErr.statusCode = 409;
            throw dupErr;
          }
          logger.warn('[ClientService] Supabase updateClient error:', error.message);
        }
      } catch (err: any) {
        if (err?.statusCode) throw err;
        logger.warn('[ClientService] updateClient fallback:', err?.message);
      }
    }

    const updated = normalizeClientRow({ ...existing, ...patch });
    inMemoryClients = inMemoryClients.map((c) => (c.id === id ? updated : c));
    return updated;
  }

  public static async deleteClient(id: string, scope: ClientActorScope): Promise<boolean> {
    if (scope.role === 'agent') {
      const err: any = new Error('Only Managing Brokers or Admins can delete client records.');
      err.statusCode = 403;
      throw err;
    }

    const existing = await this.getClientById(id);
    if (!existing) return false;

    if (!scope.isAdmin && scope.brokerId && existing.broker_id && existing.broker_id !== scope.brokerId) {
      const err: any = new Error('Access denied for this client record.');
      err.statusCode = 403;
      throw err;
    }

    if (isSupabaseConfigured && toNullableUuid(id)) {
      try {
        const { error } = await supabaseAdmin.from('clients').delete().eq('id', id);
        if (!error) return true;
        logger.warn('[ClientService] Supabase deleteClient error:', error.message);
      } catch (err: any) {
        logger.warn('[ClientService] deleteClient fallback:', err?.message);
      }
    }

    const before = inMemoryClients.length;
    inMemoryClients = inMemoryClients.filter((c) => c.id !== id);
    return inMemoryClients.length < before;
  }

  /**
   * Non-clobbering upsert triggered when an inquiry or appointment is created.
   * Only fills blank fields on existing clients so manual Agent/Broker edits are preserved.
   */
  public static async upsertFromLead(lead: {
    broker_id?: string | null;
    assigned_agent_id?: string | null;
    user_id?: string | null;
    full_name?: string | null;
    email?: string | null;
    phone?: string | null;
    preferred_location?: string | null;
    lead_status?: ClientLeadStatus;
  }): Promise<ClientRecord | null> {
    const cleanEmail = normalizeEmail(lead.email);
    const cleanName = String(lead.full_name || '').trim();
    if (!cleanEmail && !cleanName) return null;

    const brokerId = lead.broker_id || null;
    const nowIso = new Date().toISOString();

    if (isSupabaseConfigured && cleanEmail) {
      try {
        const brokerUuid = toNullableUuid(brokerId);
        let lookup = supabaseAdmin
          .from('clients')
          .select('*')
          .ilike('email', cleanEmail);
        lookup = brokerUuid ? lookup.eq('broker_id', brokerUuid) : lookup.is('broker_id', null);

        const { data: existing } = await lookup.maybeSingle();
        if (existing) {
          const patch: Record<string, any> = { updated_at: nowIso };
          if (!existing.phone && lead.phone) patch.phone = String(lead.phone).trim();
          if (!existing.assigned_agent_id && toNullableUuid(lead.assigned_agent_id)) {
            patch.assigned_agent_id = toNullableUuid(lead.assigned_agent_id);
          }
          if (!existing.user_id && toNullableUuid(lead.user_id)) {
            patch.user_id = toNullableUuid(lead.user_id);
          }
          if (!existing.preferred_location && lead.preferred_location) {
            patch.preferred_location = String(lead.preferred_location).trim();
          }
          const { data: updated } = await supabaseAdmin
            .from('clients')
            .update(patch)
            .eq('id', existing.id)
            .select()
            .single();
          return updated ? normalizeClientRow(updated) : normalizeClientRow(existing);
        }

        const { data: inserted, error } = await supabaseAdmin
          .from('clients')
          .insert({
            broker_id: brokerUuid,
            assigned_agent_id: toNullableUuid(lead.assigned_agent_id),
            user_id: toNullableUuid(lead.user_id),
            full_name: cleanName || 'Client',
            email: cleanEmail,
            phone: lead.phone ? String(lead.phone).trim() : null,
            preferred_location: lead.preferred_location ? String(lead.preferred_location).trim() : null,
            lead_status: lead.lead_status || 'NEW',
          })
          .select()
          .single();

        if (!error && inserted) return normalizeClientRow(inserted);
      } catch (err: any) {
        logger.warn('[ClientService] upsertFromLead warning:', err?.message);
      }
    }

    const existingLocal = cleanEmail
      ? inMemoryClients.find(
          (c) => (c.broker_id || null) === (brokerId || null) && c.email === cleanEmail
        )
      : null;

    if (existingLocal) {
      const merged = normalizeClientRow({
        ...existingLocal,
        phone: existingLocal.phone || (lead.phone ? String(lead.phone).trim() : null),
        assigned_agent_id: existingLocal.assigned_agent_id || lead.assigned_agent_id || null,
        user_id: existingLocal.user_id || lead.user_id || null,
        preferred_location: existingLocal.preferred_location || lead.preferred_location || null,
        updated_at: nowIso,
      });
      inMemoryClients = inMemoryClients.map((c) => (c.id === existingLocal.id ? merged : c));
      return merged;
    }

    const created = normalizeClientRow({
      id: crypto.randomUUID(),
      broker_id: brokerId,
      assigned_agent_id: lead.assigned_agent_id || null,
      user_id: lead.user_id || null,
      full_name: cleanName || 'Client',
      email: cleanEmail,
      phone: lead.phone ? String(lead.phone).trim() : null,
      preferred_location: lead.preferred_location ? String(lead.preferred_location).trim() : null,
      lead_status: lead.lead_status || 'NEW',
      notes: null,
      created_at: nowIso,
      updated_at: nowIso,
    });
    inMemoryClients.unshift(created);
    return created;
  }
}
