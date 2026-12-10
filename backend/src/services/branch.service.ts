import crypto from 'crypto';
import { supabaseAdmin, isSupabaseConfigured } from '../config/supabase';
import logger from '../utils/logger';
import type { CreateBranchInput, UpdateBranchInput } from '../schemas/branch.schema';

export interface BranchRecord {
  id: string;
  name: string;
  address: string;
  phone: string;
  email: string;
  office_hours: string;
  is_active: boolean;
  broker_count?: number;
  agent_count?: number;
  created_at: string;
  updated_at: string;
}

export class BranchServiceError extends Error {
  statusCode: number;
  details?: Record<string, unknown>;
  constructor(message: string, statusCode = 400, details?: Record<string, unknown>) {
    super(message);
    this.name = 'BranchServiceError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

const DEFAULT_BRANCHES: Omit<BranchRecord, 'created_at' | 'updated_at'>[] = [
  {
    id: 'branch-marikina-main',
    name: 'Marikina (Main)',
    address: '26 Domitilla St., Provident Village, Tañong, Marikina City',
    phone: '+63 917 320 6778',
    email: 'marikina@humanshelter.info',
    office_hours: 'Mon–Fri, 8:30 AM – 5:30 PM',
    is_active: true,
    broker_count: 0,
    agent_count: 0,
  },
  {
    id: 'branch-pampanga',
    name: 'Pampanga',
    address: 'MacArthur Highway, San Fernando, Pampanga',
    phone: '+63 917 320 6778',
    email: 'pampanga@humanshelter.info',
    office_hours: 'Mon–Fri, 8:30 AM – 5:30 PM',
    is_active: true,
    broker_count: 0,
    agent_count: 0,
  },
  {
    id: 'branch-tarlac',
    name: 'Tarlac',
    address: 'McArthur Highway, Tarlac City, Tarlac',
    phone: '+63 917 320 6778',
    email: 'tarlac@humanshelter.info',
    office_hours: 'Mon–Fri, 8:30 AM – 5:30 PM',
    is_active: true,
    broker_count: 0,
    agent_count: 0,
  },
  {
    id: 'branch-batangas',
    name: 'Batangas',
    address: 'National Highway, Lipa City, Batangas',
    phone: '+63 917 320 6778',
    email: 'batangas@humanshelter.info',
    office_hours: 'Mon–Fri, 8:30 AM – 5:30 PM',
    is_active: true,
    broker_count: 0,
    agent_count: 0,
  },
  {
    id: 'branch-bulacan',
    name: 'Bulacan',
    address: 'MacArthur Highway, Malolos, Bulacan',
    phone: '+63 917 320 6778',
    email: 'bulacan@humanshelter.info',
    office_hours: 'Mon–Fri, 8:30 AM – 5:30 PM',
    is_active: true,
    broker_count: 0,
    agent_count: 0,
  },
  {
    id: 'branch-cavite',
    name: 'Cavite',
    address: 'Aguinaldo Highway, Imus, Cavite',
    phone: '+63 917 320 6778',
    email: 'cavite@humanshelter.info',
    office_hours: 'Mon–Fri, 8:30 AM – 5:30 PM',
    is_active: true,
    broker_count: 0,
    agent_count: 0,
  },
];

function buildInitialInMemoryBranches(): BranchRecord[] {
  const now = new Date().toISOString();
  return DEFAULT_BRANCHES.map((b) => ({
    ...b,
    created_at: now,
    updated_at: now,
  }));
}

let inMemoryBranches: BranchRecord[] = buildInitialInMemoryBranches();

export class BranchService {
  public static resetInMemoryBranchesForTests(): void {
    inMemoryBranches = buildInitialInMemoryBranches();
  }

  public static async listBranches(includeInactive = false): Promise<BranchRecord[]> {
    if (isSupabaseConfigured) {
      try {
        let query = supabaseAdmin.from('branches').select('*').order('name', { ascending: true });
        if (!includeInactive) {
          query = query.eq('is_active', true);
        }
        const { data, error } = await query;
        if (!error && Array.isArray(data)) {
          const { data: profiles } = await supabaseAdmin
            .from('profiles')
            .select('role, branch_id, branch_name')
            .in('role', ['broker', 'agent']);

          return data.map((row: any) => {
            const matches = (profiles || []).filter(
              (p: any) =>
                (p.branch_id && p.branch_id === row.id) ||
                (p.branch_name && String(p.branch_name).trim().toLowerCase() === String(row.name).trim().toLowerCase())
            );
            return {
              ...row,
              broker_count: matches.filter((p: any) => p.role === 'broker').length,
              agent_count: matches.filter((p: any) => p.role === 'agent').length,
            };
          });
        }
        if (error) {
          logger.warn('[BranchService] Supabase listBranches fallback:', error.message);
        }
      } catch (err: any) {
        logger.warn('[BranchService] Supabase listBranches exception:', err.message);
      }
    }

    return inMemoryBranches
      .filter((b) => includeInactive || b.is_active)
      .map((b) => ({ ...b }));
  }

  public static async getBranchById(id: string): Promise<BranchRecord | null> {
    if (!id) return null;
    if (isSupabaseConfigured) {
      const { data, error } = await supabaseAdmin
        .from('branches')
        .select('*')
        .eq('id', id)
        .single();
      if (!error && data) return data as BranchRecord;
    }
    const found = inMemoryBranches.find((b) => b.id === id);
    return found ? { ...found } : null;
  }

  public static async getBranchAddressByName(branchName?: string | null): Promise<string> {
    const normalized = String(branchName || '').trim().toLowerCase();
    if (!normalized) return '';
    const all = await this.listBranches(true);
    const match = all.find((b) => b.name.trim().toLowerCase() === normalized);
    return match?.address || '';
  }

  public static async getAssignedStaffCount(branchId: string, branchName?: string): Promise<{ brokers: number; agents: number }> {
    if (isSupabaseConfigured) {
      const { data } = await supabaseAdmin
        .from('profiles')
        .select('role, branch_id, branch_name')
        .in('role', ['broker', 'agent']);
      const matches = (data || []).filter(
        (p: any) =>
          (p.branch_id && p.branch_id === branchId) ||
          (branchName && p.branch_name && String(p.branch_name).trim().toLowerCase() === branchName.trim().toLowerCase())
      );
      return {
        brokers: matches.filter((p: any) => p.role === 'broker').length,
        agents: matches.filter((p: any) => p.role === 'agent').length,
      };
    }

    const found = inMemoryBranches.find((b) => b.id === branchId);
    return {
      brokers: found?.broker_count || 0,
      agents: found?.agent_count || 0,
    };
  }

  public static async createBranch(input: CreateBranchInput): Promise<BranchRecord> {
    const all = await this.listBranches(true);
    const duplicate = all.find(
      (b) => b.name.trim().toLowerCase() === input.name.trim().toLowerCase()
    );
    if (duplicate) {
      throw new BranchServiceError(`A branch named "${input.name}" already exists.`, 409);
    }

    const now = new Date().toISOString();
    if (isSupabaseConfigured) {
      const { data, error } = await supabaseAdmin
        .from('branches')
        .insert({
          name: input.name.trim(),
          address: input.address.trim(),
          phone: input.phone || '',
          email: input.email || '',
          office_hours: input.office_hours || 'Mon–Fri, 8:30 AM – 5:30 PM',
          is_active: input.is_active ?? true,
          updated_at: now,
        })
        .select('*')
        .single();

      if (error) {
        if (error.code === '23505') {
          throw new BranchServiceError(`A branch named "${input.name}" already exists.`, 409);
        }
        throw new BranchServiceError(`Failed to create branch: ${error.message}`, 500);
      }
      return { ...(data as BranchRecord), broker_count: 0, agent_count: 0 };
    }

    const created: BranchRecord = {
      id: `branch-${crypto.randomUUID().slice(0, 8)}`,
      name: input.name.trim(),
      address: input.address.trim(),
      phone: input.phone || '',
      email: input.email || '',
      office_hours: input.office_hours || 'Mon–Fri, 8:30 AM – 5:30 PM',
      is_active: input.is_active ?? true,
      broker_count: 0,
      agent_count: 0,
      created_at: now,
      updated_at: now,
    };
    inMemoryBranches.push(created);
    return { ...created };
  }

  public static async updateBranch(id: string, input: UpdateBranchInput): Promise<BranchRecord> {
    const existing = await this.getBranchById(id);
    if (!existing) {
      throw new BranchServiceError('Branch not found.', 404);
    }

    if (input.name && input.name.trim().toLowerCase() !== existing.name.trim().toLowerCase()) {
      const all = await this.listBranches(true);
      const duplicate = all.find(
        (b) => b.id !== id && b.name.trim().toLowerCase() === input.name!.trim().toLowerCase()
      );
      if (duplicate) {
        throw new BranchServiceError(`A branch named "${input.name}" already exists.`, 409);
      }
    }

    const now = new Date().toISOString();
    const patch = {
      name: input.name !== undefined ? input.name.trim() : existing.name,
      address: input.address !== undefined ? input.address.trim() : existing.address,
      phone: input.phone !== undefined ? input.phone : existing.phone,
      email: input.email !== undefined ? input.email : existing.email,
      office_hours: input.office_hours !== undefined ? input.office_hours : existing.office_hours,
      is_active: input.is_active !== undefined ? input.is_active : existing.is_active,
      updated_at: now,
    };

    if (isSupabaseConfigured) {
      const { data, error } = await supabaseAdmin
        .from('branches')
        .update(patch)
        .eq('id', id)
        .select('*')
        .single();
      if (error) {
        throw new BranchServiceError(`Failed to update branch: ${error.message}`, 500);
      }
      if (patch.name !== existing.name) {
        await supabaseAdmin
          .from('profiles')
          .update({ branch_name: patch.name })
          .eq('branch_id', id);
      }
      return data as BranchRecord;
    }

    inMemoryBranches = inMemoryBranches.map((b) => (b.id === id ? { ...b, ...patch } : b));
    return { ...existing, ...patch };
  }

  public static async deleteBranch(id: string): Promise<{ deletedId: string }> {
    const existing = await this.getBranchById(id);
    if (!existing) {
      throw new BranchServiceError('Branch not found.', 404);
    }

    const counts = await this.getAssignedStaffCount(id, existing.name);
    const totalStaff = counts.brokers + counts.agents;
    if (totalStaff > 0) {
      throw new BranchServiceError(
        `Cannot delete "${existing.name}" because ${counts.brokers} broker(s) and ${counts.agents} agent(s) are still assigned to it. Move them to another branch first.`,
        409,
        { assignedStaff: counts }
      );
    }

    if (isSupabaseConfigured) {
      const { error } = await supabaseAdmin.from('branches').delete().eq('id', id);
      if (error) {
        throw new BranchServiceError(`Failed to delete branch: ${error.message}`, 500);
      }
      return { deletedId: id };
    }

    inMemoryBranches = inMemoryBranches.filter((b) => b.id !== id);
    return { deletedId: id };
  }
}

export default BranchService;
