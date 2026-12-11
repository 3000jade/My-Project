import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BookmarkCheck,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  History,
  Mail,
  MapPin,
  MessageSquareText,
  Phone,
  Save,
  ShieldCheck,
  UserCheck,
  UserX,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import InquirySummaryModal from './InquirySummaryModal';
import LocationPinMap from '@/pages/portals/broker/components/property-form/LocationPinMap';

const STEPS = ['REQUESTED', 'CONFIRMED', 'COMPLETED'];

const STATUS_META = {
  PENDING_APPROVAL: {
    label: 'Pending Approval',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
    accent: 'bg-amber-500',
  },
  REQUESTED: { label: 'Requested', className: 'bg-amber-50 text-amber-700 border-amber-200', accent: 'bg-amber-500' },
  CONFIRMED: { label: 'Confirmed', className: 'bg-blue-50 text-blue-700 border-blue-200', accent: 'bg-blue-500' },
  COMPLETED: { label: 'Completed', className: 'bg-emerald-50 text-emerald-700 border-emerald-200', accent: 'bg-emerald-500' },
  CANCELLED: { label: 'Cancelled', className: 'bg-slate-100 text-slate-600 border-slate-200 line-through', accent: 'bg-slate-400' },
  NO_SHOW: { label: 'No-Show', className: 'bg-red-50 text-red-600 border-red-200', accent: 'bg-red-500' },
};

const AVAILABILITY_DOT = {
  available: { label: 'Available', dot: 'bg-emerald-500', text: 'text-emerald-700' },
  paused: { label: 'Paused', dot: 'bg-amber-500', text: 'text-amber-700' },
  vacation: { label: 'On Vacation', dot: 'bg-red-500', text: 'text-red-600' },
};

function getInitials(name = '') {
  return (
    String(name)
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('') || 'U'
  );
}

function copyText(value, label) {
  if (!value || typeof navigator === 'undefined' || !navigator.clipboard) return;
  navigator.clipboard.writeText(value).then(() => toast.success(`${label} copied.`));
}

export default function AppointmentDetailSheet({
  appointment,
  linkedInquiry = null,
  agents = [],
  role = 'broker',
  open = false,
  onOpenChange,
  onConfirm,
  onDecline,
  onComplete,
  onNoShow,
  onReschedule,
  onReassign,
  onCancel,
  onSaveInternalNotes,
}) {
  const [noteDraft, setNoteDraft] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);

  useEffect(() => {
    setNoteDraft(appointment?.internal_notes || '');
    setSummaryOpen(false);
  }, [appointment?.id, appointment?.internal_notes]);

  if (!appointment) return null;

  const isStaff = role === 'broker' || role === 'agent';
  const isBroker = role === 'broker';
  const pendingResched = appointment.pending_reschedule || null;
  const isPendingApproval =
    Boolean(pendingResched) ||
    appointment.status === 'PENDING_APPROVAL' ||
    appointment.status === 'REQUESTED';
  const isActive =
    isPendingApproval || appointment.status === 'CONFIRMED';
  const stepIndex = STEPS.indexOf(appointment.status);
  const statusMeta = pendingResched
    ? {
        label: 'Reschedule Pending',
        className: 'bg-amber-50 text-amber-800 border-amber-200',
        accent: 'bg-amber-500',
      }
    : STATUS_META[appointment.status] || STATUS_META.REQUESTED;
  const approvalToken = appointment.approval_token || '';

  const matchedAgent = agents.find((a) => String(a.id) === String(appointment.agent_id));
  const agentAvailability = AVAILABILITY_DOT[matchedAgent?.routing_availability || 'available'];

  const handleSaveNote = async () => {
    if (!onSaveInternalNotes) return;
    setSavingNote(true);
    try {
      await onSaveInternalNotes(appointment, noteDraft);
    } finally {
      setSavingNote(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="overflow-y-auto flex flex-col gap-4 sm:max-w-md p-0"
      >
        {/* Top status accent line */}
        <div
          className={`h-1 w-full shrink-0 ${appointment.has_conflict && isActive ? 'bg-red-500' : statusMeta.accent}`}
          aria-hidden="true"
        />

        <div className="px-6 pb-4 flex flex-col gap-4 flex-1">
          {/* Level 1: Hero Status & Time Header */}
          <SheetHeader className="border-b-0 pb-0">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="outline" className={statusMeta.className}>
                {statusMeta.label}
              </Badge>
              <span className="text-xs font-medium uppercase tracking-wider text-on-surface-variant">
                {appointment.appointment_type}
              </span>
            </div>
            <SheetTitle className="text-lg font-semibold tracking-tight text-on-surface pt-1">
              {appointment.property_title}
            </SheetTitle>
            <SheetDescription className="flex items-center gap-2 flex-wrap text-sm text-on-surface tabular-nums">
              <Calendar className="size-4 text-primary shrink-0" />
              <span>
                {appointment.appointment_date} · {appointment.appointment_time}
              </span>
              <span className="text-xs text-on-surface-variant">
                ({appointment.duration_minutes || 60}m + {appointment.buffer_minutes ?? 15}m buffer)
              </span>
            </SheetDescription>
          </SheetHeader>

          {appointment.status === 'CANCELLED' && appointment.cancellation_reason && (
            <Alert variant="destructive" className="border-red-200 bg-red-50/70 text-red-900">
              <AlertTriangle className="size-4 text-red-700" aria-hidden="true" />
              <AlertTitle className="text-xs font-semibold">Cancellation Reason</AlertTitle>
              <AlertDescription className="text-xs leading-relaxed">
                {appointment.cancellation_reason}
              </AlertDescription>
            </Alert>
          )}

          {pendingResched && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 flex flex-col gap-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-amber-950 flex items-center gap-1.5">
                  <Clock className="size-3.5 text-amber-700 shrink-0" aria-hidden="true" />
                  Reschedule Request Pending Approval
                </span>
              </div>
              <div className="flex items-center gap-2 flex-wrap tabular-nums">
                <span className="text-on-surface-variant line-through">
                  {pendingResched.previous_date || appointment.appointment_date} · {pendingResched.previous_time || appointment.appointment_time}
                </span>
                <span className="text-amber-700 font-semibold" aria-hidden="true">→</span>
                <span className="font-semibold text-on-surface">
                  {pendingResched.requested_date} · {pendingResched.requested_time} (
                  {pendingResched.requested_duration_minutes || appointment.duration_minutes}m)
                </span>
              </div>
              {pendingResched.reason && (
                <p className="text-on-surface-variant leading-relaxed">
                  Note: {pendingResched.reason}
                </p>
              )}
              {!isStaff && (
                <p className="text-amber-800">
                  Your current slot remains active until your agent or broker approves this request.
                </p>
              )}
            </div>
          )}

          {isActive && !pendingResched && appointment.reschedule_reason && (
            <div className="rounded-lg border border-primary/25 bg-teal-50/60 p-3 flex flex-col gap-0.5 text-xs">
              <span className="font-semibold text-primary">Latest Reschedule Note</span>
              <p className="text-on-surface leading-relaxed">{appointment.reschedule_reason}</p>
            </div>
          )}

          {appointment.has_conflict && isActive && (
            <Alert variant="destructive" role="alert">
              <AlertTriangle className="size-4" />
              <AlertTitle>Schedule Conflict Detected</AlertTitle>
              <AlertDescription className="flex flex-col gap-2">
                <span>
                  {appointment.conflict_reason ||
                    'This booking overlaps a blocked date or unavailable window.'}
                </span>
                <div className="flex items-center gap-2 pt-1">
                  {isBroker && onReassign && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => onReassign(appointment)}
                    >
                      Reassign Agent
                    </Button>
                  )}
                  {onReschedule && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => onReschedule(appointment)}
                    >
                      Reschedule
                    </Button>
                  )}
                </div>
              </AlertDescription>
            </Alert>
          )}

          {/* Pending Client Approval Banner */}
          {isStaff && isPendingApproval && (
            <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 flex flex-col gap-3">
              <div className="flex items-start gap-2 text-xs text-amber-900">
                <ShieldCheck className="size-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium">Waiting for Client Approval</p>
                  <p className="text-amber-800">
                    The slot is held. The client can confirm via their email approval link.
                  </p>
                </div>
              </div>
              {approvalToken && (
                <Button type="button" size="sm" variant="outline" asChild className="h-8 w-fit bg-surface">
                  <Link to={`/appointments/approve/${approvalToken}`} target="_blank" rel="noreferrer">
                    <ExternalLink className="size-3.5 mr-1.5" />
                    Open Approval Link
                  </Link>
                </Button>
              )}
            </div>
          )}

          {/* Level 2: Slim 3-Step Lifecycle Track (No Boxes) */}
          {stepIndex >= 0 && (
            <div className="flex items-center gap-2" aria-label="Appointment lifecycle progress">
              {STEPS.map((step, idx) => {
                const reached = idx <= stepIndex;
                return (
                  <div key={step} className="flex-1 flex flex-col gap-1">
                    <div
                      className={`h-1.5 rounded-full transition-colors ${reached ? 'bg-primary' : 'bg-outline'
                        }`}
                    />
                    <span
                      className={`text-xs font-medium ${reached ? 'text-primary' : 'text-on-surface-variant'
                        }`}
                    >
                      {STATUS_META[step].label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          <Separator />

          {/* Level 3: Two-Column "People & Place" Architectural Ledger */}
          <dl className="flex flex-col gap-4 text-sm">
            {/* Meet-Up Location Row */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-start">
              <dt className="sm:col-span-4 text-xs font-semibold uppercase tracking-wider text-on-surface-variant pt-1">
                Meet-Up Location
              </dt>
              <dd className="sm:col-span-8 flex flex-col gap-2 min-w-0">
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <span className="text-on-surface flex items-center gap-2 min-w-0">
                    <MapPin className="size-4 text-primary shrink-0" />
                    <span className="truncate">
                      {appointment.location || appointment.property_address || 'To be confirmed'}
                    </span>
                  </span>
                  {isBroker && appointment.property_id && (
                    <Button asChild size="sm" variant="link" className="h-auto p-0 gap-1 shrink-0 text-primary">
                      <Link to={`/broker/properties/${appointment.property_id}/edit`}>
                        View <ExternalLink className="size-3.5" />
                      </Link>
                    </Button>
                  )}
                </div>
                {(() => {
                  const isVirtual =
                    String(appointment.location || '').toLowerCase().includes('online') ||
                    String(appointment.appointment_type || '').toLowerCase().includes('online');
                  const rawCoords = appointment.qualification_details?.meetup_coords;
                  const lat = Number(rawCoords?.lat ?? appointment.latitude);
                  const lng = Number(rawCoords?.lng ?? appointment.longitude);
                  if (isVirtual || !Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) {
                    return null;
                  }
                  return (
                    <div className="flex flex-col gap-1.5">
                      <div className="isolate z-0 rounded-lg overflow-hidden border border-outline">
                        <LocationPinMap
                          position={[lat, lng]}
                          zoom={17}
                          title={appointment.location || appointment.property_title || 'Meet-Up Location'}
                          interactive={false}
                          className="h-44 w-full"
                        />
                      </div>
                      <a
                        href={`https://www.google.com/maps?q=${lat},${lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline w-fit"
                      >
                        <span>Open in Google Maps</span>
                        <ExternalLink className="size-3" />
                      </a>
                    </div>
                  );
                })()}
              </dd>
            </div>

            {/* Agent Row */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-start" data-testid="agent-profile-row">
              <dt className="sm:col-span-4 text-xs font-semibold uppercase tracking-wider text-on-surface-variant pt-1">
                Assigned Agent
              </dt>
              <dd className="sm:col-span-8 flex items-center justify-between gap-2 min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <Avatar size="default">
                    {matchedAgent?.avatar_url && (
                      <AvatarImage src={matchedAgent.avatar_url} alt={appointment.agent_name} />
                    )}
                    <AvatarFallback className="bg-tertiary-container text-primary font-semibold">
                      {getInitials(appointment.agent_name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex flex-col min-w-0">
                    <span className="font-medium text-on-surface truncate">
                      {appointment.agent_name || 'Unassigned Queue'}
                    </span>
                    <span className={`text-xs flex items-center gap-1 ${agentAvailability.text}`}>
                      <span className={`size-1.5 rounded-full ${agentAvailability.dot}`} aria-hidden="true" />
                      {agentAvailability.label}
                    </span>
                  </div>
                </div>
                {isBroker && isActive && onReassign && (
                  <Button
                    type="button"
                    size="sm"
                    variant="link"
                    onClick={() => onReassign(appointment)}
                    className="h-auto p-0 gap-1 shrink-0 text-primary"
                  >
                    <UserCheck className="size-3.5" /> Reassign
                  </Button>
                )}
              </dd>
            </div>

            {/* Client Row (Staff Only) */}
            {isStaff && (
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-start" data-testid="client-profile-row">
                <dt className="sm:col-span-4 text-xs font-semibold uppercase tracking-wider text-on-surface-variant pt-1">
                  Client
                </dt>
                <dd className="sm:col-span-8 flex flex-col gap-2 min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <Avatar size="default">
                      <AvatarFallback className="bg-surface-variant text-on-surface font-semibold">
                        {getInitials(appointment.client_name)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="font-medium text-on-surface truncate">
                      {appointment.client_name}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1 pl-10 text-sm text-on-surface-variant">
                    <div className="flex items-center justify-between gap-2">
                      <a
                        href={`tel:${appointment.client_phone}`}
                        className="flex items-center gap-2 hover:text-primary tabular-nums truncate"
                      >
                        <Phone className="size-3.5 shrink-0" />
                        {appointment.client_phone}
                      </a>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Copy phone"
                        onClick={() => copyText(appointment.client_phone, 'Phone')}
                        className="size-6"
                      >
                        <Copy className="size-3" />
                      </Button>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <a
                        href={`mailto:${appointment.client_email}`}
                        className="flex items-center gap-2 hover:text-primary truncate"
                      >
                        <Mail className="size-3.5 shrink-0" />
                        <span className="truncate">{appointment.client_email}</span>
                      </a>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Copy email"
                        onClick={() => copyText(appointment.client_email, 'Email')}
                        className="size-6"
                      >
                        <Copy className="size-3" />
                      </Button>
                    </div>
                  </div>
                </dd>
              </div>
            )}

          </dl>

          <Separator />

          {/* Level 4: Inquiry Conversation Summary Trigger + Brokerage Notes */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                Inquiry Summary
              </span>
              <span className="text-xs text-on-surface-variant truncate">
                Client and agent conversation highlights
              </span>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setSummaryOpen(true)}
              className="gap-1.5 shrink-0"
            >
              <MessageSquareText className="size-3.5 text-primary" />
              View Inquiry Summary
            </Button>
          </div>

          {isStaff && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                  Notes
                </span>
                {onSaveInternalNotes && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={savingNote || noteDraft === (appointment.internal_notes || '')}
                    onClick={handleSaveNote}
                    className="h-7 px-2 gap-1 text-primary"
                  >
                    <Save className="size-3.5" />
                    {savingNote ? 'Saving...' : 'Save Note'}
                  </Button>
                )}
              </div>
              <Textarea
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Private brokerage notes (hidden from clients)..."
                rows={2}
              />
            </div>
          )}

          {/* Level 5: Quiet Activity Feed */}
          {Array.isArray(appointment.activity_history) && appointment.activity_history.length > 0 && (
            <>
              <Separator />
              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant flex items-center gap-1">
                  <History className="size-3.5" /> Activity History
                </span>
                <div className="flex flex-col gap-2 border-l border-outline pl-4">
                  {appointment.activity_history.map((entry, idx) => (
                    <div key={entry.id || idx} className="text-xs text-on-surface-variant flex flex-col gap-0.5">
                      <div>
                        <span className="font-medium text-on-surface capitalize">
                          {String(entry.action || 'updated').replace(/_/g, ' ')}
                        </span>
                        {entry.new_status ? ` → ${entry.new_status}` : ''}
                        {entry.timestamp ? ` · ${new Date(entry.timestamp).toLocaleString()}` : ''}
                      </div>
                      {entry.reason && (
                        <p className="text-xs text-on-surface-variant pl-2 border-l-2 border-outline">
                          {entry.reason}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* Sticky Bottom Action Bar */}
          <div className="mt-auto pt-4 border-t border-outline flex flex-wrap items-center gap-2">
            {isStaff && isPendingApproval && (
              <>
                <Button type="button" size="sm" onClick={() => onConfirm?.(appointment)} className="min-h-11 gap-1">
                  <CheckCircle2 className="size-4" aria-hidden="true" />
                  {pendingResched ? 'Approve New Slot' : 'Approve'}
                </Button>
                {onDecline && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => onDecline(appointment)}
                    className="min-h-11 border-red-200 text-red-700 hover:bg-red-50"
                  >
                    {pendingResched ? 'Decline' : 'Reject'}
                  </Button>
                )}
              </>
            )}
            {isStaff && appointment.status === 'CONFIRMED' && !pendingResched && (
              <>
                <Button type="button" size="sm" onClick={() => onComplete?.(appointment)} className="gap-1">
                  <CheckCircle2 className="size-4" /> Mark Completed
                </Button>
                {onNoShow && (
                  <Button type="button" size="sm" variant="ghost" onClick={() => onNoShow(appointment)} className="gap-1">
                    <UserX className="size-4" /> No-Show
                  </Button>
                )}
              </>
            )}
            {isActive && (
              <Button type="button" size="sm" variant="outline" onClick={() => onReschedule?.(appointment)} className="gap-1">
                <Clock className="size-4" /> Reschedule
              </Button>
            )}
            {isActive && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => onCancel?.(appointment)}
                className="text-red-600 hover:text-red-700 ml-auto"
              >
                Cancel
              </Button>
            )}
          </div>
        </div>
      </SheetContent>

      <InquirySummaryModal
        appointment={appointment}
        role={role}
        open={summaryOpen}
        onOpenChange={setSummaryOpen}
      />
    </Sheet>
  );
}
