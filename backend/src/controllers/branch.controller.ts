import { Request, Response } from 'express';
import { BranchService, BranchServiceError } from '../services/branch.service';
import { AuditService } from '../services/audit.service';
import type { AuthenticatedRequest } from '../middleware/auth.middleware';
import type { ApiResponse } from '../types/api';

export class BranchController {
  public static async listBranches(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const user = (req as AuthenticatedRequest).user as any;
      const includeInactive =
        String(req.query?.includeInactive || '').toLowerCase() === 'true' && user?.role === 'admin';
      const branches = await BranchService.listBranches(includeInactive);
      res.status(200).json({
        success: true,
        data: branches,
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to load office branches.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  public static async createBranch(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const created = await BranchService.createBranch(req.body);
      await AuditService.recordEvent({
        eventType: 'admin.branch_created',
        actorId: req.user?.id,
        actorRole: req.user?.role,
        actorType: 'human',
        targetType: 'branch',
        targetId: created.id,
        outcome: 'success',
        newValues: { name: created.name, address: created.address },
      }).catch(() => {});

      res.status(201).json({
        success: true,
        data: created,
        message: `Branch "${created.name}" created.`,
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      const status = err instanceof BranchServiceError ? err.statusCode : 500;
      res.status(status).json({
        success: false,
        error: err.message || 'Failed to create branch.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  public static async updateBranch(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const updated = await BranchService.updateBranch(id, req.body);
      await AuditService.recordEvent({
        eventType: 'admin.branch_updated',
        actorId: req.user?.id,
        actorRole: req.user?.role,
        actorType: 'human',
        targetType: 'branch',
        targetId: updated.id,
        outcome: 'success',
        newValues: { name: updated.name, address: updated.address, is_active: updated.is_active },
      }).catch(() => {});

      res.status(200).json({
        success: true,
        data: updated,
        message: `Branch "${updated.name}" updated.`,
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      const status = err instanceof BranchServiceError ? err.statusCode : 500;
      res.status(status).json({
        success: false,
        error: err.message || 'Failed to update branch.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  public static async deleteBranch(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const result = await BranchService.deleteBranch(id);
      await AuditService.recordEvent({
        eventType: 'admin.branch_deleted',
        actorId: req.user?.id,
        actorRole: req.user?.role,
        actorType: 'human',
        targetType: 'branch',
        targetId: id,
        outcome: 'success',
      }).catch(() => {});

      res.status(200).json({
        success: true,
        data: result,
        message: 'Branch deleted successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      const status = err instanceof BranchServiceError ? err.statusCode : 500;
      res.status(status).json({
        success: false,
        error: err.message || 'Failed to delete branch.',
        data: err instanceof BranchServiceError ? err.details : undefined,
        timestamp: new Date().toISOString(),
      });
    }
  }
}

export default BranchController;
