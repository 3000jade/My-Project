import crypto from 'crypto';
import { supabaseAdmin, isSupabaseConfigured } from '../config/supabase';
import { AgentTransferService } from './agentTransfer.service';
import { SessionService } from './session.service';
import { AuditService } from './audit.service';
import { NotificationService } from './notification.service';
import { invalidateAuthCache } from '../middleware/auth.middleware';
import type { ResponsibilityPreviewDTO } from '../../../shared/types/agent';

export type UserRole = 'client' | 'agent' | 'broker' | 'sales_admin' | 'admin';

export interface RoleChangePreviewDTO {
  targetUser: {
    id: string;
    role: UserRole;
    fullName: string;
    email: string;
    verificationStatus: string;
    supervisingBrokerId?: string | null;
  };
  targetRole: UserRole;
  requiresHandoff: boolean;
  requiresSupervisingBroker: boolean;
  unfinishedWork: {
    activeListings: number;
    openInquiries: number;
    upcomingViewings: number;
    supervisedAgents: number;
    brokerOwnedListings: number;
    total: number;
  };
  eligibleTransferTargets: Array<{
    id: string;
    fullName: string;
    email: string;
    role: string;
  }>;
  eligibleBrokers: Array<{
    id: string;
    fullName: string;
    email: string;
  }>;
}

export class RoleChangeSafetyError extends Error {
  public readonly statusCode: number;
  public readonly details?: Record<string, unknown>;

  constructor(message: string, statusCode = 400, details?: Record<string, unknown>) {
    super(message);
    this.name = 'RoleChangeSafetyError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

const ACTIVE_LISTING_STATUSES = new Set([
  'available',
  'for_sale',
  'for_rent',
  'foreclosure',
  'reserved',
  'pending',
  'active',
  'published',
  'under_review',
]);

export class RoleChangeSafetyService {
  /**
   * Pure builder used by both live Supabase queries and unit tests.
   */
  public static buildPreviewFromData(params: {
    targetUser: {
      id: string;
      role: UserRole;
      full_name?: string | null;
      email?: string | null;
      verification_status?: string | null;
      supervising_broker_id?: string | null;
    };
    targetRole: UserRole;
    agentResponsibilities: ResponsibilityPreviewDTO | null;
    supervisedAgentsCount: number;
    brokerOwnedListingsCount: number;
    eligibleBrokers: Array<{ id: string; fullName: string; email: string }>;
    eligibleTransferTargetsOverride?: Array<{ id: string; fullName: string; email: string; role: string }>;
  }): RoleChangePreviewDTO {
    const {
      targetUser,
      targetRole,
      agentResponsibilities,
      supervisedAgentsCount,
      brokerOwnedListingsCount,
      eligibleBrokers,
      eligibleTransferTargetsOverride,
    } = params;

    const currentRole = targetUser.role;
    const isLeavingPractitioner =
      (currentRole === 'agent' || currentRole === 'broker') && currentRole !== targetRole;

    const activeListings = isLeavingPractitioner ? agentResponsibilities?.listings?.length || 0 : 0;
    const openInquiries = isLeavingPractitioner ? agentResponsibilities?.inquiries?.length || 0 : 0;
    const upcomingViewings = isLeavingPractitioner ? agentResponsibilities?.appointments?.length || 0 : 0;
    const supervisedAgents =
      currentRole === 'broker' && targetRole !== 'broker' ? supervisedAgentsCount : 0;
    const brokerOwnedListings =
      currentRole === 'broker' && targetRole !== 'broker' ? brokerOwnedListingsCount : 0;

    const total =
      activeListings + openInquiries + upcomingViewings + supervisedAgents + brokerOwnedListings;

    const eligibleTransferTargets =
      eligibleTransferTargetsOverride ??
      (agentResponsibilities?.eligible_target_agents || [])
        .filter((t) => t.id !== targetUser.id)
        .map((t) => ({
          id: t.id,
          fullName: t.name,
          email: t.email || '',
          role: 'agent',
        }));

    return {
      targetUser: {
        id: targetUser.id,
        role: currentRole,
        fullName: targetUser.full_name || 'User',
        email: targetUser.email || '',
        verificationStatus: String(targetUser.verification_status || 'PENDING').toUpperCase(),
        supervisingBrokerId: targetUser.supervising_broker_id ?? null,
      },
      targetRole,
      requiresHandoff: isLeavingPractitioner && total > 0,
      requiresSupervisingBroker: targetRole === 'agent' && currentRole !== 'agent',
      unfinishedWork: {
        activeListings,
        openInquiries,
        upcomingViewings,
        supervisedAgents,
        brokerOwnedListings,
        total,
      },
      eligibleTransferTargets,
      eligibleBrokers,
    };
  }

  /**
   * Inspect unfinished work and eligibility requirements before changing a user's role.
   */
  public static async previewRoleChange(
    targetUserId: string,
    targetRole: UserRole
  ): Promise<RoleChangePreviewDTO> {
    if (!isSupabaseConfigured) {
      return this.buildPreviewFromData({
        targetUser: {
          id: targetUserId,
          role: 'client',
          full_name: 'Demo User',
          email: 'demo@example.com',
          verification_status: 'PENDING',
        },
        targetRole,
        agentResponsibilities: null,
        supervisedAgentsCount: 0,
        brokerOwnedListingsCount: 0,
        eligibleBrokers: [],
      });
    }

    const { data: targetUser, error: userErr } = await supabaseAdmin
      .from('profiles')
      .select('id, role, full_name, email, verification_status, supervising_broker_id')
      .eq('id', targetUserId)
      .maybeSingle();

    if (userErr) throw new Error(userErr.message);
    if (!targetUser) {
      throw new RoleChangeSafetyError('User account not found.', 404);
    }

    const currentRole = String(targetUser.role || 'client') as UserRole;
    const isLeavingPractitioner =
      (currentRole === 'agent' || currentRole === 'broker') && currentRole !== targetRole;

    let agentResponsibilities: ResponsibilityPreviewDTO | null = null;
    let supervisedAgentsCount = 0;
    let brokerOwnedListingsCount = 0;

    if (isLeavingPractitioner) {
      try {
        agentResponsibilities = await AgentTransferService.previewResponsibilities(targetUserId);
      } catch {
        agentResponsibilities = null;
      }

      if (currentRole === 'broker') {
        const { count: agentCount } = await supabaseAdmin
          .from('profiles')
          .select('id', { count: 'exact', head: true })
          .eq('supervising_broker_id', targetUserId)
          .neq('verification_status', 'ARCHIVED');
        supervisedAgentsCount = agentCount || 0;

        const { data: ownedProps } = await supabaseAdmin
          .from('properties')
          .select('id, status')
          .eq('broker_id', targetUserId);
        brokerOwnedListingsCount = (ownedProps || []).filter((p: any) =>
          ACTIVE_LISTING_STATUSES.has(String(p.status || '').toLowerCase())
        ).length;
      }
    }

    let eligibleBrokers: Array<{ id: string; fullName: string; email: string }> = [];
    let eligiblePractitioners: Array<{ id: string; fullName: string; email: string; role: string }> | undefined;

    if (targetRole === 'agent' || isLeavingPractitioner) {
      const { data: brokerRows } = await supabaseAdmin
        .from('profiles')
        .select('id, full_name, email, verification_status')
        .eq('role', 'broker')
        .neq('id', targetUserId);

      eligibleBrokers = (brokerRows || [])
        .filter((b: any) => {
          const st = String(b.verification_status || '').toUpperCase();
          return st !== 'SUSPENDED' && st !== 'ARCHIVED';
        })
        .map((b: any) => ({
          id: b.id,
          fullName: b.full_name || b.email || 'Broker',
          email: b.email || '',
        }));
    }

    if (isLeavingPractitioner) {
      const { data: staffRows } = await supabaseAdmin
        .from('profiles')
        .select('id, full_name, email, role, verification_status')
        .in('role', currentRole === 'broker' ? ['broker'] : ['agent', 'broker'])
        .neq('id', targetUserId);

      eligiblePractitioners = (staffRows || [])
        .filter((r: any) => {
          const st = String(r.verification_status || '').toUpperCase();
          return st !== 'SUSPENDED' && st !== 'ARCHIVED';
        })
        .map((r: any) => ({
          id: r.id,
          fullName: r.full_name || r.email || 'Staff Member',
          email: r.email || '',
          role: String(r.role || 'agent'),
        }));
    }

    return this.buildPreviewFromData({
      targetUser: {
        id: targetUser.id,
        role: currentRole,
        full_name: targetUser.full_name,
        email: targetUser.email,
        verification_status: targetUser.verification_status,
        supervising_broker_id: targetUser.supervising_broker_id,
      },
      targetRole,
      agentResponsibilities,
      supervisedAgentsCount,
      brokerOwnedListingsCount,
      eligibleBrokers,
      eligibleTransferTargetsOverride: eligiblePractitioners,
    });
  }

  public static async persistRoleProfileUpdate(
    userId: string,
    patch: {
      role: UserRole;
      supervising_broker_id?: string | null;
      verification_status?: string;
    }
  ): Promise<void> {
    if (!isSupabaseConfigured) return;

    const { error } = await supabaseAdmin
      .from('profiles')
      .update({
        ...patch,
        updated_at: new Date().toISOString(),
      })
      .eq('id', userId);

    if (error) {
      throw new Error(error.message);
    }
  }

  private static async transferBrokerSpecificWork(
    sourceBrokerId: string,
    targetBrokerId: string
  ): Promise<{ supervisedAgentsTransferred: number; brokerListingsTransferred: number }> {
    if (!isSupabaseConfigured) {
      return { supervisedAgentsTransferred: 0, brokerListingsTransferred: 0 };
    }

    const { data: updatedAgents, error: agentErr } = await supabaseAdmin
      .from('profiles')
      .update({ supervising_broker_id: targetBrokerId, updated_at: new Date().toISOString() })
      .eq('supervising_broker_id', sourceBrokerId)
      .neq('verification_status', 'ARCHIVED')
      .select('id');
    if (agentErr) throw new Error(agentErr.message);

    const { data: brokerProps, error: propQueryErr } = await supabaseAdmin
      .from('properties')
      .select('id, status')
      .eq('broker_id', sourceBrokerId);
    if (propQueryErr) throw new Error(propQueryErr.message);

    const activePropIds = (brokerProps || [])
      .filter((p: any) => ACTIVE_LISTING_STATUSES.has(String(p.status || '').toLowerCase()))
      .map((p: any) => p.id);

    if (activePropIds.length > 0) {
      const { error: propUpdateErr } = await supabaseAdmin
        .from('properties')
        .update({ broker_id: targetBrokerId, updated_at: new Date().toISOString() })
        .in('id', activePropIds);
      if (propUpdateErr) throw new Error(propUpdateErr.message);
    }

    return {
      supervisedAgentsTransferred: updatedAgents?.length || 0,
      brokerListingsTransferred: activePropIds.length,
    };
  }

  /**
   * Execute role change with pre-flight check, built-in handoff, promotion setup,
   * immediate session revocation, audit trail, and user notifications.
   */
  public static async executeSafeRoleChange(params: {
    actorId: string;
    targetUserId: string;
    targetRole: UserRole;
    reason: string;
    transferTargetUserId?: string;
    supervisingBrokerId?: string;
  }): Promise<{
    id: string;
    oldRole: UserRole;
    role: UserRole;
    revokedSessionCount: number;
    transferredSummary: {
      transferredToUserId: string | null;
      agentItemsTransferred: number;
      supervisedAgentsTransferred: number;
      brokerListingsTransferred: number;
    };
  }> {
    const {
      actorId,
      targetUserId,
      targetRole,
      reason,
      transferTargetUserId = '',
      supervisingBrokerId = '',
    } = params;

    const cleanTransferTarget = transferTargetUserId.trim();
    const cleanBrokerId = supervisingBrokerId.trim();

    const preview = await this.previewRoleChange(targetUserId, targetRole);
    const oldRole = preview.targetUser.role;

    if (oldRole === targetRole) {
      throw new RoleChangeSafetyError(`User already has the '${targetRole}' role.`, 400);
    }

    if (cleanTransferTarget && cleanTransferTarget === targetUserId) {
      throw new RoleChangeSafetyError('Cannot transfer unfinished work back to the same user.', 400);
    }

    if (preview.requiresHandoff && !cleanTransferTarget) {
      throw new RoleChangeSafetyError(
        `Cannot change role yet: ${preview.targetUser.fullName} still has ${preview.unfinishedWork.total} unfinished item(s). Select a replacement to hand them off first.`,
        409,
        { unfinishedWork: preview.unfinishedWork }
      );
    }

    let selectedTransferTarget: { id: string; fullName: string; email: string; role: string } | undefined;
    if (preview.requiresHandoff && cleanTransferTarget) {
      selectedTransferTarget = preview.eligibleTransferTargets.find((t) => t.id === cleanTransferTarget);
      if (!selectedTransferTarget) {
        throw new RoleChangeSafetyError(
          'Selected handoff recipient is not an active eligible agent or broker.',
          400
        );
      }
    }

    if (preview.requiresSupervisingBroker) {
      if (!cleanBrokerId) {
        throw new RoleChangeSafetyError(
          'Please assign a Supervising Broker when promoting an account to Agent.',
          400
        );
      }
      const validBroker = preview.eligibleBrokers.find((b) => b.id === cleanBrokerId);
      if (!validBroker) {
        throw new RoleChangeSafetyError(
          'Selected Supervising Broker is not an active broker account.',
          400
        );
      }
    }

    const transferredSummary = {
      transferredToUserId: selectedTransferTarget?.id || null,
      agentItemsTransferred: 0,
      supervisedAgentsTransferred: 0,
      brokerListingsTransferred: 0,
    };

    let transferredAppointmentIds: string[] = [];

    if (preview.requiresHandoff && selectedTransferTarget) {
      const agentItemCount =
        preview.unfinishedWork.activeListings +
        preview.unfinishedWork.openInquiries +
        preview.unfinishedWork.upcomingViewings;

      if (agentItemCount > 0) {
        const transferResult = await AgentTransferService.executeTransfer(
          targetUserId,
          {
            targetAgentId: selectedTransferTarget.id,
            scopes: ['listings', 'inquiries', 'appointments'],
            triggerType: 'manual_transfer',
            notes: `Role change (${oldRole} -> ${targetRole}): ${reason}`,
            idempotencyKey: `role-change-${targetUserId}-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`,
          },
          actorId
        );
        if (transferResult.status === 'failed' || transferResult.status === 'partial_failure') {
          throw new RoleChangeSafetyError(
            'Could not complete handoff of all unfinished items. Role change was aborted so no data was stranded.',
            500
          );
        }
        const counts = transferResult.summary_counts;
        transferredSummary.agentItemsTransferred = counts
          ? counts.listings + counts.inquiries + counts.appointments
          : agentItemCount;
        transferredAppointmentIds = (transferResult.transferred_items || [])
          .filter((item) => item.entityType === 'appointment' && item.status === 'transferred')
          .map((item) => item.entityId);
      }

      if (oldRole === 'broker' && (preview.unfinishedWork.supervisedAgents > 0 || preview.unfinishedWork.brokerOwnedListings > 0)) {
        const brokerResult = await this.transferBrokerSpecificWork(targetUserId, selectedTransferTarget.id);
        transferredSummary.supervisedAgentsTransferred = brokerResult.supervisedAgentsTransferred;
        transferredSummary.brokerListingsTransferred = brokerResult.brokerListingsTransferred;
      }
    }

    const profilePatch: {
      role: UserRole;
      supervising_broker_id?: string | null;
      verification_status?: string;
    } = { role: targetRole };

    if (targetRole === 'agent') {
      profilePatch.supervising_broker_id = cleanBrokerId;
      profilePatch.verification_status =
        preview.targetUser.verificationStatus === 'VERIFIED' ? 'VERIFIED' : 'PENDING';
    }

    await this.persistRoleProfileUpdate(targetUserId, profilePatch);

    let revokedSessionCount = 0;
    try {
      const sessionRes = await SessionService.revokeAllUserSessionsAsAdminAsync({
        targetUserId,
        actorId,
        reasonNote: `Role changed (${oldRole} -> ${targetRole}): ${reason}`,
      });
      revokedSessionCount = sessionRes.revokedCount || 0;
    } catch {
      revokedSessionCount = 0;
    }

    invalidateAuthCache(targetUserId);

    void AuditService.recordEvent({
      eventType: 'admin.user_role_updated',
      actorId,
      actorType: 'human',
      targetType: 'user_profile',
      targetId: targetUserId,
      outcome: 'success',
      reason,
      previousValues: { role: oldRole },
      newValues: {
        role: targetRole,
        ...(profilePatch.supervising_broker_id ? { supervising_broker_id: profilePatch.supervising_broker_id } : {}),
        ...(profilePatch.verification_status ? { verification_status: profilePatch.verification_status } : {}),
        revokedSessionCount,
        transferredSummary,
      },
    });

    const toNotificationRole = (r: string): 'client' | 'agent' | 'broker' | 'admin' =>
      r === 'client' || r === 'agent' || r === 'broker' || r === 'admin' ? r : 'admin';

    try {
      await NotificationService.createNotification({
        title: 'Account Role Updated',
        message: `Your account role was updated from ${oldRole} to ${targetRole}. Please sign in again to continue.`,
        type: 'verification',
        role: toNotificationRole(targetRole),
        user_id: targetUserId,
        related_record: targetUserId,
      });

      if (selectedTransferTarget) {
        const totalMoved =
          transferredSummary.agentItemsTransferred +
          transferredSummary.supervisedAgentsTransferred +
          transferredSummary.brokerListingsTransferred;
        await NotificationService.createNotification({
          title: 'Active Work Transferred to You',
          message: `${totalMoved} active item(s) from ${preview.targetUser.fullName} were assigned to you during a role change.`,
          type: 'property',
          role: toNotificationRole(selectedTransferTarget.role),
          user_id: selectedTransferTarget.id,
          related_record: targetUserId,
        });

        await this.notifyBuyersOfReassignedViewings({
          appointmentIds: transferredAppointmentIds,
          newAgentName: selectedTransferTarget.fullName,
        });
      }
    } catch {
      // Notifications are best-effort and must not fail a completed role transition
    }

    return {
      id: targetUserId,
      oldRole,
      role: targetRole,
      revokedSessionCount,
      transferredSummary,
    };
  }

  /**
   * Standalone Super Admin preview of an Agent's or Broker's active work before transferring
   * without changing their account role.
   */
  public static async previewWorkTransfer(sourceUserId: string): Promise<RoleChangePreviewDTO> {
    const preview = await this.previewRoleChange(sourceUserId, 'client');
    if (preview.targetUser.role !== 'agent' && preview.targetUser.role !== 'broker') {
      throw new RoleChangeSafetyError(
        'Standalone work transfer is only available for Agent and Broker accounts.',
        400
      );
    }
    return {
      ...preview,
      targetRole: preview.targetUser.role,
      requiresSupervisingBroker: false,
    };
  }

  /**
   * Standalone Super Admin transfer of an Agent's or Broker's active listings, inquiries,
   * upcoming viewings, and (for Brokers) supervised agents & active broker-owned listings
   * without altering the user's role or deleting historical closed records.
   */
  public static async executeWorkTransfer(params: {
    actorId: string;
    sourceUserId: string;
    transferTargetUserId?: string;
    supervisingBrokerId?: string;
    reason: string;
  }): Promise<{
    sourceUserId: string;
    sourceRole: UserRole;
    transferredToUserId: string | null;
    supervisingBrokerId: string | null;
    transferredSummary: {
      transferredToUserId: string | null;
      supervisingBrokerId: string | null;
      agentItemsTransferred: number;
      supervisedAgentsTransferred: number;
      brokerListingsTransferred: number;
      totalTransferred: number;
    };
  }> {
    const {
      actorId,
      sourceUserId,
      transferTargetUserId = '',
      supervisingBrokerId = '',
      reason,
    } = params;
    const cleanTargetId = transferTargetUserId.trim();
    const cleanBrokerId = supervisingBrokerId.trim();

    if (!cleanTargetId && !cleanBrokerId) {
      throw new RoleChangeSafetyError(
        'Please select a replacement agent/broker or a supervising broker.',
        400
      );
    }
    if (cleanTargetId && cleanTargetId === sourceUserId) {
      throw new RoleChangeSafetyError('Cannot transfer active work back to the same user.', 400);
    }

    const preview = await this.previewWorkTransfer(sourceUserId);
    const sourceRole = preview.targetUser.role;

    if (cleanBrokerId && sourceRole !== 'agent') {
      throw new RoleChangeSafetyError(
        'Assigning a Supervising Broker is only applicable to Agent accounts.',
        400
      );
    }

    let selectedBroker: { id: string; fullName: string; email: string } | undefined;
    if (cleanBrokerId) {
      selectedBroker = preview.eligibleBrokers.find((b) => b.id === cleanBrokerId);
      if (!selectedBroker) {
        throw new RoleChangeSafetyError(
          'Selected Supervising Broker is not an active broker account.',
          400
        );
      }
    }

    if (!cleanBrokerId && preview.unfinishedWork.total === 0) {
      throw new RoleChangeSafetyError(
        `${preview.targetUser.fullName} has no active listings, open inquiries, upcoming viewings, or supervised agents to transfer.`,
        400
      );
    }

    let selectedTarget: { id: string; fullName: string; email: string; role: string } | undefined;
    if (cleanTargetId) {
      selectedTarget = preview.eligibleTransferTargets.find((t) => t.id === cleanTargetId);
      if (!selectedTarget) {
        throw new RoleChangeSafetyError(
          'Selected recipient is not an active eligible agent or broker.',
          400
        );
      }
    }

    let agentItemsTransferred = 0;
    let supervisedAgentsTransferred = 0;
    let brokerListingsTransferred = 0;
    let transferredAppointmentIds: string[] = [];

    const agentItemCount =
      preview.unfinishedWork.activeListings +
      preview.unfinishedWork.openInquiries +
      preview.unfinishedWork.upcomingViewings;

    if (selectedTarget && agentItemCount > 0) {
      const transferResult = await AgentTransferService.executeTransfer(
        sourceUserId,
        {
          targetAgentId: selectedTarget.id,
          scopes: ['listings', 'inquiries', 'appointments'],
          triggerType: 'manual_transfer',
          notes: `Admin work transfer: ${reason}`,
          idempotencyKey: `admin-transfer-${sourceUserId}-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`,
        },
        actorId
      );
      if (transferResult.status === 'failed' || transferResult.status === 'partial_failure') {
        throw new RoleChangeSafetyError(
          'Could not complete transfer of all active items. Please retry.',
          500
        );
      }
      const counts = transferResult.summary_counts;
      agentItemsTransferred = counts
        ? counts.listings + counts.inquiries + counts.appointments
        : agentItemCount;
      transferredAppointmentIds = (transferResult.transferred_items || [])
        .filter((item) => item.entityType === 'appointment' && item.status === 'transferred')
        .map((item) => item.entityId);
    }

    if (
      selectedTarget &&
      sourceRole === 'broker' &&
      (preview.unfinishedWork.supervisedAgents > 0 || preview.unfinishedWork.brokerOwnedListings > 0)
    ) {
      const brokerResult = await this.transferBrokerSpecificWork(sourceUserId, selectedTarget.id);
      supervisedAgentsTransferred = brokerResult.supervisedAgentsTransferred;
      brokerListingsTransferred = brokerResult.brokerListingsTransferred;
    }

    if (selectedBroker && sourceRole === 'agent') {
      await this.persistRoleProfileUpdate(sourceUserId, {
        role: 'agent',
        supervising_broker_id: selectedBroker.id,
      });
    }

    const totalTransferred =
      agentItemsTransferred + supervisedAgentsTransferred + brokerListingsTransferred;

    const transferredSummary = {
      transferredToUserId: selectedTarget?.id || null,
      supervisingBrokerId: selectedBroker?.id || null,
      agentItemsTransferred,
      supervisedAgentsTransferred,
      brokerListingsTransferred,
      totalTransferred,
    };

    void AuditService.recordEvent({
      eventType: 'admin.user_work_transferred',
      actorId,
      actorType: 'human',
      targetType: 'user_profile',
      targetId: sourceUserId,
      outcome: 'success',
      reason,
      previousValues: {
        ownerId: sourceUserId,
        role: sourceRole,
        supervising_broker_id: preview.targetUser.supervisingBrokerId || null,
      },
      newValues: { transferredSummary },
    });

    const toNotificationRole = (r: string): 'client' | 'agent' | 'broker' | 'admin' =>
      r === 'client' || r === 'agent' || r === 'broker' || r === 'admin' ? r : 'admin';

    try {
      if (selectedTarget && totalTransferred > 0) {
        await NotificationService.createNotification({
          title: 'Active Work Reassigned',
          message: `${totalTransferred} active item(s) were transferred from your account to ${selectedTarget.fullName} by an administrator.`,
          type: 'property',
          role: toNotificationRole(sourceRole),
          user_id: sourceUserId,
          related_record: sourceUserId,
        });
        await NotificationService.createNotification({
          title: 'Active Work Transferred to You',
          message: `${totalTransferred} active item(s) from ${preview.targetUser.fullName} were assigned to you.`,
          type: 'property',
          role: toNotificationRole(selectedTarget.role),
          user_id: selectedTarget.id,
          related_record: sourceUserId,
        });
        await this.notifyBuyersOfReassignedViewings({
          appointmentIds: transferredAppointmentIds,
          newAgentName: selectedTarget.fullName,
        });
      }

      if (selectedBroker) {
        await NotificationService.createNotification({
          title: 'Supervising Broker Updated',
          message: `Your supervising broker has been updated to ${selectedBroker.fullName}.`,
          type: 'verification',
          role: 'agent',
          user_id: sourceUserId,
          related_record: selectedBroker.id,
        });
        await NotificationService.createNotification({
          title: 'Agent Assigned to Your Team',
          message: `${preview.targetUser.fullName} has been assigned to your supervision.`,
          type: 'verification',
          role: 'broker',
          user_id: selectedBroker.id,
          related_record: sourceUserId,
        });
      }
    } catch {
      // Notifications are best-effort
    }

    return {
      sourceUserId,
      sourceRole,
      transferredToUserId: selectedTarget?.id || null,
      supervisingBrokerId: selectedBroker?.id || null,
      transferredSummary,
    };
  }

  public static async lookupAppointmentBuyers(
    appointmentIds: string[]
  ): Promise<Array<{ appointmentId: string; clientId: string | null; propertyTitle?: string | null }>> {
    if (!isSupabaseConfigured || appointmentIds.length === 0) {
      return [];
    }

    const { data, error } = await supabaseAdmin
      .from('appointments')
      .select('id, client_id, property_title')
      .in('id', appointmentIds);

    if (error || !data) return [];
    return data.map((row: any) => ({
      appointmentId: String(row.id),
      clientId: row.client_id ? String(row.client_id) : null,
      propertyTitle: row.property_title ? String(row.property_title) : null,
    }));
  }

  public static async notifyBuyersOfReassignedViewings(params: {
    appointmentIds: string[];
    newAgentName: string;
  }): Promise<number> {
    const { appointmentIds, newAgentName } = params;
    if (!appointmentIds || appointmentIds.length === 0) return 0;

    let buyers: Array<{ appointmentId: string; clientId: string | null; propertyTitle?: string | null }> = [];
    try {
      buyers = await this.lookupAppointmentBuyers(appointmentIds);
    } catch {
      return 0;
    }

    const seenBuyers = new Set<string>();
    let sent = 0;

    for (const row of buyers) {
      if (!row.clientId || seenBuyers.has(`${row.clientId}:${row.appointmentId}`)) continue;
      seenBuyers.add(`${row.clientId}:${row.appointmentId}`);
      try {
        await NotificationService.createNotification({
          title: 'Viewing Agent Updated',
          message: `Your upcoming property viewing${row.propertyTitle ? ` for ${row.propertyTitle}` : ''} is now handled by ${newAgentName}.`,
          type: 'appointment',
          role: 'client',
          user_id: row.clientId,
          related_record: row.appointmentId,
        });
        sent++;
      } catch {
        // Best-effort per buyer notification
      }
    }

    return sent;
  }
}
