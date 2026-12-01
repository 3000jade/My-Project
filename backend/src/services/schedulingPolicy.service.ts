import type {
  SchedulingAllocationDTO,
  SchedulingAvailabilityDTO,
  SchedulingErrorCode,
  SchedulingPolicyDTO,
  WeeklyHoursMap,
} from '../../../shared/types/scheduling';

export const DEFAULT_WEEKLY_HOURS: WeeklyHoursMap = {
  '0': { enabled: false, windows: [] },
  '1': { enabled: true, windows: [{ start: '09:00', end: '17:00' }] },
  '2': { enabled: true, windows: [{ start: '09:00', end: '17:00' }] },
  '3': { enabled: true, windows: [{ start: '09:00', end: '17:00' }] },
  '4': { enabled: true, windows: [{ start: '09:00', end: '17:00' }] },
  '5': { enabled: true, windows: [{ start: '09:00', end: '17:00' }] },
  '6': { enabled: false, windows: [] },
};

export const DEFAULT_SCHEDULING_POLICY: SchedulingPolicyDTO = {
  id: 'default-policy',
  resource_id: null,
  pre_buffer_minutes: 15,
  post_buffer_minutes: 15,
  min_lead_time_minutes: 60,
  max_advance_days: 60,
  reschedule_cutoff_minutes: 120,
  cancel_cutoff_minutes: 120,
  daily_cap: null,
  weekly_cap: null,
  slot_interval_minutes: 30,
  updated_by: null,
  updated_at: new Date(0).toISOString(),
};

export interface LocalDateParts {
  dateStr: string;      // YYYY-MM-DD
  weekday: '0' | '1' | '2' | '3' | '4' | '5' | '6';
  minutesFromMidnight: number;
  timeStr: string;      // HH:MM
}

const WEEKDAY_MAP: Record<string, LocalDateParts['weekday']> = {
  Sun: '0',
  Mon: '1',
  Tue: '2',
  Wed: '3',
  Thu: '4',
  Fri: '5',
  Sat: '6',
};

export function getLocalDateParts(date: Date, timeZone: string): LocalDateParts {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(date);
  const pick = (type: string) => parts.find((p) => p.type === type)?.value || '';
  const year = pick('year');
  const month = pick('month');
  const day = pick('day');
  const rawHour = Number(pick('hour'));
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number(pick('minute'));
  const weekday = WEEKDAY_MAP[pick('weekday')] ?? '1';

  return {
    dateStr: `${year}-${month}-${day}`,
    weekday,
    minutesFromMidnight: hour * 60 + minute,
    timeStr: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
  };
}

export function parseHhMmToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function computeBufferedWindow(
  startsAt: Date,
  endsAt: Date,
  policy: Pick<SchedulingPolicyDTO, 'pre_buffer_minutes' | 'post_buffer_minutes'>
): { bufferedStartsAt: Date; bufferedEndsAt: Date } {
  const preMs = (policy.pre_buffer_minutes || 0) * 60_000;
  const postMs = (policy.post_buffer_minutes || 0) * 60_000;
  return {
    bufferedStartsAt: new Date(startsAt.getTime() - preMs),
    bufferedEndsAt: new Date(endsAt.getTime() + postMs),
  };
}

export type PolicyValidationResult =
  | { ok: true }
  | {
      ok: false;
      status: number;
      code: SchedulingErrorCode;
      message: string;
      details?: Record<string, unknown>;
    };

export interface ValidateAllocationPolicyInput {
  startsAt: Date;
  endsAt: Date;
  resourceTimezone: string;
  availability: SchedulingAvailabilityDTO;
  policy: SchedulingPolicyDTO;
  existingAllocations: SchedulingAllocationDTO[];
  excludeAllocationId?: string;
  originalStartsAt?: Date;
  action?: 'create' | 'reschedule' | 'cancel';
  now?: Date;
}

function getIsoWeekKey(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((utc.getTime() - yearStart.getTime()) / 86_400_000) + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function validateAllocationPolicy(input: ValidateAllocationPolicyInput): PolicyValidationResult {
  const now = input.now ?? new Date();
  const action = input.action ?? 'create';
  const { startsAt, endsAt, resourceTimezone, availability, policy } = input;

  if (action === 'cancel' && input.originalStartsAt) {
    const minutesUntilStart = (input.originalStartsAt.getTime() - now.getTime()) / 60_000;
    if (minutesUntilStart < policy.cancel_cutoff_minutes) {
      return {
        ok: false,
        status: 422,
        code: 'CUTOFF_VIOLATION',
        message: `Bookings must be cancelled at least ${policy.cancel_cutoff_minutes} minutes before start time.`,
        details: { cancel_cutoff_minutes: policy.cancel_cutoff_minutes },
      };
    }
    return { ok: true };
  }

  if (action === 'reschedule' && input.originalStartsAt) {
    const minutesUntilOriginal = (input.originalStartsAt.getTime() - now.getTime()) / 60_000;
    if (minutesUntilOriginal < policy.reschedule_cutoff_minutes) {
      return {
        ok: false,
        status: 422,
        code: 'CUTOFF_VIOLATION',
        message: `Bookings must be rescheduled at least ${policy.reschedule_cutoff_minutes} minutes before start time.`,
        details: { reschedule_cutoff_minutes: policy.reschedule_cutoff_minutes },
      };
    }
  }

  if (endsAt.getTime() <= startsAt.getTime()) {
    return {
      ok: false,
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'End time must be after start time.',
    };
  }

  const leadMinutes = (startsAt.getTime() - now.getTime()) / 60_000;
  if (leadMinutes < policy.min_lead_time_minutes) {
    return {
      ok: false,
      status: 422,
      code: 'CUTOFF_VIOLATION',
      message: `Bookings require at least ${policy.min_lead_time_minutes} minutes advance notice.`,
      details: { min_lead_time_minutes: policy.min_lead_time_minutes },
    };
  }

  const maxAdvanceMs = policy.max_advance_days * 86_400_000;
  if (startsAt.getTime() - now.getTime() > maxAdvanceMs) {
    return {
      ok: false,
      status: 422,
      code: 'CUTOFF_VIOLATION',
      message: `Bookings cannot be scheduled more than ${policy.max_advance_days} days in advance.`,
      details: { max_advance_days: policy.max_advance_days },
    };
  }

  const startLocal = getLocalDateParts(startsAt, resourceTimezone);
  const endLocal = getLocalDateParts(endsAt, resourceTimezone);

  if (startLocal.dateStr !== endLocal.dateStr) {
    return {
      ok: false,
      status: 422,
      code: 'OUTSIDE_WORKING_HOURS',
      message: 'Bookings must start and end on the same local day.',
    };
  }

  const blackout = availability.blackout_dates.find(
    (b) => startLocal.dateStr >= b.start_date && startLocal.dateStr <= b.end_date
  );
  if (blackout) {
    return {
      ok: false,
      status: 422,
      code: 'OUTSIDE_WORKING_HOURS',
      message: `This date is blocked off (${blackout.reason || 'Unavailable'}).`,
      details: { blackout },
    };
  }

  const daySchedule = availability.weekly_hours[startLocal.weekday];
  const fitsWindow =
    Boolean(daySchedule?.enabled) &&
    daySchedule.windows.some((w) => {
      const winStart = parseHhMmToMinutes(w.start);
      const winEnd = parseHhMmToMinutes(w.end);
      return startLocal.minutesFromMidnight >= winStart && endLocal.minutesFromMidnight <= winEnd;
    });

  if (!fitsWindow) {
    return {
      ok: false,
      status: 422,
      code: 'OUTSIDE_WORKING_HOURS',
      message: 'Selected time falls outside the resource working hours.',
      details: { date: startLocal.dateStr, timezone: resourceTimezone },
    };
  }

  const activeOthers = input.existingAllocations.filter(
    (a) =>
      a.id !== input.excludeAllocationId &&
      (a.status === 'CONFIRMED' || a.status === 'PENDING')
  );

  const { bufferedStartsAt, bufferedEndsAt } = computeBufferedWindow(startsAt, endsAt, policy);

  for (const other of activeOthers) {
    const otherStart = new Date(other.starts_at).getTime();
    const otherEnd = new Date(other.ends_at).getTime();
    if (startsAt.getTime() < otherEnd && endsAt.getTime() > otherStart) {
      return {
        ok: false,
        status: 409,
        code: 'SLOT_TAKEN',
        message: 'This time slot is already booked.',
        details: { conflicting_allocation_id: other.id },
      };
    }

    const otherBufStart = new Date(other.buffered_starts_at).getTime();
    const otherBufEnd = new Date(other.buffered_ends_at).getTime();
    if (bufferedStartsAt.getTime() < otherBufEnd && bufferedEndsAt.getTime() > otherBufStart) {
      return {
        ok: false,
        status: 422,
        code: 'BUFFER_CONFLICT',
        message: 'This slot violates required pre- or post-booking buffer time.',
        details: {
          conflicting_allocation_id: other.id,
          pre_buffer_minutes: policy.pre_buffer_minutes,
          post_buffer_minutes: policy.post_buffer_minutes,
        },
      };
    }
  }

  if (policy.daily_cap !== null) {
    const sameDayCount = activeOthers.filter(
      (a) => getLocalDateParts(new Date(a.starts_at), resourceTimezone).dateStr === startLocal.dateStr
    ).length;
    if (sameDayCount >= policy.daily_cap) {
      return {
        ok: false,
        status: 422,
        code: 'CAPACITY_CAP_EXCEEDED',
        message: `Daily booking limit (${policy.daily_cap}) reached for this resource.`,
        details: { daily_cap: policy.daily_cap },
      };
    }
  }

  if (policy.weekly_cap !== null) {
    const targetWeek = getIsoWeekKey(startLocal.dateStr);
    const sameWeekCount = activeOthers.filter(
      (a) => getIsoWeekKey(getLocalDateParts(new Date(a.starts_at), resourceTimezone).dateStr) === targetWeek
    ).length;
    if (sameWeekCount >= policy.weekly_cap) {
      return {
        ok: false,
        status: 422,
        code: 'CAPACITY_CAP_EXCEEDED',
        message: `Weekly booking limit (${policy.weekly_cap}) reached for this resource.`,
        details: { weekly_cap: policy.weekly_cap },
      };
    }
  }

  return { ok: true };
}
