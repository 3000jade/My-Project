import React, { useMemo, useState } from 'react';
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
} from 'date-fns';
import { ChevronLeft, ChevronRight, Clock, Plus, Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import CalendarStatusLegend from './CalendarStatusLegend';
import CalendarEventHoverCard from './CalendarEventHoverCard';
import HourlyTimeGrid from './HourlyTimeGrid';

const STATUS_BLOCK = {
  PENDING_APPROVAL: 'bg-amber-50 text-amber-900 border-amber-300 border-dashed',
  REQUESTED: 'bg-amber-50 text-amber-900 border-amber-300',
  CONFIRMED: 'bg-blue-50 text-blue-900 border-blue-300',
  COMPLETED: 'bg-emerald-50 text-emerald-900 border-emerald-300',
  CANCELLED: 'bg-slate-100 text-slate-500 border-slate-300 line-through',
  NO_SHOW: 'bg-red-50 text-red-900 border-red-300',
};

const WEEKDAY_HEADERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WEEKDAY_KEYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MAX_VISIBLE_MONTH_PILLS = 2;

export default function AppointmentWeekCalendar({
  appointments = [],
  isStaff = true,
  blackoutDates = [],
  weeklySchedule = null,
  onSelectAppointment,
  onQuickCreateDate,
  onOpenSchedulingSettings,
  schedulingSettingsLabel = 'Scheduling Settings',
}) {
  const [anchorDate, setAnchorDate] = useState(() => new Date());
  const [mode, setMode] = useState('month'); // 'month' | 'week' | 'day'
  const [legendStatus, setLegendStatus] = useState('ALL');

  const visibleAppointments = useMemo(() => {
    if (legendStatus === 'ALL') return appointments;
    return appointments.filter((a) => a.status === legendStatus);
  }, [appointments, legendStatus]);

  const days = useMemo(() => {
    if (mode === 'day') return [anchorDate];
    if (mode === 'week') {
      const monday = startOfWeek(anchorDate, { weekStartsOn: 1 });
      return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
    }
    const gridStart = startOfWeek(startOfMonth(anchorDate), { weekStartsOn: 1 });
    const gridEnd = endOfWeek(endOfMonth(anchorDate), { weekStartsOn: 1 });
    const list = [];
    for (let cursor = gridStart; cursor <= gridEnd; cursor = addDays(cursor, 1)) {
      list.push(cursor);
    }
    return list;
  }, [anchorDate, mode]);

  const byDate = useMemo(() => {
    const map = new Map();
    for (const apt of visibleAppointments) {
      const dateKey = String(apt.appointment_date || '').slice(0, 10);
      if (!dateKey) continue;
      const list = map.get(dateKey) || [];
      list.push(apt);
      map.set(dateKey, list);
    }
    return map;
  }, [visibleAppointments]);

  const todayStr = format(new Date(), 'yyyy-MM-dd');

  const isDayBlocked = (day, dateStr) => {
    const inBlackout = blackoutDates.some((b) => dateStr >= b.start && dateStr <= b.end);
    if (inBlackout) return 'Blocked';
    const dayKey = WEEKDAY_KEYS[day.getDay()];
    if (weeklySchedule && weeklySchedule[dayKey] && !weeklySchedule[dayKey].enabled) {
      return 'Off';
    }
    if (!weeklySchedule && day.getDay() === 0) {
      return 'Off';
    }
    return null;
  };

  const handleStep = (direction) => {
    if (mode === 'month') {
      setAnchorDate((d) => (direction > 0 ? addMonths(d, 1) : subMonths(d, 1)));
      return;
    }
    const stepDays = mode === 'day' ? 1 : 7;
    setAnchorDate((d) => (direction > 0 ? addDays(d, stepDays) : subDays(d, stepDays)));
  };

  const rangeLabel =
    mode === 'month'
      ? format(anchorDate, 'MMMM yyyy')
      : mode === 'day'
      ? format(days[0], 'EEEE, MMM d, yyyy')
      : `${format(days[0], 'MMM d')} – ${format(days[6], 'MMM d, yyyy')}`;

  return (
    <div className="flex flex-col gap-4" data-testid="full-scale-calendar">
      {/* CalendarToolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          {onOpenSchedulingSettings && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onOpenSchedulingSettings}
              aria-label={schedulingSettingsLabel}
              className="gap-1.5"
            >
              <Settings className="size-4 text-primary" />
              <span className="hidden sm:inline">{schedulingSettingsLabel}</span>
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Previous period"
            onClick={() => handleStep(-1)}
          >
            <ChevronLeft className="size-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setAnchorDate(new Date())}
          >
            Today
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Next period"
            onClick={() => handleStep(1)}
          >
            <ChevronRight className="size-4" />
          </Button>
          <span className="text-base font-semibold text-on-surface ml-2">{rangeLabel}</span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <CalendarStatusLegend activeStatus={legendStatus} onToggleStatus={setLegendStatus} />
          <div className="flex items-center gap-1">
            {['month', 'week', 'day'].map((m) => (
              <Button
                key={m}
                type="button"
                size="sm"
                variant={mode === m ? 'default' : 'outline'}
                onClick={() => setMode(m)}
                className="capitalize"
              >
                {m}
              </Button>
            ))}
          </div>
        </div>
      </div>

      {/* Month Grid OR Hourly Week/Day Grid */}
      {mode === 'month' ? (
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-7 gap-2">
            {WEEKDAY_HEADERS.map((label) => (
              <div
                key={label}
                className="px-2 py-1 text-xs font-semibold uppercase tracking-wider text-on-surface-variant"
              >
                {label}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-7 gap-2">
            {days.map((day) => {
              const dateStr = format(day, 'yyyy-MM-dd');
              const dayItems = byDate.get(dateStr) || [];
              const visibleItems = dayItems.slice(0, MAX_VISIBLE_MONTH_PILLS);
              const overflowCount = dayItems.length - visibleItems.length;
              const isToday = dateStr === todayStr;
              const inCurrentMonth = isSameMonth(day, anchorDate);
              const blockedLabel = isDayBlocked(day, dateStr);

              return (
                <div
                  key={dateStr}
                  className={`group rounded-lg border p-2 min-h-32 flex flex-col gap-2 ${
                    isToday
                      ? 'border-primary bg-tertiary-container/15'
                      : blockedLabel
                      ? 'border-outline bg-surface-variant/70'
                      : inCurrentMonth
                      ? 'border-outline bg-surface'
                      : 'border-outline/60 bg-surface-variant/40 opacity-70'
                  }`}
                >
                  <div className="flex items-center justify-between border-b border-outline pb-1">
                    <div className="flex items-center gap-1">
                      <span
                        className={`text-sm font-semibold tabular-nums ${
                          isToday ? 'text-primary' : 'text-on-surface'
                        }`}
                      >
                        {format(day, 'd')}
                      </span>
                      {blockedLabel && (
                        <Badge variant="outline" className="text-xs px-1 py-0 bg-surface text-on-surface-variant">
                          {blockedLabel}
                        </Badge>
                      )}
                    </div>

                    {isStaff && onQuickCreateDate && !blockedLabel && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Quick book on ${dateStr}`}
                        onClick={() => onQuickCreateDate(dateStr)}
                        className="size-6 opacity-60 group-hover:opacity-100"
                      >
                        <Plus className="size-3.5" />
                      </Button>
                    )}
                  </div>

                  <div className="flex flex-col gap-1">
                    {visibleItems.map((apt) => (
                      <CalendarEventHoverCard
                        key={apt.id}
                        appointment={apt}
                        isStaff={isStaff}
                        trigger={
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => onSelectAppointment?.(apt)}
                            className={`h-auto w-full flex-col items-start gap-0.5 p-2 text-left whitespace-normal ${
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
                    ))}

                    {overflowCount > 0 && (
                      <Popover>
                        <PopoverTrigger
                          render={
                            <Button type="button" variant="ghost" size="sm" className="h-7 justify-start px-2 text-xs text-primary">
                              +{overflowCount} more
                            </Button>
                          }
                        />
                        <PopoverContent align="start" className="w-72 p-4 flex flex-col gap-2">
                          <div className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                            {format(day, 'EEEE, MMM d')} ({dayItems.length})
                          </div>
                          {dayItems.map((apt) => (
                            <Button
                              key={apt.id}
                              type="button"
                              variant="outline"
                              onClick={() => onSelectAppointment?.(apt)}
                              className={`h-auto w-full flex-col items-start gap-1 p-2 text-left whitespace-normal ${
                                STATUS_BLOCK[apt.status] || STATUS_BLOCK.REQUESTED
                              }`}
                            >
                              <span className="text-xs font-semibold tabular-nums">{apt.appointment_time}</span>
                              <span className="text-xs font-medium">{apt.property_title}</span>
                            </Button>
                          ))}
                        </PopoverContent>
                      </Popover>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <HourlyTimeGrid
          days={days}
          byDate={byDate}
          todayStr={todayStr}
          isStaff={isStaff}
          isDayBlocked={isDayBlocked}
          onSelectAppointment={onSelectAppointment}
        />
      )}
    </div>
  );
}
