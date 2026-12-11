import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  BookmarkCheck,
  Calendar,
  CalendarDays,
  Check,
  Clock,
  Compass,
  List,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { useToast } from '@/components/ui/toast';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import EmptyState from '@/components/dashboard/EmptyState';
import { ACTION_LABELS } from '@/constants/uiLabels';
import { appointmentService } from '@/services/appointmentService';
import { inquiryService } from '@/services/inquiryService';
import AppointmentRowActionMenu from './AppointmentRowActionMenu';
import AppointmentDetailSheet from './AppointmentDetailSheet';
import ClientAppointmentCardList from './ClientAppointmentCardList';
import AppointmentWeekCalendar from './AppointmentWeekCalendar';
import CancelAppointmentModal from './CancelAppointmentModal';
import RescheduleAppointmentModal from './RescheduleAppointmentModal';
import NewAppointmentModal from './NewAppointmentModal';
import VisualReassignModal from './VisualReassignModal';

const STATUS_BADGE = {
  PENDING_APPROVAL: {
    label: 'Pending Approval',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  REQUESTED: { label: 'Requested', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  CONFIRMED: { label: 'Confirmed', className: 'bg-blue-50 text-blue-700 border-blue-200' },
  COMPLETED: { label: 'Completed', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  CANCELLED: { label: 'Cancelled', className: 'bg-slate-100 text-slate-600 border-slate-200 line-through' },
  REJECTED: { label: 'Rejected', className: 'bg-red-50 text-red-700 border-red-200' },
  NO_SHOW: { label: 'No-Show', className: 'bg-red-50 text-red-600 border-red-200' },
};

export default function AppointmentsPanel({
  role = 'broker',
  appointments = [],
  agents = [],
  currentUserId = null,
  currentUser = null,
  loading = false,
  onRefresh,
  onOpenSchedulingSettings,
  schedulingSettingsLabel,
}) {
  const { toast } = useToast();
  const isStaff = role === 'broker' || role === 'agent';
  const isBroker = role === 'broker';

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [viewMode, setViewMode] = useState('calendar');
  const [linkedInquiries, setLinkedInquiries] = useState([]);

  const loadLinkedInquiries = useCallback(async () => {
    try {
      let list = [];
      if (role === 'client' && typeof inquiryService?.getMyInquiries === 'function') {
        list = await inquiryService.getMyInquiries();
      } else if (typeof inquiryService?.getInquiries === 'function') {
        list = await inquiryService.getInquiries(
          role === 'agent' && currentUserId ? { agentId: currentUserId } : {}
        );
      }
      setLinkedInquiries(Array.isArray(list) ? list : []);
    } catch {
      setLinkedInquiries([]);
    }
  }, [role, currentUserId]);

  useEffect(() => {
    loadLinkedInquiries();
  }, [loadLinkedInquiries]);

  const findLinkedInquiry = useCallback(
    (apt) => {
      if (!apt || linkedInquiries.length === 0) return null;
      if (apt.inquiry_id) {
        const byId = linkedInquiries.find((inq) => String(inq.id) === String(apt.inquiry_id));
        if (byId) return byId;
      }
      const aptEmail = String(apt.client_email || '').trim().toLowerCase();
      const aptPropId = String(apt.property_id || '');
      return (
        linkedInquiries.find((inq) => {
          const sameEmail =
            aptEmail &&
            aptEmail !== 'confidential@client.ph' &&
            String(inq.client_email || '').trim().toLowerCase() === aptEmail;
          const sameProp = aptPropId && String(inq.property_id || '') === aptPropId;
          return sameEmail && sameProp;
        }) || null
      );
    },
    [linkedInquiries]
  );

  const [actionError, setActionError] = useState('');
  const [busyId, setBusyId] = useState(null);

  // Dialog & Sheet states
  const [detailTarget, setDetailTarget] = useState(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedAppointmentId = searchParams.get('appointmentId');

  useEffect(() => {
    if (!requestedAppointmentId || !Array.isArray(appointments) || appointments.length === 0) return;
    const matched = appointments.find((a) => String(a.id) === String(requestedAppointmentId));
    if (matched) {
      setDetailTarget(matched);
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('appointmentId');
      setSearchParams(nextParams, { replace: true });
    }
  }, [requestedAppointmentId, appointments, searchParams, setSearchParams]);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [reassignTarget, setReassignTarget] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [createInitialDate, setCreateInitialDate] = useState('');

  const pendingApprovals = useMemo(() => {
    if (!isStaff) return [];
    return appointments.filter(
      (item) =>
        Boolean(item.pending_reschedule) ||
        item.status === 'PENDING_APPROVAL' ||
        item.status === 'REQUESTED'
    );
  }, [appointments, isStaff]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return appointments.filter((item) => {
      if (isStaff && statusFilter !== 'ALL' && item.status !== statusFilter) {
        return false;
      }

      if (q) {
        const hay = `${item.property_title} ${item.client_name} ${item.agent_name} ${item.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [appointments, isStaff, statusFilter, search]);

  const handleStatusChange = async (apt, nextStatus) => {
    setBusyId(apt.id);
    setActionError('');
    try {
      await appointmentService.updateAppointment(apt.id, { status: nextStatus });
      toast({
        title: 'Appointment Updated',
        description: `Appointment marked ${STATUS_BADGE[nextStatus]?.label || nextStatus}.`,
      });
      setDetailTarget(null);
      if (onRefresh) await onRefresh();
    } catch (err) {
      setActionError(err?.response?.data?.error || err?.message || 'Could not update appointment.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmReject = async (e) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setBusyId(rejectTarget.id);
    setActionError('');
    try {
      const isPendingReschedule = Boolean(rejectTarget.pending_reschedule);
      if (isPendingReschedule) {
        await appointmentService.updateAppointment(rejectTarget.id, {
          reschedule_decision: 'decline',
          rejection_reason:
            rejectReason.trim() ||
            `Reschedule request declined by ${isBroker ? 'Managing Broker' : 'Assigned Agent'}.`,
        });
        toast({
          title: 'Reschedule Request Declined',
          description: 'The client has been notified and the original slot remains active.',
        });
      } else {
        await appointmentService.updateAppointment(rejectTarget.id, {
          status: 'REJECTED',
          rejection_reason: rejectReason.trim() || 'Declined by Managing Broker.',
        });
        toast({
          title: 'Appointment Rejected',
          description: 'The agent and client have been notified.',
        });
      }
      setRejectTarget(null);
      setRejectReason('');
      setDetailTarget(null);
      if (onRefresh) await onRefresh();
    } catch (err) {
      setActionError(err?.response?.data?.error || err?.message || 'Could not update appointment.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmCancel = async ({ appointment, cancellation_reason }) => {
    if (!appointment) return;
    setBusyId(appointment.id);
    setActionError('');
    try {
      await appointmentService.updateAppointment(appointment.id, {
        status: 'CANCELLED',
        cancellation_reason,
      });
      toast({
        title: 'Appointment Cancelled',
        description: 'The other participant has been notified.',
      });
      setCancelTarget(null);
      setDetailTarget(null);
      if (onRefresh) await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const openReschedule = (apt) => {
    setActionError('');
    setDetailTarget(null);
    setRescheduleTarget(apt);
  };

  const handleRescheduleConfirm = async ({
    appointment,
    appointment_date,
    appointment_time,
    duration_minutes,
    reschedule_reason,
  }) => {
    if (!appointment) return;
    setBusyId(appointment.id);
    setActionError('');
    try {
      await appointmentService.updateAppointment(appointment.id, {
        appointment_date,
        appointment_time,
        duration_minutes,
        reschedule_reason,
      });
      toast(
        role === 'client'
          ? {
              title: 'Reschedule Request Sent',
              description: `Waiting for your agent or broker to approve ${appointment_date} at ${appointment_time}.`,
            }
          : {
              title: 'Appointment Rescheduled',
              description: `Moved to ${appointment_date} at ${appointment_time}.`,
            }
      );
      setRescheduleTarget(null);
      if (onRefresh) await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleVisualReassignConfirm = async ({
    appointment,
    target_agent_id,
    target_agent_name,
    property_id,
    property_title,
    location,
    agentChanged,
    propertyChanged,
  }) => {
    setBusyId(appointment.id);
    setActionError('');
    try {
      if (agentChanged) {
        await appointmentService.reassignAppointment(appointment.id, {
          target_agent_id,
          reason: `Reassigned via calendar to ${target_agent_name || 'Unassigned Queue'}`,
        });
      }
      if (propertyChanged) {
        await appointmentService.updateAppointment(appointment.id, {
          property_id,
          property_title,
          location,
        });
      }
      toast({ title: 'Reassignment Saved', description: `Update notice emailed to ${appointment.client_name}.` });
      setReassignTarget(null);
      if (onRefresh) await onRefresh();
    } catch (err) {
      setActionError(err?.response?.data?.error || err?.message || 'Could not reassign appointment.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCreated = async () => {
    if (onRefresh) await onRefresh();
  };

  return (
    <div className="flex flex-col gap-6">
      <Card className="border-outline bg-surface">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-outline">
          <CardTitle className="text-base font-semibold text-on-surface flex items-center gap-2">
            <Calendar className="size-4 text-primary" />
            {role === 'client' ? 'My Appointments' : isBroker ? 'Team Appointments' : 'Assigned Appointments'}
            <Badge variant="outline" className="font-normal text-on-surface-variant tabular-nums">
              {filtered.length}
            </Badge>
          </CardTitle>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1">
              <Button
                type="button"
                size="sm"
                variant={viewMode === 'calendar' ? 'default' : 'outline'}
                onClick={() => setViewMode('calendar')}
                className="gap-1"
              >
                <CalendarDays className="size-4" /> Calendar
              </Button>
              <Button
                type="button"
                size="sm"
                variant={viewMode === 'table' ? 'default' : 'outline'}
                onClick={() => setViewMode('table')}
                className="gap-1"
              >
                <List className="size-4" /> Table
              </Button>
            </div>
            {onRefresh && (
              <Button type="button" variant="outline" size="sm" onClick={onRefresh} disabled={loading} className="gap-1">
                <RefreshCw className="size-4" /> Refresh
              </Button>
            )}
            {isStaff ? (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setCreateInitialDate('');
                  setCreateOpen(true);
                }}
                className="gap-1"
              >
                <Plus className="size-4" /> New Appointment
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setCreateInitialDate('');
                  setCreateOpen(true);
                }}
                className="gap-1"
              >
                <Compass className="size-4" /> Book a Viewing
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent className="p-6 flex flex-col gap-6">
          {actionError && (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{actionError}</AlertDescription>
            </Alert>
          )}

          {/* Pending Approval & Client Reschedule Requests Queue (Broker & Agent) */}
          {isStaff && pendingApprovals.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <Clock className="size-4 text-amber-700 shrink-0" aria-hidden="true" />
                  <span className="text-sm font-semibold text-amber-950">
                    {isBroker ? 'Pending Approval & Reschedule Requests' : 'Pending Reschedule & Viewing Requests'}
                  </span>
                  <Badge variant="outline" className="bg-surface text-amber-800 border-amber-300 tabular-nums">
                    {pendingApprovals.length}
                  </Badge>
                </div>
                <span className="text-xs text-amber-800">
                  Approve or decline before changes take effect on the calendar
                </span>
              </div>

              <div className="flex flex-col gap-2">
                {pendingApprovals.map((apt) => {
                  const pendingResched = apt.pending_reschedule || null;
                  return (
                    <div
                      key={apt.id}
                      className="rounded-xl border border-outline bg-surface p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-on-surface truncate">
                            {apt.property_title || 'Property Viewing'}
                          </span>
                          <Badge variant="outline" className="text-xs bg-amber-50 text-amber-800 border-amber-200">
                            {pendingResched
                              ? 'Reschedule Request'
                              : STATUS_BADGE[apt.status]?.label || 'Pending Approval'}
                          </Badge>
                        </div>
                        <p className="text-xs text-on-surface-variant mt-1">
                          Client: <span className="font-medium text-on-surface">{apt.client_name}</span>
                          {isBroker && apt.agent_name ? ` · Agent: ${apt.agent_name}` : ''}
                          {!pendingResched && (
                            <>
                              {' · '}
                              <span className="tabular-nums font-medium text-on-surface">
                                {apt.appointment_date} at {apt.appointment_time}
                              </span>
                            </>
                          )}
                        </p>
                        {pendingResched && (
                          <div className="mt-2 rounded-lg border border-amber-200/80 bg-amber-50/50 px-3 py-2 text-xs flex flex-col gap-1">
                            <div className="flex items-center gap-2 flex-wrap tabular-nums">
                              <span className="text-on-surface-variant line-through">
                                {pendingResched.previous_date || apt.appointment_date} · {pendingResched.previous_time || apt.appointment_time}
                              </span>
                              <span className="text-amber-700 font-semibold" aria-hidden="true">→</span>
                              <span className="font-semibold text-on-surface">
                                {pendingResched.requested_date} · {pendingResched.requested_time}
                              </span>
                            </div>
                            {pendingResched.reason && (
                              <p className="text-on-surface-variant leading-relaxed">
                                Note: {pendingResched.reason}
                              </p>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0 flex-wrap">
                        {apt.inquiry_id && isBroker && (
                          <Button
                            variant="outline"
                            size="sm"
                            asChild
                            className="min-h-11 px-3"
                          >
                            <Link to={`/broker/inquiries/${apt.inquiry_id}`}>
                              Open Inquiry
                            </Link>
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busyId === apt.id}
                          onClick={() => {
                            setRejectTarget(apt);
                            setRejectReason('');
                          }}
                          className="min-h-11 px-3 border-red-200 text-red-700 hover:bg-red-50 gap-1.5"
                        >
                          <X className="size-4" aria-hidden="true" />
                          <span>{pendingResched ? 'Decline' : 'Reject'}</span>
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          disabled={busyId === apt.id}
                          onClick={() => handleStatusChange(apt, 'CONFIRMED')}
                          className="min-h-11 px-3.5 gap-1.5"
                        >
                          {busyId === apt.id ? (
                            <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden="true" />
                          ) : (
                            <Check className="size-4" aria-hidden="true" />
                          )}
                          <span>{pendingResched ? 'Approve New Slot' : 'Approve'}</span>
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Search & Status Filter Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="relative flex-1">
              <Search className="size-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search property, client, or agent..."
                aria-label="Search appointments"
                className="pl-9"
              />
            </div>

            {isStaff && (
              <NativeSelect
                aria-label="Filter appointments by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full sm:w-52 h-10 text-sm"
              >
                <NativeSelectOption value="ALL">All Statuses</NativeSelectOption>
                <NativeSelectOption value="PENDING_APPROVAL">Pending Approval</NativeSelectOption>
                <NativeSelectOption value="CONFIRMED">Confirmed</NativeSelectOption>
                <NativeSelectOption value="COMPLETED">Completed</NativeSelectOption>
                <NativeSelectOption value="REJECTED">Rejected</NativeSelectOption>
                <NativeSelectOption value="CANCELLED">Cancelled</NativeSelectOption>
              </NativeSelect>
            )}
          </div>

          {/* Calendar (default) OR Table / Client Cards */}
          {loading ? (
            <p className="text-sm text-on-surface-variant py-6">Loading appointments...</p>
          ) : viewMode === 'calendar' ? (
            <AppointmentWeekCalendar
              appointments={filtered}
              isStaff={isStaff}
              onSelectAppointment={setDetailTarget}
              onOpenSchedulingSettings={onOpenSchedulingSettings}
              schedulingSettingsLabel={schedulingSettingsLabel}
              onQuickCreateDate={(dateStr) => {
                setCreateInitialDate(dateStr);
                setCreateOpen(true);
              }}
            />
          ) : filtered.length === 0 ? (
            <EmptyState
              icon="event_busy"
              title="No appointments found"
              description={
                role === 'client'
                  ? 'You have no appointments matching this view. Browse properties to request a private viewing.'
                  : 'No appointments match your current filters.'
              }
            />
          ) : role === 'client' ? (
            <ClientAppointmentCardList
              appointments={filtered}
              busyId={busyId}
              onViewDetails={setDetailTarget}
              onReschedule={openReschedule}
              onCancel={setCancelTarget}
            />
          ) : (
            <div className="overflow-x-auto rounded-lg border border-outline">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date & Time (Manila)</TableHead>
                    <TableHead>Property & Type</TableHead>
                    <TableHead>Client</TableHead>
                    {isBroker && <TableHead>Agent</TableHead>}
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((apt) => {
                    const statusMeta = apt.pending_reschedule
                      ? { label: 'Reschedule Pending', className: 'bg-amber-50 text-amber-800 border-amber-200' }
                      : STATUS_BADGE[apt.status] || STATUS_BADGE.REQUESTED;
                    return (
                      <TableRow key={apt.id}>
                        <TableCell className="tabular-nums whitespace-nowrap">
                          <div className="font-medium text-on-surface">{apt.appointment_date}</div>
                          <div className="text-xs text-on-surface-variant flex items-center gap-1">
                            <Clock className="size-3" />
                            {apt.appointment_time} ({apt.duration_minutes}m)
                          </div>
                        </TableCell>
                        <TableCell>
                          <Button
                            type="button"
                            variant="link"
                            onClick={() => setDetailTarget(apt)}
                            className="h-auto p-0 font-medium text-on-surface text-left"
                          >
                            {apt.property_title}
                          </Button>
                          <div className="text-xs text-on-surface-variant">{apt.appointment_type}</div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm text-on-surface">{apt.client_name}</div>
                          <div className="text-xs text-on-surface-variant">{apt.client_phone}</div>
                        </TableCell>
                        {isBroker && (
                          <TableCell className="text-sm text-on-surface">{apt.agent_name}</TableCell>
                        )}
                        <TableCell>
                          <div className="flex flex-col items-start gap-1">
                            <Badge variant="outline" className={statusMeta.className}>
                              {statusMeta.label}
                            </Badge>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <AppointmentRowActionMenu
                            appointment={apt}
                            role={role}
                            disabled={busyId === apt.id}
                            onViewDetails={setDetailTarget}
                            onConfirm={(a) => handleStatusChange(a, 'CONFIRMED')}
                            onComplete={(a) => handleStatusChange(a, 'COMPLETED')}
                            onNoShow={(a) => handleStatusChange(a, 'NO_SHOW')}
                            onReschedule={openReschedule}
                            onReassign={(a) => setReassignTarget(a)}
                            onCancel={setCancelTarget}
                          />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Slide-over Detail Sheet */}
      <AppointmentDetailSheet
        appointment={detailTarget}
        linkedInquiry={findLinkedInquiry(detailTarget)}
        agents={agents}
        role={role}
        open={Boolean(detailTarget)}
        onOpenChange={(open) => !open && setDetailTarget(null)}
        onConfirm={(a) => handleStatusChange(a, 'CONFIRMED')}
        onDecline={(a) => {
          setDetailTarget(null);
          setRejectTarget(a);
          setRejectReason('');
        }}
        onComplete={(a) => handleStatusChange(a, 'COMPLETED')}
        onNoShow={(a) => handleStatusChange(a, 'NO_SHOW')}
        onReschedule={openReschedule}
        onReassign={(a) => {
          setDetailTarget(null);
          setReassignTarget(a);
        }}
        onCancel={setCancelTarget}
        onSaveInternalNotes={async (a, internalNotes) => {
          try {
            await appointmentService.updateAppointment(a.id, { internal_notes: internalNotes });
            toast({ title: 'Internal Note Saved' });
            setDetailTarget((prev) => (prev ? { ...prev, internal_notes: internalNotes } : prev));
            if (onRefresh) await onRefresh();
          } catch (err) {
            setActionError(err?.response?.data?.error || err?.message || 'Could not save internal note.');
          }
        }}
      />

      {/* Cancel Confirmation Modal (with Required Reason & 2h Client Cutoff) */}
      <CancelAppointmentModal
        appointment={cancelTarget}
        role={role}
        onOpenChange={(open) => !open && setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
      />

      {/* Reschedule Appointment Modal (Actual Time Pre-fill, Agent Availability & 2h Cutoff) */}
      <RescheduleAppointmentModal
        appointment={rescheduleTarget}
        role={role}
        appointments={appointments}
        onOpenChange={(open) => !open && setRescheduleTarget(null)}
        onConfirm={handleRescheduleConfirm}
      />

      {/* Shared Visual Reassign Modal (Agent + Property, Broker only) */}
      <VisualReassignModal
        appointment={reassignTarget}
        open={Boolean(reassignTarget)}
        onOpenChange={(open) => !open && setReassignTarget(null)}
        agents={agents}
        appointments={appointments}
        onConfirm={handleVisualReassignConfirm}
      />

      {/* Guided 2-Step New Appointment Modal (Staff & Client) */}
      <NewAppointmentModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        isBroker={isBroker}
        isClient={role === 'client'}
        currentUserId={currentUserId || currentUser?.id || null}
        currentUser={currentUser}
        agents={agents}
        appointments={appointments}
        initialDate={createInitialDate}
        onCreated={handleCreated}
      />

      {/* Reject Appointment Dialog */}
      <Dialog
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setRejectTarget(null);
            setRejectReason('');
          }
        }}
      >
        <DialogContent
          data-lenis-prevent="true"
          className="w-11/12 max-w-md max-h-[90svh] overflow-y-auto overscroll-contain custom-scrollbar p-6 gap-4"
        >
          <DialogHeader>
            <DialogTitle className="text-lg">
              {rejectTarget?.pending_reschedule ? 'Decline Reschedule Request' : 'Reject Endorsed Appointment'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleConfirmReject} className="flex flex-col gap-4">
            <p className="text-sm text-on-surface-variant">
              {rejectTarget?.pending_reschedule ? (
                <>
                  Declining keeps the original schedule (
                  <span className="font-semibold text-on-surface tabular-nums">
                    {rejectTarget.appointment_date} at {rejectTarget.appointment_time}
                  </span>
                  ) active and notifies the client.
                </>
              ) : (
                <>
                  Provide a short reason for rejecting{' '}
                  <span className="font-semibold text-on-surface">
                    {rejectTarget?.property_title || 'this viewing'}
                  </span>{' '}
                  so the agent can propose another slot.
                </>
              )}
            </p>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="reject-apt-reason">Reason</Label>
              <Textarea
                id="reject-apt-reason"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder={
                  rejectTarget?.pending_reschedule
                    ? 'e.g. Agent is unavailable on the requested date; please pick another slot...'
                    : 'e.g. Property unavailable on requested date, please reschedule...'
                }
                rows={3}
                className="text-sm resize-none"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setRejectTarget(null);
                  setRejectReason('');
                }}
                disabled={busyId === rejectTarget?.id}
              >
                {ACTION_LABELS.cancel}
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={busyId === rejectTarget?.id}
              >
                {busyId === rejectTarget?.id && (
                  <Loader2 className="size-4 mr-1.5 motion-safe:animate-spin" />
                )}
                {rejectTarget?.pending_reschedule ? 'Decline Request' : 'Confirm Rejection'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
