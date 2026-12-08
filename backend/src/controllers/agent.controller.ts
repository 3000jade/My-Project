import { Request, Response } from 'express';
import { AgentService } from '../services/agent.service';
import { AgentTeamService } from '../services/agentTeam.service';
import { AgentAvailabilityService } from '../services/agentAvailability.service';
import { AgentTransferService } from '../services/agentTransfer.service';
import { AgentEligibilityService } from '../services/agentEligibility.service';
import { AgentPresenceService } from '../services/agentPresence.service';
import { GmailService } from '../services/gmail.service';
import { NotificationService } from '../services/notification.service';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { resolveWorkspaceScope } from '../utils/workspaceScope';
import { isSupabaseConfigured, supabaseAdmin } from '../config/supabase';
import type { ApiResponse } from '../types/api';

const DEFAULT_BROKERAGE_ID = '00000000-0000-0000-0000-000000000001';

export class AgentController {
  /**
   * GET /api/agents/public
   * Public directory of active verified agents (confidential fields stripped)
   */
  public static async listPublic(_req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const publicAgents = await AgentService.listPublicAgents();
      res.status(200).json({
        success: true,
        data: publicAgents,
        message: 'Public agent directory retrieved.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Error retrieving public agent directory.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * GET /api/agents/public/:id
   * Public safe profile for a single active verified agent
   */
  public static async getPublicById(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const id = String(req.params.id);
      const publicAgent = await AgentService.getPublicAgentById(id);

      if (!publicAgent) {
        res.status(404).json({
          success: false,
          error: 'Public agent profile not found or unavailable.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: publicAgent,
        message: 'Public agent profile retrieved.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Error retrieving public agent profile.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * GET /api/agents/me
   * Authenticated agent self-service profile, completeness checklist, and schedule
   */
  public static async getMyProfile(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({
          success: false,
          error: 'Unauthorized: Authentication required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      let agent = await AgentService.getAgentById(userId);
      if (!agent && !isSupabaseConfigured && process.env.NODE_ENV !== 'production') {
        const mockAgents = AgentService.getLocalAgents();
        agent = mockAgents.find((a) => a.email === req.user?.email) || mockAgents[0] || null;
      }
      if (!agent) {
        res.status(404).json({
          success: false,
          error: 'Agent profile not found.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const availability = await AgentAvailabilityService.getAvailability(userId);

      // Strip broker-only internal notes when returned to the agent themselves
      const { internal_notes, ...selfSafeAgent } = agent;

      res.status(200).json({
        success: true,
        data: {
          ...selfSafeAgent,
          availability,
        },
        message: 'Self-service agent profile retrieved.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Error retrieving self-service profile.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * GET /api/agents
   */
  public static async list(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const scope = resolveWorkspaceScope((req as AuthenticatedRequest).user);
      const status = req.query.status as string | undefined;
      const membership_status = req.query.membership_status as string | undefined;
      const onboarding_status = req.query.onboarding_status as string | undefined;
      const routing_availability = req.query.routing_availability as string | undefined;
      const license_status = req.query.license_status as string | undefined;
      const team_id = req.query.team_id as string | undefined;
      const search = req.query.search as string | undefined;

      const agents = await AgentService.listAgents({
        status,
        membership_status,
        onboarding_status,
        routing_availability,
        license_status,
        team_id,
        supervising_broker_id: !scope.isAdmin && scope.brokerId ? scope.brokerId : undefined,
        search,
      } as any);

      res.status(200).json({
        success: true,
        data: agents,
        message: 'Agents retrieved successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Error retrieving agent directory.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/agents
   * Directly create an agent account & profile (Broker / Admin)
   */
  public static async create(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const scope = resolveWorkspaceScope(req.user);
      const actor = req.user
        ? { id: scope.userId, role: scope.role || 'broker', brokerage_id: scope.brokerId || undefined }
        : undefined;
      const created = await AgentService.createAgent(req.body, actor);
      res.status(201).json({
        success: true,
        data: created,
        message: 'Agent created successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      const isConflict = err.message?.toLowerCase().includes('already exists');
      res.status(isConflict ? 409 : 500).json({
        success: false,
        error: err.message || 'Error creating agent.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  private static canAccessAgent(req: Request, agent: any): boolean {
    const scope = resolveWorkspaceScope((req as AuthenticatedRequest).user);
    if (scope.isAdmin || scope.role === 'public') return true;
    if (scope.isAgent) return scope.userId === agent.id;
    if (scope.isBroker) {
      const supervising = agent?.supervising_broker_id;
      return !supervising || supervising === scope.brokerId;
    }
    return false;
  }

  /**
   * GET /api/agents/:id
   */
  public static async getById(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const id = String(req.params.id);
      const agent = await AgentService.getAgentById(id);

      if (!agent) {
        res.status(404).json({
          success: false,
          error: `Agent with ID "${id}" was not found.`,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (!AgentController.canAccessAgent(req, agent)) {
        res.status(403).json({
          success: false,
          error: 'Forbidden: Agent belongs to a different broker workspace.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const availability = await AgentAvailabilityService.getAvailability(id);

      res.status(200).json({
        success: true,
        data: {
          ...agent,
          availability,
        },
        message: 'Agent profile retrieved.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Error retrieving agent.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * PUT /api/agents/:id/status
   */
  public static async updateStatus(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const id = String(req.params.id);
      const {
        verification_status,
        rejection_remarks,
        suspension_reason,
        suspension_notes,
        membership_status,
        onboarding_status,
        routing_availability,
      } = req.body;

      if (!verification_status) {
        res.status(400).json({
          success: false,
          error: 'verification_status is required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const existing = await AgentService.getAgentById(id);
      if (!existing) {
        res.status(404).json({
          success: false,
          error: `Agent with ID "${id}" was not found.`,
          timestamp: new Date().toISOString(),
        });
        return;
      }
      if (!AgentController.canAccessAgent(req, existing)) {
        res.status(403).json({
          success: false,
          error: 'Forbidden: Agent belongs to a different broker workspace.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const actorId = (req as AuthenticatedRequest).user?.id;
      const updated = await AgentService.updateAgentStatus(
        id,
        verification_status,
        {
          rejection_remarks,
          suspension_reason,
          suspension_notes,
          membership_status,
          onboarding_status,
          routing_availability,
        },
        actorId
      );

      if (!updated) {
        res.status(404).json({
          success: false,
          error: `Agent with ID "${id}" was not found.`,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: updated,
        message: `Agent verification status updated to ${verification_status}.`,
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      const isConflict = err.message?.includes('cannot transition') || err.message?.includes('already');
      const isBadRequest =
        err.message?.includes('required') ||
        err.message?.includes('incomplete') ||
        err.message?.includes('expired');
      const statusCode = isConflict ? 409 : isBadRequest ? 400 : 500;

      res.status(statusCode).json({
        success: false,
        error: err.message || 'Error updating agent verification status.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * PUT /api/agents/:id
   * Updates agent profile fields (Broker/Admin or Self-Service for own ID)
   */
  public static async updateProfile(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const id = String(req.params.id);
      const user = req.user;

      if (user) {
        const isBrokerOrAdmin = user.role === 'broker' || user.role === 'admin';
        const isSelfAgent = user.role === 'agent' && user.id === id;

        if (!isBrokerOrAdmin && !isSelfAgent) {
          res.status(403).json({
            success: false,
            error: 'Forbidden: You do not have permission to update this agent profile.',
            timestamp: new Date().toISOString(),
          });
          return;
        }
        if (user.role === 'broker') {
          const existing = await AgentService.getAgentById(id);
          if (existing && !AgentController.canAccessAgent(req, existing)) {
            res.status(403).json({
              success: false,
              error: 'Forbidden: Agent belongs to a different broker workspace.',
              timestamp: new Date().toISOString(),
            });
            return;
          }
        }
      }

      const actor = user ? { id: user.id, role: user.role || 'agent' } : undefined;
      const updated = await AgentService.updateAgentProfile(id, req.body, actor);

      if (!updated) {
        res.status(404).json({
          success: false,
          error: `Agent with ID "${id}" was not found.`,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: updated,
        message: 'Agent profile updated successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Error updating agent profile.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/agents/:id/resubmit-credentials
   * Allows rejected applicants to resubmit updated credentials for broker re-review
   */
  public static async resubmitCredentials(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const id = String(req.params.id);
      const user = req.user;
      if (!user) {
        res.status(401).json({
          success: false,
          error: 'Unauthorized: Authentication required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (user.id !== id && user.role !== 'broker' && user.role !== 'admin') {
        res.status(403).json({
          success: false,
          error: 'Forbidden: You can only resubmit credentials for your own application.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const existing = await AgentService.getAgentById(id);
      if (!existing) {
        res.status(404).json({
          success: false,
          error: `Agent with ID "${id}" was not found.`,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      await AgentService.updateAgentProfile(id, req.body, { id: user.id, role: user.role || 'agent' });
      await AgentService.updateAgentStatus(id, 'PENDING', 'Applicant credential resubmission', user.id);
      const refreshed = await AgentService.getAgentById(id);

      res.status(200).json({
        success: true,
        data: refreshed,
        message: 'Credentials resubmitted successfully. Your dossier is now pending review.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: err.message || 'Error resubmitting credentials.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * GET /api/agents/teams
   */
  public static async listTeams(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const scope = resolveWorkspaceScope((req as AuthenticatedRequest).user);
      const brokerId = scope.isAdmin
        ? ((req.query.brokerage_id as string) || DEFAULT_BROKERAGE_ID)
        : (scope.brokerId || DEFAULT_BROKERAGE_ID);
      const teams = await AgentTeamService.listTeams(brokerId);
      res.status(200).json({
        success: true,
        data: teams,
        message: 'Teams retrieved successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Error retrieving teams.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/agents/teams
   */
  public static async createTeam(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const scope = resolveWorkspaceScope((req as AuthenticatedRequest).user);
      const { name, description, lead_agent_id, brokerage_id } = req.body;
      const effectiveBrokerId = scope.isAdmin ? (brokerage_id || DEFAULT_BROKERAGE_ID) : (scope.brokerId || DEFAULT_BROKERAGE_ID);
      const created = await AgentTeamService.createTeam({
        name,
        description,
        lead_agent_id,
        brokerage_id: effectiveBrokerId,
      });

      res.status(201).json({
        success: true,
        data: created,
        message: 'Team created successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: err.message || 'Error creating team.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * PUT /api/agents/teams/:teamId
   */
  public static async updateTeam(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const scope = resolveWorkspaceScope((req as AuthenticatedRequest).user);
      const teamId = String(req.params.teamId);
      const brokerageId = scope.isAdmin
        ? ((req.body.brokerage_id as string) || DEFAULT_BROKERAGE_ID)
        : (scope.brokerId || DEFAULT_BROKERAGE_ID);
      const updated = await AgentTeamService.updateTeam(teamId, req.body, brokerageId);

      if (!updated) {
        res.status(404).json({
          success: false,
          error: `Team "${teamId}" not found.`,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: updated,
        message: 'Team updated successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: err.message || 'Error updating team.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * DELETE /api/agents/teams/:teamId
   */
  public static async deleteTeam(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const scope = resolveWorkspaceScope((req as AuthenticatedRequest).user);
      const teamId = String(req.params.teamId);
      const brokerageId = scope.isAdmin
        ? ((req.query.brokerage_id as string) || DEFAULT_BROKERAGE_ID)
        : (scope.brokerId || DEFAULT_BROKERAGE_ID);
      const deleted = await AgentTeamService.deleteTeam(teamId, brokerageId);

      if (!deleted) {
        res.status(404).json({
          success: false,
          error: `Team "${teamId}" not found.`,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: { id: teamId, deleted: true },
        message: 'Team deleted successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: err.message || 'Error deleting team.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * GET /api/agents/:id/availability
   */
  public static async getAvailability(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const id = String(req.params.id);
      const schedule = await AgentAvailabilityService.getAvailability(id);

      res.status(200).json({
        success: true,
        data: schedule,
        message: 'Agent availability schedule retrieved.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Error retrieving availability schedule.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * PUT /api/agents/:id/availability
   */
  public static async updateAvailability(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const id = String(req.params.id);
      const user = req.user;

      if (user && user.role === 'agent' && user.id !== id) {
        res.status(403).json({
          success: false,
          error: 'Forbidden: You can only update your own availability schedule.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const updated = await AgentAvailabilityService.updateAvailability(id, req.body, user?.id);

      res.status(200).json({
        success: true,
        data: updated,
        message: 'Agent availability schedule updated.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: err.message || 'Error updating availability schedule.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * GET /api/agents/:id/eligibility
   */
  public static async checkEligibility(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const id = String(req.params.id);
      const operations = [
        'receive_lead',
        'edit_listing',
        'create_listing',
        'publish_listing',
        'assign_listing',
      ] as const;

      const results: Record<string, any> = {};
      for (const op of operations) {
        results[op] = await AgentEligibilityService.evaluate(id, op);
      }

      res.status(200).json({
        success: true,
        data: {
          agent_id: id,
          operations: results,
        },
        message: 'Agent operational eligibility evaluated.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Error evaluating eligibility.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * GET /api/agents/:id/responsibilities
   */
  public static async previewResponsibilities(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const scope = resolveWorkspaceScope((req as AuthenticatedRequest).user);
      const id = String(req.params.id);
      const brokerageId = scope.isAdmin
        ? ((req.query.brokerage_id as string) || DEFAULT_BROKERAGE_ID)
        : (scope.brokerId || DEFAULT_BROKERAGE_ID);
      const preview = await AgentTransferService.previewResponsibilities(id, brokerageId);

      res.status(200).json({
        success: true,
        data: preview,
        message: 'Agent responsibility preview retrieved.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Error previewing agent responsibilities.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/agents/:id/responsibilities/transfer
   */
  public static async transferResponsibilities(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const scope = resolveWorkspaceScope(req.user);
      const id = String(req.params.id);
      const actorId = scope.userId || 'broker';
      const brokerageId = scope.isAdmin
        ? ((req.body.brokerage_id as string) || DEFAULT_BROKERAGE_ID)
        : (scope.brokerId || DEFAULT_BROKERAGE_ID);

      const result = await AgentTransferService.executeTransfer(id, req.body, actorId, brokerageId);

      res.status(200).json({
        success: true,
        data: result,
        message: 'Responsibilities transferred successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: err.message || 'Error transferring responsibilities.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/agents/transfers/:transferId/retry
   */
  public static async retryTransfer(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const transferId = String(req.params.transferId);
      const actorId = req.user?.id || 'broker';
      const retried = await AgentTransferService.retryTransfer(transferId, actorId);

      if (!retried) {
        res.status(404).json({
          success: false,
          error: `Transfer record "${transferId}" not found.`,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: retried,
        message: 'Transfer retried and completed.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: err.message || 'Error retrying transfer.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/agents/:id/depart
   */
  public static async departAgent(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const scope = resolveWorkspaceScope(req.user);
      const id = String(req.params.id);
      const actorId = scope.userId || 'broker';
      const brokerageId = scope.isAdmin
        ? ((req.body.brokerage_id as string) || DEFAULT_BROKERAGE_ID)
        : (scope.brokerId || DEFAULT_BROKERAGE_ID);

      const result = await AgentTransferService.departAgent(id, req.body, actorId, brokerageId);

      res.status(200).json({
        success: true,
        data: result,
        message: 'Agent offboarded and active responsibilities reassigned.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: err.message || 'Error departing agent.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * GET /api/agents/audit-events or GET /api/agents/:id/audit-events
   */
  public static async getAuditEvents(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const agentId = (req.params.id as string) || (req.query.agent_id as string) || undefined;
      const limit = req.query.limit ? Number(req.query.limit) : 50;
      const events = await AgentService.getAuditEvents(agentId, limit);

      res.status(200).json({
        success: true,
        data: events,
        message: 'Audit events retrieved.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Error retrieving audit events.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * GET /api/agents/performance/summary or GET /api/agents/:id/performance
   */
  public static async getPerformance(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const agentId = (req.params.id as string) || undefined;
      const summary = await AgentService.getPerformanceSummary(agentId);

      res.status(200).json({
        success: true,
        data: summary,
        message: 'Performance metrics retrieved.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Error retrieving performance summary.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/agents/me/presence
   * Quiet 30-second portal heartbeat marking the signed-in agent as online
   */
  public static async pingPresence(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    const userId = req.user?.id;
    if (!userId) {
      res.status(401).json({
        success: false,
        error: 'Authentication required.',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    AgentPresenceService.markOnline(String(userId));
    res.status(200).json({
      success: true,
      data: { online: true },
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * GET /api/agents/brokers
   * List active broker accounts for reassignment
   */
  public static async listBrokers(_req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const brokers = await AgentService.listBrokers();
      res.status(200).json({
        success: true,
        data: brokers,
        message: 'Brokers retrieved successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Error retrieving brokers.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/agents/:id/message
   * Send an in-app notification and/or direct email to an agent and record an audit event
   */
  public static async sendMessage(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const id = String(req.params.id);
      const agent = await AgentService.getAgentById(id);
      if (!agent) {
        res.status(404).json({
          success: false,
          error: `Agent with ID "${id}" was not found.`,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (!AgentController.canAccessAgent(req, agent)) {
        res.status(403).json({
          success: false,
          error: 'Forbidden: Agent belongs to a different broker workspace.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const { channel = 'both', subject, message } = req.body;
      const actor = req.user as any;
      const senderName = actor?.fullName || actor?.profile?.full_name || actor?.email || 'Supervising Broker';
      const senderRole = actor?.role || 'broker';

      let notificationSent = false;
      let emailSent = false;
      let emailError: string | undefined;

      if (channel === 'notification' || channel === 'both') {
        await NotificationService.createNotification({
          user_id: agent.id,
          role: 'agent',
          type: 'verification',
          title: subject,
          message: `${message} — From ${senderName}`,
          related_record: agent.id,
        });
        notificationSent = true;
      }

      if ((channel === 'email' || channel === 'both') && agent.email) {
        const mailRes = await GmailService.sendDirectAgentMessage({
          to: agent.email,
          agentName: agent.name || 'Agent',
          senderName,
          senderRole,
          subject,
          message,
        });
        emailSent = Boolean(mailRes.success);
        emailError = mailRes.error;
      }

      const auditPayload = {
        actor_id: actor?.id || 'broker',
        target_id: agent.id,
        brokerage_id: (agent as any).supervising_broker_id || actor?.id || DEFAULT_BROKERAGE_ID,
        event_type: 'AGENT_MESSAGE_SENT',
        prior_status: agent.verification_status,
        new_status: agent.verification_status,
        reason: `[${channel.toUpperCase()}] ${subject}`,
        changed_fields: { channel, subject, notificationSent, emailSent },
      };
      AgentEligibilityService.recordLocalAuditEvent(auditPayload);

      if (isSupabaseConfigured) {
        try {
          await supabaseAdmin.from('agent_audit_events').insert({
            actor_id: actor?.id || 'broker',
            target_id: agent.id,
            broker_id: (agent as any).supervising_broker_id || (actor?.role === 'broker' ? actor.id : null),
            event_type: 'AGENT_MESSAGE_SENT',
            prior_status: agent.verification_status,
            new_status: agent.verification_status,
            reason: `[${channel.toUpperCase()}] ${subject}`,
            changed_fields: { channel, subject, notificationSent, emailSent },
          });
        } catch {
          // Non-blocking audit persistence
        }
      }

      res.status(200).json({
        success: true,
        data: { notificationSent, emailSent, emailError },
        message: 'Message dispatched to agent.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to send message to agent.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/agents/:id/reassign-broker
   * Reassign an agent to a different supervising broker while preserving workspace isolation
   */
  public static async reassignBroker(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const id = String(req.params.id);
      const actor = req.user as any;
      const result = await AgentService.reassignAgentToBroker(id, req.body, {
        id: actor?.id || 'admin',
        role: actor?.role || 'broker',
      });

      res.status(200).json({
        success: true,
        data: result,
        message: 'Agent reassigned to the target broker workspace.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      const msg = String(err.message || '');
      const status = msg.includes('Forbidden') ? 403 : msg.includes('not found') ? 404 : 400;
      res.status(status).json({
        success: false,
        error: msg || 'Failed to reassign agent to broker.',
        timestamp: new Date().toISOString(),
      });
    }
  }
}

export default AgentController;
