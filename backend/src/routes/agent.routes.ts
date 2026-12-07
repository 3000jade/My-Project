import { Router } from 'express';
import { AgentController } from '../controllers/agent.controller';
import { requireAuth } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/role.middleware';
import { validateBody, validateQuery } from '../middleware/validate.middleware';
import {
  createAgentSchema,
  updateAgentStatusSchema,
  updateAgentProfileSchema,
  queryAgentSchema,
  updateAgentAvailabilitySchema,
  createTeamSchema,
  updateTeamSchema,
  transferResponsibilitiesSchema,
  departAgentSchema,
  sendAgentMessageSchema,
  reassignAgentBrokerSchema,
} from '../schemas/agent.schema';

const router = Router();

// 1. Public Client Endpoints (Safe public agent directory & profile card)
router.get('/public', AgentController.listPublic);
router.get('/public/:id', AgentController.getPublicById);

// 2. Sales Agent Self-Service Endpoint
router.get('/me', requireAuth, AgentController.getMyProfile);
router.post('/me/presence', requireAuth, requireRole(['agent', 'broker', 'admin']), AgentController.pingPresence);

// 3. Brokerage Teams Management (Brokers & Admins, read access for authenticated agents)
router.get('/teams', requireAuth, requireRole(['agent', 'broker', 'admin']), AgentController.listTeams);
router.post('/teams', requireAuth, requireRole(['broker', 'admin']), validateBody(createTeamSchema), AgentController.createTeam);
router.put('/teams/:teamId', requireAuth, requireRole(['broker', 'admin']), validateBody(updateTeamSchema), AgentController.updateTeam);
router.delete('/teams/:teamId', requireAuth, requireRole(['broker', 'admin']), AgentController.deleteTeam);

// 4. Brokerage-wide Audit, Brokers Directory & Performance Summaries
router.get('/brokers', requireAuth, requireRole(['broker', 'admin']), AgentController.listBrokers);
router.get('/audit-events', requireAuth, requireRole(['broker', 'admin']), AgentController.getAuditEvents);
router.get('/performance/summary', requireAuth, requireRole(['broker', 'admin']), AgentController.getPerformance);
router.post('/transfers/:transferId/retry', requireAuth, requireRole(['broker', 'admin']), AgentController.retryTransfer);

// 5. Authenticated administrative agent directory & direct creation (Brokers & Admins)
router.get('/', requireAuth, requireRole(['broker', 'admin']), validateQuery(queryAgentSchema), AgentController.list);
router.post('/', requireAuth, requireRole(['broker', 'admin']), validateBody(createAgentSchema), AgentController.create);

// 6. Single Agent Sub-Resources
router.get('/:id/availability', requireAuth, requireRole(['agent', 'broker', 'admin']), AgentController.getAvailability);
router.put('/:id/availability', requireAuth, requireRole(['agent', 'broker', 'admin']), validateBody(updateAgentAvailabilitySchema), AgentController.updateAvailability);
router.get('/:id/eligibility', requireAuth, requireRole(['agent', 'broker', 'admin']), AgentController.checkEligibility);
router.get('/:id/responsibilities', requireAuth, requireRole(['broker', 'admin']), AgentController.previewResponsibilities);
router.post(
  '/:id/responsibilities/transfer',
  requireAuth,
  requireRole(['broker', 'admin']),
  validateBody(transferResponsibilitiesSchema),
  AgentController.transferResponsibilities
);
router.post(
  '/:id/depart',
  requireAuth,
  requireRole(['broker', 'admin']),
  validateBody(departAgentSchema),
  AgentController.departAgent
);
router.get('/:id/audit-events', requireAuth, requireRole(['broker', 'admin']), AgentController.getAuditEvents);
router.get('/:id/performance', requireAuth, requireRole(['agent', 'broker', 'admin']), AgentController.getPerformance);
router.post(
  '/:id/message',
  requireAuth,
  requireRole(['broker', 'admin']),
  validateBody(sendAgentMessageSchema),
  AgentController.sendMessage
);
router.post(
  '/:id/reassign-broker',
  requireAuth,
  requireRole(['broker', 'admin']),
  validateBody(reassignAgentBrokerSchema),
  AgentController.reassignBroker
);

// 7. Single Agent Core CRUD
router.get('/:id', requireAuth, requireRole(['broker', 'admin']), AgentController.getById);

router.put(
  '/:id/status',
  requireAuth,
  requireRole(['broker', 'admin']),
  validateBody(updateAgentStatusSchema),
  AgentController.updateStatus
);

router.put(
  '/:id',
  requireAuth,
  requireRole(['broker', 'admin', 'agent']),
  validateBody(updateAgentProfileSchema),
  AgentController.updateProfile
);

router.post(
  '/:id/resubmit-credentials',
  requireAuth,
  requireRole(['broker', 'admin', 'agent']),
  AgentController.resubmitCredentials
);

export default router;
