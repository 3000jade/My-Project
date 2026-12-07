import { Request, Response } from 'express';
import { SaleService } from '../services/sale.service';
import { SalesMonitoringService } from '../services/salesMonitoring.service';
import { AuditService } from '../services/audit.service';
import { monitoringQuerySchema } from '../schemas/sale.schema';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { resolveWorkspaceScope } from '../utils/workspaceScope';
import type { ApiResponse } from '../types/api';

export class SaleController {
  /**
   * GET /api/sales
   */
  public static async list(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const scope = resolveWorkspaceScope(req.user);
      const sales = await SaleService.listSales(
        req.query as any,
        scope.role,
        scope.userId,
        scope.isAdmin ? undefined : scope.brokerId
      );

      res.status(200).json({
        success: true,
        data: sales,
        message: 'Sales conveyance records retrieved.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to retrieve sales records.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * GET /api/sales/pipeline-metrics
   */
  public static async getPipelineMetrics(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const scope = resolveWorkspaceScope(req.user);
      const agentId = scope.isAgent ? scope.userId : ((req.query.agentId as string) || scope.userId);
      const metrics = await SaleService.getAgentSalesPipelineMetrics(
        agentId,
        scope.isAdmin ? undefined : scope.brokerId
      );

      res.status(200).json({
        success: true,
        data: metrics,
        message: 'Agent sales pipeline metrics calculated.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to calculate sales pipeline metrics.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * GET /api/sales/monitoring
   */
  public static async getMonitoring(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const parsed = monitoringQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: parsed.error.issues[0]?.message || 'Invalid monitoring period.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const scope = resolveWorkspaceScope(req.user);
      const summary = await SalesMonitoringService.getMonitoringSummary(
        parsed.data.period,
        scope.isAdmin ? undefined : scope.brokerId
      );

      res.status(200).json({
        success: true,
        data: summary,
        message: 'Broker sales monitoring summary retrieved.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to compute sales monitoring summary.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * PUT /api/sales/targets
   */
  public static async upsertTarget(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const scope = resolveWorkspaceScope(req.user);
      const saved = await SalesMonitoringService.upsertSalesTarget(
        req.body,
        scope.userId,
        scope.brokerId || scope.userId
      );

      await AuditService.recordEvent({
        eventType: 'sales.target_updated',
        actorId: scope.userId || 'broker',
        actorName: (req.user as any)?.name || (req.user as any)?.email || 'Broker',
        actorType: 'human',
        actorRole: scope.role || 'broker',
        brokerageId: scope.brokerId || undefined,
        targetType: 'sales_target',
        targetId: saved.id,
        outcome: 'success',
        reason: `Updated ${saved.period_type} sales target (${saved.period_key}) to PHP ${saved.target_amount.toLocaleString()}`,
        newValues: {
          periodType: saved.period_type,
          periodKey: saved.period_key,
          targetAmount: saved.target_amount,
        },
      }).catch(() => {});

      res.status(200).json({
        success: true,
        data: saved,
        message: 'Sales target saved.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to save sales target.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * GET /api/sales/:id
   */
  public static async getById(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const scope = resolveWorkspaceScope(req.user);
      const id = (Array.isArray(req.params.id) ? req.params.id[0] : req.params.id) as string;
      const sale = await SaleService.getSaleById(id, scope.isAdmin ? undefined : scope.brokerId);

      if (!sale) {
        res.status(404).json({
          success: false,
          error: `Sales record with ID "${id}" was not found.`,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: sale,
        message: 'Sales conveyance dossier retrieved.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to retrieve sale record.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/sales
   */
  public static async create(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const scope = resolveWorkspaceScope(req.user);
      const created = await SaleService.createSale({
        ...req.body,
        broker_id: scope.isAdmin ? (req.body.broker_id || scope.brokerId) : scope.brokerId,
      });

      res.status(201).json({
        success: true,
        data: created,
        message: 'Sales conveyance transaction registered.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: err.message || 'Failed to create sales record.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * PUT /api/sales/:id
   */
  public static async update(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const scope = resolveWorkspaceScope(req.user);
      const id = (Array.isArray(req.params.id) ? req.params.id[0] : req.params.id) as string;
      const updated = await SaleService.updateSale(id, req.body, scope.isAdmin ? undefined : scope.brokerId);

      if (!updated) {
        res.status(404).json({
          success: false,
          error: `Sales record with ID "${id}" was not found.`,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: updated,
        message: 'Sales conveyance record updated.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to update sales record.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * DELETE /api/sales/:id
   */
  public static async delete(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const scope = resolveWorkspaceScope(req.user);
      const id = (Array.isArray(req.params.id) ? req.params.id[0] : req.params.id) as string;
      const deleted = await SaleService.deleteSale(id, scope.isAdmin ? undefined : scope.brokerId);

      if (!deleted) {
        res.status(404).json({
          success: false,
          error: `Sales record with ID "${id}" was not found.`,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Sales conveyance record deleted.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to delete sales record.',
        timestamp: new Date().toISOString(),
      });
    }
  }
}

export default SaleController;
