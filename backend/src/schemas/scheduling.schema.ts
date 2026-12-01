import { z } from 'zod';

const timeHhMm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must be HH:MM (24-hour)');
const dateYyyyMmDd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD');

export const createResourceSchema = z.object({
  name: z.string().trim().min(2).max(120),
  resource_type: z.enum(['agent', 'room', 'property', 'vehicle', 'custom']),
  linked_user_id: z.string().uuid().nullable().optional(),
  timezone: z.string().trim().min(2).max(80).default('Asia/Manila'),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const updateResourceSchema = createResourceSchema.partial().extend({
  is_active: z.boolean().optional(),
});

const dayAvailabilitySchema = z.object({
  enabled: z.boolean(),
  windows: z.array(
    z.object({
      start: timeHhMm,
      end: timeHhMm,
    })
  ),
});

export const updateAvailabilitySchema = z.object({
  weekly_hours: z.object({
    '0': dayAvailabilitySchema,
    '1': dayAvailabilitySchema,
    '2': dayAvailabilitySchema,
    '3': dayAvailabilitySchema,
    '4': dayAvailabilitySchema,
    '5': dayAvailabilitySchema,
    '6': dayAvailabilitySchema,
  }),
  blackout_dates: z
    .array(
      z.object({
        id: z.string().min(1),
        start_date: dateYyyyMmDd,
        end_date: dateYyyyMmDd,
        reason: z.string().max(160).default(''),
      })
    )
    .default([]),
});

export const updatePolicySchema = z.object({
  pre_buffer_minutes: z.number().int().min(0).max(240).optional(),
  post_buffer_minutes: z.number().int().min(0).max(240).optional(),
  min_lead_time_minutes: z.number().int().min(0).max(43_200).optional(),
  max_advance_days: z.number().int().min(1).max(365).optional(),
  reschedule_cutoff_minutes: z.number().int().min(0).max(43_200).optional(),
  cancel_cutoff_minutes: z.number().int().min(0).max(43_200).optional(),
  daily_cap: z.number().int().min(1).max(100).nullable().optional(),
  weekly_cap: z.number().int().min(1).max(500).nullable().optional(),
  slot_interval_minutes: z.union([z.literal(15), z.literal(30), z.literal(60)]).optional(),
});

export const querySlotsSchema = z.object({
  resource_ids: z.string().min(1),
  start: z.string().datetime(),
  end: z.string().datetime(),
  duration: z.coerce.number().int().min(15).max(480).default(60),
  tz: z.string().trim().min(2).max(80).default('Asia/Manila'),
});

export const createAllocationSchema = z.object({
  resource_id: z.string().min(1),
  title: z.string().trim().min(2).max(160),
  notes: z.string().max(1000).optional().default(''),
  status: z.enum(['CONFIRMED', 'PENDING']).optional().default('CONFIRMED'),
  starts_at: z.string().datetime(),
  ends_at: z.string().datetime(),
  timezone: z.string().trim().min(2).max(80).optional().default('Asia/Manila'),
});

export const rescheduleAllocationSchema = z.object({
  starts_at: z.string().datetime().optional(),
  ends_at: z.string().datetime().optional(),
  status: z.enum(['CONFIRMED', 'PENDING', 'CANCELLED']).optional(),
  title: z.string().trim().min(2).max(160).optional(),
  notes: z.string().max(1000).optional(),
  expected_version: z.number().int().min(1).optional(),
});

export const queryAllocationsSchema = z.object({
  resource_id: z.string().optional(),
  status: z.enum(['CONFIRMED', 'PENDING', 'CANCELLED']).optional(),
  start: z.string().datetime().optional(),
  end: z.string().datetime().optional(),
});
