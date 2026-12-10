import crypto from 'crypto';
import { Response } from 'express';
import { supabaseAdmin, isSupabaseConfigured } from '../config/supabase';
import { config } from '../config';
import { SessionService } from '../services/session.service';
import { AuditService } from '../services/audit.service';
import { BranchService } from '../services/branch.service';
import { createWelcomeCredentialToken } from '../utils/credentialToken.utils';
import { broadcastAdminUsersChanged } from '../services/adminUsersWs.service';
import { GmailService } from '../services/gmail.service';
import { AccountDeletionService, AccountDeletionError } from '../services/accountDeletion.service';
import { RoleChangeSafetyService, RoleChangeSafetyError, type UserRole } from '../services/roleChangeSafety.service';
import { AuthenticatedRequest, invalidateAuthCache } from '../middleware/auth.middleware';
import type { ApiResponse } from '../types/api';

const DEFAULT_BROKERAGE_ID = '00000000-0000-0000-0000-000000000001';

function generateTemporaryPassword(): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%^&*';
  const all = upper + lower + digits + symbols;
  const pick = (chars: string) => chars[crypto.randomInt(0, chars.length)];
  const required = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  const rest = Array.from({ length: 10 }, () => pick(all));
  const combined = [...required, ...rest];
  for (let i = combined.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [combined[i], combined[j]] = [combined[j], combined[i]];
  }
  return combined.join('');
}

const OPTIONAL_PROFILE_COLUMNS = new Set([
  'branch_name',
  'first_name',
  'second_name',
  'middle_name',
  'last_name',
]);

export async function upsertProfileWithSchemaFallback(
  client: any,
  payload: Record<string, any>
): Promise<{ error: any }> {
  const workingPayload = { ...payload };
  for (let attempt = 0; attempt <= OPTIONAL_PROFILE_COLUMNS.size; attempt += 1) {
    const { error } = await client.from('profiles').upsert(workingPayload);
    if (!error) return { error: null };

    const msg = String(error.message || '');
    const match = msg.match(/Could not find the '([^']+)' column/i);
    const missingCol = match?.[1];
    if (missingCol && OPTIONAL_PROFILE_COLUMNS.has(missingCol) && missingCol in workingPayload) {
      delete workingPayload[missingCol];
      continue;
    }

    return { error };
  }
  return { error: new Error('Failed to save user profile after schema fallback retries.') };
}

export async function getAuthSignInMap(): Promise<Map<string, boolean>> {
  const map = new Map<string, boolean>();
  if (!isSupabaseConfigured) return map;
  try {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({
      page: 1,
      perPage: 1000,
    });
    if (!error && Array.isArray(data?.users)) {
      for (const u of data.users) {
        if (u?.id) {
          map.set(u.id, Boolean(u.last_sign_in_at));
        }
      }
    }
  } catch {
    // Non-blocking fallback: default to false if Auth listUsers is unavailable
  }
  return map;
}

export class AdminController {
  /**
   * POST /api/admin/users
   * Directly create a Broker, Agent, or Admin account with a one-time temporary password
   */
  public static async createUser(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const {
        fullName,
        firstName,
        secondName,
        middleName,
        lastName,
        email,
        phone,
        role,
        supervising_broker_id,
        temporaryPassword: customPassword,
        prc_license_no,
        branch_name,
        verification_status: requestedVerificationStatus,
        can_create_listings = false,
        permission_grants,
      } = req.body || {};

      const cleanFirstName = String(firstName || '').trim() || null;
      const cleanSecondName = String(secondName || '').trim() || null;
      const cleanMiddleName = String(middleName || '').trim() || null;
      const cleanLastName = String(lastName || '').trim() || null;
      const composedFromParts = [cleanFirstName, cleanSecondName, cleanMiddleName, cleanLastName]
        .filter(Boolean)
        .join(' ')
        .trim();

      const cleanEmail = String(email || '').trim().toLowerCase();
      const cleanName = composedFromParts || String(fullName || '').trim();
      const cleanPhone = String(phone || '').trim();
      const cleanRole = String(role || '').trim().toLowerCase() as 'broker' | 'agent' | 'client' | 'sales_admin' | 'admin';
      const cleanSupervisingBrokerId = String(supervising_broker_id || '').trim() || null;

      if (!cleanName || !cleanEmail || !cleanPhone || !['broker', 'agent', 'client', 'sales_admin', 'admin'].includes(cleanRole)) {
        res.status(400).json({
          success: false,
          error: 'Full name, valid email, phone, and role (broker, agent, client, sales_admin, or admin) are required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (cleanRole === 'agent' && !cleanSupervisingBrokerId) {
        res.status(400).json({
          success: false,
          error: 'Please assign a supervising broker for this agent.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const temporaryPassword =
        typeof customPassword === 'string' && customPassword.trim() ? customPassword.trim() : generateTemporaryPassword();
      const nowIso = new Date().toISOString();
      const requestedStatusUpper = String(requestedVerificationStatus || '').trim().toUpperCase();
      const verificationStatus =
        (cleanRole === 'agent' || cleanRole === 'broker') &&
          (requestedStatusUpper === 'VERIFIED' || requestedStatusUpper === 'PENDING')
          ? requestedStatusUpper
          : cleanRole === 'agent'
            ? 'PENDING'
            : 'VERIFIED';
      const canCreateListings =
        cleanRole === 'agent' && Boolean(can_create_listings || permission_grants?.create_listings);
      const canEditListings =
        cleanRole === 'agent' &&
        Boolean(
          permission_grants?.edit_listings !== undefined
            ? permission_grants.edit_listings
            : canCreateListings
        );
      const cleanPrc =
        cleanRole === 'broker' || cleanRole === 'agent'
          ? String(prc_license_no || '').trim() || null
          : null;
      const cleanBranchName =
        cleanRole === 'broker'
          ? String(branch_name || '').trim() || null
          : null;

      let userId = `usr-${cleanRole}-${Date.now()}`;

      if (isSupabaseConfigured) {
        if (cleanRole === 'agent' && cleanSupervisingBrokerId) {
          const { data: brokerRow } = await supabaseAdmin
            .from('profiles')
            .select('id, role')
            .eq('id', cleanSupervisingBrokerId)
            .eq('role', 'broker')
            .maybeSingle();

          if (!brokerRow) {
            res.status(400).json({
              success: false,
              error: 'Selected supervising broker was not found.',
              timestamp: new Date().toISOString(),
            });
            return;
          }
        }

        const { data: existingProfile } = await supabaseAdmin
          .from('profiles')
          .select('id')
          .eq('email', cleanEmail)
          .maybeSingle();

        if (existingProfile) {
          res.status(409).json({
            success: false,
            error: 'An account with this email already exists.',
            timestamp: new Date().toISOString(),
          });
          return;
        }

        const { data: authUser, error: authError } = await supabaseAdmin.auth.admin.createUser({
          email: cleanEmail,
          password: temporaryPassword,
          email_confirm: true,
          user_metadata: {
            full_name: cleanName,
            first_name: cleanFirstName,
            second_name: cleanSecondName,
            middle_name: cleanMiddleName,
            last_name: cleanLastName,
            branch_name: cleanBranchName,
            role: cleanRole,
          },
        });

        if (authError || !authUser?.user?.id) {
          const msg = authError?.message || 'Failed to create authentication account.';
          const status = msg.toLowerCase().includes('already') ? 409 : 500;
          res.status(status).json({
            success: false,
            error: status === 409 ? 'An account with this email already exists.' : msg,
            timestamp: new Date().toISOString(),
          });
          return;
        }

        userId = authUser.user.id;

        const profilePayload: Record<string, any> = {
          id: userId,
          email: cleanEmail,
          full_name: cleanName,
          first_name: cleanFirstName,
          second_name: cleanSecondName,
          middle_name: cleanMiddleName,
          last_name: cleanLastName,
          phone: cleanPhone,
          role: cleanRole,
          verification_status: verificationStatus,
          prc_license_no: cleanPrc,
          branch_name: cleanBranchName,
          updated_at: nowIso,
        };

        if (cleanRole === 'agent') {
          profilePayload.brokerage_id = DEFAULT_BROKERAGE_ID;
          profilePayload.supervising_broker_id = cleanSupervisingBrokerId;
          profilePayload.access_tier = 'standard_agent';
          profilePayload.can_create_listings = canCreateListings;
          profilePayload.membership_status = 'active';
          profilePayload.onboarding_status = 'incomplete';
          profilePayload.routing_availability = 'paused';
        }

        const { error: profileError } = await upsertProfileWithSchemaFallback(
          supabaseAdmin,
          profilePayload
        );

        if (profileError) {
          // Roll back auth user so no orphan account remains
          try {
            await supabaseAdmin.auth.admin.deleteUser(userId);
          } catch {
            // Best-effort rollback
          }
          res.status(500).json({
            success: false,
            error: `Failed to save user profile: ${profileError.message}`,
            timestamp: new Date().toISOString(),
          });
          return;
        }

        if (cleanRole === 'agent') {
          await supabaseAdmin.from('brokerage_memberships').upsert({
            brokerage_id: DEFAULT_BROKERAGE_ID,
            agent_id: userId,
            supervising_broker_id: cleanSupervisingBrokerId,
            membership_status: 'active',
            onboarding_status: 'incomplete',
            routing_availability: 'paused',
            can_create_listings: canCreateListings,
            access_tier: 'standard_agent',
            invited_by: cleanSupervisingBrokerId || req.user?.id || null,
          });

          await supabaseAdmin.from('agent_permission_grants').upsert([
            {
              brokerage_id: DEFAULT_BROKERAGE_ID,
              agent_id: userId,
              permission_key: 'create_listings',
              granted: canCreateListings,
              granted_by: req.user?.id || null,
              updated_at: nowIso,
            },
            {
              brokerage_id: DEFAULT_BROKERAGE_ID,
              agent_id: userId,
              permission_key: 'edit_listings',
              granted: canEditListings,
              granted_by: req.user?.id || null,
              updated_at: nowIso,
            },
          ]);
        }
      }

      const origin = Array.isArray(config.clientOrigin) ? config.clientOrigin[0] : config.clientOrigin;
      const loginUrl = `${origin}/login?email=${encodeURIComponent(cleanEmail)}`;
      const welcomeToken = createWelcomeCredentialToken({
        email: cleanEmail,
        fullName: cleanName,
        role: cleanRole,
        temporaryPassword,
      });
      const credentialsUrl = `${origin}/welcome-credentials?token=${encodeURIComponent(welcomeToken)}`;
      let emailSent = false;
      try {
        const emailResult = await GmailService.sendAdminCreatedAccountEmail({
          to: cleanEmail,
          fullName: cleanName,
          role: cleanRole,
          temporaryPassword,
          loginUrl,
          credentialsUrl,
        });
        emailSent = Boolean(emailResult?.success);
      } catch {
        emailSent = false;
      }

      void AuditService.recordEvent({
        eventType: 'admin.user_created',
        actorId: req.user?.id || 'admin',
        actorType: 'human',
        targetType: 'user_profile',
        targetId: userId,
        outcome: 'success',
        reason: 'Administrative user creation',
        newValues: {
          email: cleanEmail,
          role: cleanRole,
          supervising_broker_id: cleanRole === 'agent' ? cleanSupervisingBrokerId : null,
          emailSent,
        },
      });

      const createdUser = {
        id: userId,
        email: cleanEmail,
        full_name: cleanName,
        fullName: cleanName,
        first_name: cleanFirstName,
        second_name: cleanSecondName,
        middle_name: cleanMiddleName,
        last_name: cleanLastName,
        phone: cleanPhone,
        role: cleanRole,
        supervising_broker_id: cleanRole === 'agent' ? cleanSupervisingBrokerId : null,
        prc_license_no: cleanPrc,
        branch_name: cleanBranchName,
        verification_status: verificationStatus,
        status: 'active',
        created_at: nowIso,
      };

      res.status(201).json({
        success: true,
        data: {
          user: createdUser,
          temporaryPassword,
          emailSent,
        },
        message: emailSent
          ? `${cleanRole.charAt(0).toUpperCase() + cleanRole.slice(1)} account created and welcome email sent.`
          : `${cleanRole.charAt(0).toUpperCase() + cleanRole.slice(1)} account created. Copy the temporary password to share manually.`,
        timestamp: new Date().toISOString(),
      });
      broadcastAdminUsersChanged({ action: 'user_created', userId, role: cleanRole });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to create user account.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * GET /api/admin/users/stats
   * Aggregated user management statistics for executive KPI strip
   */
  public static async getUserStats(_req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      if (!isSupabaseConfigured) {
        res.status(200).json({
          success: true,
          data: {
            totalUsers: 4,
            activeToday: 4,
            pendingAccreditation: 1,
            suspendedAccounts: 0,
          },
          message: 'Admin user statistics loaded (development mock).',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      // Total count
      const { count: totalUsers } = await supabaseAdmin
        .from('profiles')
        .select('*', { count: 'exact', head: true });

      // Suspended count
      const { count: suspendedAccounts } = await supabaseAdmin
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .eq('verification_status', 'SUSPENDED');

      // Pending accreditation count (agents with missing prc or pending verification)
      const { count: pendingAccreditation } = await supabaseAdmin
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .eq('role', 'agent')
        .or('verification_status.eq.PENDING,prc_license_no.is.null');

      const activeToday = Math.max(0, (totalUsers || 0) - (suspendedAccounts || 0));

      res.status(200).json({
        success: true,
        data: {
          totalUsers: totalUsers || 0,
          activeToday,
          pendingAccreditation: pendingAccreditation || 0,
          suspendedAccounts: suspendedAccounts || 0,
        },
        message: 'Admin user statistics loaded successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to load user statistics.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * GET /api/admin/users
   * List all user profiles with administrative metadata, search, and pagination
   */
  public static async listUsers(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '15'), 10) || 15));
      const search = String(req.query.search || '').trim().toLowerCase();
      const roleFilter = String(req.query.role || '').trim();
      const statusFilter = String(req.query.status || '').trim().toLowerCase();

      if (!isSupabaseConfigured) {
        let mockUsers = [
          {
            id: 'usr-admin-1',
            email: 'admin@pt.com',
            full_name: 'System Administrator',
            fullName: 'System Administrator',
            role: 'admin',
            verification_status: 'VERIFIED',
            status: 'active',
            created_at: new Date(Date.now() - 30 * 86400000).toISOString(),
          },
          {
            id: 'usr-broker-1',
            email: 'broker@pt.com',
            full_name: 'Principal Broker',
            fullName: 'Principal Broker',
            role: 'broker',
            verification_status: 'VERIFIED',
            status: 'active',
            created_at: new Date(Date.now() - 20 * 86400000).toISOString(),
          },
          {
            id: 'usr-agent-1',
            email: 'agent@pt.com',
            full_name: 'Licensed Agent Vance',
            fullName: 'Licensed Agent Vance',
            role: 'agent',
            verification_status: 'VERIFIED',
            status: 'active',
            prc_license_no: '0098765',
            created_at: new Date(Date.now() - 10 * 86400000).toISOString(),
          },
          {
            id: 'usr-client-1',
            email: 'client@pt.com',
            full_name: 'Investor Clara',
            fullName: 'Investor Clara',
            role: 'client',
            verification_status: 'VERIFIED',
            status: 'active',
            created_at: new Date(Date.now() - 2 * 86400000).toISOString(),
          },
        ];

        if (search) {
          mockUsers = mockUsers.filter(
            (u) =>
              (u.full_name && u.full_name.toLowerCase().includes(search)) ||
              (u.email && u.email.toLowerCase().includes(search))
          );
        }

        if (roleFilter && roleFilter !== 'all') {
          if (roleFilter === 'admin') {
            mockUsers = mockUsers.filter((u) => u.role === 'admin' || u.role === 'sales_admin');
          } else {
            mockUsers = mockUsers.filter((u) => u.role === roleFilter);
          }
        }

        if (statusFilter === 'archived') {
          mockUsers = mockUsers.filter((u) => u.verification_status === 'ARCHIVED');
        } else {
          mockUsers = mockUsers.filter((u) => u.verification_status !== 'ARCHIVED');
          if (statusFilter && statusFilter !== 'all') {
            mockUsers = mockUsers.filter((u) => {
              if (statusFilter === 'suspended') return u.status === 'suspended' || u.verification_status === 'SUSPENDED';
              if (statusFilter === 'active') return (u.status === 'active' || !u.status) && u.verification_status !== 'SUSPENDED';
              if (statusFilter === 'pending') return u.verification_status === 'PENDING' || !u.prc_license_no;
              return true;
            });
          }
        }

        const total = mockUsers.length;
        const startIndex = (page - 1) * limit;
        const pagedUsers = mockUsers.slice(startIndex, startIndex + limit);

        res.status(200).json({
          success: true,
          data: {
            users: pagedUsers,
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit) || 1,
          },
          message: 'Admin users loaded (development mock).',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      let query = supabaseAdmin
        .from('profiles')
        .select('*', { count: 'exact' });

      if (search) {
        query = query.or(`full_name.ilike.%${search}%,email.ilike.%${search}%`);
      }

      if (roleFilter && roleFilter !== 'all') {
        if (roleFilter === 'admin') {
          query = query.in('role', ['admin', 'sales_admin']);
        } else {
          query = query.eq('role', roleFilter);
        }
      }

      if (statusFilter === 'archived') {
        query = query.eq('verification_status', 'ARCHIVED');
      } else {
        query = query.neq('verification_status', 'ARCHIVED');
        if (statusFilter && statusFilter !== 'all') {
          if (statusFilter === 'suspended') {
            query = query.eq('verification_status', 'SUSPENDED');
          } else if (statusFilter === 'active') {
            query = query.neq('verification_status', 'SUSPENDED');
          } else if (statusFilter === 'pending') {
            query = query.or('verification_status.eq.PENDING,prc_license_no.is.null');
          }
        }
      }

      const from = (page - 1) * limit;
      const to = from + limit - 1;

      const [queryResult, signInMap] = await Promise.all([
        query.order('created_at', { ascending: false }).range(from, to),
        getAuthSignInMap(),
      ]);

      const { data, error, count } = queryResult;

      if (error) {
        throw new Error(error.message);
      }

      const users = (data || []).map((u: any) => ({
        ...u,
        fullName: u.full_name || u.fullName || 'Unnamed',
        status: u.verification_status === 'SUSPENDED' ? 'suspended' : 'active',
        hasSignedIn: signInMap.get(u.id) ?? false,
      }));

      const total = count || 0;

      res.status(200).json({
        success: true,
        data: {
          users,
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit) || 1,
        },
        message: 'Admin users loaded successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to list users.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * PATCH /api/admin/users/:id/role
   * Modify user role
   */
  /**
   * GET /api/admin/users/:id/role-change-preview
   * Inspect unfinished work and eligibility requirements before changing a user's role
   */
  public static async previewUserRoleChange(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const rawId = req.params.id;
      const id = Array.isArray(rawId) ? rawId[0] : rawId;
      const targetRole = String(req.query?.targetRole || '').trim() as UserRole;
      const validRoles: UserRole[] = ['client', 'agent', 'broker', 'sales_admin', 'admin'];

      if (!id || !validRoles.includes(targetRole)) {
        res.status(400).json({
          success: false,
          error: `Invalid targetRole specified. Must be one of: ${validRoles.join(', ')}`,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const preview = await RoleChangeSafetyService.previewRoleChange(id, targetRole);
      res.status(200).json({
        success: true,
        data: preview,
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      const status = err instanceof RoleChangeSafetyError ? err.statusCode : 500;
      res.status(status).json({
        success: false,
        error: err.message || 'Failed to load role-change preview.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  public static async updateUserRole(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const rawId = req.params.id;
      const id = Array.isArray(rawId) ? rawId[0] : rawId;
      const { role, reason, transferTargetUserId, supervisingBrokerId } = req.body || {};

      if (!id) {
        res.status(400).json({
          success: false,
          error: 'User ID is required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      // Self-Lockout Prevention Guard
      if (req.user && req.user.id === id) {
        res.status(403).json({
          success: false,
          error: 'Self-modification forbidden: Administrators cannot modify their own role to prevent accidental lockout.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const result = await RoleChangeSafetyService.executeSafeRoleChange({
        actorId: req.user?.id || 'admin',
        targetUserId: id,
        targetRole: role as UserRole,
        reason: String(reason || '').trim(),
        transferTargetUserId,
        supervisingBrokerId,
      });

      res.status(200).json({
        success: true,
        data: result,
        message: `User role successfully updated to '${result.role}'.`,
        timestamp: new Date().toISOString(),
      });
      broadcastAdminUsersChanged({ action: 'user_role_updated', userId: id, role: result.role });
    } catch (err: any) {
      const status = err instanceof RoleChangeSafetyError ? err.statusCode : 500;
      res.status(status).json({
        success: false,
        error: err.message || 'Failed to update user role.',
        ...(err instanceof RoleChangeSafetyError && err.details ? { data: err.details } : {}),
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * GET /api/admin/users/:id/transfer-preview
   * Preview active work owned by an Agent or Broker for standalone transfer
   */
  public static async previewUserWorkTransfer(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const rawId = req.params.id;
      const id = Array.isArray(rawId) ? rawId[0] : rawId;
      if (!id) {
        res.status(400).json({
          success: false,
          error: 'User ID is required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const preview = await RoleChangeSafetyService.previewWorkTransfer(id);
      res.status(200).json({
        success: true,
        data: preview,
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      const status = err instanceof RoleChangeSafetyError ? err.statusCode : 500;
      res.status(status).json({
        success: false,
        error: err.message || 'Failed to load active work transfer preview.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/admin/users/:id/transfer-work
   * Standalone transfer of an Agent's or Broker's active work to another active Broker/Agent
   */
  public static async transferUserWork(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const rawId = req.params.id;
      const id = Array.isArray(rawId) ? rawId[0] : rawId;
      const { transferTargetUserId, supervisingBrokerId, reason } = req.body || {};

      if (!id) {
        res.status(400).json({
          success: false,
          error: 'User ID is required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const result = await RoleChangeSafetyService.executeWorkTransfer({
        actorId: req.user?.id || 'admin',
        sourceUserId: id,
        transferTargetUserId: String(transferTargetUserId || ''),
        supervisingBrokerId: String(supervisingBrokerId || ''),
        reason: String(reason || '').trim(),
      });

      res.status(200).json({
        success: true,
        data: result,
        message: `Successfully transferred ${result.transferredSummary.totalTransferred} active item(s).`,
        timestamp: new Date().toISOString(),
      });
      broadcastAdminUsersChanged({ action: 'user_work_transferred', userId: id });
    } catch (err: any) {
      const status = err instanceof RoleChangeSafetyError ? err.statusCode : 500;
      res.status(status).json({
        success: false,
        error: err.message || 'Failed to transfer active work.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * PATCH /api/admin/users/:id/credentials
   * Update a Sales Admin's login credentials and profile contact details
   */
  public static async updateUserCredentials(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const rawId = req.params.id;
      const id = Array.isArray(rawId) ? rawId[0] : rawId;
      const { fullName, email, phone = '', password = '' } = req.body || {};

      if (!id) {
        res.status(400).json({
          success: false,
          error: 'User ID is required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (req.user && req.user.id === id) {
        res.status(403).json({
          success: false,
          error: 'Cannot edit your own credentials from User Management.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const cleanName = String(fullName || '').trim();
      const cleanEmail = String(email || '').trim().toLowerCase();
      const cleanPhone = String(phone || '').trim();
      const cleanPassword = typeof password === 'string' ? password.trim() : '';
      const nowIso = new Date().toISOString();

      if (isSupabaseConfigured) {
        const { data: target, error: targetErr } = await supabaseAdmin
          .from('profiles')
          .select('id, role, email')
          .eq('id', id)
          .maybeSingle();

        if (targetErr) throw new Error(targetErr.message);
        if (!target) {
          res.status(404).json({
            success: false,
            error: 'User not found.',
            timestamp: new Date().toISOString(),
          });
          return;
        }
        if (target.role !== 'sales_admin') {
          res.status(400).json({
            success: false,
            error: 'Credential editing here is restricted to Sales Admin accounts.',
            timestamp: new Date().toISOString(),
          });
          return;
        }

        if (cleanEmail !== String(target.email || '').toLowerCase()) {
          const { data: dup } = await supabaseAdmin
            .from('profiles')
            .select('id')
            .eq('email', cleanEmail)
            .neq('id', id)
            .maybeSingle();

          if (dup) {
            res.status(409).json({
              success: false,
              error: 'Another account is already using that email address.',
              timestamp: new Date().toISOString(),
            });
            return;
          }
        }

        const authPayload: Record<string, any> = {
          email: cleanEmail,
          email_confirm: true,
          user_metadata: { full_name: cleanName },
        };
        if (cleanPassword) {
          authPayload.password = cleanPassword;
        }

        const { error: authErr } = await supabaseAdmin.auth.admin.updateUserById(id, authPayload);
        if (authErr) throw new Error(authErr.message);

        const { error: profErr } = await supabaseAdmin
          .from('profiles')
          .update({
            full_name: cleanName,
            email: cleanEmail,
            phone: cleanPhone || null,
            updated_at: nowIso,
          })
          .eq('id', id);

        if (profErr) throw new Error(profErr.message);
      }

      invalidateAuthCache(id);

      void AuditService.recordEvent({
        eventType: 'admin.sales_admin_credentials_updated',
        actorId: req.user?.id || 'admin',
        actorType: 'human',
        targetType: 'user_profile',
        targetId: id,
        outcome: 'success',
        reason: cleanPassword ? 'Updated profile and password' : 'Updated profile details',
        newValues: { full_name: cleanName, email: cleanEmail, passwordChanged: Boolean(cleanPassword) },
      });

      res.status(200).json({
        success: true,
        data: {
          id,
          full_name: cleanName,
          email: cleanEmail,
          phone: cleanPhone,
          passwordChanged: Boolean(cleanPassword),
        },
        message: 'Sales Admin credentials updated successfully.',
        timestamp: nowIso,
      });
      broadcastAdminUsersChanged({ action: 'sales_admin_updated', userId: id, role: 'sales_admin' });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to update Sales Admin credentials.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * PATCH /api/admin/users/:id/email
   * Change email address for an individual account that has never signed in yet
   */
  public static async updateInactiveUserEmail(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const rawId = req.params.id;
      const id = Array.isArray(rawId) ? rawId[0] : rawId;
      const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
      const resendWelcomeEmail = req.body?.resendWelcomeEmail !== false;

      if (!id || !cleanEmail) {
        res.status(400).json({
          success: false,
          error: 'User ID and a valid email address are required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (req.user && req.user.id === id) {
        res.status(403).json({
          success: false,
          error: 'You cannot change your own email address from User Management.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      let previousEmail = '';
      let targetName = '';
      let targetRole = 'agent';
      const nowIso = new Date().toISOString();

      if (isSupabaseConfigured) {
        const { data: target, error: targetErr } = await supabaseAdmin
          .from('profiles')
          .select('id, email, full_name, role')
          .eq('id', id)
          .maybeSingle();

        if (targetErr) throw new Error(targetErr.message);
        if (!target) {
          res.status(404).json({
            success: false,
            error: 'User not found.',
            timestamp: new Date().toISOString(),
          });
          return;
        }

        previousEmail = String(target.email || '').trim().toLowerCase();
        targetName = target.full_name || cleanEmail;
        targetRole = target.role || 'agent';

        if (cleanEmail === previousEmail) {
          res.status(400).json({
            success: false,
            error: 'New email must be different from the current email address.',
            timestamp: new Date().toISOString(),
          });
          return;
        }

        const { data: authData, error: authGetErr } = await supabaseAdmin.auth.admin.getUserById(id);
        if (authGetErr) throw new Error(authGetErr.message);
        if (authData?.user?.last_sign_in_at) {
          res.status(409).json({
            success: false,
            error: 'This account has already signed in and is active. Email changes are only allowed before first sign-in.',
            timestamp: new Date().toISOString(),
          });
          return;
        }

        const { data: dup } = await supabaseAdmin
          .from('profiles')
          .select('id')
          .eq('email', cleanEmail)
          .neq('id', id)
          .maybeSingle();

        if (dup) {
          res.status(409).json({
            success: false,
            error: 'Another account is already using that email address.',
            timestamp: new Date().toISOString(),
          });
          return;
        }
      }

      const temporaryPassword = resendWelcomeEmail ? generateTemporaryPassword() : undefined;

      if (isSupabaseConfigured) {
        const authPayload: Record<string, any> = {
          email: cleanEmail,
          email_confirm: true,
        };
        if (temporaryPassword) {
          authPayload.password = temporaryPassword;
        }

        const { error: authUpdateErr } = await supabaseAdmin.auth.admin.updateUserById(id, authPayload);
        if (authUpdateErr) {
          const msg = authUpdateErr.message || 'Failed to update authentication email.';
          const status = msg.toLowerCase().includes('already') ? 409 : 500;
          res.status(status).json({
            success: false,
            error: status === 409 ? 'Another account is already using that email address.' : msg,
            timestamp: new Date().toISOString(),
          });
          return;
        }

        const { error: profErr } = await supabaseAdmin
          .from('profiles')
          .update({ email: cleanEmail, updated_at: nowIso })
          .eq('id', id);

        if (profErr) throw new Error(profErr.message);
      }

      invalidateAuthCache(id);

      let emailSent = false;
      if (resendWelcomeEmail && temporaryPassword) {
        const origin = Array.isArray(config.clientOrigin) ? config.clientOrigin[0] : config.clientOrigin;
        const loginUrl = `${origin}/login?email=${encodeURIComponent(cleanEmail)}`;
        const welcomeToken = createWelcomeCredentialToken({
          email: cleanEmail,
          fullName: targetName,
          role: targetRole,
          temporaryPassword,
        });
        const credentialsUrl = `${origin}/welcome-credentials?token=${encodeURIComponent(welcomeToken)}`;
        try {
          const emailResult = await GmailService.sendAdminCreatedAccountEmail({
            to: cleanEmail,
            fullName: targetName,
            role: targetRole,
            temporaryPassword,
            loginUrl,
            credentialsUrl,
          });
          emailSent = Boolean(emailResult?.success);
        } catch {
          emailSent = false;
        }
      }

      void AuditService.recordEvent({
        eventType: 'admin.user_email_updated',
        actorId: req.user?.id || 'admin',
        actorType: 'human',
        targetType: 'user_profile',
        targetId: id,
        outcome: 'success',
        reason: 'Updated email for inactive account before first sign-in',
        previousValues: { email: previousEmail },
        newValues: { email: cleanEmail, resendWelcomeEmail, emailSent },
      });

      res.status(200).json({
        success: true,
        data: {
          id,
          email: cleanEmail,
          previousEmail,
          emailSent,
          ...(temporaryPassword ? { temporaryPassword } : {}),
        },
        message: emailSent
          ? `Email updated to ${cleanEmail} and welcome email sent.`
          : `Email updated to ${cleanEmail}.`,
        timestamp: nowIso,
      });
      broadcastAdminUsersChanged({ action: 'user_email_updated', userId: id, role: targetRole });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to update account email.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * PATCH /api/admin/users/:id/status
   * Suspend or activate user account
   */
  public static async updateUserStatus(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const rawId = req.params.id;
      const id = Array.isArray(rawId) ? rawId[0] : rawId;
      const rawStatus = String(req.body.status || '').trim().toUpperCase();
      const status = rawStatus === 'ACTIVE' ? 'VERIFIED' : rawStatus;
      const { reason } = req.body;

      if (!status || !['VERIFIED', 'SUSPENDED', 'PENDING', 'ARCHIVED'].includes(status)) {
        res.status(400).json({
          success: false,
          error: 'Status must be one of: VERIFIED, SUSPENDED, PENDING, or ARCHIVED.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      // Mandatory justification check for account suspension
      if (status === 'SUSPENDED' && (!reason || typeof reason !== 'string' || reason.trim().length < 5)) {
        res.status(400).json({
          success: false,
          error: 'A valid documented justification (at least 5 characters) is required to suspend an account.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      // Self-Lockout Prevention Guard
      if (req.user && req.user.id === id) {
        res.status(403).json({
          success: false,
          error: 'Self-modification forbidden: Administrators cannot modify their own account status.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (status === 'SUSPENDED' || status === 'ARCHIVED') {
        await SessionService.disableUserAccountAsync(id, 'account_disabled');
      } else if (status === 'VERIFIED') {
        await SessionService.enableUserAccountAsync(id);
      }
      invalidateAuthCache(id);

      if (isSupabaseConfigured) {
        const { error } = await supabaseAdmin
          .from('profiles')
          .update({
            verification_status: status,
            suspension_reason:
              status === 'SUSPENDED'
                ? reason || 'Administrative suspension'
                : status === 'ARCHIVED'
                  ? reason || 'Archived by administrator'
                  : null,
            updated_at: new Date().toISOString(),
          })
          .eq('id', id);

        if (error) {
          throw new Error(error.message);
        }
      }

      void AuditService.recordEvent({
        eventType:
          status === 'SUSPENDED'
            ? 'admin.account_suspended'
            : status === 'ARCHIVED'
              ? 'admin.account_archived'
              : 'admin.account_activated',
        actorId: req.user?.id || 'admin',
        actorType: 'human',
        targetType: 'user_profile',
        targetId: id,
        outcome: 'success',
        reason: reason || 'Administrative status change',
        newValues: { status },
      });

      res.status(200).json({
        success: true,
        data: { id, status },
        message: `Account status successfully updated to '${status}'.`,
        timestamp: new Date().toISOString(),
      });
      broadcastAdminUsersChanged({ action: 'user_status_updated', userId: id });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to update account status.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  private static async resolveCurrentSessionId(req: AuthenticatedRequest): Promise<string | undefined> {
    if (req.sessionId) return req.sessionId;
    const authHeader = req.headers?.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      if (token) {
        const current = await SessionService.getSessionByBearerAsync(token);
        if (current?.id) return current.id;
      }
    }
    return undefined;
  }

  /**
   * GET /api/admin/sessions
   * System-wide session overview grouped by user with KPI summary, search, filters, and pagination
   */
  public static async listSessions(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '10'), 10) || 10));
      const search = String(req.query.search || '').trim().toLowerCase();
      const roleFilter = String(req.query.role || 'all').trim().toLowerCase();
      const statusFilter = String(req.query.status || 'active').trim().toLowerCase();
      const currentSessionId = await AdminController.resolveCurrentSessionId(req);
      const currentUserId = req.user?.id;
      const nowMs = Date.now();

      const allSessions = await SessionService.listAllSessionsAsync(nowMs);
      const userIds = Array.from(new Set(allSessions.map((s) => s.userId)));

      const profileMap = new Map<string, { fullName: string; email: string; role?: string }>();
      if (isSupabaseConfigured && supabaseAdmin && userIds.length > 0) {
        try {
          const { data: profiles } = await supabaseAdmin
            .from('profiles')
            .select('id, full_name, email, role')
            .in('id', userIds);
          if (Array.isArray(profiles)) {
            for (const p of profiles) {
              profileMap.set(p.id, {
                fullName: p.full_name || p.email || 'Unknown User',
                email: p.email || 'Unavailable',
                role: p.role,
              });
            }
          }
        } catch {
          // Graceful fallback if profile lookup fails
        }
      } else {
        const mockDirectory: Record<string, { fullName: string; email: string; role: string }> = {
          'usr-admin-1': { fullName: 'System Administrator', email: 'admin@pt.com', role: 'admin' },
          'usr-broker-1': { fullName: 'Principal Broker', email: 'broker@pt.com', role: 'broker' },
          'usr-agent-1': { fullName: 'Licensed Agent Vance', email: 'agent@pt.com', role: 'agent' },
          'usr-client-1': { fullName: 'Investor Clara', email: 'client@pt.com', role: 'client' },
        };
        for (const [uid, info] of Object.entries(mockDirectory)) {
          profileMap.set(uid, info);
        }
      }

      let activeSessions = 0;
      let endedSessions = 0;
      let revocableActiveSessions = 0;
      const signedInUserSet = new Set<string>();
      const onlineUserSet = new Set<string>();

      for (const s of allSessions) {
        if (s.status === 'active') {
          activeSessions++;
          signedInUserSet.add(s.userId);
          if (s.id !== currentSessionId) {
            revocableActiveSessions++;
          }
          if (SessionService.isUserOnline(s.userId, nowMs)) {
            onlineUserSet.add(s.userId);
          }
        } else {
          endedSessions++;
        }
      }

      const groupMap = new Map<string, any>();
      for (const s of allSessions) {
        let group = groupMap.get(s.userId);
        if (!group) {
          const prof = profileMap.get(s.userId);
          group = {
            userId: s.userId,
            fullName: prof?.fullName || `User ${s.userId.slice(0, 8)}`,
            email: prof?.email || 'Unavailable',
            role: (prof?.role || s.role || 'client').toLowerCase(),
            isCurrentUser: Boolean(currentUserId && s.userId === currentUserId),
            isOnline: SessionService.isUserOnline(s.userId, nowMs),
            activeCount: 0,
            revocableActiveCount: 0,
            endedCount: 0,
            lastActiveAt: 0,
            sessions: [],
          };
          groupMap.set(s.userId, group);
        }

        const isCurrent = Boolean(currentSessionId && s.id === currentSessionId);
        if (s.status === 'active') {
          group.activeCount++;
          if (!isCurrent) group.revocableActiveCount++;
        } else {
          group.endedCount++;
        }
        if (s.lastActiveAt > group.lastActiveAt) {
          group.lastActiveAt = s.lastActiveAt;
        }

        group.sessions.push({
          id: s.id,
          isCurrent,
          status: s.status,
          role: s.role,
          userAgent: s.userAgent,
          ipAddress: s.ipAddress,
          createdAt: s.createdAt,
          lastActiveAt: s.lastActiveAt,
          idleExpiresAt: s.idleExpiresAt,
          absoluteExpiresAt: s.absoluteExpiresAt,
          revokedAt: s.revokedAt,
          revokeReason: s.revokeReason,
        });
      }

      let groups = Array.from(groupMap.values()).map((g) => {
        g.sessions.sort((a: any, b: any) => {
          if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
          if ((a.status === 'active') !== (b.status === 'active')) {
            return a.status === 'active' ? -1 : 1;
          }
          return (b.lastActiveAt || 0) - (a.lastActiveAt || 0);
        });
        return g;
      });

      if (roleFilter && roleFilter !== 'all') {
        groups = groups.filter((g) => g.role === roleFilter);
      }
      if (statusFilter === 'active') {
        groups = groups.filter((g) => g.activeCount > 0);
      } else if (statusFilter === 'online') {
        groups = groups.filter((g) => g.activeCount > 0 && g.isOnline);
      } else if (statusFilter === 'history') {
        groups = groups.filter((g) => g.endedCount > 0);
      }
      if (search) {
        groups = groups.filter(
          (g) =>
            g.fullName.toLowerCase().includes(search) ||
            g.email.toLowerCase().includes(search) ||
            g.userId.toLowerCase().includes(search)
        );
      }

      groups.sort((a, b) => {
        if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
        if ((a.activeCount > 0) !== (b.activeCount > 0)) return a.activeCount > 0 ? -1 : 1;
        return b.lastActiveAt - a.lastActiveAt;
      });

      const total = groups.length;
      const totalPages = Math.max(1, Math.ceil(total / limit));
      const safePage = Math.min(page, totalPages);
      const offset = (safePage - 1) * limit;
      const paginatedGroups = groups.slice(offset, offset + limit);

      res.status(200).json({
        success: true,
        data: {
          stats: {
            activeSessions,
            onlineUsers: onlineUserSet.size,
            signedInUsers: signedInUserSet.size,
            endedSessions,
            revocableActiveSessions,
          },
          groups: paginatedGroups,
          total,
          page: safePage,
          limit,
          totalPages,
        },
        message: 'Admin sessions retrieved successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to load sessions.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * DELETE /api/admin/sessions/:sessionId
   * Revoke a single session for any user (blocks revoking own current session)
   */
  public static async revokeSession(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const sessionId = String(req.params.sessionId || '').trim();
      const reasonNote = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 200) : undefined;
      const actorId = req.user?.id || 'unknown-admin';

      const currentSessionId = await AdminController.resolveCurrentSessionId(req);
      const result = await SessionService.revokeSessionAsAdminAsync({
        sessionId,
        actorId,
        currentSessionId,
        reasonNote,
      });

      if (!result.ok) {
        if (result.code === 'CANNOT_REVOKE_CURRENT_SESSION') {
          res.status(400).json({
            success: false,
            error: 'You cannot sign out your own current session from here.',
            timestamp: new Date().toISOString(),
          });
          return;
        }
        if (result.code === 'ALREADY_REVOKED') {
          res.status(409).json({
            success: false,
            error: 'This session has already ended or been signed out.',
            timestamp: new Date().toISOString(),
          });
          return;
        }
        res.status(404).json({
          success: false,
          error: 'Session not found.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (result.targetUserId) {
        invalidateAuthCache(result.targetUserId);
      }

      res.status(200).json({
        success: true,
        data: {
          sessionId,
          targetUserId: result.targetUserId,
          revoked: true,
        },
        message: 'Session signed out successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to sign out session.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/admin/sessions/users/:userId/revoke-all
   * Revoke all active sessions for a specific user (preserving caller's current session if self)
   */
  public static async revokeUserSessions(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const targetUserId = String(req.params.userId || '').trim();
      const reasonNote = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 200) : undefined;
      const actorId = req.user?.id || 'unknown-admin';
      const currentSessionId = await AdminController.resolveCurrentSessionId(req);
      const excludeSessionId = targetUserId === actorId ? currentSessionId : undefined;

      const result = await SessionService.revokeAllUserSessionsAsAdminAsync({
        targetUserId,
        actorId,
        excludeSessionId,
        reasonNote,
      });

      invalidateAuthCache(targetUserId);

      res.status(200).json({
        success: true,
        data: {
          userId: targetUserId,
          revokedCount: result.revokedCount,
          preservedCurrentSession: result.preservedCurrentSession,
        },
        message:
          result.revokedCount > 0
            ? `Signed out ${result.revokedCount} active session(s).`
            : 'No other active sessions found for this user.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to sign out user sessions.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/admin/sessions/revoke-all
   * Emergency revocation of all active sessions across the platform except caller's current session
   */
  public static async revokeAllSessions(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const reasonNote = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 200) : undefined;
      const actorId = req.user?.id || 'unknown-admin';
      const currentSessionId = (await AdminController.resolveCurrentSessionId(req)) || '';

      const result = await SessionService.revokeAllSessionsExceptAsync({
        excludeSessionId: currentSessionId,
        actorId,
        reasonNote,
      });

      invalidateAuthCache();

      res.status(200).json({
        success: true,
        data: {
          revokedCount: result.revokedCount,
          affectedUsersCount: result.affectedUsersCount,
        },
        message:
          result.revokedCount > 0
            ? `Signed out ${result.revokedCount} active session(s) across ${result.affectedUsersCount} user(s).`
            : 'No other active sessions to sign out.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to sign out all users.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * DELETE /api/admin/users/:id
   * Permanently delete a non-admin user account (client, agent, or broker)
   */
  public static async deleteUser(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const rawId = req.params.id;
      const id = Array.isArray(rawId) ? rawId[0] : rawId;
      const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : undefined;

      if (!id) {
        res.status(400).json({
          success: false,
          error: 'User ID is required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (req.user && req.user.id === id) {
        res.status(403).json({
          success: false,
          error: 'Self-deletion forbidden: Administrators cannot delete their own account.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (isSupabaseConfigured) {
        const { data: targetProfile, error: lookupError } = await supabaseAdmin
          .from('profiles')
          .select('role')
          .eq('id', id)
          .maybeSingle();

        if (lookupError) {
          res.status(500).json({
            success: false,
            error: `Failed to verify target user role: ${lookupError.message}`,
            timestamp: new Date().toISOString(),
          });
          return;
        }

        if (!targetProfile) {
          res.status(404).json({
            success: false,
            error: 'User account not found.',
            timestamp: new Date().toISOString(),
          });
          return;
        }

        if (targetProfile.role === 'admin') {
          res.status(403).json({
            success: false,
            error: 'Administrators cannot delete other administrator accounts.',
            timestamp: new Date().toISOString(),
          });
          return;
        }
      }

      const result = await AccountDeletionService.deleteUserAccount({
        targetUserId: id,
        actorId: req.user?.id || 'admin',
        reason,
      });

      res.status(200).json({
        success: true,
        data: result,
        message: 'User account permanently deleted.',
        timestamp: new Date().toISOString(),
      });
      broadcastAdminUsersChanged({ action: 'user_deleted', userId: id });
    } catch (err: any) {
      const statusCode = err instanceof AccountDeletionError ? err.statusCode : 500;
      res.status(statusCode).json({
        success: false,
        error: err.message || 'Failed to delete user account.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * GET /api/v1/admin/brokers/:id/workspace
   * Returns a broker's profile summary, supervised agents, brokerage listings, and metrics.
   */
  public static async getBrokerWorkspace(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const id = String(req.params.id || '').trim();
      if (!id) {
        res.status(400).json({
          success: false,
          error: 'Broker ID is required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (!isSupabaseConfigured) {
        const mockBroker = {
          id,
          email: 'broker@pt.com',
          full_name: 'Principal Broker',
          fullName: 'Principal Broker',
          role: 'broker',
          verification_status: 'VERIFIED',
          status: 'active',
          prc_license_no: '0012345',
          created_at: new Date(Date.now() - 20 * 86400000).toISOString(),
        };
        const mockAgents = [
          {
            id: 'usr-agent-1',
            email: 'agent@pt.com',
            full_name: 'Licensed Agent Vance',
            fullName: 'Licensed Agent Vance',
            role: 'agent',
            supervising_broker_id: id,
            verification_status: 'VERIFIED',
            status: 'active',
            prc_license_no: '0098765',
            created_at: new Date(Date.now() - 10 * 86400000).toISOString(),
          },
        ];
        const mockListings = [
          {
            id: 'prop-mock-1',
            title: 'Alabang Hills Modern Residence',
            property_type: 'House & Lot',
            price: 28500000,
            status: 'Available',
            city: 'Muntinlupa',
            created_at: new Date(Date.now() - 5 * 86400000).toISOString(),
          },
        ];
        res.status(200).json({
          success: true,
          data: {
            broker: mockBroker,
            agents: mockAgents,
            listings: mockListings,
            metrics: {
              totalAgents: mockAgents.length,
              verifiedAgents: 1,
              pendingAgents: 0,
              totalListings: mockListings.length,
              availableListings: 1,
            },
          },
          message: 'Broker workspace loaded (development mock).',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const { data: brokerRow, error: brokerError } = await supabaseAdmin
        .from('profiles')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (brokerError) {
        throw new Error(brokerError.message);
      }

      if (!brokerRow) {
        res.status(404).json({
          success: false,
          error: 'Broker account not found.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (brokerRow.role !== 'broker') {
        res.status(400).json({
          success: false,
          error: 'The requested user is not a broker account.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const [agentsResult, listingsResult, signInMap] = await Promise.all([
        supabaseAdmin
          .from('profiles')
          .select('*')
          .eq('role', 'agent')
          .eq('supervising_broker_id', id)
          .order('created_at', { ascending: false }),
        supabaseAdmin
          .from('properties')
          .select('id, title, property_type, price, status, city, created_at')
          .eq('broker_id', id)
          .order('created_at', { ascending: false })
          .limit(100),
        getAuthSignInMap(),
      ]);

      if (agentsResult.error) {
        throw new Error(agentsResult.error.message);
      }

      const agents = (agentsResult.data || []).map((a: any) => ({
        ...a,
        fullName: a.full_name || a.fullName || 'Unnamed',
        hasSignedIn: signInMap.get(a.id) ?? false,
      }));

      const listings = listingsResult.error ? [] : (listingsResult.data || []);

      const verifiedAgents = agents.filter(
        (a: any) => String(a.verification_status || '').toUpperCase() === 'VERIFIED'
      ).length;
      const pendingAgents = agents.filter((a: any) => {
        const status = String(a.verification_status || '').toUpperCase();
        return status === 'PENDING' || (!a.prc_license_no && status !== 'SUSPENDED');
      }).length;
      const availableListings = listings.filter(
        (p: any) => String(p.status || '').toLowerCase() === 'available'
      ).length;

      res.status(200).json({
        success: true,
        data: {
          broker: {
            ...brokerRow,
            fullName: brokerRow.full_name || brokerRow.fullName || 'Unnamed',
            hasSignedIn: signInMap.get(brokerRow.id) ?? false,
          },
          agents,
          listings,
          metrics: {
            totalAgents: agents.length,
            verifiedAgents,
            pendingAgents,
            totalListings: listings.length,
            availableListings,
          },
        },
        message: 'Broker workspace loaded successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to load broker workspace.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * PATCH /api/admin/users/:id/branch
   * Reassign a broker or agent to an official office branch (reason-gated, optional cascade to supervised agents)
   */
  public static async updateUserBranch(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const { branchId, reason, moveSupervisedAgents = false } = req.body;

      const branch = await BranchService.getBranchById(branchId);
      if (!branch) {
        res.status(404).json({
          success: false,
          error: 'Target branch not found.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      let movedAgentCount = 0;
      let previousBranchName = '';

      if (isSupabaseConfigured) {
        const { data: target, error: targetErr } = await supabaseAdmin
          .from('profiles')
          .select('id, role, branch_name, branch_id, full_name, email')
          .eq('id', id)
          .maybeSingle();

        if (targetErr) throw new Error(targetErr.message);
        if (!target) {
          res.status(404).json({
            success: false,
            error: 'User not found.',
            timestamp: new Date().toISOString(),
          });
          return;
        }

        previousBranchName = target.branch_name || '';

        const { error: updateErr } = await supabaseAdmin
          .from('profiles')
          .update({
            branch_id: branch.id,
            branch_name: branch.name,
            updated_at: new Date().toISOString(),
          })
          .eq('id', id);

        if (updateErr) throw new Error(updateErr.message);

        if (moveSupervisedAgents && target.role === 'broker') {
          const { data: movedAgents, error: cascadeErr } = await supabaseAdmin
            .from('profiles')
            .update({
              branch_id: branch.id,
              branch_name: branch.name,
              updated_at: new Date().toISOString(),
            })
            .eq('supervising_broker_id', id)
            .eq('role', 'agent')
            .select('id');

          if (cascadeErr) throw new Error(cascadeErr.message);
          movedAgentCount = Array.isArray(movedAgents) ? movedAgents.length : 0;
        }
      }

      await AuditService.recordEvent({
        eventType: 'admin.user_branch_updated',
        actorId: req.user?.id,
        actorRole: req.user?.role,
        actorType: 'human',
        targetType: 'user',
        targetId: id,
        outcome: 'success',
        reason,
        previousValues: { branch_name: previousBranchName },
        newValues: {
          branch_id: branch.id,
          branch_name: branch.name,
          moveSupervisedAgents,
          movedAgentCount,
        },
      }).catch(() => {});

      res.status(200).json({
        success: true,
        data: {
          userId: id,
          branch,
          movedAgentCount,
        },
        message: `Moved to ${branch.name}${movedAgentCount > 0 ? ` along with ${movedAgentCount} supervised agent(s)` : ''}.`,
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to move user branch.',
        timestamp: new Date().toISOString(),
      });
    }
  }
}

export default AdminController;
