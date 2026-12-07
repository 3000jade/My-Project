import { Request, Response } from 'express';
import { InvitationService } from '../services/invitation.service';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { resolveWorkspaceScope } from '../utils/workspaceScope';
import type { ApiResponse } from '../types/api';

function classifyInvitationError(err: any): number {
  const msg = (err?.message || '').toLowerCase();
  if (
    msg.includes('database error') ||
    msg.includes('connection') ||
    msg.includes('network') ||
    msg.includes('unavailable')
  ) {
    return 503;
  }
  if (
    msg.includes('409') ||
    msg.includes('conflict') ||
    msg.includes('already exists') ||
    msg.includes('in progress')
  ) {
    return 409;
  }
  if (msg.includes('not found')) {
    return 404;
  }
  if (msg.includes('required') || msg.includes('invalid')) {
    return 400;
  }
  return 500;
}

export class InvitationController {
  /**
   * POST /api/invitations
   * Dispatches agent invitation link via email
   */
  public static async create(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const { email, fullName, phone, role, brokerAgency, message, allowReissue, supervisingBrokerId } = req.body;
      if (!email || typeof email !== 'string') {
        res.status(400).json({
          success: false,
          error: 'Email address is required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const requestedRole = String(role || 'agent').trim().toLowerCase();
      if (!['agent', 'broker'].includes(requestedRole)) {
        res.status(400).json({
          success: false,
          error: 'Role must be agent or broker.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (requestedRole !== 'agent' && req.user?.role !== 'admin') {
        res.status(403).json({
          success: false,
          error: 'Only administrators can invite brokers.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const cleanSupervisingBrokerId =
        typeof supervisingBrokerId === 'string' ? supervisingBrokerId.trim() : '';

      if (requestedRole === 'agent' && req.user?.role === 'admin' && !cleanSupervisingBrokerId) {
        res.status(400).json({
          success: false,
          error: 'Please assign a supervising broker for this agent invitation.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      // When an admin invites an agent on behalf of a supervising broker, link invited_by to that broker
      const invitedBy =
        requestedRole === 'agent' && req.user?.role === 'admin' && cleanSupervisingBrokerId
          ? cleanSupervisingBrokerId
          : req.user?.id;
      const invitation = await InvitationService.createInvitation(
        { email, fullName, phone, role: requestedRole, brokerAgency, message, allowReissue },
        invitedBy
      );

      const roleLabel = requestedRole === 'broker' ? 'Broker' : 'Agent';

      const responseMessage =
        invitation.delivery_status === 'failed'
          ? `Invitation created for ${email}, but email delivery failed. You may copy the invite link manually.`
          : `${roleLabel} onboarding invitation sent to ${email}.`;

      res.status(201).json({
        success: true,
        data: invitation,
        message: responseMessage,
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      const statusCode = classifyInvitationError(err);
      res.status(statusCode).json({
        success: false,
        error: err.message || 'Failed to dispatch invitation.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * GET /api/invitations
   * List all invitations with optional status filter
   */
  public static async list(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const scope = resolveWorkspaceScope((req as AuthenticatedRequest).user);
      const status = req.query.status as string | undefined;
      const list = await InvitationService.listInvitations(
        status,
        !scope.isAdmin && scope.brokerId ? scope.brokerId : undefined
      );
      res.status(200).json({
        success: true,
        data: list,
        message: 'Invitations retrieved successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      const statusCode = classifyInvitationError(err);
      res.status(statusCode).json({
        success: false,
        error: err.message || 'Failed to retrieve invitations.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * GET /api/invitations/validate/:token
   * Public token validation endpoint
   */
  public static async validateToken(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const token = String(req.params.token || '');
      const result = await InvitationService.validateToken(token);

      if (!result.valid) {
        res.status(400).json({
          success: false,
          data: result,
          error: `Invitation token is ${result.reason?.toLowerCase() || 'invalid'}.`,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: result,
        message: 'Invitation token is valid.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Error validating token.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/invitations/:id/resend
   */
  public static async resend(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const id = String(req.params.id);
      const updated = await InvitationService.resendInvitation(id);

      const responseMessage =
        updated.delivery_status === 'failed'
          ? `Invitation refreshed for ${updated.email}, but email delivery failed.`
          : `Invitation resent to ${updated.email}.`;

      res.status(200).json({
        success: true,
        data: updated,
        message: responseMessage,
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      const statusCode = classifyInvitationError(err);
      res.status(statusCode).json({
        success: false,
        error: err.message || 'Could not resend invitation.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/invitations/:id/revoke
   */
  public static async revoke(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const id = String(req.params.id);
      const updated = await InvitationService.revokeInvitation(id);

      res.status(200).json({
        success: true,
        data: updated,
        message: `Invitation for ${updated.email} revoked.`,
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      const statusCode = classifyInvitationError(err);
      res.status(statusCode).json({
        success: false,
        error: err.message || 'Could not revoke invitation.',
        timestamp: new Date().toISOString(),
      });
    }
  }
}

export default InvitationController;
