import { Request, Response } from 'express';
import { DashboardService } from '../services/dashboard.service';
import { queryDashboardSchema } from '../schemas/dashboard.schema';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { resolveWorkspaceScope } from '../utils/workspaceScope';
import type { ApiResponse } from '../types/api';

export class DashboardController {
  /**
   * GET /api/dashboard/summary
   */
  public static async getSummary(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const scope = resolveWorkspaceScope(req.user);
      const effectiveRole = scope.role === 'agent' ? 'agent' : 'broker';

      const parseResult = queryDashboardSchema.safeParse({
        role: effectiveRole,
        agentId: scope.isAgent ? scope.userId : undefined,
      });

      if (!parseResult.success) {
        const issues = (parseResult.error as any).issues || (parseResult.error as any).errors || [];
        res.status(400).json({
          success: false,
          error: issues.map((e: any) => e.message).join(', ') || 'Invalid dashboard parameters.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const summary = await DashboardService.getSummary({
        ...parseResult.data,
        brokerId: scope.isAdmin ? undefined : scope.brokerId,
        isAdmin: scope.isAdmin,
      });

      res.status(200).json({
        success: true,
        data: summary,
        message: 'Dashboard summary retrieved successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      console.error('[DashboardController Error]', err);
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to retrieve dashboard summary.',
        timestamp: new Date().toISOString(),
      });
    }
  }
}
