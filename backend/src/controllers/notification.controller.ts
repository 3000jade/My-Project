import crypto from 'crypto';
import { Request, Response } from 'express';
import { NotificationService } from '../services/notification.service';
import type { ApiResponse } from '../types/api';

export class NotificationController {
  /**
   * GET /api/notifications
   */
  public static async list(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const user = (req as any).user;
      const { status, type, role, limit } = req.query as any;
      const isPrivileged = !user || ['broker', 'admin'].includes(user.role);
      const effectiveRole = isPrivileged ? role : user.role;
      const effectiveUserId = isPrivileged ? undefined : user.id;
      const notifications = await NotificationService.listNotifications({
        status: status || 'ALL',
        type,
        role: effectiveRole,
        user_id: effectiveUserId,
        limit: limit ? Number(limit) : undefined,
      });

      res.status(200).json({
        success: true,
        data: notifications,
        message: 'Notifications retrieved successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to retrieve notifications.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * GET /api/notifications/unread-count
   */
  public static async getUnreadCount(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const user = (req as any).user;
      const requestedRole = (req.query.role as string) || undefined;
      const isPrivileged = !user || ['broker', 'admin'].includes(user.role);
      const role = isPrivileged ? requestedRole : user.role;
      const userId = isPrivileged ? undefined : user.id;
      const count = await NotificationService.getUnreadCount(role, userId);

      res.status(200).json({
        success: true,
        data: { count },
        message: 'Unread notification count retrieved.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to retrieve unread notification count.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * PATCH /api/notifications/:id/read
   */
  public static async markAsRead(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const user = (req as any).user;
      const id = (Array.isArray(req.params.id) ? req.params.id[0] : req.params.id) as string;
      const is_read = req.body.is_read !== undefined ? Boolean(req.body.is_read) : true;
      const isPrivileged = !user || ['broker', 'admin'].includes(user.role);
      const scope = isPrivileged ? undefined : { role: user.role, userId: user.id };

      const updated = await NotificationService.markAsRead(id, is_read, scope);

      if (!updated) {
        res.status(404).json({
          success: false,
          error: `Notification with ID "${id}" was not found.`,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: updated,
        message: `Notification marked as ${is_read ? 'read' : 'unread'}.`,
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to update notification read status.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/notifications/mark-all-read
   */
  public static async markAllAsRead(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const user = (req as any).user;
      const isPrivileged = !user || ['broker', 'admin'].includes(user.role);
      const scope = isPrivileged ? undefined : { role: user.role, userId: user.id };
      const result = await NotificationService.markAllAsRead(scope);

      res.status(200).json({
        success: true,
        data: result,
        message: 'All notifications marked as read.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to mark all notifications as read.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/notifications
   */
  public static async create(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const created = await NotificationService.createNotification(req.body);

      res.status(201).json({
        success: true,
        data: created,
        message: 'Notification alert generated.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: err.message || 'Failed to create notification.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * GET /api/notifications/preferences
   */
  public static async getPreferences(req: Request, res: Response<ApiResponse>): Promise<void> {
    const user = (req as any).user;
    const prefs = NotificationService.getPreferences(user?.id || 'default');
    res.status(200).json({
      success: true,
      data: prefs,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * PUT /api/notifications/preferences
   */
  public static async updatePreferences(req: Request, res: Response<ApiResponse>): Promise<void> {
    const user = (req as any).user;
    const prefs = NotificationService.updatePreferences(user?.id || 'default', req.body);
    res.status(200).json({
      success: true,
      data: prefs,
      message: 'Notification preferences updated.',
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * POST /api/notifications/callbacks/:provider
   */
  public static async handleCallback(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const secret = process.env.NOTIFICATION_WEBHOOK_SECRET;
      if (!secret) {
        res.status(503).json({
          success: false,
          error: 'Notification webhook verification is not configured.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const provider = String(req.params.provider) as 'email' | 'whatsapp';
      const sigHeader = String(req.headers['x-webhook-signature'] || '');
      const expected = crypto
        .createHmac('sha256', secret)
        .update(JSON.stringify(req.body || {}))
        .digest('hex');

      const sigBuf = Buffer.from(sigHeader, 'utf8');
      const expBuf = Buffer.from(expected, 'utf8');
      const signatureValid =
        sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);

      const updated = await NotificationService.processProviderCallback(provider, {
        providerRef: req.body.providerRef,
        status: req.body.status,
        signatureValid,
        errorMessage: req.body.errorMessage,
      });

      res.status(200).json({
        success: true,
        data: updated,
        message: 'Callback processed.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(401).json({
        success: false,
        error: err.message || 'Invalid callback signature.',
        timestamp: new Date().toISOString(),
      });
    }
  }
}

export default NotificationController;
