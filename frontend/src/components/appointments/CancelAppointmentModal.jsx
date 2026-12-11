import React, { useEffect, useState } from 'react';
import { AlertCircle, Calendar, Clock, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

const CANCELLATION_REASON_CHIPS = [
  'Schedule conflict',
  'Client requested cancellation',
  'Weather or travel issue',
  'Property no longer available',
];

function isWithinClientCutoff(appointment, role) {
  if (role !== 'client' || !appointment?.start_at) return false;
  const startMs = new Date(appointment.start_at).getTime();
  if (Number.isNaN(startMs)) return false;
  return startMs - Date.now() < 2 * 60 * 60 * 1000;
}

export default function CancelAppointmentModal({
  appointment = null,
  role = 'broker',
  onOpenChange,
  onConfirm,
}) {
  const open = Boolean(appointment);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!appointment) return;
    setReason('');
    setError('');
    setSubmitting(false);
  }, [appointment]);

  const cutoffBlocked = isWithinClientCutoff(appointment, role);
  const trimmedReason = reason.trim();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!appointment || cutoffBlocked || submitting) return;
    if (trimmedReason.length < 3) {
      setError('Please select or enter a brief reason for cancelling this appointment.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await onConfirm?.({
        appointment,
        cancellation_reason: trimmedReason,
      });
      onOpenChange?.(false);
    } catch (err) {
      setError(
        err?.response?.data?.error ||
          err?.message ||
          'Could not cancel this appointment. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!submitting) onOpenChange?.(nextOpen);
      }}
    >
      <DialogContent
        data-lenis-prevent="true"
        className="w-11/12 max-w-md max-h-[90svh] overflow-y-auto overscroll-contain bg-surface border border-outline text-on-surface"
      >
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold tracking-tight text-on-surface">
            Cancel this appointment?
          </DialogTitle>
          <DialogDescription className="text-xs text-on-surface-variant">
            This marks the viewing as cancelled, stops pending reminders, and notifies the other participant.
          </DialogDescription>
        </DialogHeader>

        {appointment && (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="rounded-xl border border-outline bg-background p-3.5 flex flex-col gap-1 text-xs">
              <p className="text-sm font-semibold text-on-surface truncate">
                {appointment.property_title || 'Property Viewing'}
              </p>
              <div className="flex flex-wrap items-center gap-3 text-on-surface-variant tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="size-3.5 text-primary shrink-0" aria-hidden="true" />
                  <span>{appointment.appointment_date}</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="size-3.5 text-primary shrink-0" aria-hidden="true" />
                  <span>{appointment.appointment_time}</span>
                </span>
              </div>
              {role === 'client' ? (
                appointment.agent_name && (
                  <p className="text-on-surface-variant">
                    Assigned Agent: <span className="font-medium text-on-surface">{appointment.agent_name}</span>
                  </p>
                )
              ) : (
                appointment.client_name && (
                  <p className="text-on-surface-variant">
                    Client: <span className="font-medium text-on-surface">{appointment.client_name}</span>
                  </p>
                )
              )}
            </div>

            {cutoffBlocked && (
              <Alert className="border-amber-200 bg-amber-50 text-amber-950">
                <AlertCircle className="size-4 text-amber-700" aria-hidden="true" />
                <AlertDescription className="text-xs leading-relaxed">
                  Appointments can only be cancelled at least 2 hours before the scheduled start time. Please message your assigned agent directly if you cannot attend.
                </AlertDescription>
              </Alert>
            )}

            {error && (
              <Alert variant="destructive" role="alert">
                <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                <AlertDescription className="text-xs font-medium">{error}</AlertDescription>
              </Alert>
            )}

            <div className="flex flex-col gap-2">
              <Label htmlFor="cancel-reason-input" className="text-sm font-medium text-on-surface">
                Reason for cancellation <span className="text-destructive">*</span>
              </Label>
              <div className="flex flex-wrap gap-1.5">
                {CANCELLATION_REASON_CHIPS.map((chip) => {
                  const selected = reason === chip;
                  return (
                    <Button
                      key={chip}
                      type="button"
                      size="sm"
                      variant={selected ? 'default' : 'outline'}
                      disabled={submitting || cutoffBlocked}
                      onClick={() => {
                        setReason(chip);
                        setError('');
                      }}
                      className="h-8 px-2.5 text-xs rounded-lg"
                    >
                      {chip}
                    </Button>
                  );
                })}
              </div>
              <Textarea
                id="cancel-reason-input"
                rows={3}
                value={reason}
                disabled={submitting || cutoffBlocked}
                onChange={(e) => {
                  setReason(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Explain briefly why this appointment is being cancelled..."
                className="text-sm resize-none"
              />
            </div>

            <DialogFooter className="gap-2 pt-2 border-t border-outline">
              <Button
                type="button"
                variant="outline"
                disabled={submitting}
                onClick={() => onOpenChange?.(false)}
                className="min-h-11"
              >
                Keep Appointment
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={submitting || cutoffBlocked || trimmedReason.length < 3}
                className="min-h-11"
              >
                {submitting && (
                  <Loader2 className="motion-safe:animate-spin" data-icon="inline-start" />
                )}
                <span>{submitting ? 'Cancelling...' : 'Cancel Appointment'}</span>
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
