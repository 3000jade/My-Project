import React from 'react';
import { format } from 'date-fns';
import { Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import CalendarEventHoverCard from './CalendarEventHoverCard';

const START_HOUR = 8;
const END_HOUR = 19; // 8:00 AM - 7:00 PM
const HOUR_HEIGHT = 64; // px per hour (strict 8pt multiple)
const HOURS = Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, i) => START_HOUR + i);

const STATUS_BLOCK = {
  REQUESTED: 'bg-amber-50 text-amber-900 border-amber-300',
  CONFIRMED: 'bg-blue-50 text-blue-900 border-blue-300',
  COMPLETED: 'bg-emerald-50 text-emerald-900 border-emerald-300',
  CANCELLED: 'bg-slate-100 text-slate-500 border-slate-300 line-through',
  NO_SHOW: 'bg-red-50 text-red-900 border-red-300',
};

function parseMinutesFromMidnight(timeStr = '10:00') {
  const s = String(timeStr).trim();
  const m12 = s.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (m12) {
    let h = Number(m12[1]);
    const mins = Number(m12[2]);
    const mer = m12[3].toUpperCase();
    if (mer === 'PM' && h < 12) h += 12;
    if (mer === 'AM' && h === 12) h = 0;
    return h * 60 + mins;
  }
  const m24 = s.match(/^(\d{1,2}):(\d{2})$/);
  if (m24) return Number(m24[1]) * 60 + Number(m24[2]);
  return 10 * 60;
}

function formatHourLabel(hour) {
  if (hour === 12) return '12 PM';
  return hour > 12 ? `${hour - 12} PM` : `${hour} AM`;
}

export default function HourlyTimeGrid({
  days = [],
  byDate,
  todayStr,
  isStaff = true,
  isDayBlocked,
  onSelectAppointment,
}) {
  const totalHeight = HOURS.length * HOUR_HEIGHT;
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const showNowLine = nowMinutes >= START_HOUR * 60 && nowMinutes <= (END_HOUR + 1) * 60;
  const nowTopPx = ((nowMinutes - START_HOUR * 60) / 60) * HOUR_HEIGHT;

  return (
    <div className="overflow-x-auto rounded-lg border border-outline bg-surface" data-testid="hourly-time-grid">
      <div className="min-w-2xl">
        {/* Day headers */}
        <div
          className={`grid border-b border-outline bg-surface-variant ${
            days.length === 1 ? 'grid-cols-[72px_1fr]' : 'grid-cols-[72px_repeat(7,minmax(0,1fr))]'
          }`}
        >
          <div className="p-2 text-xs font-medium text-on-surface-variant">Time</div>
          {days.map((day) => {
            const dateStr = format(day, 'yyyy-MM-dd');
            const isToday = dateStr === todayStr;
            const blockedLabel = isDayBlocked?.(day, dateStr);
            return (
              <div
                key={dateStr}
                className={`p-2 border-l border-outline flex items-center justify-between gap-1 ${
                  isToday ? 'bg-tertiary-container/30' : ''
                }`}
              >
                <div className="flex flex-col">
                  <span className="text-xs text-on-surface-variant">{format(day, 'EEE')}</span>
                  <span className={`text-sm font-semibold tabular-nums ${isToday ? 'text-primary' : 'text-on-surface'}`}>
                    {format(day, 'MMM d')}
                  </span>
                </div>
                {blockedLabel && (
                  <Badge variant="outline" className="text-xs bg-surface text-on-surface-variant">
                    {blockedLabel}
                  </Badge>
                )}
              </div>
            );
          })}
        </div>

        {/* Time grid body */}
        <div
          className={`grid relative ${
            days.length === 1 ? 'grid-cols-[72px_1fr]' : 'grid-cols-[72px_repeat(7,minmax(0,1fr))]'
          }`}
          style={{ height: `${totalHeight}px` }}
        >
          {/* Left hour labels */}
          <div className="relative border-r border-outline bg-surface-variant/40">
            {HOURS.map((hour, idx) => (
              <div
                key={hour}
                className="absolute left-0 right-0 px-2 text-xs text-on-surface-variant tabular-nums"
                style={{ top: `${idx * HOUR_HEIGHT}px` }}
              >
                {formatHourLabel(hour)}
              </div>
            ))}
          </div>

          {/* Day columns */}
          {days.map((day) => {
            const dateStr = format(day, 'yyyy-MM-dd');
            const dayItems = byDate.get(dateStr) || [];
            const isToday = dateStr === todayStr;
            const blockedLabel = isDayBlocked?.(day, dateStr);

            return (
              <div
                key={dateStr}
                className={`relative border-l border-outline ${
                  blockedLabel ? 'bg-surface-variant/70' : 'bg-surface'
                }`}
              >
                {HOURS.map((hour, idx) => (
                  <div
                    key={hour}
                    className="absolute left-0 right-0 border-t border-outline/60"
                    style={{ top: `${idx * HOUR_HEIGHT}px`, height: `${HOUR_HEIGHT}px` }}
                  />
                ))}

                {isToday && showNowLine && (
                  <div
                    aria-label="Current time indicator"
                    className="absolute left-0 right-0 z-10 border-t-2 border-primary pointer-events-none"
                    style={{ top: `${nowTopPx}px` }}
                  />
                )}

                {dayItems.map((apt) => {
                  const startMins = parseMinutesFromMidnight(apt.appointment_time);
                  const clampedStart = Math.max(START_HOUR * 60, Math.min(END_HOUR * 60, startMins));
                  const duration = Number(apt.duration_minutes) || 60;
                  const topPx = ((clampedStart - START_HOUR * 60) / 60) * HOUR_HEIGHT;
                  const heightPx = Math.max(40, (duration / 60) * HOUR_HEIGHT);
                  const bufferPx = (15 / 60) * HOUR_HEIGHT;
                  const isActive = apt.status === 'REQUESTED' || apt.status === 'CONFIRMED';

                  return (
                    <div
                      key={apt.id}
                      className="absolute left-1 right-1 z-20 flex flex-col"
                      style={{ top: `${topPx}px` }}
                    >
                      <CalendarEventHoverCard
                        appointment={apt}
                        isStaff={isStaff}
                        trigger={
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => onSelectAppointment?.(apt)}
                            style={{ height: `${heightPx}px` }}
                            className={`w-full flex-col items-start justify-start gap-1 p-2 text-left overflow-hidden whitespace-normal ${
                              STATUS_BLOCK[apt.status] || STATUS_BLOCK.REQUESTED
                            }`}
                          >
                            <span className="text-xs font-semibold tabular-nums flex items-center gap-1">
                              <Clock className="size-3 shrink-0" />
                              {apt.appointment_time}
                            </span>
                            <span className="text-xs font-medium line-clamp-1">
                              {apt.property_title}
                            </span>
                          </Button>
                        }
                      />
                      {isActive && (
                        <div
                          style={{ height: `${bufferPx}px` }}
                          className="mx-1 rounded-b border-x border-b border-dashed border-outline bg-surface-variant px-2 flex items-center text-xs text-on-surface-variant"
                        >
                          +15m travel buffer
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
