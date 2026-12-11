import { Router } from 'express';
import { SalesAdminController } from '../controllers/salesAdmin.controller';
import { requireAuth } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/role.middleware';
import { validateQuery } from '../middleware/validate.middleware';
import {
  salesAdminAnalyticsQuerySchema,
  salesAdminReportQuerySchema,
} from '../schemas/salesAdmin.schema';

const router = Router();

router.use(requireAuth);

router.get('/overview', requireRole(['sales_admin', 'admin']), SalesAdminController.getOverview);
router.get(
  '/analytics',
  requireRole(['sales_admin', 'admin']),
  validateQuery(salesAdminAnalyticsQuerySchema),
  SalesAdminController.getAnalytics
);
router.get(
  '/reports',
  requireRole(['broker', 'sales_admin', 'admin']),
  validateQuery(salesAdminReportQuerySchema),
  SalesAdminController.getReports
);

export default router;
