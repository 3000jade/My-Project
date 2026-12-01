import { Router } from 'express';
import { SchedulingController } from '../controllers/scheduling.controller';
import { requireAuth } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/role.middleware';
import { validateBody, validateQuery } from '../middleware/validate.middleware';
import {
  createAllocationSchema,
  createResourceSchema,
  queryAllocationsSchema,
  querySlotsSchema,
  rescheduleAllocationSchema,
  updateAvailabilitySchema,
  updatePolicySchema,
  updateResourceSchema,
} from '../schemas/scheduling.schema';

const router = Router();
const STAFF_ROLES = ['admin', 'broker', 'agent'];
const COORDINATOR_ROLES = ['admin', 'broker'];

router.use(requireAuth, requireRole(STAFF_ROLES));

// Resources
router.get('/resources', SchedulingController.listResources);
router.post('/resources', requireRole(COORDINATOR_ROLES), validateBody(createResourceSchema), SchedulingController.createResource);
router.patch('/resources/:id', requireRole(COORDINATOR_ROLES), validateBody(updateResourceSchema), SchedulingController.updateResource);

// Availability
router.get('/resources/:id/availability', SchedulingController.getAvailability);
router.put('/resources/:id/availability', validateBody(updateAvailabilitySchema), SchedulingController.upsertAvailability);

// Policies
router.get('/policies', SchedulingController.listPolicies);
router.put('/policies/:scope', requireRole(COORDINATOR_ROLES), validateBody(updatePolicySchema), SchedulingController.upsertPolicy);

// Open slots & Allocations
router.get('/slots', validateQuery(querySlotsSchema), SchedulingController.querySlots);
router.get('/allocations', validateQuery(queryAllocationsSchema), SchedulingController.listAllocations);
router.post('/allocations', validateBody(createAllocationSchema), SchedulingController.createAllocation);
router.patch('/allocations/:id', validateBody(rescheduleAllocationSchema), SchedulingController.rescheduleAllocation);
router.delete('/allocations/:id', SchedulingController.cancelAllocation);

export default router;
