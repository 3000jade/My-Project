import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { SalesAdminService } from '../services/salesAdmin.service';
import type { ApiResponse } from '../types/api';

export class SalesAdminController {
  public static async getOverview(_req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const overview = await SalesAdminService.getOverviewDashboard();
      res.status(200).json({
        success: true,
        data: overview,
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to load Sales Admin overview.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  public static async listTransactions(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const transactions = await SalesAdminService.listTransactions(req.query as any);
      res.status(200).json({
        success: true,
        data: transactions,
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to list reservation transactions.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  public static async getTransactionById(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const item = await SalesAdminService.getTransactionById(id);
      if (!item) {
        res.status(404).json({
          success: false,
          error: 'Reservation transaction not found.',
          timestamp: new Date().toISOString(),
        });
        return;
      }
      res.status(200).json({
        success: true,
        data: item,
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to load reservation transaction.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  public static async reviewTransaction(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const reviewer = {
        id: req.user?.id || 'sales-admin',
        fullName: (req.user as any)?.fullName || req.user?.email || 'Sales Admin',
        email: req.user?.email,
      };
      const updated = await SalesAdminService.reviewTransaction(id, reviewer, req.body);
      if (!updated) {
        res.status(404).json({
          success: false,
          error: 'Reservation transaction not found.',
          timestamp: new Date().toISOString(),
        });
        return;
      }
      res.status(200).json({
        success: true,
        data: updated,
        message: `Reservation marked as ${updated.review_status}.`,
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to review reservation transaction.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  public static async reviewRefundRequest(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const reviewer = {
        id: req.user?.id || 'sales-admin',
        fullName: (req.user as any)?.fullName || req.user?.email || 'Sales Admin',
        email: req.user?.email,
      };
      const updated = await SalesAdminService.reviewRefundRequest(id, reviewer, req.body);
      if (!updated) {
        res.status(404).json({
          success: false,
          error: 'Reservation transaction not found.',
          timestamp: new Date().toISOString(),
        });
        return;
      }
      res.status(200).json({
        success: true,
        data: updated,
        message: `Refund request marked as ${req.body.decision}.`,
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to process refund decision.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  public static async createStageTransaction(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const actor = {
        id: req.user?.id || 'sales-admin',
        fullName: (req.user as any)?.fullName || req.user?.email || 'Sales Admin',
        email: req.user?.email,
      };
      const created = await SalesAdminService.createStageTransaction(actor, req.body);
      res.status(201).json({
        success: true,
        data: created,
        message: 'Payment stage transaction created.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to create payment stage transaction.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  public static async getAnalytics(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const period = (req.query?.period as any) || 'monthly';
      const analytics = await SalesAdminService.getAnalyticsScale(period);
      res.status(200).json({
        success: true,
        data: analytics,
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to load analytics scale.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  public static async getReports(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const report = await SalesAdminService.getReportData(req.query as any);
      res.status(200).json({
        success: true,
        data: report,
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to generate report.',
        timestamp: new Date().toISOString(),
      });
    }
  }
}
