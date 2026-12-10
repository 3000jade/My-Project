import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Calendar as CalendarIcon, CheckCircle2, Clock, Loader2 } from 'lucide-react';
import { Calendar } from '@/components/ui/calendar';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { appointmentService } from '@/services/appointmentService';

const DAY_NAMES = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
];

function formatLocalYmd(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseLocalYmd(ymd) {
  if (!ymd) return undefined;
  const [y, m, d] = String(ymd).slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return undefined;
  const dt = new Date(y, m - 1, d);
  return Number.isNaN(dt.getTime()) ? undefined : dt;
}

function parseTimeToMinutes(raw = '') {
  const s = String(raw || '').trim();
  if (!s) return null;
  const m12 = s.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (m12) {
    let h = Number(m12[1]);
    const mins = Number(m12[2]);
    const mer = m12[3].toUpperCase();
    if (mer === 'PM' && h < 12) h += 12;
    if (mer === 'AM' && h === 12) h = 0;
    return h * 60 + mins;
  }
  const m24 = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (m24) {
    return Number(m24[1]) * 60 + Number(m24[2]);
  }
  return null;
}

function formatMinutesTo24h(totalMins) {
  const clamped = ((totalMins % 1440) + 1440) % 1440;
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function format24hTo12h(hhmm = '') {
  const mins = parseTimeToMinutes(hhmm);
  if (mins === null) return hhmm;
  const h24 = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

export default function AgentScheduleCalendarPicker({
  agentId = '',
  agentName = '',
  selectedDate = '',
  onSelectDate,
  selectedTime = '',
  selectedEndTime = '',
  onSelectTime,
  readOnly = false,
  onConflictChange,
}) {
  const [schedule, setSchedule] = useState(null);
  const [loading, setLoading] = useState(false);

  const todayStart = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  useEffect(() => {
    if (!agentId) {
      setSchedule(null);
      setLoading(false);
      return undefined;
    }

    let active = true;
    const fromDate = new Date();
    fromDate.setHours(0, 0, 0, 0);
    const toDate = new Date(fromDate);
    toDate.setDate(toDate.getDate() + 90);

    setLoading(true);
    appointmentService
      .getAgentSchedule(agentId, {
        from: formatLocalYmd(fromDate),
        to: formatLocalYmd(toDate),
      })
      .then((data) => {
        if (active) setSchedule(data);
      })
      .catch(() => {
        if (active) setSchedule(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [agentId]);

  const slotsByDate = useMemo(() => {
    const map = {};
    const list = Array.isArray(schedule?.booked_slots) ? schedule.booked_slots : [];
    list.forEach((slot) => {
      if (!slot?.date) return;
      if (!map[slot.date]) map[slot.date] = [];
      map[slot.date].push(slot);
    });
    return map;
  }, [schedule]);

  const getSessionApprovalFlags = useMemo(
    () => (ymd) => {
      const daySlots = slotsByDate[ymd] || [];
      let amBlocked = false;
      let pmBlocked = false;
      daySlots.forEach((slot) => {
        if (slot.status !== 'CONFIRMED') return;
        const startMins = parseTimeToMinutes(slot.start_time);
        if (startMins === null) return;
        if (startMins < 13 * 60) {
          amBlocked = true;
        } else {
          pmBlocked = true;
        }
      });
      return { amBlocked, pmBlocked };
    },
    [slotsByDate]
  );

  const isDateUnavailable = useMemo(() => {
    const weekly = schedule?.weekly_schedule || null;
    const blackouts = Array.isArray(schedule?.blackout_dates) ? schedule.blackout_dates : [];

    return (date) => {
      const check = new Date(date.getFullYear(), date.getMonth(), date.getDate());
      if (check < todayStart) return true;

      if (weekly) {
        const dayKey = DAY_NAMES[check.getDay()];
        const window = weekly[dayKey];
        if (window && window.enabled === false) return true;
      }

      const ymd = formatLocalYmd(check);
      if (blackouts.length > 0) {
        const blocked = blackouts.some(
          (b) => b?.start_date && b?.end_date && ymd >= b.start_date && ymd <= b.end_date
        );
        if (blocked) return true;
      }

      const { amBlocked, pmBlocked } = getSessionApprovalFlags(ymd);
      if (amBlocked && pmBlocked) return true;

      return false;
    };
  }, [schedule, todayStart, getSessionApprovalFlags]);

  const isDatePartiallyBooked = useMemo(
    () => (date) => {
      if (isDateUnavailable(date)) return false;
      const ymd = formatLocalYmd(date);
      return Boolean(slotsByDate[ymd]?.length);
    },
    [isDateUnavailable, slotsByDate]
  );

  const isDateAvailable = useMemo(
    () => (date) => {
      if (isDateUnavailable(date)) return false;
      const ymd = formatLocalYmd(date);
      return !slotsByDate[ymd]?.length;
    },
    [isDateUnavailable, slotsByDate]
  );

  const selectedDateObj = parseLocalYmd(selectedDate);
  const selectedYmd = selectedDate ? String(selectedDate).slice(0, 10) : '';
  const selectedDayKey = selectedDateObj ? DAY_NAMES[selectedDateObj.getDay()] : '';
  const selectedDayWindow =
    selectedDayKey && schedule?.weekly_schedule ? schedule.weekly_schedule[selectedDayKey] : null;
  const selectedDaySlots = selectedYmd ? slotsByDate[selectedYmd] || [] : [];
  const selectedTimeMins = parseTimeToMinutes(selectedTime);
  const { amBlocked: selectedAmBlocked, pmBlocked: selectedPmBlocked } =
    selectedYmd ? getSessionApprovalFlags(selectedYmd) : { amBlocked: false, pmBlocked: false };

  const { morningSlots, afternoonSlots } = useMemo(() => {
    if (!selectedDateObj || isDateUnavailable(selectedDateObj)) {
      return { morningSlots: [], afternoonSlots: [] };
    }

    const startStr = selectedDayWindow?.start || '09:00';
    const endStr = selectedDayWindow?.end || '18:00';
    const winStart = parseTimeToMinutes(startStr);
    const winEnd = parseTimeToMinutes(endStr);
    if (winStart === null || winEnd === null || winEnd <= winStart) {
      return { morningSlots: [], afternoonSlots: [] };
    }

    const now = new Date();
    const isToday = formatLocalYmd(selectedDateObj) === formatLocalYmd(now);
    const currentMins = now.getHours() * 60 + now.getMinutes();

    const buildSlot = (m, booked = false) => {
      const start24h = formatMinutesTo24h(m);
      const end24h = formatMinutesTo24h(m + 60);
      return {
        startMins: m,
        start24h,
        end24h,
        label: format24hTo12h(start24h),
        booked,
      };
    };

    const overlapsPendingOrBooked = (m) => {
      const slotEnd = m + 60;
      return selectedDaySlots.some((booked) => {
        const bStart = parseTimeToMinutes(booked.start_time);
        const bEnd = parseTimeToMinutes(booked.end_time);
        if (bStart === null || bEnd === null) return false;
        return m < bEnd && slotEnd > bStart;
      });
    };

    const am = [];
    if (!selectedAmBlocked) {
      const amEnd = Math.min(winEnd, 12 * 60);
      for (let m = winStart; m + 60 <= amEnd; m += 60) {
        if (isToday && m <= currentMins) continue;
        am.push(buildSlot(m, overlapsPendingOrBooked(m)));
      }
    }

    const pm = [];
    if (!selectedPmBlocked) {
      const pmStart = Math.max(winStart, 13 * 60);
      for (let m = pmStart; m + 60 <= winEnd; m += 60) {
        if (isToday && m <= currentMins) continue;
        pm.push(buildSlot(m, overlapsPendingOrBooked(m)));
      }
    }

    return { morningSlots: am, afternoonSlots: pm };
  }, [
    selectedDateObj,
    isDateUnavailable,
    selectedDayWindow,
    selectedDaySlots,
    selectedAmBlocked,
    selectedPmBlocked,
  ]);

  const conflictMessage = useMemo(() => {
    if (!selectedDate) return '';
    const startMins = parseTimeToMinutes(selectedTime);
    if (startMins === null) return '';

    if (selectedAmBlocked && startMins < 13 * 60) {
      return 'Morning (AM) is already booked and approved for this agent. Please pick an Afternoon (PM) time or another date.';
    }
    if (selectedPmBlocked && startMins >= 13 * 60) {
      return 'Afternoon (PM) is already booked and approved for this agent. Please pick a Morning (AM) time or another date.';
    }

    const parsedEnd = parseTimeToMinutes(selectedEndTime);
    const endMins = parsedEnd !== null && parsedEnd > startMins ? parsedEnd : startMins + 60;
    const overlap = selectedDaySlots.find((slot) => {
      const slotStart = parseTimeToMinutes(slot.start_time);
      const slotEnd = parseTimeToMinutes(slot.end_time);
      if (slotStart === null || slotEnd === null) return false;
      return startMins < slotEnd && endMins > slotStart;
    });
    if (overlap) {
      return `This time overlaps an existing booking (${overlap.label}). Please choose another time slot.`;
    }
    return '';
  }, [
    selectedDate,
    selectedTime,
    selectedEndTime,
    selectedAmBlocked,
    selectedPmBlocked,
    selectedDaySlots,
  ]);

  useEffect(() => {
    onConflictChange?.(Boolean(conflictMessage));
  }, [conflictMessage, onConflictChange]);

  return (
    <div className="flex flex-col gap-3" data-testid="agent-schedule-calendar-picker">
      <div className="flex flex-col items-center rounded-xl border border-outline bg-surface p-2">
        <Calendar
          mode="single"
          selected={selectedDateObj}
          onSelect={(day) => {
            if (readOnly) return;
            onSelectDate?.(day ? formatLocalYmd(day) : '');
          }}
          disabled={readOnly ? true : isDateUnavailable}
          modifiers={{
            available: isDateAvailable,
            partiallyBooked: isDatePartiallyBooked,
            unavailable: isDateUnavailable,
          }}
          modifiersClassNames={{
            available: 'bg-surface text-on-surface',
            partiallyBooked: 'bg-amber-50 text-amber-900 font-semibold ring-1 ring-inset ring-amber-300',
            unavailable: 'opacity-40 line-through',
          }}
          className="p-1"
        />

        <div className="mt-2 flex w-full flex-wrap items-center justify-center gap-3 border-t border-outline pt-2 text-xs text-on-surface-variant">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-amber-500" aria-hidden="true" />
            <span>Has Schedule</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-slate-300" aria-hidden="true" />
            <span>Unavailable</span>
          </span>
        </div>
      </div>

      {agentId && (
        <div
          className="rounded-lg border border-outline bg-surface p-3 flex flex-col gap-2.5 text-xs"
          data-testid="agent-day-schedule-panel"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 font-semibold text-on-surface">
              <CalendarIcon className="size-3.5 text-primary shrink-0" />
              <span>
                {agentName ? `${agentName}'s Schedule` : 'Agent Schedule'}
              </span>
            </span>
            {loading ? (
              <span className="inline-flex items-center gap-1 text-on-surface-variant">
                <Loader2 className="size-3.5 motion-safe:animate-spin" />
                <span>Checking...</span>
              </span>
            ) : selectedDayWindow?.enabled ? (
              <span className="text-on-surface-variant tabular-nums">
                {format24hTo12h(selectedDayWindow.start)} – {format24hTo12h(selectedDayWindow.end)}
              </span>
            ) : selectedDateObj ? (
              <span className="text-on-surface-variant">Day off</span>
            ) : null}
          </div>

          {selectedDate ? (
            <div className="flex flex-col gap-3" data-testid="agent-available-time-slots">
              {/* Morning (AM) */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-on-surface">Morning (AM)</span>
                  {selectedAmBlocked && (
                    <Badge
                      variant="outline"
                      className="border-amber-200 bg-amber-50 text-amber-900 text-xs"
                    >
                      Blocked (Approved)
                    </Badge>
                  )}
                </div>
                {selectedAmBlocked ? (
                  <p className="text-on-surface-variant">
                    Morning schedule is blocked due to a Broker-approved appointment.
                  </p>
                ) : morningSlots.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {morningSlots.map((slot) => {
                      const isActive =
                        !slot.booked &&
                        selectedTimeMins !== null &&
                        selectedTimeMins === slot.startMins;
                      return (
                        <Button
                          key={slot.start24h}
                          type="button"
                          size="sm"
                          variant={isActive ? 'secondary' : 'outline'}
                          disabled={readOnly || slot.booked}
                          title={slot.booked ? 'Already booked' : undefined}
                          onClick={() =>
                            !readOnly && !slot.booked && onSelectTime?.(slot.start24h, slot.end24h)
                          }
                          className={
                            slot.booked
                              ? 'min-h-8 bg-surface-variant/60 text-on-surface-variant line-through opacity-60 text-xs tabular-nums cursor-not-allowed'
                              : isActive
                                ? 'min-h-8 border border-primary bg-teal-50 text-primary font-semibold text-xs tabular-nums'
                                : 'min-h-8 bg-surface text-on-surface text-xs tabular-nums'
                          }
                        >
                          {slot.label}
                          {slot.booked ? ' (Booked)' : ''}
                        </Button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-on-surface-variant">No open morning slots.</p>
                )}
              </div>

              {/* Afternoon (PM — starting 1:00 PM) */}
              <div className="flex flex-col gap-1.5 pt-2 border-t border-outline">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-on-surface">Afternoon (PM · 1:00 PM+)</span>
                  {selectedPmBlocked && (
                    <Badge
                      variant="outline"
                      className="border-amber-200 bg-amber-50 text-amber-900 text-xs"
                    >
                      Blocked (Approved)
                    </Badge>
                  )}
                </div>
                {selectedPmBlocked ? (
                  <p className="text-on-surface-variant">
                    Afternoon schedule is blocked due to a Broker-approved appointment.
                  </p>
                ) : afternoonSlots.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {afternoonSlots.map((slot) => {
                      const isActive =
                        !slot.booked &&
                        selectedTimeMins !== null &&
                        selectedTimeMins === slot.startMins;
                      return (
                        <Button
                          key={slot.start24h}
                          type="button"
                          size="sm"
                          variant={isActive ? 'secondary' : 'outline'}
                          disabled={readOnly || slot.booked}
                          title={slot.booked ? 'Already booked' : undefined}
                          onClick={() =>
                            !readOnly && !slot.booked && onSelectTime?.(slot.start24h, slot.end24h)
                          }
                          className={
                            slot.booked
                              ? 'min-h-8 bg-surface-variant/60 text-on-surface-variant line-through opacity-60 text-xs tabular-nums cursor-not-allowed'
                              : isActive
                                ? 'min-h-8 border border-primary bg-teal-50 text-primary font-semibold text-xs tabular-nums'
                                : 'min-h-8 bg-surface text-on-surface text-xs tabular-nums'
                          }
                        >
                          {slot.label}
                          {slot.booked ? ' (Booked)' : ''}
                        </Button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-on-surface-variant">No open afternoon slots.</p>
                )}
              </div>

              {selectedDaySlots.length > 0 ? (
                <div className="flex flex-col gap-1.5 pt-2 border-t border-outline">
                  <p className="text-on-surface-variant">
                    Scheduled on this date:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedDaySlots.map((slot, idx) => (
                      <Badge
                        key={`${slot.date}-${slot.start_time}-${idx}`}
                        variant="outline"
                        className="border-amber-200 bg-amber-50 text-amber-900 text-xs gap-1 tabular-nums"
                      >
                        <Clock className="size-3 shrink-0" />
                        <span>{slot.label}</span>
                        <span>
                          •{' '}
                          {slot.status === 'CONFIRMED'
                            ? 'Approved'
                            : 'Pending'}
                        </span>
                      </Badge>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 text-emerald-700 pt-1">
                  <CheckCircle2 className="size-3.5 shrink-0" />
                  <span>Open — no booked appointments on this date.</span>
                </div>
              )}
            </div>
          ) : (
            <p className="text-on-surface-variant">
              Select a date on the calendar to view morning and afternoon availability.
            </p>
          )}
        </div>
      )}

      {conflictMessage && (
        <Alert variant="destructive" data-testid="agent-slot-conflict-alert">
          <AlertCircle className="size-4 shrink-0" />
          <AlertDescription className="text-xs font-medium">
            {conflictMessage}
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
