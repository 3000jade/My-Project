import { Router } from 'express';
import { InquiryController } from '../controllers/inquiry.controller';
import { requireAuth, optionalAuth } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/role.middleware';
import { validateBody, validateQuery } from '../middleware/validate.middleware';
import {
  createInquirySchema,
  requestAgentChatSchema,
  updateInquirySchema,
  changeBusinessStatusSchema,
  queryInquirySchema,
  assignInquirySchema,
  postInquiryMessageSchema,
  postInquiryNoteSchema,
  scheduleInquiryTourSchema,
  createFollowUpTaskSchema,
  updateFollowUpTaskSchema,
  upsertReservationKycSchema,
  reviewReservationKycSchema,
} from '../schemas/inquiry.schema';

const router = Router();
const strictRole = { allowAdminBypass: false };

// Public lead capture & tour request submission
router.post('/', optionalAuth, validateBody(createInquirySchema), InquiryController.create);

// Authenticated client Request an Agent chat flow
router.post('/request-agent', requireAuth, requireRole(['client', 'agent', 'broker'], strictRole), validateBody(requestAgentChatSchema), InquiryController.requestAgentChat);

// Authenticated client inquiries list (sanitized: strictly no internal notes)
router.get('/my-inquiries', requireAuth, requireRole(['client', 'agent', 'broker'], strictRole), InquiryController.getMyInquiries);

// Broker monitoring dashboard metrics
router.get('/broker-metrics', requireAuth, requireRole(['broker'], strictRole), InquiryController.getBrokerMetrics);

// Role-scoped SSE stream for live messaging inbox
router.get('/stream', requireAuth, requireRole(['agent', 'broker', 'sales_admin'], strictRole), InquiryController.stream);

// Authenticated list for agents, brokers, and sales admins
router.get('/', requireAuth, requireRole(['agent', 'broker', 'sales_admin'], strictRole), validateQuery(queryInquirySchema), InquiryController.list);

// Reconnect & cursor synchronization
router.get('/:id/reconnect', requireAuth, requireRole(['client', 'agent', 'broker', 'sales_admin'], strictRole), InquiryController.reconnect);

// Simplified activity timeline
router.get('/:id/timeline', requireAuth, requireRole(['client', 'agent', 'broker', 'sales_admin'], strictRole), InquiryController.getTimeline);

// Authenticated detail lookup
router.get('/:id', requireAuth, requireRole(['client', 'agent', 'broker', 'sales_admin'], strictRole), InquiryController.getById);

// Update inquiry status / closure / details
router.put(
  '/:id',
  requireAuth,
  requireRole(['agent', 'broker'], strictRole),
  validateBody(updateInquirySchema),
  InquiryController.update
);

// Change Active/Inactive business status with mandatory outcome & reason
router.post(
  '/:id/status',
  requireAuth,
  requireRole(['agent', 'broker'], strictRole),
  validateBody(changeBusinessStatusSchema),
  InquiryController.changeBusinessStatus
);

// Merge duplicate inquiry
router.post(
  '/:id/merge',
  requireAuth,
  requireRole(['broker'], strictRole),
  InquiryController.mergeInquiry
);

// Assign or reassign agent (Broker only)
router.post(
  '/:id/assign',
  requireAuth,
  requireRole(['broker'], strictRole),
  validateBody(assignInquirySchema),
  InquiryController.assignAgent
);

// Append message to conversation thread (Client, Agent, Broker, Sales Admin)
router.post(
  '/:id/messages',
  requireAuth,
  requireRole(['client', 'agent', 'broker', 'sales_admin'], strictRole),
  validateBody(postInquiryMessageSchema),
  InquiryController.addMessage
);

// Mark messages as read
router.post('/:id/messages/read', requireAuth, requireRole(['client', 'agent', 'broker', 'sales_admin'], strictRole), InquiryController.markMessagesRead);

// Edit or redact message
router.patch('/:id/messages/:msgId', requireAuth, requireRole(['client', 'agent', 'broker'], strictRole), InquiryController.editOrRedactMessage);

// Connect agent/broker to start client chat session
router.post('/:id/chat-session/connect', requireAuth, requireRole(['agent', 'broker'], strictRole), InquiryController.connectChatSession);

// 3-way Broker Invite & Join
router.post('/:id/invite-broker', requireAuth, requireRole(['agent', 'broker'], strictRole), InquiryController.inviteBroker);
router.post('/:id/join-broker', requireAuth, requireRole(['broker'], strictRole), InquiryController.joinBrokerChat);

// Broadcast ephemeral typing indicator
router.post('/:id/typing', requireAuth, requireRole(['client', 'agent', 'broker'], strictRole), InquiryController.emitTyping);

// End communication chat session episode
router.post('/:id/chat-session/end', requireAuth, requireRole(['client', 'agent', 'broker'], strictRole), InquiryController.endChatSession);

// Follow-up tasks CRUD
router.post(
  '/:id/tasks',
  requireAuth,
  requireRole(['agent', 'broker'], strictRole),
  validateBody(createFollowUpTaskSchema),
  InquiryController.createTask
);

router.patch(
  '/:id/tasks/:taskId',
  requireAuth,
  requireRole(['agent', 'broker'], strictRole),
  validateBody(updateFollowUpTaskSchema),
  InquiryController.updateTask
);

// AI Client Summary Report generation & review
router.post(
  '/:id/ai-summary',
  requireAuth,
  requireRole(['agent', 'broker'], strictRole),
  InquiryController.generateAiSummary
);

router.patch(
  '/:id/ai-summary/:summaryId',
  requireAuth,
  requireRole(['agent', 'broker'], strictRole),
  InquiryController.reviewAiSummary
);

// Append private internal note (Agent, Broker, Sales Admin)
router.post(
  '/:id/notes',
  requireAuth,
  requireRole(['agent', 'broker', 'sales_admin'], strictRole),
  validateBody(postInquiryNoteSchema),
  InquiryController.addNote
);

// Schedule private viewing appointment linked to inquiry
router.post(
  '/:id/schedule',
  requireAuth,
  requireRole(['agent', 'broker'], strictRole),
  validateBody(scheduleInquiryTourSchema),
  InquiryController.scheduleViewing
);

// Stage 3 Reservation & KYC (Broker Compliance)
router.get(
  '/:id/reservation-kyc',
  requireAuth,
  requireRole(['agent', 'broker', 'sales_admin'], strictRole),
  InquiryController.getReservationKyc
);

router.put(
  '/:id/reservation-kyc',
  requireAuth,
  requireRole(['client', 'agent', 'broker'], strictRole),
  validateBody(upsertReservationKycSchema),
  InquiryController.upsertReservationKyc
);

router.post(
  '/:id/reservation-kyc/review',
  requireAuth,
  requireRole(['broker', 'sales_admin'], strictRole),
  validateBody(reviewReservationKycSchema),
  InquiryController.reviewReservationKyc
);

// Delete inquiry (Broker only)
router.delete(
  '/:id',
  requireAuth,
  requireRole(['broker'], strictRole),
  InquiryController.delete
);

export default router;
