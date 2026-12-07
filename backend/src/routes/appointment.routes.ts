import { Router } from 'express';
import { AppointmentController } from '../controllers/appointment.controller';
import { requireAuth, optionalAuth } from '../middleware/auth.middleware';
import { authRateLimiter } from '../middleware/rateLimiter.middleware';
import { requireRole } from '../middleware/role.middleware';
import { validateBody, validateQuery } from '../middleware/validate.middleware';
import {
  createAppointmentSchema,
  updateAppointmentSchema,
  reassignAppointmentSchema,
  queryAppointmentSchema,
  approveAppointmentSchema,
} from '../schemas/appointment.schema';

const router = Router();

// Booking route: works for both public prospective leads (optionalAuth) and authenticated users
router.post(
  '/',
  optionalAuth,
  validateBody(createAppointmentSchema),
  AppointmentController.create
);

// Authenticated list: agents see assigned, brokers see firm-wide, clients see own
router.get(
  '/',
  requireAuth,
  validateQuery(queryAppointmentSchema),
  AppointmentController.list
);

// Public client approval lookup & token confirmation
router.get('/approve/:token', AppointmentController.getByApprovalToken);
router.post(
  '/approve',
  authRateLimiter,
  optionalAuth,
  validateBody(approveAppointmentSchema),
  AppointmentController.approve
);

// Privacy-safe agent availability & booked time slots for client date pickers
router.get('/agent-schedule/:agentId', optionalAuth, AppointmentController.getAgentSchedule);

// Authenticated detail lookup
router.get('/:id', requireAuth, AppointmentController.getById);

// Update status / reschedule appointment
router.put(
  '/:id',
  requireAuth,
  validateBody(updateAppointmentSchema),
  AppointmentController.update
);

// Reassign appointment to another agent or Unassigned Queue (Brokers & Admins)
router.patch(
  '/:id/reassign',
  requireAuth,
  requireRole(['broker', 'admin']),
  validateBody(reassignAppointmentSchema),
  AppointmentController.reassign
);

// Delete appointment (Brokers & Admins)
router.delete(
  '/:id',
  requireAuth,
  requireRole(['broker', 'admin']),
  AppointmentController.delete
);

export default router;
