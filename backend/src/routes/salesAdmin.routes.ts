import { Router } from 'express';
import { SalesAdminController } from '../controllers/salesAdmin.controller';
import { requireAuth } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/role.middleware';
import { validateBody, validateQuery } from '../middleware/validate.middleware';
import {
  createStageTransactionSchema,
  reviewRefundSchema,
  reviewReservationSchema,
  salesAdminAnalyticsQuerySchema,
  salesAdminReportQuerySchema,
  salesAdminTransactionsQuerySchema,
} from '../schemas/salesAdmin.schema';

const router = Router();

router.use(requireAuth);
router.use(requireRole(['sales_admin', 'admin']));

router.get('/overview', SalesAdminController.getOverview);
router.get(
  '/transactions',
  validateQuery(salesAdminTransactionsQuerySchema),
  SalesAdminController.listTransactions
);
router.get('/transactions/:id', SalesAdminController.getTransactionById);
router.post(
  '/transactions/stage',
  validateBody(createStageTransactionSchema),
  SalesAdminController.createStageTransaction
);
router.patch(
  '/transactions/:id/review',
  validateBody(reviewReservationSchema),
  SalesAdminController.reviewTransaction
);
router.post(
  '/transactions/:id/refund',
  validateBody(reviewRefundSchema),
  SalesAdminController.reviewRefundRequest
);
router.get(
  '/analytics',
  validateQuery(salesAdminAnalyticsQuerySchema),
  SalesAdminController.getAnalytics
);
router.get(
  '/reports',
  validateQuery(salesAdminReportQuerySchema),
  SalesAdminController.getReports
);

export default router;
