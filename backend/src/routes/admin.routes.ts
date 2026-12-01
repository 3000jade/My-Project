import { Router } from 'express';
import { AdminController } from '../controllers/admin.controller';
import { requireAuth } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/role.middleware';

const router = Router();

// Enforce administrative privileges across all admin routes
router.use(requireAuth);
router.use(requireRole(['admin']));

router.get('/users/stats', AdminController.getUserStats);
router.get('/users', AdminController.listUsers);
router.patch('/users/:id/role', AdminController.updateUserRole);
router.patch('/users/:id/status', AdminController.updateUserStatus);

// System-wide Session Management
router.get('/sessions', AdminController.listSessions);
router.post('/sessions/revoke-all', AdminController.revokeAllSessions);
router.post('/sessions/users/:userId/revoke-all', AdminController.revokeUserSessions);
router.delete('/sessions/:sessionId', AdminController.revokeSession);

export default router;
