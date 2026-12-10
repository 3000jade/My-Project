import { Router } from 'express';
import { BranchController } from '../controllers/branch.controller';
import { optionalAuth, requireAuth } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/role.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { createBranchSchema, updateBranchSchema } from '../schemas/branch.schema';

const router = Router();

router.get('/', optionalAuth, BranchController.listBranches);

router.post(
  '/',
  requireAuth,
  requireRole(['admin']),
  validateBody(createBranchSchema),
  BranchController.createBranch
);

router.patch(
  '/:id',
  requireAuth,
  requireRole(['admin']),
  validateBody(updateBranchSchema),
  BranchController.updateBranch
);

router.delete(
  '/:id',
  requireAuth,
  requireRole(['admin']),
  BranchController.deleteBranch
);

export default router;
