import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Clock, Globe } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Calendar } from '@/components/ui/calendar';
import { schedulingService } from '@/services/schedulingService';
import SchedulingErrorAlert from './SchedulingErrorAlert';

const TIMEZONES = [
  { value: 'Asia/Manila', label: 'Asia/Manila (UTC+8)' },
  { value: 'UTC', label: 'UTC (UTC+0)' },
  { value: 'Asia/Singapore', label: 'Asia/Singapore (UTC+8)' },
  { value: 'America/New_York', label: 'America/New_York' },
];

const DURATIONS = [30, 60, 90, 120];

function makeIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `idem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function SlotPickerPanel({ resources = [], onBooked }) {
  const [resourceId, setResourceId] = useState(resources[0]?.id || '');
  const [timezone, setTimezone] = useState('Asia/Manila');
  const [duration, setDuration] = useState(60);
  const [selectedDate, setSelectedDate] = useState(null);
  const [slots, setSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!resourceId && resources[0]?.id) {
      setResourceId(resources[0].id);
    }
  }, [resources, resourceId]);

  useEffect(() => {
    if (!resourceId) return;
    let active = true;
    setLoadingSlots(true);
    setError(null);

    const start = new Date();
    const end = new Date(start.getTime() + 14 * 86_400_000);

    schedulingService
      .getOpenSlots({
        resource_ids: resourceId,
        start: start.toISOString(),
        end: end.toISOString(),
        duration,
        tz: timezone,
      })
      .then((data) => {
        if (!active) return;
        const list = Array.isArray(data) ? data : [];
        setSlots(list);
        setSelectedSlot(null);
        if (list.length > 0) {
          setSelectedDate(list[0].local_date);
        }
      })
      .catch((err) => {
        if (active) setError(err);
      })
      .finally(() => {
        if (active) setLoadingSlots(false);
      });

    return () => {
      active = false;
    };
  }, [resourceId, duration, timezone]);

  const availableDates = useMemo(() => new Set(slots.map((s) => s.local_date)), [slots]);
  const daySlots = useMemo(
    () => (selectedDate ? slots.filter((s) => s.local_date === selectedDate) : slots),
    [slots, selectedDate]
  );

  const selectedResource = resources.find((r) => r.id === resourceId);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedSlot || !title.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    const idempotencyKey = makeIdempotencyKey();

    try {
      const created = await schedulingService.createAllocation(
        {
          resource_id: resourceId,
          title: title.trim(),
          notes: notes.trim(),
          starts_at: selectedSlot.starts_at,
          ends_at: selectedSlot.ends_at,
          timezone,
        },
        idempotencyKey
      );
      setTitle('');
      setNotes('');
      setSelectedSlot(null);
      if (onBooked) onBooked(created);
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="border-outline bg-surface">
      <CardHeader className="flex flex-row items-center justify-between gap-4 border-b border-outline">
        <CardTitle className="text-base font-semibold text-on-surface flex items-center gap-2">
          <CalendarDays className="size-4 text-primary" />
          Book an Open Slot
        </CardTitle>
        <Badge variant="outline" className="gap-1 font-normal text-on-surface-variant">
          <Globe className="size-3.5" />
          {timezone}
        </Badge>
      </CardHeader>

      <CardContent className="p-6 flex flex-col gap-6">
        <SchedulingErrorAlert error={error} onDismiss={() => setError(null)} />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="sched-resource">Resource</Label>
            <select
              id="sched-resource"
              value={resourceId}
              onChange={(e) => setResourceId(e.target.value)}
              className="h-10 rounded-md border border-outline bg-surface px-4 text-sm text-on-surface"
            >
              {resources.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.resource_type})
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="sched-duration">Duration</Label>
            <select
              id="sched-duration"
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
              className="h-10 rounded-md border border-outline bg-surface px-4 text-sm text-on-surface"
            >
              {DURATIONS.map((mins) => (
                <option key={mins} value={mins}>
                  {mins} minutes
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="sched-timezone">Viewing Timezone</Label>
            <select
              id="sched-timezone"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="h-10 rounded-md border border-outline bg-surface px-4 text-sm text-on-surface"
            >
              {TIMEZONES.map((tz) => (
                <option key={tz.value} value={tz.value}>
                  {tz.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {selectedResource && selectedResource.timezone !== timezone && (
          <p className="text-xs text-on-surface-variant">
            Resource local timezone: {selectedResource.timezone}
          </p>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 border border-outline rounded-lg p-2 bg-surface">
            <Calendar
              mode="single"
              selected={selectedDate ? new Date(`${selectedDate}T00:00:00`) : undefined}
              onSelect={(day) => {
                if (!day) return;
                const y = day.getFullYear();
                const m = String(day.getMonth() + 1).padStart(2, '0');
                const d = String(day.getDate()).padStart(2, '0');
                setSelectedDate(`${y}-${m}-${d}`);
                setSelectedSlot(null);
              }}
              disabled={(day) => {
                const y = day.getFullYear();
                const m = String(day.getMonth() + 1).padStart(2, '0');
                const d = String(day.getDate()).padStart(2, '0');
                return !availableDates.has(`${y}-${m}-${d}`);
              }}
            />
          </div>

          <div className="lg:col-span-7 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-on-surface flex items-center gap-2">
                <Clock className="size-4 text-primary" />
                Available Times {selectedDate ? `(${selectedDate})` : ''}
              </span>
              <span className="text-xs text-on-surface-variant">
                {loadingSlots ? 'Loading...' : `${daySlots.length} open`}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-1">
              {daySlots.map((slot) => {
                const isSelected = selectedSlot?.starts_at === slot.starts_at;
                return (
                  <Button
                    key={slot.starts_at}
                    type="button"
                    variant={isSelected ? 'default' : 'outline'}
                    onClick={() => setSelectedSlot(slot)}
                    className="justify-center tabular-nums"
                  >
                    {slot.local_start} – {slot.local_end}
                  </Button>
                );
              })}
              {!loadingSlots && daySlots.length === 0 && (
                <p className="col-span-full text-sm text-on-surface-variant py-4">
                  No open slots available for this date.
                </p>
              )}
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4 border-t border-outline pt-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="booking-title">Booking Title</Label>
                <Input
                  id="booking-title"
                  placeholder="e.g., Property Site Tour — Unit 4B"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="booking-notes">Notes (optional)</Label>
                <Input
                  id="booking-notes"
                  placeholder="Meeting details or preparation notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
              <Button
                type="submit"
                disabled={!selectedSlot || !title.trim() || submitting}
                className="w-full sm:w-auto self-end"
              >
                {submitting ? 'Booking...' : 'Confirm Booking'}
              </Button>
            </form>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
