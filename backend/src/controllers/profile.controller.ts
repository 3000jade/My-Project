import { Request, Response } from 'express';
import { ProfileService } from '../services/profile.service';
import { AccountDeletionService, AccountDeletionError } from '../services/accountDeletion.service';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import type { ApiResponse } from '../types/api';

export class ProfileController {
  /**
   * GET /api/profile
   * Retrieve current user profile (or role-specific default in preview)
   */
  public static async getProfile(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const user = req.user as any;
      const role = user?.role || 'client';
      const userId = user?.id;

      const profile = await ProfileService.getProfile(userId, role);

      res.status(200).json({
        success: true,
        data: profile,
        message: 'Profile retrieved successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to retrieve profile.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * PUT /api/profile
   * Update current user profile
   */
  public static async updateProfile(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const user = req.user as any;
      const role = user?.role || 'client';
      const userId = user?.id;
      const isAdmin = role === 'admin';

      const updated = await ProfileService.updateProfile(userId, req.body, role, isAdmin);

      res.status(200).json({
        success: true,
        data: updated,
        message: 'Profile updated successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: err.message || 'Failed to update profile.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * DELETE /api/profile
   * Permanently delete current client user's account
   */
  public static async deleteAccount(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const user = req.user as any;
      const role = user?.role || 'client';
      const userId = user?.id;

      if (!userId) {
        res.status(401).json({
          success: false,
          error: 'Authentication required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (role !== 'client') {
        res.status(403).json({
          success: false,
          error: 'Only client accounts can self-delete.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const result = await AccountDeletionService.deleteUserAccount({
        targetUserId: userId,
        actorId: userId,
      });

      res.status(200).json({
        success: true,
        data: result,
        message: 'Your account has been permanently deleted.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      const statusCode = err instanceof AccountDeletionError ? err.statusCode : 500;
      res.status(statusCode).json({
        success: false,
        error: err.message || 'Failed to delete account.',
        timestamp: new Date().toISOString(),
      });
    }
  }
}

export default ProfileController;
