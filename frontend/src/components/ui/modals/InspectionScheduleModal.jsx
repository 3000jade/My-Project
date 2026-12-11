import React, { useState, useEffect, useContext } from 'react';
import { Calendar as CalendarIcon, Clock, Check } from 'lucide-react';
import AuthContext from '../../../context/AuthContext';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import AgentScheduleCalendarPicker from '@/components/appointments/AgentScheduleCalendarPicker';
import { Input } from '@/components/ui/input';
import { PhoneNumberInput } from '@/components/ui/phone-input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Spinner } from '@/components/ui/spinner';
import { appointmentService } from '../../../services/appointmentService';

function formatLocalYmd(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseLocalYmd(ymd) {
  if (!ymd) return undefined;
  const [y, m, d] = String(ymd).split('-').map(Number);
  if (!y || !m || !d) return undefined;
  return new Date(y, m - 1, d);
}

function getDefaultViewingDate() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return formatLocalYmd(d);
}

const HOURS_12 = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];
const MINUTES_STEP = ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];

const MOVE_IN_WINDOWS = [
  'Immediate',
  'Within 30 Days',
  'Within 60 Days',
  'Flexible',
  'Undecided',
];

export default function InspectionScheduleModal({
  isOpen,
  onClose,
  property,
  onScheduleSuccess,
}) {
  const authContext = useContext(AuthContext);
  const user = authContext?.user || null;

  const [selectedDate, setSelectedDate] = useState(getDefaultViewingDate);
  const [selectedHour, setSelectedHour] = useState('10');
  const [selectedMinute, setSelectedMinute] = useState('00');
  const [selectedPeriod, setSelectedPeriod] = useState('AM');
  const selectedTimeSlot = `${selectedHour}:${selectedMinute} ${selectedPeriod}`;
  const [viewingMode, setViewingMode] = useState('Site Visit');
  const [attendeesCount, setAttendeesCount] = useState('1');
  const [targetMoveIn, setTargetMoveIn] = useState('Within 30 Days');
  const [financingMode, setFinancingMode] = useState('Bank Financing');
  const [employmentStatus, setEmploymentStatus] = useState('');
  const [incomeBracket, setIncomeBracket] = useState('');
  const [pagibig24Months, setPagibig24Months] = useState(false);
  const [tenureMet, setTenureMet] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [hasSlotConflict, setHasSlotConflict] = useState(false);

  useEffect(() => {
    if (!isOpen || !user) return;
    const accountName = user.fullName || user.full_name || user.name || '';
    const accountEmail = user.email || '';
    const accountPhone = user.phone || user.phone_number || '';
    setFullName((prev) => prev || accountName);
    setEmail((prev) => prev || accountEmail);
    setPhone((prev) => prev || accountPhone);
  }, [isOpen, user]);

  if (!property) return null;

  const assignedAgentId =
    property.list_agent_key || property.listAgentKey || property.agent_id || property.agent?.id || undefined;
  const assignedAgentName =
    property.agent?.name || property.agentName || property.agent_name || 'Listing Specialist';
  const listingRefCode = property.listing_id || property.listingId || property.ref_code || property.id || '';
  const propertySubLabel =
    property.development || property.subdivision_name || property.subdivisionName || property.city || '';
  const selectedDateObj = parseLocalYmd(selectedDate);

  const needsFinancingCheck = ['Bank Financing', 'Pag-IBIG Housing Loan', 'In-House Financing'].includes(
    financingMode
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (hasSlotConflict) {
      setSubmitError(
        'This time overlaps an existing booking for this agent. Please choose an open time slot.'
      );
      return;
    }
    setIsSubmitting(true);
    setSubmitError('');

    try {
      const qualificationDetails = {
        financing_mode: financingMode,
        purchase_timeline: targetMoveIn,
        attendees_count: Number(attendeesCount) || 1,
        ...(needsFinancingCheck && employmentStatus ? { employment_status: employmentStatus } : {}),
        ...(needsFinancingCheck && incomeBracket ? { income_bracket: incomeBracket } : {}),
        ...(financingMode === 'Pag-IBIG Housing Loan' ? { pagibig_24_months: pagibig24Months } : {}),
        ...(financingMode === 'Bank Financing' ? { tenure_met: tenureMet } : {}),
      };

      const qualSummary = [
        `Mode: ${viewingMode}`,
        `Attendees: ${qualificationDetails.attendees_count}`,
        `Move-in: ${targetMoveIn}`,
        `Financing: ${financingMode}`,
        qualificationDetails.employment_status ? `Employment: ${qualificationDetails.employment_status}` : null,
        qualificationDetails.income_bracket ? `Income: ${qualificationDetails.income_bracket}` : null,
        financingMode === 'Pag-IBIG Housing Loan'
          ? `Pag-IBIG 24+ mos: ${pagibig24Months ? 'Yes' : 'Not yet'}`
          : null,
        financingMode === 'Bank Financing' ? `Tenure met: ${tenureMet ? 'Yes' : 'No'}` : null,
      ]
        .filter(Boolean)
        .join(' · ');

      const created = await appointmentService.createAppointment({
        client_id: user?.id || null,
        client_name: fullName,
        client_email: email,
        client_phone: phone,
        property_id: property?.id ? String(property.id) : null,
        property_title: property?.title || 'General Appointment',
        agent_id: assignedAgentId,
        agent_name: assignedAgentName,
        appointment_date: selectedDate,
        appointment_time: selectedTimeSlot,
        appointment_type: viewingMode,
        notes: notes ? `${notes}\n[${qualSummary}]` : `[${qualSummary}]`,
        qualification_details: qualificationDetails,
      });

      const payload = {
        event: 'DISPATCH_INSPECTION_ROUTING',
        appointment: created,
        listing_id: property.id,
        reference_code: listingRefCode,
        property_title: property.title,
        assigned_agent: assignedAgentName,
        agent_name: assignedAgentName,
        scheduled_date: selectedDate,
        time_slot: selectedTimeSlot,
        target_move_in: targetMoveIn,
        full_name: fullName,
        phone,
        email,
        notes,
        qualification_details: qualificationDetails,
        timestamp: new Date().toISOString(),
      };

      setIsSubmitted(true);
      if (onScheduleSuccess) {
        onScheduleSuccess(payload);
      }
    } catch (err) {
      setSubmitError(err?.data?.error || err?.message || 'Unable to schedule viewing right now. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetAndClose = () => {
    setIsSubmitted(false);
    setSubmitError('');
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleResetAndClose()}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto p-6 bg-surface border border-outline rounded-xl">
        <DialogHeader className="pb-4 border-b border-outline">
          <div className="flex items-center gap-2">
            <Badge variant="outline">Schedule Viewing</Badge>
            {listingRefCode && (
              <span className="text-xs text-on-surface-variant truncate">{listingRefCode}</span>
            )}
          </div>
          <DialogTitle className="text-xl font-semibold tracking-tight text-on-surface">
            {isSubmitted ? 'Viewing Requested' : property.title}
          </DialogTitle>
          <DialogDescription className="text-xs text-on-surface-variant">
            {isSubmitted
              ? `Your request has been sent to ${assignedAgentName}.`
              : `${propertySubLabel ? `${propertySubLabel} · ` : ''}Agent: ${assignedAgentName}`}
          </DialogDescription>
        </DialogHeader>

        {isSubmitted ? (
          <div className="flex flex-col gap-4 pt-2">
            <div className="rounded-lg border border-outline bg-surface-variant p-4 flex flex-col gap-2 text-xs text-on-surface">
              <div className="flex items-center gap-2 font-semibold text-primary">
                <Check className="size-4" />
                <span>Request Confirmed</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-on-surface-variant">Date & Time</span>
                <span className="font-medium">{selectedDate} · {selectedTimeSlot}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-on-surface-variant">Mode</span>
                <span className="font-medium">{viewingMode}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-on-surface-variant">Contact</span>
                <span className="font-medium">{fullName} ({phone})</span>
              </div>
            </div>

            <Button
              type="button"
              onClick={handleResetAndClose}
              className="w-full h-11 bg-primary hover:bg-primary-hover text-white"
            >
              Done
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4 pt-2">
            {submitError && (
              <Alert variant="destructive">
                <AlertDescription>{submitError}</AlertDescription>
              </Alert>
            )}

            <FieldGroup>
              <Field>
                <FieldLabel>Preferred Date & Time *</FieldLabel>
                <div className="grid grid-cols-1 md:grid-cols-[auto_1fr] gap-4 rounded-xl border border-outline bg-surface-variant/40 p-4">
                  <AgentScheduleCalendarPicker
                    agentId={assignedAgentId || ''}
                    agentName={assignedAgentName}
                    selectedDate={selectedDate}
                    onSelectDate={(ymd) => {
                      if (ymd) setSelectedDate(ymd);
                    }}
                    selectedTime={selectedTimeSlot}
                    onSelectTime={(start24h) => {
                      const [hStr, mStr] = String(start24h || '').split(':');
                      const h24 = Number(hStr);
                      if (!Number.isFinite(h24)) return;
                      const period = h24 >= 12 ? 'PM' : 'AM';
                      const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
                      setSelectedHour(String(h12).padStart(2, '0'));
                      setSelectedMinute(String(Number(mStr) || 0).padStart(2, '0'));
                      setSelectedPeriod(period);
                    }}
                    onConflictChange={setHasSlotConflict}
                  />

                  <div className="flex flex-col justify-between gap-4">
                    <div className="flex flex-col gap-3">
                      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                        <Clock className="size-3.5 text-primary" aria-hidden="true" />
                        <span>Preferred Time (AM / PM)</span>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <Field>
                          <FieldLabel htmlFor="schedule-hour">Hour</FieldLabel>
                          <NativeSelect
                            id="schedule-hour"
                            aria-label="Preferred Hour"
                            value={selectedHour}
                            onChange={(e) => setSelectedHour(e.target.value)}
                            className="w-full"
                          >
                            {HOURS_12.map((h) => (
                              <NativeSelectOption key={h} value={h}>
                                {h}
                              </NativeSelectOption>
                            ))}
                          </NativeSelect>
                        </Field>
                        <Field>
                          <FieldLabel htmlFor="schedule-minute">Minute</FieldLabel>
                          <NativeSelect
                            id="schedule-minute"
                            aria-label="Preferred Minute"
                            value={selectedMinute}
                            onChange={(e) => setSelectedMinute(e.target.value)}
                            className="w-full"
                          >
                            {MINUTES_STEP.map((m) => (
                              <NativeSelectOption key={m} value={m}>
                                {m}
                              </NativeSelectOption>
                            ))}
                          </NativeSelect>
                        </Field>
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <span className="text-xs font-medium text-on-surface-variant">Period</span>
                        <div className="grid grid-cols-2 gap-2" role="group" aria-label="AM or PM">
                          {['AM', 'PM'].map((period) => (
                            <Button
                              key={period}
                              type="button"
                              variant={selectedPeriod === period ? 'default' : 'outline'}
                              aria-pressed={selectedPeriod === period}
                              onClick={() => setSelectedPeriod(period)}
                              className="h-10 font-semibold"
                            >
                              {period}
                            </Button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="rounded-lg border border-outline bg-surface p-3 flex items-center gap-2.5 text-xs">
                      <CalendarIcon className="size-4 text-primary shrink-0" aria-hidden="true" />
                      <div className="min-w-0">
                        <span className="text-on-surface-variant block">Selected Schedule</span>
                        <span className="font-semibold text-on-surface tabular-nums" data-testid="selected-schedule-summary">
                          {selectedDateObj
                            ? selectedDateObj.toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                              })
                            : selectedDate}{' '}
                          · {selectedTimeSlot}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </Field>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field>
                  <FieldLabel htmlFor="viewing-mode">Viewing Mode</FieldLabel>
                  <NativeSelect
                    id="viewing-mode"
                    value={viewingMode}
                    onChange={(e) => setViewingMode(e.target.value)}
                    className="w-full"
                  >
                    <NativeSelectOption value="Site Visit">In-Person Site Viewing</NativeSelectOption>
                    <NativeSelectOption value="Online Consultation">Virtual Tour</NativeSelectOption>
                  </NativeSelect>
                </Field>
                <Field>
                  <FieldLabel htmlFor="attendees-count">Attendees</FieldLabel>
                  <Input
                    id="attendees-count"
                    type="number"
                    min={1}
                    max={20}
                    value={attendeesCount}
                    onChange={(e) => setAttendeesCount(e.target.value)}
                  />
                </Field>
              </div>

              <Field>
                <FieldLabel htmlFor="full-name">Full Name *</FieldLabel>
                <Input
                  id="full-name"
                  type="text"
                  required
                  placeholder="e.g. Maria Santos"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </Field>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field>
                  <FieldLabel htmlFor="phone-number">Mobile Number *</FieldLabel>
                  <PhoneNumberInput
                    id="phone-number"
                    required
                    value={phone}
                    onChange={setPhone}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="email-address">Email (Optional)</FieldLabel>
                  <Input
                    id="email-address"
                    type="email"
                    placeholder="maria@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </Field>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field>
                  <FieldLabel htmlFor="schedule-financing">Financing</FieldLabel>
                  <NativeSelect
                    id="schedule-financing"
                    value={financingMode}
                    onChange={(e) => setFinancingMode(e.target.value)}
                    className="w-full"
                  >
                    <NativeSelectOption value="Spot Cash">Spot Cash</NativeSelectOption>
                    <NativeSelectOption value="Bank Financing">Bank Financing</NativeSelectOption>
                    <NativeSelectOption value="Pag-IBIG Housing Loan">Pag-IBIG</NativeSelectOption>
                    <NativeSelectOption value="In-House Financing">In-House</NativeSelectOption>
                    <NativeSelectOption value="Undecided">Undecided</NativeSelectOption>
                  </NativeSelect>
                </Field>
                <Field>
                  <FieldLabel htmlFor="schedule-movein">Move-In</FieldLabel>
                  <NativeSelect
                    id="schedule-movein"
                    value={targetMoveIn}
                    onChange={(e) => setTargetMoveIn(e.target.value)}
                    className="w-full"
                  >
                    {MOVE_IN_WINDOWS.map((w) => (
                      <NativeSelectOption key={w} value={w}>
                        {w}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </Field>
              </div>

              {needsFinancingCheck && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field>
                    <FieldLabel htmlFor="schedule-employment">Employment</FieldLabel>
                    <NativeSelect
                      id="schedule-employment"
                      value={employmentStatus}
                      onChange={(e) => setEmploymentStatus(e.target.value)}
                      className="w-full"
                    >
                      <NativeSelectOption value="">Optional</NativeSelectOption>
                      <NativeSelectOption value="Locally Employed">Locally Employed</NativeSelectOption>
                      <NativeSelectOption value="Self-Employed">Self-Employed</NativeSelectOption>
                      <NativeSelectOption value="OFW">OFW</NativeSelectOption>
                    </NativeSelect>
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="schedule-income">Monthly Income</FieldLabel>
                    <NativeSelect
                      id="schedule-income"
                      value={incomeBracket}
                      onChange={(e) => setIncomeBracket(e.target.value)}
                      className="w-full"
                    >
                      <NativeSelectOption value="">Optional</NativeSelectOption>
                      <NativeSelectOption value="Below ₱40k">Below ₱40k</NativeSelectOption>
                      <NativeSelectOption value="₱40k–₱80k">₱40k–₱80k</NativeSelectOption>
                      <NativeSelectOption value="₱80k–₱150k">₱80k–₱150k</NativeSelectOption>
                      <NativeSelectOption value="₱150k+">₱150k+</NativeSelectOption>
                    </NativeSelect>
                  </Field>
                </div>
              )}

              {financingMode === 'Pag-IBIG Housing Loan' && (
                <label className="flex items-center gap-2 text-xs text-on-surface cursor-pointer">
                  <Checkbox
                    checked={pagibig24Months}
                    onCheckedChange={(checked) => setPagibig24Months(Boolean(checked))}
                  />
                  <span>Active Pag-IBIG member with 24+ monthly contributions</span>
                </label>
              )}

              {financingMode === 'Bank Financing' && (
                <label className="flex items-center gap-2 text-xs text-on-surface cursor-pointer">
                  <Checkbox
                    checked={tenureMet}
                    onCheckedChange={(checked) => setTenureMet(Boolean(checked))}
                  />
                  <span>Employed 1+ year or business operating 2+ years</span>
                </label>
              )}

              <Field>
                <FieldLabel htmlFor="notes">Notes (Optional)</FieldLabel>
                <Textarea
                  id="notes"
                  rows={2}
                  placeholder="Questions or gate pass details..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </Field>
            </FieldGroup>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={handleResetAndClose}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting || hasSlotConflict}
                className="bg-primary hover:bg-primary-hover text-white"
              >
                {isSubmitting ? (
                  <Spinner size="sm" className="text-white motion-safe:animate-spin" />
                ) : (
                  <CalendarIcon data-icon="inline-start" />
                )}
                {isSubmitting ? 'Scheduling...' : 'Confirm Viewing'}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
