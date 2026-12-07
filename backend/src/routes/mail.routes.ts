import { Router } from 'express';
import { z } from 'zod';
import { MailController } from '../controllers/mail.controller';
import { requireAuth } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/role.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { shareEmailRateLimiter } from '../middleware/rateLimiter.middleware';

const router = Router();

const sendMailSchema = z.object({
  type: z.enum(['inquiry', 'tour', 'invitation', 'agent-verification', 'property-assignment']),
  data: z.record(z.string(), z.unknown()),
});

/**
 * POST /api/mail/send
 * Protected endpoint for direct email delivery (Broker / Admin only)
 */
router.post(
  '/send',
  requireAuth,
  requireRole(['broker', 'sales_admin', 'admin']),
  shareEmailRateLimiter,
  validateBody(sendMailSchema),
  MailController.sendMail
);

export default router;
