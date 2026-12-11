import React from 'react';
import { Calendar, Clock, Eye, MapPin, User } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

const STATUS_BADGE = {
  PENDING_APPROVAL: { label: 'Pending Approval', className: 'bg-amber-50 text-amber-800 border-amber-200' },
  REQUESTED: { label: 'Requested', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  CONFIRMED: { label: 'Confirmed', className: 'bg-blue-50 text-blue-700 border-blue-200' },
  COMPLETED: { label: 'Completed', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  REJECTED: { label: 'Rejected', className: 'bg-red-50 text-red-700 border-red-200' },
  CANCELLED: { label: 'Cancelled', className: 'bg-slate-100 text-slate-600 border-slate-200 line-through' },
  NO_SHOW: { label: 'No-Show', className: 'bg-red-50 text-red-600 border-red-200' },
};

function getCountdownLabel(dateStr) {
  if (!dateStr) return '';
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${dateStr}T00:00:00`);
  const diffDays = Math.round((target.getTime() - today.getTime()) / 86_400_000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Tomorrow';
  if (diffDays > 1) return `In ${diffDays} days`;
  if (diffDays === -1) return 'Yesterday';
  return `${Math.abs(diffDays)} days ago`;
}

export default function ClientAppointmentCardList({
  appointments = [],
  busyId = null,
  onViewDetails,
  onReschedule,
  onCancel,
}) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {appointments.map((apt) => {
        const pendingResched = apt.pending_reschedule || null;
        const statusMeta = pendingResched
          ? { label: 'Reschedule Pending', className: 'bg-amber-50 text-amber-800 border-amber-200' }
          : STATUS_BADGE[apt.status] || STATUS_BADGE.REQUESTED;
        const isActive =
          apt.status === 'REQUESTED' ||
          apt.status === 'PENDING_APPROVAL' ||
          apt.status === 'CONFIRMED';
        const countdown = getCountdownLabel(apt.appointment_date);
        const isBusy = busyId === apt.id;

        return (
          <Card key={apt.id} className="border-outline bg-surface">
            <CardContent className="p-6 flex flex-col gap-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="outline" className={statusMeta.className}>
                      {statusMeta.label}
                    </Badge>
                    {countdown && (
                      <Badge variant="secondary" className="font-normal">
                        {countdown}
                      </Badge>
                    )}
                  </div>
                  <h3 className="text-base font-semibold text-on-surface truncate">
                    {apt.property_title}
                  </h3>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="View appointment details"
                  onClick={() => onViewDetails?.(apt)}
                >
                  <Eye className="size-4" />
                </Button>
              </div>

              <div className="flex flex-col gap-2 text-sm text-on-surface-variant">
                <div className="flex items-center gap-2 text-on-surface font-medium tabular-nums">
                  <Calendar className="size-4 text-primary shrink-0" />
                  {apt.appointment_date} · {apt.appointment_time} ({apt.duration_minutes}m)
                </div>
                <div className="flex items-center gap-2">
                  <User className="size-4 shrink-0" />
                  Agent: {apt.agent_name}
                </div>
                {apt.location && (
                  <div className="flex items-center gap-2 truncate">
                    <MapPin className="size-4 shrink-0" />
                    <span className="truncate">{apt.location}</span>
                  </div>
                )}
              </div>

              {pendingResched && (
                <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 flex flex-col gap-1 text-xs">
                  <span className="font-semibold text-amber-950 flex items-center gap-1.5">
                    <Clock className="size-3.5 text-amber-700 shrink-0" aria-hidden="true" />
                    Requested new time (awaiting agent or broker approval)
                  </span>
                  <span className="font-medium text-on-surface tabular-nums">
                    {pendingResched.requested_date} · {pendingResched.requested_time} (
                    {pendingResched.requested_duration_minutes || apt.duration_minutes}m)
                  </span>
                  {pendingResched.reason && (
                    <span className="text-on-surface-variant">{pendingResched.reason}</span>
                  )}
                </div>
              )}

              {isActive && (
                <p className="text-xs text-on-surface-variant flex items-center gap-1">
                  <Clock className="size-3.5 shrink-0" />
                  Changes require at least 2 hours notice before start time.
                </p>
              )}

              <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-outline">
                {isActive && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isBusy}
                    onClick={() => onReschedule?.(apt)}
                  >
                    {pendingResched ? 'Update Request' : 'Reschedule'}
                  </Button>
                )}
                {isActive && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={isBusy}
                    onClick={() => onCancel?.(apt)}
                    className="text-red-600 hover:text-red-700 ml-auto"
                  >
                    Cancel
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
