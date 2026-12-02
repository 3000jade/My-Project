import React from 'react';
import { Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';

const PRESETS = {
  monFri: {
    monday: { enabled: true, start: '09:00', end: '17:00' },
    tuesday: { enabled: true, start: '09:00', end: '17:00' },
    wednesday: { enabled: true, start: '09:00', end: '17:00' },
    thursday: { enabled: true, start: '09:00', end: '17:00' },
    friday: { enabled: true, start: '09:00', end: '17:00' },
    saturday: { enabled: false, start: '10:00', end: '16:00' },
    sunday: { enabled: false, start: '10:00', end: '16:00' },
  },
  monSat: {
    monday: { enabled: true, start: '09:00', end: '18:00' },
    tuesday: { enabled: true, start: '09:00', end: '18:00' },
    wednesday: { enabled: true, start: '09:00', end: '18:00' },
    thursday: { enabled: true, start: '09:00', end: '18:00' },
    friday: { enabled: true, start: '09:00', end: '18:00' },
    saturday: { enabled: true, start: '09:00', end: '18:00' },
    sunday: { enabled: false, start: '10:00', end: '16:00' },
  },
};

export default function WeeklyHoursPresetBar({ weeklySchedule, onApplySchedule }) {
  const copyMondayToWeekdays = () => {
    const mon = weeklySchedule?.monday || { enabled: true, start: '09:00', end: '17:00' };
    onApplySchedule?.({
      ...weeklySchedule,
      tuesday: { ...mon },
      wednesday: { ...mon },
      thursday: { ...mon },
      friday: { ...mon },
    });
  };

  return (
    <div className="flex items-center gap-2 flex-wrap rounded-lg border border-outline bg-surface-variant p-4">
      <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant flex items-center gap-1 mr-2">
        <Sparkles className="size-3.5 text-primary" />
        Quick Presets
      </span>
      <Button type="button" size="sm" variant="outline" onClick={() => onApplySchedule?.(PRESETS.monFri)}>
        Mon–Fri 9–5
      </Button>
      <Button type="button" size="sm" variant="outline" onClick={() => onApplySchedule?.(PRESETS.monSat)}>
        Mon–Sat 9–6
      </Button>
      <Button type="button" size="sm" variant="outline" onClick={copyMondayToWeekdays}>
        Copy Monday to Weekdays
      </Button>
    </div>
  );
}
