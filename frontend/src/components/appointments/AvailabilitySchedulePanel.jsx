import React, { useEffect, useState } from 'react';
import { Clock, Loader2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ACTION_LABELS } from '@/constants/uiLabels';
import { agentService } from '@/services/agentService';
import WeeklyHoursPresetBar from './WeeklyHoursPresetBar';
import BlackoutRangeCalendar from './BlackoutRangeCalendar';

const WEEKDAYS = [
  { key: 'monday', label: 'Monday' },
  { key: 'tuesday', label: 'Tuesday' },
  { key: 'wednesday', label: 'Wednesday' },
  { key: 'thursday', label: 'Thursday' },
  { key: 'friday', label: 'Friday' },
  { key: 'saturday', label: 'Saturday' },
  { key: 'sunday', label: 'Sunday' },
];

const DEFAULT_SCHEDULE = {
  monday: { enabled: true, start: '09:00', end: '18:00' },
  tuesday: { enabled: true, start: '09:00', end: '18:00' },
  wednesday: { enabled: true, start: '09:00', end: '18:00' },
  thursday: { enabled: true, start: '09:00', end: '18:00' },
  friday: { enabled: true, start: '09:00', end: '18:00' },
  saturday: { enabled: true, start: '10:00', end: '16:00' },
  sunday: { enabled: false, start: '10:00', end: '16:00' },
};

export default function AvailabilitySchedulePanel({
  agentId,
  agentName,
  appointments = [],
  embedded = false,
  onClose,
}) {
  const [routingAvailability, setRoutingAvailability] = useState('available');
  const [weeklySchedule, setWeeklySchedule] = useState(DEFAULT_SCHEDULE);
  const [blackouts, setBlackouts] = useState([]);
  const [awayMessage, setAwayMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!agentId) return;
    let active = true;
    setLoading(true);
    setError('');
    agentService
      .getAvailability(agentId)
      .then((data) => {
        if (!active || !data) return;
        setRoutingAvailability(data.routing_availability || 'available');
        setWeeklySchedule({ ...DEFAULT_SCHEDULE, ...(data.weekly_schedule || {}) });
        setBlackouts(Array.isArray(data.blackout_dates) ? data.blackout_dates : []);
        setAwayMessage(data.away_message || '');
      })
      .catch((err) => {
        if (active) setError(err?.response?.data?.error || err?.message || 'Could not load availability.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [agentId]);

  const updateDay = (key, patch) => {
    setWeeklySchedule((prev) => ({
      ...prev,
      [key]: { ...(prev[key] || { enabled: false, start: '09:00', end: '17:00' }), ...patch },
    }));
  };

  const addBlackout = (entry) => {
    if (!entry?.start) return;
    setBlackouts((prev) => [...prev, entry]);
  };

  const handleSave = async () => {
    if (!agentId) return;
    setSaving(true);
    setError('');
    try {
      await agentService.updateAvailability(agentId, {
        routing_availability: routingAvailability,
        timezone: 'Asia/Manila',
        weekly_schedule: weeklySchedule,
        blackout_dates: blackouts,
        away_message: awayMessage.trim() || null,
      });
      toast.success('Scheduling availability saved.');
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || 'Could not save availability.');
    } finally {
      setSaving(false);
    }
  };

  if (!agentId) {
    if (embedded) {
      return (
        <div className="px-6 py-8 text-sm text-on-surface-variant">
          Select an agent to configure working hours and blackout dates.
        </div>
      );
    }
    return (
      <Card className="border-outline bg-surface">
        <CardContent className="p-6 text-sm text-on-surface-variant">
          Select an agent to configure working hours and blackout dates.
        </CardContent>
      </Card>
    );
  }

  const contentBody = (
    <div className="flex flex-col gap-6">
      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {loading ? (
        <p className="text-sm text-on-surface-variant py-4">Loading schedule...</p>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="routing-availability">Booking Status</Label>
              <NativeSelect
                id="routing-availability"
                value={routingAvailability}
                onChange={(e) => setRoutingAvailability(e.target.value)}
                className="w-full h-10"
              >
                <NativeSelectOption value="available">Available for Bookings</NativeSelectOption>
                <NativeSelectOption value="paused">Paused</NativeSelectOption>
                <NativeSelectOption value="vacation">On Vacation (Blocks New Bookings)</NativeSelectOption>
              </NativeSelect>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="away-message">Away Note (optional)</Label>
              <Input
                id="away-message"
                value={awayMessage}
                onChange={(e) => setAwayMessage(e.target.value)}
                placeholder="e.g., Out of office until Monday"
                className="h-10"
              />
            </div>
          </div>

          <div className="flex flex-col gap-3 border-t border-outline pt-5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <Label className="text-sm font-semibold text-on-surface">Weekly Working Hours</Label>
              {!embedded && (
                <Badge variant="outline" className="font-normal text-xs text-on-surface-variant">
                  Manila Time (UTC+8) · 15m buffer
                </Badge>
              )}
            </div>

            <WeeklyHoursPresetBar
              weeklySchedule={weeklySchedule}
              onApplySchedule={(next) => setWeeklySchedule(next)}
            />

            <div className="divide-y divide-outline rounded-lg border border-outline bg-surface overflow-hidden">
              {WEEKDAYS.map(({ key, label }) => {
                const day = weeklySchedule[key] || { enabled: false, start: '09:00', end: '17:00' };
                return (
                  <div
                    key={key}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-2.5"
                  >
                    <div className="flex items-center gap-3 min-w-36">
                      <Switch
                        checked={Boolean(day.enabled)}
                        onCheckedChange={(checked) => updateDay(key, { enabled: checked })}
                      />
                      <span className="text-sm font-medium text-on-surface">{label}</span>
                    </div>
                    {day.enabled ? (
                      <div className="flex items-center gap-2">
                        <Input
                          type="time"
                          aria-label={`${label} start time`}
                          value={day.start}
                          onChange={(e) => updateDay(key, { start: e.target.value })}
                          className="w-32 h-9 tabular-nums"
                        />
                        <span className="text-xs text-on-surface-variant">to</span>
                        <Input
                          type="time"
                          aria-label={`${label} end time`}
                          value={day.end}
                          onChange={(e) => updateDay(key, { end: e.target.value })}
                          className="w-32 h-9 tabular-nums"
                        />
                      </div>
                    ) : (
                      <span className="text-xs text-on-surface-variant">Unavailable</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-3 border-t border-outline pt-5">
            <Label className="text-sm font-semibold text-on-surface">Blackout Dates</Label>
            <BlackoutRangeCalendar appointments={appointments} onAddBlackout={addBlackout} />
            {blackouts.length > 0 && (
              <div className="flex flex-col gap-2">
                {blackouts.map((b, idx) => (
                  <div
                    key={`${b.start}-${b.end}-${idx}`}
                    className="flex items-center justify-between rounded-lg border border-outline bg-surface-variant/30 px-4 py-2 text-sm"
                  >
                    <span className="tabular-nums">
                      {b.start} to {b.end} — {b.reason || 'Blocked'}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Remove blackout"
                      onClick={() => setBlackouts((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );

  if (embedded) {
    return (
      <>
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar px-6 py-5">
          {contentBody}
        </div>
        <div className="shrink-0 px-6 py-4 border-t border-outline bg-surface flex items-center justify-end gap-2">
          {onClose && (
            <Button type="button" variant="outline" onClick={onClose} disabled={saving} className="min-h-11">
              {ACTION_LABELS.cancel}
            </Button>
          )}
          <Button type="button" onClick={handleSave} disabled={saving || loading} className="min-h-11">
            {saving && <Loader2 className="size-4 mr-1.5 motion-safe:animate-spin" />}
            {saving ? 'Saving...' : ACTION_LABELS.save}
          </Button>
        </div>
      </>
    );
  }

  return (
    <Card className="border-outline bg-surface">
      <CardHeader className="flex flex-row items-center justify-between gap-4 border-b border-outline">
        <CardTitle className="text-base font-semibold text-on-surface flex items-center gap-2">
          <Clock className="size-4 text-primary" />
          Working Hours & Blackouts{agentName ? ` — ${agentName}` : ''}
        </CardTitle>
        <Badge variant="outline" className="font-normal text-on-surface-variant">
          Manila Time (UTC+8) · 15m buffer
        </Badge>
      </CardHeader>

      <CardContent className="p-6 flex flex-col gap-6">
        {contentBody}
        <div className="flex justify-end pt-2 border-t border-outline">
          <Button type="button" onClick={handleSave} disabled={saving || loading} className="min-h-11">
            {saving && <Loader2 className="size-4 mr-1.5 motion-safe:animate-spin" />}
            {saving ? 'Saving...' : ACTION_LABELS.save}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
