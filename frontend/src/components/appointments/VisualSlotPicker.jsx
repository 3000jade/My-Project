import React, { useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import { AlertCircle, ArrowRight, Calendar as CalendarIcon, Clock } from 'lucide-react';
import { Calendar } from '@/components/ui/calendar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';

const HOURS_12 = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];
const MINUTES = ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];
const QUICK_DURATIONS = [
  { label: '30m', minutes: 30 },
  { label: '1h', minutes: 60 },
  { label: '1.5h', minutes: 90 },
  { label: '2h', minutes: 120 },
];

function parseMinutes(raw = '') {
  const s = String(raw).trim();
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
  return null;
}

function minutesToParts(totalMins) {
  if (totalMins === null || totalMins === undefined) {
    return { hour: '', minute: '', period: 'AM' };
  }
  const clamped = ((totalMins % 1440) + 1440) % 1440;
  const h24 = Math.floor(clamped / 60);
  const m = clamped % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return {
    hour: String(h12).padStart(2, '0'),
    minute: String(m).padStart(2, '0'),
    period,
  };
}

function partsToMinutes(parts) {
  if (!parts.hour || !parts.minute) return null;
  let h = Number(parts.hour);
  if (parts.period === 'PM' && h < 12) h += 12;
  if (parts.period === 'AM' && h === 12) h = 0;
  return h * 60 + Number(parts.minute);
}

function minutesTo24h(totalMins) {
  if (totalMins === null) return '';
  const clamped = ((totalMins % 1440) + 1440) % 1440;
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function minutesTo12hLabel(totalMins) {
  if (totalMins === null) return '';
  const clamped = ((totalMins % 1440) + 1440) % 1440;
  const h24 = Math.floor(clamped / 60);
  const m = clamped % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

function formatDurationLabel(mins) {
  if (!Number.isFinite(mins) || mins <= 0) return '';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return h === 1 ? '1 hr' : `${h} hrs`;
  return `${h} hr ${m} min`;
}

function formatNumericDate(raw = '') {
  const digits = String(raw).replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 4) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6)}`;
}

function isValidIsoDate(str) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const [y, m, d] = str.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

function TimeDropdownRow({ idPrefix, label, parts, onChange }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={`${idPrefix}-hour`} className="text-xs font-medium text-on-surface-variant">
        {label}
      </Label>
      <div className="flex items-center gap-1.5">
        <NativeSelect
          id={`${idPrefix}-hour`}
          aria-label={`${label} hour`}
          value={parts.hour}
          onChange={(e) => onChange('hour', e.target.value)}
          className="flex-1 tabular-nums"
          required
        >
          <NativeSelectOption value="">HH</NativeSelectOption>
          {HOURS_12.map((h) => (
            <NativeSelectOption key={h} value={h}>
              {h}
            </NativeSelectOption>
          ))}
        </NativeSelect>

        <span className="text-sm font-semibold text-on-surface-variant" aria-hidden="true">
          :
        </span>

        <NativeSelect
          id={`${idPrefix}-minute`}
          aria-label={`${label} minute`}
          value={parts.minute}
          onChange={(e) => onChange('minute', e.target.value)}
          className="flex-1 tabular-nums"
          required
        >
          <NativeSelectOption value="">MM</NativeSelectOption>
          {MINUTES.map((m) => (
            <NativeSelectOption key={m} value={m}>
              {m}
            </NativeSelectOption>
          ))}
        </NativeSelect>

        <NativeSelect
          id={`${idPrefix}-period`}
          aria-label={`${label} AM or PM`}
          value={parts.period}
          onChange={(e) => onChange('period', e.target.value)}
          className="w-20"
        >
          <NativeSelectOption value="AM">AM</NativeSelectOption>
          <NativeSelectOption value="PM">PM</NativeSelectOption>
        </NativeSelect>
      </div>
    </div>
  );
}

export default function VisualSlotPicker({
  date,
  time,
  duration = 60,
  onChangeDate,
  onChangeTime,
  onChangeDuration,
  existingAppointments = [],
  excludeAppointmentId = null,
}) {
  const initialStart = parseMinutes(time);
  const [dateText, setDateText] = useState(() => formatNumericDate(date || ''));
  const [startParts, setStartParts] = useState(() => minutesToParts(initialStart));
  const [endParts, setEndParts] = useState(() =>
    minutesToParts(initialStart !== null ? initialStart + (Number(duration) || 60) : null)
  );

  useEffect(() => {
    const formattedProp = formatNumericDate(date || '');
    if (formattedProp && formattedProp !== dateText) {
      setDateText(formattedProp);
    } else if (!date && dateText.length === 10 && isValidIsoDate(dateText)) {
      setDateText('');
    }
  }, [date]);

  useEffect(() => {
    const parsed = parseMinutes(time);
    if (parsed !== null) {
      setStartParts(minutesToParts(parsed));
      setEndParts(minutesToParts(parsed + (Number(duration) || 60)));
    }
  }, [time, duration]);

  const todayStart = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const dateInvalid = dateText.length === 10 && !isValidIsoDate(dateText);
  const selectedDateObj = isValidIsoDate(date) ? new Date(`${date}T00:00:00`) : undefined;

  const handleDateChange = (e) => {
    const formatted = formatNumericDate(e.target.value);
    setDateText(formatted);
    if (formatted.length === 10 && isValidIsoDate(formatted)) {
      onChangeDate?.(formatted);
    } else {
      onChangeDate?.('');
    }
  };

  const handleCalendarSelect = (day) => {
    if (!day) return;
    const formatted = format(day, 'yyyy-MM-dd');
    setDateText(formatted);
    onChangeDate?.(formatted);
  };

  const startMins = partsToMinutes(startParts);
  const endMins = partsToMinutes(endParts);
  const computedDuration = startMins !== null && endMins !== null ? endMins - startMins : 0;
  const isEndBeforeStart = startMins !== null && endMins !== null && endMins <= startMins;

  const handleStartChange = (field, value) => {
    const prevDuration = computedDuration > 0 ? computedDuration : Number(duration) || 60;
    const nextStart = { ...startParts, [field]: value };
    if (field === 'hour' && value && !nextStart.minute) {
      nextStart.minute = '00';
    }
    setStartParts(nextStart);
    const nextStartMins = partsToMinutes(nextStart);
    if (nextStartMins !== null) {
      const nextEndMins = Math.min(nextStartMins + prevDuration, 23 * 60 + 55);
      setEndParts(minutesToParts(nextEndMins));
      onChangeTime?.(minutesTo24h(nextStartMins));
      onChangeDuration?.(Math.max(15, nextEndMins - nextStartMins));
    } else {
      onChangeTime?.('');
    }
  };

  const handleEndChange = (field, value) => {
    const nextEnd = { ...endParts, [field]: value };
    if (field === 'hour' && value && !nextEnd.minute) {
      nextEnd.minute = '00';
    }
    setEndParts(nextEnd);
    const nextEndMins = partsToMinutes(nextEnd);
    if (startMins !== null && nextEndMins !== null && nextEndMins > startMins) {
      onChangeDuration?.(nextEndMins - startMins);
    }
  };

  const handleQuickDuration = (mins) => {
    const baseStart = startMins !== null ? startMins : 10 * 60;
    if (startMins === null) {
      setStartParts(minutesToParts(baseStart));
      onChangeTime?.(minutesTo24h(baseStart));
    }
    const nextEndMins = Math.min(baseStart + mins, 23 * 60 + 55);
    setEndParts(minutesToParts(nextEndMins));
    onChangeDuration?.(mins);
  };

  const dayBookings = useMemo(() => {
    if (!date) return [];
    return existingAppointments
      .filter((apt) => {
        if (apt.id === excludeAppointmentId) return false;
        if (apt.status === 'CANCELLED' || apt.status === 'NO_SHOW') return false;
        return String(apt.appointment_date || '').slice(0, 10) === date;
      })
      .map((apt) => {
        const s = parseMinutes(apt.appointment_time);
        const dur = Number(apt.duration_minutes) || 60;
        return s === null ? null : { start: s, end: s + dur, label: apt.appointment_time };
      })
      .filter(Boolean);
  }, [date, existingAppointments, excludeAppointmentId]);

  const conflictingBooking = useMemo(() => {
    if (startMins === null || endMins === null || endMins <= startMins) return null;
    return dayBookings.find((b) => startMins < b.end && endMins > b.start) || null;
  }, [dayBookings, startMins, endMins]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
      {/* Left: Calendar Interface */}
      <div className="md:col-span-6 flex flex-col gap-2">
        <Label className="flex items-center gap-1.5">
          <CalendarIcon className="size-3.5 text-primary" />
          Select Date
        </Label>
        <div className="rounded-xl border border-outline bg-surface p-3 flex justify-center">
          <Calendar
            mode="single"
            selected={selectedDateObj}
            onSelect={handleCalendarSelect}
            disabled={(day) => day < todayStart}
          />
        </div>
      </div>

      {/* Right: Numeric Date + High-UX Start & End Time Dropdowns */}
      <div className="md:col-span-6 flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="slot-date-input">Date (YYYY-MM-DD)</Label>
          <Input
            id="slot-date-input"
            type="text"
            inputMode="numeric"
            maxLength={10}
            value={dateText}
            onChange={handleDateChange}
            placeholder="YYYY-MM-DD"
            aria-invalid={dateInvalid}
            className="tabular-nums"
            required
          />
          {dateInvalid && (
            <p className="text-xs text-destructive">
              Enter a valid date using numbers only (YYYY-MM-DD).
            </p>
          )}
        </div>

        <div className="rounded-xl border border-outline bg-surface-variant/30 p-3.5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-on-surface flex items-center gap-1.5">
              <Clock className="size-3.5 text-primary" />
              Time Window (Manila)
            </span>
            {computedDuration > 0 && (
              <Badge variant="outline" className="bg-surface text-xs font-medium tabular-nums">
                {formatDurationLabel(computedDuration)}
              </Badge>
            )}
          </div>

          <TimeDropdownRow
            idPrefix="slot-start"
            label="Start Time"
            parts={startParts}
            onChange={handleStartChange}
          />

          <TimeDropdownRow
            idPrefix="slot-end"
            label="End Time"
            parts={endParts}
            onChange={handleEndChange}
          />

          {/* Quick Duration Chips */}
          <div className="flex items-center gap-1.5 flex-wrap pt-1">
            {QUICK_DURATIONS.map((item) => (
              <Button
                key={item.label}
                type="button"
                size="sm"
                variant={computedDuration === item.minutes ? 'default' : 'outline'}
                onClick={() => handleQuickDuration(item.minutes)}
                className="h-7 px-2.5 text-xs tabular-nums"
              >
                {item.label}
              </Button>
            ))}
          </div>

          {/* Live Summary or Validation Alert */}
          {isEndBeforeStart ? (
            <p className="text-xs text-destructive flex items-center gap-1.5" role="alert">
              <AlertCircle className="size-3.5 shrink-0" />
              End time must be after start time.
            </p>
          ) : conflictingBooking ? (
            <p className="text-xs text-destructive flex items-center gap-1.5" role="alert">
              <AlertCircle className="size-3.5 shrink-0" />
              Overlaps an existing booking at {conflictingBooking.label} on {date}.
            </p>
          ) : startMins !== null && endMins !== null ? (
            <div className="flex items-center gap-1.5 text-xs font-medium text-primary pt-1 border-t border-outline/60 tabular-nums">
              <span>{minutesTo12hLabel(startMins)}</span>
              <ArrowRight className="size-3.5" />
              <span>{minutesTo12hLabel(endMins)}</span>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
