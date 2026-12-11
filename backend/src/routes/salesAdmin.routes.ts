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
router.use(requireRole(['sales_admin', 'admin']));

router.get('/overview', SalesAdminController.getOverview);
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
