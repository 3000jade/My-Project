import { Request, Response } from 'express';
import { SchedulingResourceService } from '../services/schedulingResource.service';
import {
  SchedulingAllocationService,
  SchedulingServiceError,
} from '../services/schedulingAllocation.service';
import { computeOpenSlotsForResource } from '../services/schedulingSlots.service';

function handleSchedulingError(res: Response, error: unknown): void {
  if (error instanceof SchedulingServiceError) {
    res.status(error.status).json({
      success: false,
      code: error.code,
      message: error.message,
      details: error.details ?? {},
    });
    return;
  }
  res.status(500).json({
    success: false,
    code: 'VALIDATION_ERROR',
    message: error instanceof Error ? error.message : 'Unexpected scheduling error.',
    details: {},
  });
}

function getActor(req: Request) {
  const user = (req as any).user || {};
  return {
    id: String(user.id || ''),
    role: String(user.role || '').toLowerCase(),
  };
}

export const SchedulingController = {
  async listResources(req: Request, res: Response) {
    try {
      const type = req.query.type ? (String(req.query.type) as any) : undefined;
      const includeInactive = req.query.include_inactive === 'true';
      const data = await SchedulingResourceService.listResources({ type, includeInactive });
      res.json({ success: true, data });
    } catch (error) {
      handleSchedulingError(res, error);
    }
  },

  async createResource(req: Request, res: Response) {
    try {
      const actor = getActor(req);
      const data = await SchedulingResourceService.createResource(req.body, actor.id);
      res.status(201).json({ success: true, data });
    } catch (error) {
      handleSchedulingError(res, error);
    }
  },

  async updateResource(req: Request, res: Response) {
    try {
      const data = await SchedulingResourceService.updateResource(String(req.params.id), req.body);
      if (!data) {
        res.status(404).json({ success: false, code: 'NOT_FOUND', message: 'Resource not found.' });
        return;
      }
      res.json({ success: true, data });
    } catch (error) {
      handleSchedulingError(res, error);
    }
  },

  async getAvailability(req: Request, res: Response) {
    try {
      const data = await SchedulingResourceService.getAvailability(String(req.params.id));
      res.json({ success: true, data });
    } catch (error) {
      handleSchedulingError(res, error);
    }
  },

  async upsertAvailability(req: Request, res: Response) {
    try {
      const actor = getActor(req);
      const resourceId = String(req.params.id);
      const resource = await SchedulingResourceService.getResourceById(resourceId);
      if (!resource) {
        res.status(404).json({ success: false, code: 'NOT_FOUND', message: 'Resource not found.' });
        return;
      }
      if (actor.role === 'agent' && resource.linked_user_id !== actor.id) {
        res.status(403).json({
          success: false,
          code: 'FORBIDDEN',
          message: 'Agents can only edit availability for their own linked resource.',
        });
        return;
      }
      const data = await SchedulingResourceService.upsertAvailability(resourceId, req.body, actor.id);
      res.json({ success: true, data });
    } catch (error) {
      handleSchedulingError(res, error);
    }
  },

  async listPolicies(_req: Request, res: Response) {
    try {
      const data = await SchedulingResourceService.listPolicies();
      res.json({ success: true, data });
    } catch (error) {
      handleSchedulingError(res, error);
    }
  },

  async upsertPolicy(req: Request, res: Response) {
    try {
      const actor = getActor(req);
      const data = await SchedulingResourceService.upsertPolicy(String(req.params.scope), req.body, actor.id);
      res.json({ success: true, data });
    } catch (error) {
      handleSchedulingError(res, error);
    }
  },

  async querySlots(req: Request, res: Response) {
    try {
      const { resource_ids, start, end, duration, tz } = req.query as any;
      const ids = String(resource_ids)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const rangeStart = new Date(start);
      const rangeEnd = new Date(end);
      const allSlots = [];

      for (const id of ids) {
        const resource = await SchedulingResourceService.getResourceById(id);
        if (!resource || !resource.is_active) continue;
        const [availability, policy, existingAllocations] = await Promise.all([
          SchedulingResourceService.getAvailability(id),
          SchedulingResourceService.getEffectivePolicy(id),
          SchedulingAllocationService.listAllocations({ resource_id: id }),
        ]);
        const slots = computeOpenSlotsForResource({
          resource,
          availability,
          policy,
          existingAllocations,
          rangeStart,
          rangeEnd,
          durationMinutes: Number(duration) || 60,
          viewerTimezone: String(tz || 'Asia/Manila'),
        });
        allSlots.push(...slots);
      }

      res.json({ success: true, data: allSlots });
    } catch (error) {
      handleSchedulingError(res, error);
    }
  },

  async listAllocations(req: Request, res: Response) {
    try {
      const actor = getActor(req);
      const rows = await SchedulingAllocationService.listAllocations(req.query as any);
      if (actor.role === 'agent') {
        const resources = await SchedulingResourceService.listResources({ includeInactive: true });
        const ownResourceIds = new Set(
          resources.filter((r) => r.linked_user_id === actor.id).map((r) => r.id)
        );
        const scoped = rows.filter(
          (a) => a.created_by === actor.id || ownResourceIds.has(a.resource_id)
        );
        res.json({ success: true, data: scoped });
        return;
      }
      res.json({ success: true, data: rows });
    } catch (error) {
      handleSchedulingError(res, error);
    }
  },

  async createAllocation(req: Request, res: Response) {
    try {
      const actor = getActor(req);
      const idempotencyKey = req.header('Idempotency-Key') || null;
      const data = await SchedulingAllocationService.createAllocation(req.body, {
        actorId: actor.id,
        idempotencyKey,
      });
      res.status(201).json({ success: true, data });
    } catch (error) {
      handleSchedulingError(res, error);
    }
  },

  async rescheduleAllocation(req: Request, res: Response) {
    try {
      const actor = getActor(req);
      const allocationId = String(req.params.id);
      const existing = await SchedulingAllocationService.getAllocationById(allocationId);
      if (!existing) {
        res.status(404).json({ success: false, code: 'NOT_FOUND', message: 'Booking not found.' });
        return;
      }
      if (actor.role === 'agent') {
        const resource = await SchedulingResourceService.getResourceById(existing.resource_id);
        if (existing.created_by !== actor.id && resource?.linked_user_id !== actor.id) {
          res.status(403).json({
            success: false,
            code: 'FORBIDDEN',
            message: 'You can only modify your own bookings.',
          });
          return;
        }
      }
      const data = await SchedulingAllocationService.rescheduleAllocation(allocationId, req.body, {
        actorId: actor.id,
      });
      res.json({ success: true, data });
    } catch (error) {
      handleSchedulingError(res, error);
    }
  },

  async cancelAllocation(req: Request, res: Response) {
    try {
      const actor = getActor(req);
      const allocationId = String(req.params.id);
      const existing = await SchedulingAllocationService.getAllocationById(allocationId);
      if (!existing) {
        res.status(404).json({ success: false, code: 'NOT_FOUND', message: 'Booking not found.' });
        return;
      }
      if (actor.role === 'agent') {
        const resource = await SchedulingResourceService.getResourceById(existing.resource_id);
        if (existing.created_by !== actor.id && resource?.linked_user_id !== actor.id) {
          res.status(403).json({
            success: false,
            code: 'FORBIDDEN',
            message: 'You can only cancel your own bookings.',
          });
          return;
        }
      }
      const data = await SchedulingAllocationService.cancelAllocation(allocationId, {
        actorId: actor.id,
      });
      res.json({ success: true, data });
    } catch (error) {
      handleSchedulingError(res, error);
    }
  },
};
