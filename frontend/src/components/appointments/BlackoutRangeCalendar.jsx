import React, { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { AlertTriangle, Plus } from 'lucide-react';
import { Calendar } from '@/components/ui/calendar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';

export default function BlackoutRangeCalendar({
  appointments = [],
  onAddBlackout,
}) {
  const [range, setRange] = useState(undefined);
  const [reason, setReason] = useState('');

  const startStr = range?.from ? format(range.from, 'yyyy-MM-dd') : '';
  const endStr = range?.to ? format(range.to, 'yyyy-MM-dd') : startStr;

  const overlappingCount = useMemo(() => {
    if (!startStr || !endStr) return 0;
    return appointments.filter((apt) => {
      if (apt.status === 'CANCELLED' || apt.status === 'NO_SHOW' || apt.status === 'COMPLETED') {
        return false;
      }
      return apt.appointment_date >= startStr && apt.appointment_date <= endStr;
    }).length;
  }, [appointments, startStr, endStr]);

  const handleAdd = () => {
    if (!startStr) return;
    onAddBlackout?.({
      start: startStr,
      end: endStr || startStr,
      reason: reason.trim() || 'Blocked',
    });
    setRange(undefined);
    setReason('');
  };

  return (
    <div className="flex flex-col gap-4 rounded-lg border border-outline bg-surface p-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-6 flex justify-center rounded-lg border border-outline p-2">
          <Calendar
            mode="range"
            selected={range}
            onSelect={setRange}
          />
        </div>

        <div className="lg:col-span-6 flex flex-col gap-4">
          <div className="text-sm text-on-surface">
            {startStr ? (
              <span>
                Selected range: <strong className="tabular-nums">{startStr}</strong> to{' '}
                <strong className="tabular-nums">{endStr}</strong>
              </span>
            ) : (
              <span className="text-on-surface-variant">
                Click a start date and end date on the calendar to block off time.
              </span>
            )}
          </div>

          {overlappingCount > 0 && (
            <Alert variant="destructive" role="alert">
              <AlertTriangle className="size-4" />
              <AlertDescription>
                {overlappingCount} active appointment{overlappingCount === 1 ? '' : 's'} fall inside these dates. They will be flagged as conflicts when saved.
              </AlertDescription>
            </Alert>
          )}

          <Input
            aria-label="Blackout reason"
            placeholder="Reason (e.g., Annual Leave, Holiday)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />

          <Button
            type="button"
            variant="outline"
            disabled={!startStr}
            onClick={handleAdd}
            className="gap-1 self-start"
          >
            <Plus className="size-4" /> Add Blackout Range
          </Button>
        </div>
      </div>
    </div>
  );
}
