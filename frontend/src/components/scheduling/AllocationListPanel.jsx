import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { schedulingService } from '@/services/schedulingService';
import SchedulingErrorAlert from './SchedulingErrorAlert';

const STATUS_CLASS = {
  CONFIRMED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
  CANCELLED: 'bg-slate-100 text-slate-600 border-slate-200 line-through',
};

export default function AllocationListPanel({ allocations = [], resources = [], onChanged }) {
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState(null);

  const resourceMap = Object.fromEntries(resources.map((r) => [r.id, r]));

  const handleCancel = async (id) => {
    setBusyId(id);
    setError(null);
    try {
      await schedulingService.cancelAllocation(id);
      if (onChanged) onChanged();
    } catch (err) {
      setError(err);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Card className="border-outline bg-surface">
      <CardHeader className="border-b border-outline">
        <CardTitle className="text-base font-semibold text-on-surface">
          Scheduled Allocations
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6 flex flex-col gap-4">
        <SchedulingErrorAlert error={error} onDismiss={() => setError(null)} />
        {allocations.length === 0 ? (
          <p className="text-sm text-on-surface-variant">No allocations scheduled yet.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {allocations.map((item) => (
              <div
                key={item.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-outline p-4 bg-surface"
              >
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-on-surface">{item.title}</span>
                    <Badge variant="outline" className={STATUS_CLASS[item.status] || ''}>
                      {item.status}
                    </Badge>
                  </div>
                  <span className="text-xs text-on-surface-variant">
                    {resourceMap[item.resource_id]?.name || item.resource_id} ·{' '}
                    {new Date(item.starts_at).toLocaleString('en-PH', {
                      timeZone: item.timezone || 'Asia/Manila',
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}{' '}
                    ({item.timezone || 'Asia/Manila'})
                  </span>
                </div>
                {item.status !== 'CANCELLED' && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busyId === item.id}
                    onClick={() => handleCancel(item.id)}
                  >
                    {busyId === item.id ? 'Cancelling...' : 'Cancel'}
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
