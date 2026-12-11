import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, ArrowRight, Calendar, Clock, Loader2 } from 'lucide-react';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ACTION_LABELS } from '@/constants/uiLabels';
import { appointmentService } from '@/services/appointmentService';
import VisualSlotPicker from './VisualSlotPicker';

const RESCHEDULE_REASON_CHIPS = [
  'Client requested a new time',
  'Schedule conflict',
  'Weather or travel delay',
  'Property access update',
];

function to24HourTime(raw = '') {
  const s = String(raw || '').trim();
  if (!s) return '10:00';
  const m12 = s.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (m12) {
    let h = Number(m12[1]);
    const mins = m12[2];
    const period = m12[3].toUpperCase();
    if (period === 'PM' && h < 12) h += 12;
    if (period === 'AM' && h === 12) h = 0;
    return `${String(h).padStart(2, '0')}:${mins}`;
  }
  const m24 = s.match(/^(\d{1,2}):(\d{2})/);
  if (m24) {
    return `${String(Number(m24[1])).padStart(2, '0')}:${m24[2]}`;
  }
  return '10:00';
}

function formatTime12h(time24 = '') {
  const m = String(time24 || '').match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return time24 || '—';
  const h24 = Number(m[1]);
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${m[2]} ${period}`;
}

function isWithinClientCutoff(appointment, role) {
  if (role !== 'client' || !appointment?.start_at) return false;
  const startMs = new Date(appointment.start_at).getTime();
  if (Number.isNaN(startMs)) return false;
  return startMs - Date.now() < 2 * 60 * 60 * 1000;
}

export default function RescheduleAppointmentModal({
  appointment = null,
  role = 'broker',
  appointments = [],
  onOpenChange,
  onConfirm,
}) {
  const open = Boolean(appointment);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('10:00');
  const [duration, setDuration] = useState(60);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [agentBusySlots, setAgentBusySlots] = useState([]);

  useEffect(() => {
    if (!appointment) return;
    setDate(appointment.appointment_date || '');
    setTime(to24HourTime(appointment.appointment_time));
    setDuration(Number(appointment.duration_minutes) || 60);
    setReason('');
    setError('');
    setSubmitting(false);
  }, [appointment]);

  // Fetch assigned agent's booked slots for clients so they cannot double-book
  useEffect(() => {
    if (!open || role !== 'client' || !appointment?.agent_id) {
      setAgentBusySlots([]);
      return;
    }
    let active = true;
    appointmentService
      .getAgentSchedule(appointment.agent_id)
      .then((res) => {
        if (!active) return;
        const slots = Array.isArray(res?.booked_slots)
          ? res.booked_slots
          : Array.isArray(res?.appointments)
            ? res.appointments
            : [];
        setAgentBusySlots(
          slots.map((s, idx) => ({
            id: s.id || `busy-${idx}`,
            appointment_date: s.appointment_date || s.date || '',
            appointment_time: s.appointment_time || s.time || '',
            duration_minutes: Number(s.duration_minutes) || 60,
            buffer_minutes: s.buffer_minutes ?? 15,
            status: s.status || 'CONFIRMED',
            agent_id: appointment.agent_id,
          }))
        );
      })
      .catch(() => {
        if (active) setAgentBusySlots([]);
      });
    return () => {
      active = false;
    };
  }, [open, role, appointment?.agent_id]);

  const scopedAppointments = useMemo(() => {
    if (!appointment) return [];
    if (role === 'client' && agentBusySlots.length > 0) {
      return agentBusySlots;
    }
    if (appointment.agent_id) {
      return appointments.filter(
        (a) => !a.agent_id || String(a.agent_id) === String(appointment.agent_id)
      );
    }
    return appointments;
  }, [appointment, role, agentBusySlots, appointments]);

  const isClient = role === 'client';
  const cutoffBlocked = isWithinClientCutoff(appointment, role);
  const originalTime24 = appointment ? to24HourTime(appointment.appointment_time) : '';
  const hasScheduleChanged =
    Boolean(appointment) &&
    (date !== appointment.appointment_date ||
      time !== originalTime24 ||
      Number(duration) !== Number(appointment.duration_minutes || 60));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!appointment || !date || !time || cutoffBlocked || submitting) return;
    if (!hasScheduleChanged) {
      setError('Choose a different date, time, or duration to reschedule.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await onConfirm?.({
        appointment,
        appointment_date: date,
        appointment_time: time,
        duration_minutes: Number(duration) || 60,
        reschedule_reason: reason.trim() || undefined,
      });
      onOpenChange?.(false);
    } catch (err) {
      setError(
        err?.response?.data?.error ||
          err?.message ||
          'Could not reschedule this appointment. Please try another slot.'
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
        className="w-11/12 max-w-xl max-h-[90svh] overflow-y-auto overscroll-contain custom-scrollbar bg-surface border border-outline text-on-surface"
      >
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold tracking-tight text-on-surface">
            {isClient ? 'Request Reschedule' : 'Reschedule Appointment'}
          </DialogTitle>
          <DialogDescription className="text-xs text-on-surface-variant">
            {appointment?.property_title || 'Property Viewing'}
            {appointment?.client_name ? ` · ${appointment.client_name}` : ''}
          </DialogDescription>
        </DialogHeader>

        {appointment && (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {/* Current -> New Schedule Summary Strip */}
            <div className="rounded-xl border border-outline bg-background p-3.5 grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-3 text-xs">
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="font-semibold uppercase tracking-wider text-on-surface-variant">
                  Current Slot
                </span>
                <span className="font-semibold text-on-surface tabular-nums flex items-center gap-1.5">
                  <Calendar className="size-3.5 text-on-surface-variant shrink-0" aria-hidden="true" />
                  <span>{appointment.appointment_date}</span>
                </span>
                <span className="text-on-surface-variant tabular-nums flex items-center gap-1.5">
                  <Clock className="size-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {appointment.appointment_time} ({appointment.duration_minutes || 60}m)
                  </span>
                </span>
              </div>

              <ArrowRight
                className="size-4 text-primary hidden sm:block shrink-0"
                aria-hidden="true"
              />

              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="font-semibold uppercase tracking-wider text-primary">
                  New Slot
                </span>
                <span className="font-semibold text-on-surface tabular-nums flex items-center gap-1.5">
                  <Calendar className="size-3.5 text-primary shrink-0" aria-hidden="true" />
                  <span>{date || 'Select date'}</span>
                </span>
                <span className="text-on-surface-variant tabular-nums flex items-center gap-1.5">
                  <Clock className="size-3.5 text-primary shrink-0" aria-hidden="true" />
                  <span>
                    {formatTime12h(time)} ({duration}m)
                  </span>
                </span>
              </div>
            </div>

            {isClient && !cutoffBlocked && (
              <Alert className="border-amber-200 bg-amber-50/70 text-amber-950">
                <Clock className="size-4 text-amber-700" aria-hidden="true" />
                <AlertDescription className="text-xs leading-relaxed">
                  Your assigned agent or broker must approve this new time before your schedule updates. Your current slot stays active until approved.
                </AlertDescription>
              </Alert>
            )}

            {cutoffBlocked && (
              <Alert className="border-amber-200 bg-amber-50 text-amber-950">
                <AlertCircle className="size-4 text-amber-700" aria-hidden="true" />
                <AlertDescription className="text-xs leading-relaxed">
                  Appointments can only be rescheduled at least 2 hours before the scheduled start time. Please message your assigned agent directly for urgent changes.
                </AlertDescription>
              </Alert>
            )}

            {error && (
              <Alert variant="destructive" role="alert">
                <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                <AlertDescription className="text-xs font-medium">{error}</AlertDescription>
              </Alert>
            )}

            <VisualSlotPicker
              date={date}
              time={time}
              duration={duration}
              onChangeDate={(d) => {
                setDate(d);
                setError('');
              }}
              onChangeTime={(t) => {
                setTime(t);
                setError('');
              }}
              onChangeDuration={(dur) => {
                setDuration(dur);
                setError('');
              }}
              existingAppointments={scopedAppointments}
              excludeAppointmentId={appointment.id}
            />

            <div className="flex flex-col gap-2">
              <Label htmlFor="resched-reason-input" className="text-sm font-medium text-on-surface">
                Reason for rescheduling{' '}
                <span className="text-xs font-normal text-on-surface-variant">(Optional)</span>
              </Label>
              <div className="flex flex-wrap gap-1.5">
                {RESCHEDULE_REASON_CHIPS.map((chip) => {
                  const selected = reason === chip;
                  return (
                    <Button
                      key={chip}
                      type="button"
                      size="sm"
                      variant={selected ? 'default' : 'outline'}
                      disabled={submitting || cutoffBlocked}
                      onClick={() => setReason(selected ? '' : chip)}
                      className="h-8 px-2.5 text-xs rounded-lg"
                    >
                      {chip}
                    </Button>
                  );
                })}
              </div>
              <Input
                id="resched-reason-input"
                value={reason}
                disabled={submitting || cutoffBlocked}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Add a brief note for the other participant..."
                className="h-10 text-sm"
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
                {ACTION_LABELS.cancel}
              </Button>
              <Button
                type="submit"
                disabled={submitting || cutoffBlocked || !date || !time || !hasScheduleChanged}
                className="min-h-11"
              >
                {submitting && (
                  <Loader2 className="motion-safe:animate-spin" data-icon="inline-start" />
                )}
                <span>
                  {submitting
                    ? isClient
                      ? 'Sending Request...'
                      : 'Rescheduling...'
                    : isClient
                      ? 'Send Reschedule Request'
                      : 'Confirm Reschedule'}
                </span>
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
