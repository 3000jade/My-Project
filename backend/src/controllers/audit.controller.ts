import { Request, Response } from 'express';
import { AuditService } from '../services/audit.service';
import { resolveWorkspaceScope } from '../utils/workspaceScope';
import type { ApiResponse } from '../types/api';

export class AuditController {
  /**
   * GET /api/audit-events/my
   * Authenticated user's own recent activity (Broker, Agent, Client, Sales Admin, Admin)
   */
  public static async listMyActivity(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const user = (req as any).user;
      const userId = String(user?.id || '').trim();
      if (!userId) {
        res.status(401).json({
          success: false,
          error: 'Authentication required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const limit = req.query.limit ? Number(req.query.limit) : 50;
      const events = await AuditService.listMyAuditEvents(userId, limit);

      res.status(200).json({
        success: true,
        data: events,
        message: 'Recent activity retrieved successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to retrieve recent activity.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * GET /api/audit-events
   * Broker/Admin protected audit event viewer
   */
  public static async list(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const scope = resolveWorkspaceScope((req as any).user);
      const filters = {
        inquiryId: req.query.inquiryId as string | undefined,
        targetType: req.query.targetType as string | undefined,
        targetId: req.query.targetId as string | undefined,
        eventType: req.query.eventType as string | undefined,
        actorId: req.query.actorId as string | undefined,
        outcome: req.query.outcome as string | undefined,
        brokerageId: scope.isAdmin ? (req.query.brokerId as string | undefined) : (scope.brokerId || undefined),
        limit: req.query.limit ? Number(req.query.limit) : undefined,
        offset: req.query.offset ? Number(req.query.offset) : undefined,
      };
      const actorCtx = {
        actorId: scope.userId || undefined,
        actorRole: scope.role,
        brokerageId: scope.isAdmin ? undefined : (scope.brokerId || undefined),
      };

      const [events, meta] = await Promise.all([
        AuditService.listAuditEvents(filters, actorCtx),
        AuditService.getAuditSummaryCounts(filters, actorCtx),
      ]);

      res.status(200).json({
        success: true,
        data: events,
        meta,
        message: 'Audit events retrieved successfully.',
        timestamp: new Date().toISOString(),
      } as any);
    } catch (err: any) {
      const status = /unauthorized|forbidden/i.test(err.message) ? 403 : 500;
      res.status(status).json({
        success: false,
        error: err.message || 'Failed to retrieve audit events.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * GET /api/audit-events/export
   * Authorized Broker/Admin export
   */
  public static async exportEvents(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const user = (req as any).user;
      const scope = resolveWorkspaceScope(user);
      const payload = await AuditService.exportAuditEvents(
        {
          inquiryId: req.query.inquiryId as string | undefined,
          targetType: req.query.targetType as string | undefined,
          targetId: req.query.targetId as string | undefined,
          eventType: req.query.eventType as string | undefined,
          brokerageId: scope.isAdmin ? (req.query.brokerId as string | undefined) : (scope.brokerId || undefined),
        },
        {
          actorId: scope.userId || undefined,
          actorName: user?.full_name || user?.email,
          actorRole: scope.role,
          brokerageId: scope.isAdmin ? undefined : (scope.brokerId || undefined),
        }
      );

      res.status(200).json({
        success: true,
        data: payload,
        message: 'Audit log export generated.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      const status = /unauthorized|forbidden/i.test(err.message) ? 403 : 500;
      res.status(status).json({
        success: false,
        error: err.message || 'Failed to export audit logs.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * DELETE / PATCH /api/audit-events/:id
   * Rejects any mutation attempt on immutable audit store (AUD-02)
   */
  public static async rejectMutation(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const user = (req as any).user;
      await AuditService.attemptModifyAuditRecord(String(req.params.id), {
        actorId: user?.id,
        actorName: user?.full_name || user?.email,
        actorRole: user?.role,
      });
    } catch (err: any) {
      res.status(403).json({
        success: false,
        error: err.message,
        timestamp: new Date().toISOString(),
      });
    }
  }
}

export default AuditController;
