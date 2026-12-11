import { Response } from 'express';
import { ClientService } from '../services/client.service';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { resolveWorkspaceScope } from '../utils/workspaceScope';
import type { ApiResponse } from '../types/api';

export class ClientController {
  public static async list(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const scope = resolveWorkspaceScope(req.user);
      const clients = await ClientService.listClients(scope, {
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        lead_status: typeof req.query.lead_status === 'string' ? req.query.lead_status : undefined,
        agentId: typeof req.query.agentId === 'string' ? req.query.agentId : undefined,
      });
      res.status(200).json({
        success: true,
        data: clients,
        message: 'Clients retrieved.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(err?.statusCode || 500).json({
        success: false,
        error: err?.message || 'Failed to load clients.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  public static async create(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const scope = resolveWorkspaceScope(req.user);
      const created = await ClientService.createClient(req.body, scope);
      res.status(201).json({
        success: true,
        data: created,
        message: 'Client saved.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      const status = err?.statusCode || (err?.message?.includes('already exists') ? 409 : 500);
      res.status(status).json({
        success: false,
        error: err?.message || 'Failed to save client.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  public static async update(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const scope = resolveWorkspaceScope(req.user);
      const updated = await ClientService.updateClient(String(req.params.id), req.body, scope);
      res.status(200).json({
        success: true,
        data: updated,
        message: 'Client updated.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(err?.statusCode || 500).json({
        success: false,
        error: err?.message || 'Failed to update client.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  public static async remove(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const scope = resolveWorkspaceScope(req.user);
      const deleted = await ClientService.deleteClient(String(req.params.id), scope);
      if (!deleted) {
        res.status(404).json({
          success: false,
          error: 'Client not found.',
          timestamp: new Date().toISOString(),
        });
        return;
      }
      res.status(200).json({
        success: true,
        data: { deleted: true },
        message: 'Client deleted.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(err?.statusCode || 500).json({
        success: false,
        error: err?.message || 'Failed to delete client.',
        timestamp: new Date().toISOString(),
      });
    }
  }
}
