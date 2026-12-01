import React, { useEffect, useState } from 'react';
import { useDashboardHeaderTitle } from '@/components/dashboard/DashboardLayout';
import { PageContainer, SectionStack } from '@/components/ui/layout/LayoutPrimitives';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import SchedulingErrorAlert from '@/components/scheduling/SchedulingErrorAlert';
import { schedulingService } from '@/services/schedulingService';

export default function SchedulingPoliciesPage() {
  useDashboardHeaderTitle('Rules & Buffers');

  const [form, setForm] = useState({
    pre_buffer_minutes: 15,
    post_buffer_minutes: 15,
    min_lead_time_minutes: 60,
    max_advance_days: 60,
    reschedule_cutoff_minutes: 120,
    cancel_cutoff_minutes: 120,
    daily_cap: '',
    weekly_cap: '',
    slot_interval_minutes: 30,
  });
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [error, setError] = useState(null);

  useEffect(() => {
    schedulingService
      .listPolicies()
      .then((list) => {
        const def = (list || []).find((p) => p.resource_id === null);
        if (def) {
          setForm({
            pre_buffer_minutes: def.pre_buffer_minutes,
            post_buffer_minutes: def.post_buffer_minutes,
            min_lead_time_minutes: def.min_lead_time_minutes,
            max_advance_days: def.max_advance_days,
            reschedule_cutoff_minutes: def.reschedule_cutoff_minutes,
            cancel_cutoff_minutes: def.cancel_cutoff_minutes,
            daily_cap: def.daily_cap ?? '',
            weekly_cap: def.weekly_cap ?? '',
            slot_interval_minutes: def.slot_interval_minutes,
          });
        }
      })
      .catch(setError);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    setError(null);
    try {
      await schedulingService.savePolicy('default', {
        pre_buffer_minutes: Number(form.pre_buffer_minutes),
        post_buffer_minutes: Number(form.post_buffer_minutes),
        min_lead_time_minutes: Number(form.min_lead_time_minutes),
        max_advance_days: Number(form.max_advance_days),
        reschedule_cutoff_minutes: Number(form.reschedule_cutoff_minutes),
        cancel_cutoff_minutes: Number(form.cancel_cutoff_minutes),
        daily_cap: form.daily_cap === '' ? null : Number(form.daily_cap),
        weekly_cap: form.weekly_cap === '' ? null : Number(form.weekly_cap),
        slot_interval_minutes: Number(form.slot_interval_minutes),
      });
      setSavedMsg('Default scheduling rules saved.');
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <PageContainer variant="portal">
      <SectionStack gap="6">
        <SchedulingErrorAlert error={error} onDismiss={() => setError(null)} />
        <Card className="border-outline bg-surface">
          <CardHeader className="border-b border-outline">
            <CardTitle className="text-base font-semibold">Brokerage Default Scheduling Policy</CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                ['pre_buffer_minutes', 'Pre-Buffer (minutes)'],
                ['post_buffer_minutes', 'Post-Buffer (minutes)'],
                ['min_lead_time_minutes', 'Min Lead Time (minutes)'],
                ['max_advance_days', 'Max Advance Horizon (days)'],
                ['reschedule_cutoff_minutes', 'Reschedule Cutoff (minutes)'],
                ['cancel_cutoff_minutes', 'Cancel Cutoff (minutes)'],
                ['daily_cap', 'Daily Cap (blank = unlimited)'],
                ['weekly_cap', 'Weekly Cap (blank = unlimited)'],
              ].map(([key, label]) => (
                <div key={key} className="flex flex-col gap-2">
                  <Label htmlFor={`pol-${key}`}>{label}</Label>
                  <Input
                    id={`pol-${key}`}
                    type="number"
                    min="0"
                    value={form[key]}
                    onChange={(e) => setForm((prev) => ({ ...prev, [key]: e.target.value }))}
                  />
                </div>
              ))}
              <div className="flex flex-col gap-2">
                <Label htmlFor="pol-interval">Slot Interval (minutes)</Label>
                <NativeSelect
                  id="pol-interval"
                  value={form.slot_interval_minutes}
                  onChange={(e) => setForm((prev) => ({ ...prev, slot_interval_minutes: Number(e.target.value) }))}
                  className="w-full"
                >
                  <NativeSelectOption value={15}>15 minutes</NativeSelectOption>
                  <NativeSelectOption value={30}>30 minutes</NativeSelectOption>
                  <NativeSelectOption value={60}>60 minutes</NativeSelectOption>
                </NativeSelect>
              </div>
              <div className="md:col-span-3 flex items-center justify-between pt-4 border-t border-outline">
                <span className="text-sm text-emerald-700" role="status">{savedMsg}</span>
                <Button type="submit" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Policy'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </SectionStack>
    </PageContainer>
  );
}
