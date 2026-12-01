export type SchedulingResourceType = 'agent' | 'room' | 'property' | 'vehicle' | 'custom';
export type AllocationStatus = 'CONFIRMED' | 'PENDING' | 'CANCELLED';
export type OutboxEventType = 'AllocationCreated' | 'AllocationRescheduled' | 'AllocationCancelled';
export type OutboxEventStatus = 'PENDING' | 'DISPATCHED' | 'FAILED';

export type SchedulingErrorCode =
  | 'SLOT_TAKEN'
  | 'BUFFER_CONFLICT'
  | 'CUTOFF_VIOLATION'
  | 'OUTSIDE_WORKING_HOURS'
  | 'CAPACITY_CAP_EXCEEDED'
  | 'VERSION_CONFLICT'
  | 'RESOURCE_INACTIVE'
  | 'NOT_FOUND'
  | 'FORBIDDEN'
  | 'VALIDATION_ERROR';

export interface TimeWindowDTO {
  start: string; // "HH:MM" 24-hour local time
  end: string;   // "HH:MM" 24-hour local time
}

export interface DayAvailabilityDTO {
  enabled: boolean;
  windows: TimeWindowDTO[];
}

export type WeeklyHoursMap = Record<'0' | '1' | '2' | '3' | '4' | '5' | '6', DayAvailabilityDTO>;

export interface BlackoutRangeDTO {
  id: string;
  start_date: string; // "YYYY-MM-DD"
  end_date: string;   // "YYYY-MM-DD"
  reason: string;
}

export interface SchedulingResourceDTO {
  id: string;
  name: string;
  resource_type: SchedulingResourceType;
  linked_user_id: string | null;
  timezone: string;
  capacity: 1;
  is_active: boolean;
  metadata: Record<string, unknown>;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface SchedulingAvailabilityDTO {
  resource_id: string;
  weekly_hours: WeeklyHoursMap;
  blackout_dates: BlackoutRangeDTO[];
  updated_by: string | null;
  updated_at: string;
}

export interface SchedulingPolicyDTO {
  id: string;
  resource_id: string | null;
  pre_buffer_minutes: number;
  post_buffer_minutes: number;
  min_lead_time_minutes: number;
  max_advance_days: number;
  reschedule_cutoff_minutes: number;
  cancel_cutoff_minutes: number;
  daily_cap: number | null;
  weekly_cap: number | null;
  slot_interval_minutes: 15 | 30 | 60;
  updated_by: string | null;
  updated_at: string;
}

export interface OpenSlotDTO {
  resource_id: string;
  starts_at: string;       // UTC ISO-8601
  ends_at: string;         // UTC ISO-8601
  local_date: string;      // YYYY-MM-DD in requested tz
  local_start: string;     // HH:MM in requested tz
  local_end: string;       // HH:MM in requested tz
  timezone: string;
  remaining_capacity: number;
}

export interface SchedulingAllocationDTO {
  id: string;
  resource_id: string;
  title: string;
  notes: string;
  status: AllocationStatus;
  starts_at: string;
  ends_at: string;
  buffered_starts_at: string;
  buffered_ends_at: string;
  timezone: string;
  version: number;
  idempotency_key: string | null;
  created_by: string;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface SchedulingOutboxEventDTO {
  id: string;
  aggregate_id: string;
  event_type: OutboxEventType;
  payload: Record<string, unknown>;
  status: OutboxEventStatus;
  attempts: number;
  created_at: string;
  dispatched_at: string | null;
}
