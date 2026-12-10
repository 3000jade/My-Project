import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import EmptyState from '@/components/dashboard/EmptyState';
import { ACTION_LABELS } from '@/constants/uiLabels';
import { appointmentService } from '@/services/appointmentService';
import { inquiryService } from '@/services/inquiryService';
import AppointmentRowActionMenu from './AppointmentRowActionMenu';
import AppointmentDetailSheet from './AppointmentDetailSheet';
import ClientAppointmentCardList from './ClientAppointmentCardList';
import AppointmentWeekCalendar from './AppointmentWeekCalendar';
import VisualSlotPicker from './VisualSlotPicker';
import NewAppointmentModal from './NewAppointmentModal';
import VisualReassignModal from './VisualReassignModal';
import ReservationTransactionSheet, {
  getReservationStageMeta,
} from '@/components/reservations/ReservationTransactionSheet';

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
  const [reservationTarget, setReservationTarget] = useState(null);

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

  const reservationRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return linkedInquiries
      .map((inq) => {
        const stageMeta = getReservationStageMeta(inq, inq.reservationKyc);
        if (!stageMeta) return null;
        const linkedApt =
          appointments.find((a) => String(a.inquiry_id || '') === String(inq.id)) ||
          appointments.find(
            (a) =>
              String(a.client_email || '').toLowerCase() ===
                String(inq.client_email || '').toLowerCase() &&
              String(a.property_id || '') === String(inq.property_id || '')
          ) ||
          null;
        return { inquiry: inq, appointment: linkedApt, stageMeta };
      })
      .filter(Boolean)
      .filter(({ inquiry, appointment }) => {
        if (!q) return true;
        return [
          inquiry.property_title,
          inquiry.client_name,
          inquiry.agent_name,
          inquiry.reference_code,
          appointment?.property_title,
        ]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q));
      });
  }, [linkedInquiries, appointments, search]);
  const [clientTimeFilter, setClientTimeFilter] = useState('UPCOMING');
  const [actionError, setActionError] = useState('');
  const [busyId, setBusyId] = useState(null);

  // Dialog & Sheet states
  const [detailTarget, setDetailTarget] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [rescheduleForm, setRescheduleForm] = useState({ date: '', time: '10:00', duration: 60, reason: '' });
  const [reassignTarget, setReassignTarget] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [createInitialDate, setCreateInitialDate] = useState('');

  const pendingApprovals = useMemo(() => {
    if (!isBroker) return [];
    return appointments.filter(
      (item) => item.status === 'PENDING_APPROVAL' || item.status === 'REQUESTED'
    );
  }, [appointments, isBroker]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const todayStr = new Date().toISOString().split('T')[0];
    return appointments.filter((item) => {
      if (isStaff && statusFilter !== 'ALL' && item.status !== statusFilter) {
        return false;
      }
      if (role === 'client') {
        if (item.status !== 'CONFIRMED' && item.status !== 'COMPLETED') {
          return false;
        }
        const isPast =
          item.status === 'COMPLETED' ||
          item.appointment_date < todayStr;
        if (clientTimeFilter === 'UPCOMING' && isPast) return false;
        if (clientTimeFilter === 'PAST' && !isPast) return false;
      }

      if (q) {
        const hay = `${item.property_title} ${item.client_name} ${item.agent_name} ${item.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [appointments, role, isStaff, statusFilter, clientTimeFilter, search]);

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
      await appointmentService.updateAppointment(rejectTarget.id, {
        status: 'REJECTED',
        rejection_reason: rejectReason.trim() || 'Declined by Managing Broker.',
      });
      toast({
        title: 'Appointment Rejected',
        description: 'The agent and client have been notified.',
      });
      setRejectTarget(null);
      setRejectReason('');
      setDetailTarget(null);
      if (onRefresh) await onRefresh();
    } catch (err) {
      setActionError(err?.response?.data?.error || err?.message || 'Could not reject appointment.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setBusyId(cancelTarget.id);
    setActionError('');
    try {
      await appointmentService.updateAppointment(cancelTarget.id, { status: 'CANCELLED' });
      toast({ title: 'Appointment Cancelled' });
      setCancelTarget(null);
      setDetailTarget(null);
      if (onRefresh) await onRefresh();
    } catch (err) {
      setActionError(err?.response?.data?.error || err?.message || 'Could not cancel appointment.');
      setCancelTarget(null);
    } finally {
      setBusyId(null);
    }
  };

  const openReschedule = (apt) => {
    setActionError('');
    setDetailTarget(null);
    setRescheduleTarget(apt);
    setRescheduleForm({
      date: apt.appointment_date || '',
      time: '10:00',
      duration: Number(apt.duration_minutes) || 60,
      reason: '',
    });
  };

  const handleRescheduleSubmit = async (e) => {
    e.preventDefault();
    if (!rescheduleTarget || !rescheduleForm.date) return;
    setBusyId(rescheduleTarget.id);
    setActionError('');
    try {
      await appointmentService.updateAppointment(rescheduleTarget.id, {
        appointment_date: rescheduleForm.date,
        appointment_time: rescheduleForm.time,
        duration_minutes: rescheduleForm.duration,
        reschedule_reason: rescheduleForm.reason.trim() || undefined,
      });
      toast({ title: 'Appointment Rescheduled' });
      setRescheduleTarget(null);
      if (onRefresh) await onRefresh();
    } catch (err) {
      setActionError(err?.response?.data?.error || err?.message || 'Could not reschedule appointment.');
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
              <Button
                type="button"
                size="sm"
                data-testid="appointments-reservations-tab"
                variant={viewMode === 'reservations' ? 'default' : 'outline'}
                onClick={() => setViewMode('reservations')}
                className="gap-1.5"
              >
                <BookmarkCheck className="size-4" />
                <span>Reservations</span>
                {reservationRows.length > 0 && (
                  <Badge
                    variant="outline"
                    className={
                      viewMode === 'reservations'
                        ? 'border-white/30 bg-white/15 text-white tabular-nums px-1.5 py-0 text-xs'
                        : 'border-outline bg-surface-variant text-on-surface tabular-nums px-1.5 py-0 text-xs'
                    }
                  >
                    {reservationRows.length}
                  </Badge>
                )}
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
              <Button asChild size="sm" className="gap-1">
                <Link to="/properties">
                  <Compass className="size-4" /> Book a Viewing
                </Link>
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

          {/* Pending Broker Approval Queue */}
          {isBroker && pendingApprovals.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <Clock className="size-4 text-amber-700 shrink-0" />
                  <span className="text-sm font-semibold text-amber-950">
                    Pending Broker Approval
                  </span>
                  <Badge variant="outline" className="bg-surface text-amber-800 border-amber-300 tabular-nums">
                    {pendingApprovals.length}
                  </Badge>
                </div>
                <span className="text-xs text-amber-800">
                  Review agent-endorsed and requested viewing schedules
                </span>
              </div>

              <div className="flex flex-col gap-2">
                {pendingApprovals.map((apt) => (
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
                          {STATUS_BADGE[apt.status]?.label || 'Pending Approval'}
                        </Badge>
                      </div>
                      <p className="text-xs text-on-surface-variant mt-1">
                        Client: <span className="font-medium text-on-surface">{apt.client_name}</span>
                        {apt.agent_name ? ` · Endorsed by ${apt.agent_name}` : ''}
                        {' · '}
                        <span className="tabular-nums font-medium text-on-surface">
                          {apt.appointment_date} at {apt.appointment_time}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                      {apt.inquiry_id && (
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
                        <span>Reject</span>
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
                        <span>Approve</span>
                      </Button>
                    </div>
                  </div>
                ))}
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

            {role === 'client' && (
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  type="button"
                  size="sm"
                  variant={clientTimeFilter === 'UPCOMING' ? 'default' : 'outline'}
                  onClick={() => setClientTimeFilter('UPCOMING')}
                >
                  Upcoming
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={clientTimeFilter === 'PAST' ? 'default' : 'outline'}
                  onClick={() => setClientTimeFilter('PAST')}
                >
                  Past
                </Button>
              </div>
            )}
          </div>

          {/* Calendar (default) OR Reservations Ledger OR Table / Client Cards */}
          {loading ? (
            <p className="text-sm text-on-surface-variant py-6">Loading appointments...</p>
          ) : viewMode === 'reservations' ? (
            reservationRows.length === 0 ? (
              <EmptyState
                icon="bookmark_added"
                title="No active reservations"
                description="Properties with submitted reservation or KYC forms will appear here with live stage tracking."
              />
            ) : (
              <div
                className="overflow-x-auto rounded-lg border border-outline"
                data-testid="appointments-reservations-ledger"
              >
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Property</TableHead>
                      {isStaff && <TableHead>Client</TableHead>}
                      <TableHead>Viewing Schedule</TableHead>
                      <TableHead>Reservation Stage</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {reservationRows.map(({ inquiry, appointment, stageMeta }) => (
                      <TableRow key={inquiry.id}>
                        <TableCell>
                          <div className="font-semibold text-on-surface">
                            {inquiry.property_title || 'Property Reservation'}
                          </div>
                          <div className="text-xs text-on-surface-variant tabular-nums">
                            {inquiry.reference_code || inquiry.id}
                            {inquiry.property_price ? ` · ${inquiry.property_price}` : ''}
                          </div>
                        </TableCell>
                        {isStaff && (
                          <TableCell>
                            <div className="text-sm font-medium text-on-surface">
                              {inquiry.client_name}
                            </div>
                            <div className="text-xs text-on-surface-variant">
                              {inquiry.client_email}
                            </div>
                          </TableCell>
                        )}
                        <TableCell className="tabular-nums whitespace-nowrap">
                          {appointment ? (
                            <div>
                              <div className="text-sm font-medium text-on-surface">
                                {appointment.appointment_date}
                              </div>
                              <div className="text-xs text-on-surface-variant">
                                {appointment.appointment_time} · {appointment.appointment_type}
                              </div>
                            </div>
                          ) : (
                            <span className="text-xs text-on-surface-variant">No viewing linked</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col items-start gap-1">
                            <Badge variant="outline" className={`text-xs font-semibold ${stageMeta.className}`}>
                              Step {stageMeta.step} of 4 · {stageMeta.label}
                            </Badge>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setReservationTarget({ inquiry, appointment })}
                            className="min-h-10 px-3 text-xs font-semibold gap-1.5"
                          >
                            <BookmarkCheck className="size-3.5 text-primary" aria-hidden="true" />
                            <span>{isStaff ? 'Open Transaction' : 'Track Progress'}</span>
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )
          ) : viewMode === 'calendar' ? (
            <AppointmentWeekCalendar
              appointments={filtered}
              isStaff={isStaff}
              onSelectAppointment={setDetailTarget}
              onOpenSchedulingSettings={onOpenSchedulingSettings}
              schedulingSettingsLabel={schedulingSettingsLabel}
              onQuickCreateDate={
                isStaff
                  ? (dateStr) => {
                      setCreateInitialDate(dateStr);
                      setCreateOpen(true);
                    }
                  : undefined
              }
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
                    const statusMeta = STATUS_BADGE[apt.status] || STATUS_BADGE.REQUESTED;
                    const linkedInquiry = findLinkedInquiry(apt);
                    const resStage = getReservationStageMeta(linkedInquiry, linkedInquiry?.reservationKyc);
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
                            {resStage && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  setReservationTarget({ inquiry: linkedInquiry, appointment: apt })
                                }
                                className="h-auto p-0 hover:bg-transparent"
                              >
                                <Badge variant="outline" className={`text-xs ${resStage.className}`}>
                                  {resStage.label}
                                </Badge>
                              </Button>
                            )}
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

      {/* Reservation Transaction Process Sheet */}
      <ReservationTransactionSheet
        open={Boolean(reservationTarget)}
        onOpenChange={(open) => !open && setReservationTarget(null)}
        inquiry={reservationTarget?.inquiry || null}
        appointment={reservationTarget?.appointment || null}
        role={role}
        onUpdated={() => {
          loadLinkedInquiries();
          if (onRefresh) onRefresh();
        }}
      />

      {/* Slide-over Detail Sheet */}
      <AppointmentDetailSheet
        appointment={detailTarget}
        linkedInquiry={findLinkedInquiry(detailTarget)}
        agents={agents}
        role={role}
        open={Boolean(detailTarget)}
        onOpenChange={(open) => !open && setDetailTarget(null)}
        onOpenReservation={(inq, apt) => {
          setDetailTarget(null);
          setReservationTarget({ inquiry: inq, appointment: apt });
        }}
        onConfirm={(a) => handleStatusChange(a, 'CONFIRMED')}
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

      {/* Cancel Confirmation AlertDialog */}
      <AlertDialog open={Boolean(cancelTarget)} onOpenChange={(open) => !open && setCancelTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel this appointment?</AlertDialogTitle>
            <AlertDialogDescription>
              This will mark the viewing for {cancelTarget?.property_title} as cancelled and stop pending reminders.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep Appointment</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmCancel}>
              {ACTION_LABELS.cancel} Appointment
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Reschedule Dialog */}
      <Dialog open={Boolean(rescheduleTarget)} onOpenChange={(open) => !open && setRescheduleTarget(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Reschedule Appointment</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleRescheduleSubmit} className="flex flex-col gap-4">
            <VisualSlotPicker
              date={rescheduleForm.date}
              time={rescheduleForm.time}
              duration={rescheduleForm.duration}
              onChangeDate={(d) => setRescheduleForm((p) => ({ ...p, date: d }))}
              onChangeTime={(t) => setRescheduleForm((p) => ({ ...p, time: t }))}
              onChangeDuration={(dur) => setRescheduleForm((p) => ({ ...p, duration: dur }))}
              existingAppointments={appointments}
              excludeAppointmentId={rescheduleTarget?.id}
            />
            <div className="flex flex-col gap-2">
              <Label htmlFor="resched-reason">Reason (optional)</Label>
              <Input
                id="resched-reason"
                value={rescheduleForm.reason}
                onChange={(e) => setRescheduleForm((p) => ({ ...p, reason: e.target.value }))}
                placeholder="e.g., Client requested afternoon slot"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRescheduleTarget(null)}>
                {ACTION_LABELS.cancel}
              </Button>
              <Button type="submit" disabled={!rescheduleForm.date || !rescheduleForm.time}>
                {ACTION_LABELS.save}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Shared Visual Reassign Modal (Agent + Property, Broker only) */}
      <VisualReassignModal
        appointment={reassignTarget}
        open={Boolean(reassignTarget)}
        onOpenChange={(open) => !open && setReassignTarget(null)}
        agents={agents}
        appointments={appointments}
        onConfirm={handleVisualReassignConfirm}
      />

      {/* Guided 2-Step New Appointment Modal (Staff only) */}
      <NewAppointmentModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        isBroker={isBroker}
        currentUserId={currentUserId}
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
        <DialogContent className="w-11/12 max-w-md p-6 gap-4">
          <DialogHeader>
            <DialogTitle className="text-lg">Reject Endorsed Appointment</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleConfirmReject} className="flex flex-col gap-4">
            <p className="text-sm text-on-surface-variant">
              Provide a short reason for rejecting{' '}
              <span className="font-semibold text-on-surface">
                {rejectTarget?.property_title || 'this viewing'}
              </span>{' '}
              so the agent can propose another slot.
            </p>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="reject-apt-reason">Reason</Label>
              <Textarea
                id="reject-apt-reason"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g. Property unavailable on requested date, please reschedule..."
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
                Confirm Rejection
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
