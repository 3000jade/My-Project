import { Router } from 'express';
import { ClientController } from '../controllers/client.controller';
import { requireAuth } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/role.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { createClientSchema, updateClientSchema } from '../schemas/client.schema';

const router = Router();

router.get('/', requireAuth, requireRole(['agent', 'broker', 'admin']), ClientController.list);
router.post('/', requireAuth, requireRole(['agent', 'broker', 'admin']), validateBody(createClientSchema), ClientController.create);
router.patch('/:id', requireAuth, requireRole(['agent', 'broker', 'admin']), validateBody(updateClientSchema), ClientController.update);
router.delete('/:id', requireAuth, requireRole(['broker', 'admin']), ClientController.remove);

export default router;
