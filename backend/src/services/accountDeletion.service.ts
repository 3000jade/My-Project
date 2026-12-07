import { supabaseAdmin, isSupabaseConfigured } from '../config/supabase';
import { SessionService } from './session.service';
import { AuditService } from './audit.service';
import { invalidateAuthCache } from '../middleware/auth.middleware';

export class AccountDeletionError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode = 500) {
    super(message);
    this.name = 'AccountDeletionError';
    this.statusCode = statusCode;
  }
}

export interface DeleteAccountParams {
  targetUserId: string;
  actorId: string;
  reason?: string;
}

export interface DeleteAccountResult {
  deletedUserId: string;
  email: string | null;
  role: string | null;
}

export class AccountDeletionService {
  /**
   * Permanently delete a user account from Supabase Auth and cascade/unlink related records.
   */
  public static async deleteUserAccount({
    targetUserId,
    actorId,
    reason,
  }: DeleteAccountParams): Promise<DeleteAccountResult> {
    if (!isSupabaseConfigured) {
      throw new AccountDeletionError('Database service is not configured.', 503);
    }

    const { data: targetProfile, error: lookupError } = await supabaseAdmin
      .from('profiles')
      .select('id, email, full_name, role')
      .eq('id', targetUserId)
      .maybeSingle();

    if (lookupError) {
      throw new AccountDeletionError(`Failed to look up user profile: ${lookupError.message}`, 500);
    }

    if (!targetProfile) {
      throw new AccountDeletionError('User account not found.', 404);
    }

    const { count: assignedListingsCount, error: listingsError } = await supabaseAdmin
      .from('properties')
      .select('id', { count: 'exact', head: true })
      .eq('list_agent_key', targetUserId);

    if (listingsError) {
      throw new AccountDeletionError(`Failed to check assigned property listings: ${listingsError.message}`, 500);
    }

    if ((assignedListingsCount ?? 0) > 0) {
      throw new AccountDeletionError(
        `This account still has ${assignedListingsCount} assigned property listing(s). Please reassign or remove them before deleting the account.`,
        409
      );
    }

    // Clear non-cascading foreign keys on profiles before deleting auth.users
    await supabaseAdmin
      .from('profiles')
      .update({ suspended_by: null })
      .eq('suspended_by', targetUserId);

    await supabaseAdmin
      .from('profiles')
      .update({ verified_by: null })
      .eq('verified_by', targetUserId);

    const revokeReason = actorId === targetUserId ? 'account_disabled' : 'admin_action';
    await SessionService.disableUserAccountAsync(targetUserId, revokeReason);
    invalidateAuthCache(targetUserId);

    const { error: deleteAuthError } = await supabaseAdmin.auth.admin.deleteUser(targetUserId);

    if (deleteAuthError) {
      throw new AccountDeletionError(
        deleteAuthError.message || 'Failed to permanently delete authentication account.',
        500
      );
    }

    void AuditService.recordEvent({
      eventType: actorId === targetUserId ? 'user.account_deleted' : 'admin.user_deleted',
      actorId,
      actorType: 'human',
      targetType: 'user_profile',
      targetId: targetUserId,
      outcome: 'success',
      reason: reason || (actorId === targetUserId ? 'Client self-deleted account' : 'Administrative account deletion'),
      previousValues: {
        email: targetProfile.email,
        full_name: targetProfile.full_name,
        role: targetProfile.role,
      },
    });

    return {
      deletedUserId: targetUserId,
      email: targetProfile.email ?? null,
      role: targetProfile.role ?? null,
    };
  }
}

export default AccountDeletionService;
