import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { schedulingService } from '@/services/schedulingService';
import SchedulingErrorAlert from './SchedulingErrorAlert';

const DAYS = [
  { key: '1', label: 'Monday' },
  { key: '2', label: 'Tuesday' },
  { key: '3', label: 'Wednesday' },
  { key: '4', label: 'Thursday' },
  { key: '5', label: 'Friday' },
  { key: '6', label: 'Saturday' },
  { key: '0', label: 'Sunday' },
];

export default function WorkingHoursEditor({ resourceId, resourceName }) {
  const [weeklyHours, setWeeklyHours] = useState(null);
  const [blackouts, setBlackouts] = useState([]);
  const [newStart, setNewStart] = useState('');
  const [newEnd, setNewEnd] = useState('');
  const [newReason, setNewReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!resourceId) return;
    let active = true;
    schedulingService
      .getAvailability(resourceId)
      .then((data) => {
        if (!active) return;
        setWeeklyHours(data.weekly_hours);
        setBlackouts(Array.isArray(data.blackout_dates) ? data.blackout_dates : []);
      })
      .catch((err) => {
        if (active) setError(err);
      });
    return () => {
      active = false;
    };
  }, [resourceId]);

  const toggleDay = (dayKey, enabled) => {
    setWeeklyHours((prev) => ({
      ...prev,
      [dayKey]: {
        enabled,
        windows: enabled && !(prev[dayKey]?.windows?.length)
          ? [{ start: '09:00', end: '17:00' }]
          : prev[dayKey]?.windows || [],
      },
    }));
  };

  const updateWindow = (dayKey, field, value) => {
    setWeeklyHours((prev) => {
      const current = prev[dayKey]?.windows?.[0] || { start: '09:00', end: '17:00' };
      return {
        ...prev,
        [dayKey]: {
          ...prev[dayKey],
          windows: [{ ...current, [field]: value }],
        },
      };
    });
  };

  const addBlackout = () => {
    if (!newStart || !newEnd) return;
    setBlackouts((prev) => [
      ...prev,
      { id: `blk-${Date.now()}`, start_date: newStart, end_date: newEnd, reason: newReason.trim() || 'Blocked' },
    ]);
    setNewStart('');
    setNewEnd('');
    setNewReason('');
  };

  const handleSave = async () => {
    if (!resourceId || !weeklyHours) return;
    setSaving(true);
    setSavedMsg('');
    setError(null);
    try {
      await schedulingService.saveAvailability(resourceId, {
        weekly_hours: weeklyHours,
        blackout_dates: blackouts,
      });
      setSavedMsg('Availability saved.');
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  if (!weeklyHours) {
    return <p className="text-sm text-on-surface-variant">Loading availability...</p>;
  }

  return (
    <Card className="border-outline bg-surface">
      <CardHeader className="border-b border-outline">
        <CardTitle className="text-base font-semibold text-on-surface">
          Working Hours & Blackouts{resourceName ? ` — ${resourceName}` : ''}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6 flex flex-col gap-6">
        <SchedulingErrorAlert error={error} onDismiss={() => setError(null)} />

        <div className="flex flex-col gap-2">
          {DAYS.map(({ key, label }) => {
            const cfg = weeklyHours[key] || { enabled: false, windows: [] };
            const win = cfg.windows?.[0] || { start: '09:00', end: '17:00' };
            return (
              <div
                key={key}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-outline p-4"
              >
                <div className="flex items-center gap-4 min-w-36">
                  <Switch checked={cfg.enabled} onCheckedChange={(v) => toggleDay(key, v)} />
                  <span className="text-sm font-medium text-on-surface">{label}</span>
                </div>
                {cfg.enabled ? (
                  <div className="flex items-center gap-2">
                    <Input
                      type="time"
                      value={win.start}
                      onChange={(e) => updateWindow(key, 'start', e.target.value)}
                      className="w-32"
                    />
                    <span className="text-xs text-on-surface-variant">to</span>
                    <Input
                      type="time"
                      value={win.end}
                      onChange={(e) => updateWindow(key, 'end', e.target.value)}
                      className="w-32"
                    />
                  </div>
                ) : (
                  <span className="text-xs text-on-surface-variant">Unavailable</span>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex flex-col gap-4 border-t border-outline pt-4">
          <Label className="text-sm font-semibold">Blackout Dates</Label>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <Input type="date" value={newStart} onChange={(e) => setNewStart(e.target.value)} aria-label="Blackout start date" />
            <Input type="date" value={newEnd} onChange={(e) => setNewEnd(e.target.value)} aria-label="Blackout end date" />
            <Input placeholder="Reason" value={newReason} onChange={(e) => setNewReason(e.target.value)} aria-label="Blackout reason" />
            <Button type="button" variant="outline" onClick={addBlackout} className="gap-1">
              <Plus className="size-4" /> Add Blackout
            </Button>
          </div>
          {blackouts.map((b) => (
            <div key={b.id} className="flex items-center justify-between rounded-md border border-outline px-4 py-2 text-sm">
              <span>{b.start_date} to {b.end_date} — {b.reason}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Remove blackout"
                onClick={() => setBlackouts((prev) => prev.filter((item) => item.id !== b.id))}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between">
          <span className="text-sm text-emerald-700" role="status">{savedMsg}</span>
          <Button type="button" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving...' : 'Save Availability'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
