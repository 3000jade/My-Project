import { Router } from 'express';
import { AdminController } from '../controllers/admin.controller';
import { requireAuth } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/role.middleware';
import { validateBody } from '../middleware/validate.middleware';
import {
  createAdminUserSchema,
  deleteAdminUserSchema,
  updateSalesAdminCredentialsSchema,
  updateInactiveUserEmailSchema,
  updateAdminUserRoleSchema,
  transferAdminUserWorkSchema,
  updateUserBranchSchema,
} from '../schemas/admin.schema';

const router = Router();

// Enforce administrative privileges across all admin routes
router.use(requireAuth);
router.use(requireRole(['admin']));

router.get('/users/stats', AdminController.getUserStats);
router.get('/users', AdminController.listUsers);
router.get('/brokers/:id/workspace', AdminController.getBrokerWorkspace);
router.post('/users', validateBody(createAdminUserSchema), AdminController.createUser);
router.get('/users/:id/role-change-preview', AdminController.previewUserRoleChange);
router.patch('/users/:id/role', validateBody(updateAdminUserRoleSchema), AdminController.updateUserRole);
router.get('/users/:id/transfer-preview', AdminController.previewUserWorkTransfer);
router.post('/users/:id/transfer-work', validateBody(transferAdminUserWorkSchema), AdminController.transferUserWork);
router.patch('/users/:id/branch', validateBody(updateUserBranchSchema), AdminController.updateUserBranch);
router.patch('/users/:id/credentials', validateBody(updateSalesAdminCredentialsSchema), AdminController.updateUserCredentials);
router.patch('/users/:id/email', validateBody(updateInactiveUserEmailSchema), AdminController.updateInactiveUserEmail);
router.patch('/users/:id/status', AdminController.updateUserStatus);
router.delete('/users/:id', validateBody(deleteAdminUserSchema), AdminController.deleteUser);

// System-wide Session Management
router.get('/sessions', AdminController.listSessions);
router.post('/sessions/revoke-all', AdminController.revokeAllSessions);
router.post('/sessions/users/:userId/revoke-all', AdminController.revokeUserSessions);
router.delete('/sessions/:sessionId', AdminController.revokeSession);

export default router;
