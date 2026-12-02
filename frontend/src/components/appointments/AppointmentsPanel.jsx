import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, CalendarDays, Clock, Compass, List, Plus, RefreshCw, Search } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import AppointmentKpiStrip from './AppointmentKpiStrip';
import AppointmentRowActionMenu from './AppointmentRowActionMenu';
import AppointmentDetailSheet from './AppointmentDetailSheet';
import ClientAppointmentCardList from './ClientAppointmentCardList';
import AppointmentWeekCalendar from './AppointmentWeekCalendar';
import VisualSlotPicker from './VisualSlotPicker';
import NewAppointmentModal from './NewAppointmentModal';
import VisualReassignModal from './VisualReassignModal';
import { getMockApprovalByToken } from '@/mockData/mockAppointmentScheduling';

const STATUS_BADGE = {
  PENDING_APPROVAL: {
    label: 'Pending Approval',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  REQUESTED: { label: 'Requested', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  CONFIRMED: { label: 'Confirmed', className: 'bg-blue-50 text-blue-700 border-blue-200' },
  COMPLETED: { label: 'Completed', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  CANCELLED: { label: 'Cancelled', className: 'bg-slate-100 text-slate-600 border-slate-200 line-through' },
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
  const isStaff = role === 'broker' || role === 'agent';
  const isBroker = role === 'broker';

  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState('calendar');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [kpiFilter, setKpiFilter] = useState('ALL');
  const [clientTimeFilter, setClientTimeFilter] = useState('UPCOMING');
  const [actionError, setActionError] = useState('');
  const [busyId, setBusyId] = useState(null);

  // Dialog & Sheet states
  const [detailTarget, setDetailTarget] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [rescheduleForm, setRescheduleForm] = useState({ date: '', time: '10:00', duration: 60, reason: '' });
  const [reassignTarget, setReassignTarget] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [createInitialDate, setCreateInitialDate] = useState('');

  // Local mock overlay so newly created, OTP-approved, and reassigned bookings reflect immediately
  const [mockCreated, setMockCreated] = useState([]);
  const [mockPatches, setMockPatches] = useState({});

  const mergedAppointments = useMemo(() => {
    const combined = [...mockCreated, ...appointments];
    return combined.map((apt) => {
      const patch = mockPatches[apt.id];
      const base = patch ? { ...apt, ...patch } : apt;
      if (base.status === 'PENDING_APPROVAL' && base.approval_token) {
        const rec = getMockApprovalByToken(base.approval_token);
        if (rec?.approved) return { ...base, status: 'CONFIRMED' };
      }
      return base;
    });
  }, [appointments, mockCreated, mockPatches]);

  const handleKpiSelect = (key) => {
    setKpiFilter(key);
    if (key === 'REQUESTED' || key === 'CONFIRMED') {
      setStatusFilter(key);
    } else if (key === 'ALL') {
      setStatusFilter('ALL');
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const todayStr = new Date().toISOString().split('T')[0];
    return mergedAppointments.filter((item) => {
      if (role === 'client') {
        const isPast =
          item.status === 'COMPLETED' ||
          item.status === 'CANCELLED' ||
          item.status === 'NO_SHOW' ||
          item.appointment_date < todayStr;
        if (clientTimeFilter === 'UPCOMING' && isPast) return false;
        if (clientTimeFilter === 'PAST' && !isPast) return false;
      } else {
        if (kpiFilter === 'TODAY' && (item.appointment_date !== todayStr || item.status === 'CANCELLED')) {
          return false;
        }
        if (kpiFilter === 'CONFLICTS' && (!item.has_conflict || item.status === 'CANCELLED')) {
          return false;
        }
        if (statusFilter !== 'ALL' && item.status !== statusFilter) {
          return false;
        }
      }

      if (q) {
        const hay = `${item.property_title} ${item.client_name} ${item.agent_name} ${item.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [mergedAppointments, role, clientTimeFilter, kpiFilter, statusFilter, search]);

  const handleStatusChange = async (apt, nextStatus) => {
    setBusyId(apt.id);
    setActionError('');
    try {
      await appointmentService.updateAppointment(apt.id, { status: nextStatus });
      toast.success(`Appointment marked ${STATUS_BADGE[nextStatus]?.label || nextStatus}.`);
      setDetailTarget(null);
      if (onRefresh) await onRefresh();
    } catch (err) {
      setActionError(err?.response?.data?.error || err?.message || 'Could not update appointment.');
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
      toast.success('Appointment cancelled.');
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
      toast.success('Appointment rescheduled.');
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
      setMockPatches((prev) => ({
        ...prev,
        [appointment.id]: {
          ...(prev[appointment.id] || {}),
          agent_id: target_agent_id,
          agent_name: target_agent_name,
          property_id,
          property_title,
          location,
        },
      }));
      if (agentChanged) {
        await appointmentService
          .reassignAppointment(appointment.id, {
            target_agent_id,
            target_agent_name,
          })
          .catch(() => null);
      }
      if (propertyChanged) {
        await appointmentService
          .updateAppointment(appointment.id, {
            property_id,
            property_title,
            location,
          })
          .catch(() => null);
      }
      toast.success(`Reassignment saved. Update notice emailed to ${appointment.client_name}.`);
      setReassignTarget(null);
    } finally {
      setBusyId(null);
    }
  };

  const handleMockCreated = (newApt) => {
    setMockCreated((prev) => [newApt, ...prev]);
  };

  const handleApprovedByOtp = (appointmentId) => {
    setMockPatches((prev) => ({
      ...prev,
      [appointmentId]: {
        ...(prev[appointmentId] || {}),
        status: 'CONFIRMED',
      },
    }));
    setDetailTarget((prev) =>
      prev && String(prev.id) === String(appointmentId)
        ? { ...prev, status: 'CONFIRMED' }
        : prev
    );
  };

  return (
    <div className="flex flex-col gap-6">
      {isStaff && (
        <AppointmentKpiStrip
          appointments={mergedAppointments}
          activeFilter={kpiFilter}
          onSelectFilter={handleKpiSelect}
          loading={loading}
        />
      )}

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

          {/* Search Bar */}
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
                          <Badge variant="outline" className={statusMeta.className}>
                            {statusMeta.label}
                          </Badge>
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
        agents={agents}
        role={role}
        open={Boolean(detailTarget)}
        onOpenChange={(open) => !open && setDetailTarget(null)}
        onConfirm={(a) => handleStatusChange(a, 'CONFIRMED')}
        onComplete={(a) => handleStatusChange(a, 'COMPLETED')}
        onNoShow={(a) => handleStatusChange(a, 'NO_SHOW')}
        onReschedule={openReschedule}
        onReassign={(a) => {
          setDetailTarget(null);
          setReassignTarget(a);
        }}
        onCancel={setCancelTarget}
        onApproveByOtp={handleApprovedByOtp}
        onSaveInternalNotes={async (a, internalNotes) => {
          try {
            await appointmentService.updateAppointment(a.id, { internal_notes: internalNotes });
            toast.success('Internal note saved.');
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
              existingAppointments={mergedAppointments}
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
        appointments={mergedAppointments}
        onConfirm={handleVisualReassignConfirm}
      />

      {/* Guided 2-Step New Appointment Modal (Staff only) */}
      <NewAppointmentModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        isBroker={isBroker}
        currentUserId={currentUserId}
        agents={agents}
        appointments={mergedAppointments}
        initialDate={createInitialDate}
        onCreated={handleMockCreated}
        onApprovedByOtp={handleApprovedByOtp}
      />
    </div>
  );
}
