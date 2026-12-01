import type {
  OpenSlotDTO,
  SchedulingAllocationDTO,
  SchedulingAvailabilityDTO,
  SchedulingPolicyDTO,
  SchedulingResourceDTO,
} from '../../../shared/types/scheduling';
import { getLocalDateParts, validateAllocationPolicy } from './schedulingPolicy.service';

export interface ComputeOpenSlotsInput {
  resource: SchedulingResourceDTO;
  availability: SchedulingAvailabilityDTO;
  policy: SchedulingPolicyDTO;
  existingAllocations: SchedulingAllocationDTO[];
  rangeStart: Date;
  rangeEnd: Date;
  durationMinutes: number;
  viewerTimezone: string;
  now?: Date;
}

export function computeOpenSlotsForResource(input: ComputeOpenSlotsInput): OpenSlotDTO[] {
  const {
    resource,
    availability,
    policy,
    existingAllocations,
    rangeStart,
    rangeEnd,
    durationMinutes,
    viewerTimezone,
    now = new Date(),
  } = input;

  if (!resource.is_active) return [];

  const stepMs = policy.slot_interval_minutes * 60_000;
  const durationMs = durationMinutes * 60_000;
  const slots: OpenSlotDTO[] = [];

  const alignedStartMs = Math.ceil(rangeStart.getTime() / stepMs) * stepMs;

  for (let cursorMs = alignedStartMs; cursorMs + durationMs <= rangeEnd.getTime(); cursorMs += stepMs) {
    const startsAt = new Date(cursorMs);
    const endsAt = new Date(cursorMs + durationMs);

    const check = validateAllocationPolicy({
      startsAt,
      endsAt,
      resourceTimezone: resource.timezone,
      availability,
      policy,
      existingAllocations,
      action: 'create',
      now,
    });

    if (check.ok) {
      const startViewer = getLocalDateParts(startsAt, viewerTimezone);
      const endViewer = getLocalDateParts(endsAt, viewerTimezone);
      slots.push({
        resource_id: resource.id,
        starts_at: startsAt.toISOString(),
        ends_at: endsAt.toISOString(),
        local_date: startViewer.dateStr,
        local_start: startViewer.timeStr,
        local_end: endViewer.timeStr,
        timezone: viewerTimezone,
        remaining_capacity: 1,
      });
    }
  }

  return slots;
}
