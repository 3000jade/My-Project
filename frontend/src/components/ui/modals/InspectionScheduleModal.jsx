import React, { useState, useEffect, useContext, useRef } from 'react';
import { Calendar as CalendarIcon, Clock, Check, MapPin, Search } from 'lucide-react';
import AuthContext from '../../../context/AuthContext';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import AgentScheduleCalendarPicker from '@/components/appointments/AgentScheduleCalendarPicker';
import { Input } from '@/components/ui/input';
import { PhoneNumberInput } from '@/components/ui/phone-input';
import { Textarea } from '@/components/ui/textarea';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Spinner } from '@/components/ui/spinner';
import { appointmentService } from '../../../services/appointmentService';
import { clientUserService } from '@/services/clientUserService';
import { isGoogleMapsConfigured, loadGoogleMapsApi } from '@/services/googleMapsLoader';
import { mapsService } from '@/services/mapsService';
import LocationPinMap from '@/pages/portals/broker/components/property-form/LocationPinMap';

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
  const [meetupQuery, setMeetupQuery] = useState('');
  const [meetupCoords, setMeetupCoords] = useState(null);
  const [placeSuggestions, setPlaceSuggestions] = useState([]);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [searchingPlace, setSearchingPlace] = useState(false);
  const [placeSearchError, setPlaceSearchError] = useState('');
  const suppressNextSuggestRef = useRef(false);
  const autocompleteTimerRef = useRef(null);
  const [attendeesCount, setAttendeesCount] = useState('1');
  const [targetMoveIn, setTargetMoveIn] = useState('Within 30 Days');
  const [financingMode, setFinancingMode] = useState('Bank Financing');
  const [employmentStatus, setEmploymentStatus] = useState('');
  const [incomeBracket, setIncomeBracket] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [autoFilledFromAccount, setAutoFilledFromAccount] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [hasSlotConflict, setHasSlotConflict] = useState(false);

  // Reset property-scoped state when opening or switching listings
  useEffect(() => {
    if (!isOpen) return;
    setSelectedDate(getDefaultViewingDate());
    suppressNextSuggestRef.current = true;
    const initialAddress =
      (typeof property?.location === 'string' && property.location) ||
      [property?.location?.address, property?.location?.city, property?.location?.stateOrProvince]
        .filter(Boolean)
        .join(', ') ||
      property?.address ||
      property?.development ||
      property?.subdivision_name ||
      property?.city ||
      property?.title ||
      '';
    setMeetupQuery(initialAddress);
    setMeetupCoords(null);
    setPlaceSuggestions([]);
    setSuggestionsOpen(false);
    setPlaceSearchError('');
    setSubmitError('');
    setIsSubmitted(false);
    setHasSlotConflict(false);
  }, [isOpen, property]);

  // Debounced Google Maps Places autocomplete suggestions as user types
  useEffect(() => {
    if (!isOpen || viewingMode !== 'Site Visit') return;
    if (suppressNextSuggestRef.current) {
      suppressNextSuggestRef.current = false;
      return;
    }

    const q = meetupQuery.trim();
    if (q.length < 2) {
      setPlaceSuggestions([]);
      setSuggestionsOpen(false);
      return;
    }

    let cancelled = false;
    clearTimeout(autocompleteTimerRef.current);
    autocompleteTimerRef.current = setTimeout(async () => {
      setSearchingPlace(true);
      try {
        if (isGoogleMapsConfigured()) {
          const google = await loadGoogleMapsApi();
          if (!cancelled && google?.maps?.places?.AutocompleteService) {
            const service = new google.maps.places.AutocompleteService();
            const predictions = await new Promise((resolve) => {
              service.getPlacePredictions(
                {
                  input: q,
                  componentRestrictions: { country: 'ph' },
                },
                (results, status) => {
                  if (status === google.maps.places.PlacesServiceStatus.OK && Array.isArray(results)) {
                    resolve(
                      results.slice(0, 5).map((p) => ({
                        placeId: p.place_id,
                        description: p.description,
                        mainText: p.structured_formatting?.main_text || p.description,
                        secondaryText: p.structured_formatting?.secondary_text || '',
                        source: 'google',
                      }))
                    );
                  } else {
                    resolve([]);
                  }
                }
              );
            });
            if (!cancelled && predictions.length > 0) {
              setPlaceSuggestions(predictions);
              setSuggestionsOpen(true);
              setSearchingPlace(false);
              return;
            }
          }
        }

        const fallbackList = await mapsService.autocomplete(q, 'ph');
        if (!cancelled) {
          const normalized = (Array.isArray(fallbackList) ? fallbackList : []).slice(0, 5).map((item, idx) => ({
            placeId: item.placeId || `fallback-${idx}`,
            description: item.description || item.mainText || '',
            mainText: item.mainText || item.description || '',
            secondaryText: item.secondaryText || '',
            latitude: item.latitude,
            longitude: item.longitude,
            source: 'fallback',
          }));
          setPlaceSuggestions(normalized);
          setSuggestionsOpen(normalized.length > 0);
        }
      } catch {
        if (!cancelled) {
          setPlaceSuggestions([]);
          setSuggestionsOpen(false);
        }
      } finally {
        if (!cancelled) setSearchingPlace(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(autocompleteTimerRef.current);
    };
  }, [isOpen, viewingMode, meetupQuery]);

  useEffect(() => {
    if (!isOpen || !user) return;
    let active = true;

    const accountName = user.fullName || user.full_name || user.name || '';
    const accountEmail = user.email || '';
    const accountPhone = user.phone || user.phone_number || user.mobile || '';
    if (accountName) setFullName((prev) => prev || accountName);
    if (accountEmail) setEmail((prev) => prev || accountEmail);
    if (accountPhone) setPhone((prev) => prev || accountPhone);
    if (accountName || accountEmail || accountPhone) {
      setAutoFilledFromAccount(true);
    }

    if (user.role === 'client' && clientUserService?.getClientProfile) {
      clientUserService
        .getClientProfile()
        .then((profile) => {
          if (!active || !profile) return;
          const pName = profile.full_name || profile.fullName || profile.name || '';
          const pEmail = profile.email || '';
          const pPhone = profile.phone || profile.mobile || profile.phone_number || '';
          if (pName) setFullName((prev) => prev || pName);
          if (pEmail) setEmail((prev) => prev || pEmail);
          if (pPhone) setPhone((prev) => prev || pPhone);
          if (pName || pEmail || pPhone) setAutoFilledFromAccount(true);
        })
        .catch(() => {
          // Keep AuthContext prefill if profile endpoint is unavailable
        });
    }

    return () => {
      active = false;
    };
  }, [isOpen, user]);

  if (!property) return null;

  const assignedAgentId =
    property.list_agent_key || property.listAgentKey || property.agent_id || property.agent?.id || undefined;
  const assignedAgentName =
    property.agent?.name || property.agentName || property.agent_name || 'Listing Specialist';
  const listingRefCode = property.listing_id || property.listingId || property.ref_code || property.id || '';
  const propertySubLabel =
    property.development || property.subdivision_name || property.subdivisionName || property.city || '';
  const resolvedPropertyAddress =
    (typeof property.location === 'string' && property.location) ||
    [property.location?.address, property.location?.city, property.location?.stateOrProvince]
      .filter(Boolean)
      .join(', ') ||
    property.address ||
    propertySubLabel ||
    property.title ||
    'Property Site';
  const propLat = Number(property.latitude ?? property.location?.coordinates?.lat ?? property.coordinates?.lat);
  const propLng = Number(property.longitude ?? property.location?.coordinates?.lng ?? property.coordinates?.lng);
  const defaultCoords =
    Number.isFinite(propLat) && Number.isFinite(propLng) && propLat !== 0 && propLng !== 0
      ? [propLat, propLng]
      : [14.5995, 120.9842];
  const activePinCoords =
    Array.isArray(meetupCoords) && Number.isFinite(meetupCoords[0]) && Number.isFinite(meetupCoords[1])
      ? meetupCoords
      : defaultCoords;

  const reverseGeocodeCustomPin = async (lat, lng) => {
    try {
      if (isGoogleMapsConfigured()) {
        const google = await loadGoogleMapsApi();
        if (google?.maps?.Geocoder) {
          const geocoder = new google.maps.Geocoder();
          const res = await geocoder.geocode({ location: { lat, lng } });
          const formatted = res?.results?.[0]?.formatted_address;
          if (formatted) {
            suppressNextSuggestRef.current = true;
            setMeetupQuery(formatted);
            setPlaceSearchError('');
            return;
          }
        }
      }
      const fallback = await mapsService.reverse(lat, lng);
      if (fallback?.formattedAddress) {
        suppressNextSuggestRef.current = true;
        setMeetupQuery(fallback.formattedAddress);
        setPlaceSearchError('');
      }
    } catch {
      // Keep coordinates even if reverse lookup fails
    }
  };

  const handlePinPositionChange = (nextPos) => {
    const lat = Array.isArray(nextPos) ? Number(nextPos[0]) : Number(nextPos?.lat);
    const lng = Array.isArray(nextPos) ? Number(nextPos[1]) : Number(nextPos?.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    setMeetupCoords([lat, lng]);
    setPlaceSuggestions([]);
    setSuggestionsOpen(false);
    setPlaceSearchError('');
    void reverseGeocodeCustomPin(lat, lng);
  };

  const handleSelectSuggestion = async (suggestion) => {
    suppressNextSuggestRef.current = true;
    setMeetupQuery(suggestion.description || suggestion.mainText || '');
    setPlaceSuggestions([]);
    setSuggestionsOpen(false);
    setPlaceSearchError('');

    if (Number.isFinite(Number(suggestion.latitude)) && Number.isFinite(Number(suggestion.longitude))) {
      setMeetupCoords([Number(suggestion.latitude), Number(suggestion.longitude)]);
      return;
    }

    setSearchingPlace(true);
    try {
      if (isGoogleMapsConfigured()) {
        const google = await loadGoogleMapsApi();
        if (google?.maps?.Geocoder) {
          const geocoder = new google.maps.Geocoder();
          const res = await geocoder.geocode(
            suggestion.placeId && suggestion.source === 'google'
              ? { placeId: suggestion.placeId }
              : { address: suggestion.description, componentRestrictions: { country: 'PH' } }
          );
          const first = res?.results?.[0];
          const loc = first?.geometry?.location;
          if (loc) {
            setMeetupCoords([loc.lat(), loc.lng()]);
            if (first.formatted_address) {
              suppressNextSuggestRef.current = true;
              setMeetupQuery(first.formatted_address);
            }
            return;
          }
        }
      }
      const fallback = await mapsService.geocode(suggestion.description, 'ph');
      if (fallback && Number.isFinite(Number(fallback.latitude)) && Number.isFinite(Number(fallback.longitude))) {
        setMeetupCoords([Number(fallback.latitude), Number(fallback.longitude)]);
      }
    } catch {
      setPlaceSearchError('Could not load coordinates for that place. You can drag the pin directly on the map.');
    } finally {
      setSearchingPlace(false);
    }
  };

  const handleSearchCustomPlace = async () => {
    const query = meetupQuery.trim();
    if (!query || searchingPlace) return;
    setSearchingPlace(true);
    setPlaceSearchError('');
    setSuggestionsOpen(false);
    try {
      if (isGoogleMapsConfigured()) {
        const google = await loadGoogleMapsApi();
        if (google?.maps?.Geocoder) {
          const geocoder = new google.maps.Geocoder();
          const res = await geocoder.geocode({
            address: query,
            componentRestrictions: { country: 'PH' },
          });
          const first = res?.results?.[0];
          const loc = first?.geometry?.location;
          if (loc) {
            setMeetupCoords([loc.lat(), loc.lng()]);
            if (first.formatted_address) {
              suppressNextSuggestRef.current = true;
              setMeetupQuery(first.formatted_address);
            }
            return;
          }
        }
      }
      const fallback = await mapsService.geocode(query, 'ph');
      if (fallback && Number.isFinite(Number(fallback.latitude)) && Number.isFinite(Number(fallback.longitude))) {
        setMeetupCoords([Number(fallback.latitude), Number(fallback.longitude)]);
        if (fallback.formattedAddress) {
          suppressNextSuggestRef.current = true;
          setMeetupQuery(fallback.formattedAddress);
        }
        return;
      }
      setPlaceSearchError('Could not find that place. Try a more specific landmark or drag the pin on the map.');
    } catch {
      setPlaceSearchError('Could not search Google Maps right now. You can still drag the pin on the map.');
    } finally {
      setSearchingPlace(false);
    }
  };
  const resolvedMeetupLocation =
    viewingMode === 'Online Consultation'
      ? 'Online Video Call'
      : meetupQuery.trim()
        ? meetupQuery.trim()
        : resolvedPropertyAddress;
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
    const cleanName = fullName.trim();
    const cleanPhone = String(phone || '').trim();
    if (!cleanName) {
      setSubmitError('Please enter your full name.');
      return;
    }
    if (!cleanPhone || cleanPhone.replace(/\D/g, '').length < 7) {
      setSubmitError('Please enter a valid mobile number.');
      return;
    }
    setIsSubmitting(true);
    setSubmitError('');

    try {
      const qualificationDetails = {
        financing_mode: financingMode,
        purchase_timeline: targetMoveIn,
        attendees_count: Number(attendeesCount) || 1,
        meetup_mode: viewingMode === 'Online Consultation' ? 'virtual' : meetupCoords ? 'custom' : 'property',
        ...(viewingMode !== 'Online Consultation'
          ? { meetup_coords: { lat: activePinCoords[0], lng: activePinCoords[1] } }
          : {}),
        ...(needsFinancingCheck && employmentStatus ? { employment_status: employmentStatus } : {}),
        ...(needsFinancingCheck && incomeBracket ? { income_bracket: incomeBracket } : {}),
      };

      const qualSummary = [
        `Mode: ${viewingMode}`,
        `Attendees: ${qualificationDetails.attendees_count}`,
        `Move-in: ${targetMoveIn}`,
        `Financing: ${financingMode}`,
        qualificationDetails.employment_status ? `Employment: ${qualificationDetails.employment_status}` : null,
        qualificationDetails.income_bracket ? `Income: ${qualificationDetails.income_bracket}` : null,
      ]
        .filter(Boolean)
        .join(' · ');

      const created = await appointmentService.createAppointment({
        client_id: user?.id || null,
        client_name: cleanName,
        client_email: email.trim(),
        client_phone: cleanPhone,
        property_id: property?.id ? String(property.id) : null,
        property_title: property?.title || 'General Appointment',
        property_address: resolvedPropertyAddress,
        location: resolvedMeetupLocation,
        agent_id: assignedAgentId,
        agent_name: assignedAgentName,
        appointment_date: selectedDate,
        appointment_time: selectedTimeSlot,
        appointment_type: viewingMode,
        notes: notes.trim() ? `${notes.trim()}\n[${qualSummary}]` : `[${qualSummary}]`,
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
        full_name: cleanName,
        phone: cleanPhone,
        email: email.trim(),
        notes: notes.trim(),
        qualification_details: qualificationDetails,
        timestamp: new Date().toISOString(),
      };

      setIsSubmitted(true);
      if (onScheduleSuccess) {
        onScheduleSuccess(payload);
      }
    } catch (err) {
      setSubmitError(
        err?.response?.data?.error ||
          err?.data?.error ||
          err?.message ||
          'Unable to schedule viewing right now. Please try again.'
      );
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
      <DialogContent
        data-lenis-prevent="true"
        className="w-11/12 max-w-3xl max-h-[90svh] overflow-y-auto overscroll-contain custom-scrollbar p-0 gap-0 bg-surface border border-outline rounded-xl"
      >
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-outline">
          <div className="flex items-start justify-between gap-3 pr-8 flex-wrap">
            <div className="min-w-0">
              <DialogTitle className="text-lg font-bold tracking-tight text-on-surface truncate">
                {isSubmitted ? 'Viewing Requested' : property.title}
              </DialogTitle>
              <DialogDescription className="text-xs text-on-surface-variant mt-0.5">
                {isSubmitted
                  ? `Your request has been sent to ${assignedAgentName}.`
                  : `${propertySubLabel ? `${propertySubLabel} · ` : ''}Advisor: ${assignedAgentName}`}
              </DialogDescription>
            </div>
            <Badge
              variant="outline"
              className="text-xs font-medium bg-primary/10 text-primary border-primary/25 normal-case tracking-normal shrink-0"
            >
              Schedule Viewing
            </Badge>
          </div>
        </DialogHeader>

        {isSubmitted ? (
          <div className="px-6 py-6 flex flex-col gap-5">
            <div className="rounded-xl border border-outline bg-background p-4 flex flex-col gap-2.5 text-sm text-on-surface">
              <div className="flex items-center gap-2 font-semibold text-primary">
                <Check className="size-4" aria-hidden="true" />
                <span>Request Sent</span>
              </div>
              <div className="flex justify-between gap-2 text-xs">
                <span className="text-on-surface-variant">Date &amp; Time</span>
                <span className="font-semibold tabular-nums">{selectedDate} · {selectedTimeSlot}</span>
              </div>
              <div className="flex justify-between gap-2 text-xs">
                <span className="text-on-surface-variant">Meet-Up Location</span>
                <span className="font-semibold text-right">{resolvedMeetupLocation}</span>
              </div>
              <div className="flex justify-between gap-2 text-xs">
                <span className="text-on-surface-variant">Contact</span>
                <span className="font-semibold tabular-nums">{fullName} ({phone})</span>
              </div>
            </div>

            <Button
              type="button"
              onClick={handleResetAndClose}
              className="w-full min-h-11 bg-primary hover:bg-primary-hover text-white"
            >
              Done
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col">
            <div className="px-6 py-5 flex flex-col gap-6">
              {submitError && (
                <Alert variant="destructive">
                  <AlertDescription>{submitError}</AlertDescription>
                </Alert>
              )}

              <FieldGroup className="flex flex-col gap-6">
                {/* Section 1: Date & Time */}
                <section className="flex flex-col gap-3">
                  <h3 className="text-sm font-semibold text-on-surface tracking-tight">
                    Date &amp; Time
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 rounded-xl border border-outline bg-background p-4">
                    <div className="flex justify-center md:justify-start">
                      <AgentScheduleCalendarPicker
                        agentId={assignedAgentId || ''}
                        agentName={assignedAgentName}
                        selectedDate={selectedDate}
                        onSelectDate={(ymd) => {
                          if (ymd) {
                            setSelectedDate(ymd);
                            setSubmitError('');
                          }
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
                          setSubmitError('');
                        }}
                        onConflictChange={setHasSlotConflict}
                      />
                    </div>

                    <div className="flex flex-col justify-between gap-4">
                      <div className="flex flex-col gap-3">
                        <div className="flex items-center gap-2 text-xs font-semibold text-on-surface">
                          <Clock className="size-3.5 text-primary" aria-hidden="true" />
                          <span>Preferred Time</span>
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
                                className="min-h-11 font-semibold"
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
                </section>

                {/* Section 2: Viewing & Meet-Up */}
                <section className="flex flex-col gap-4 border-t border-outline pt-5">
                  <h3 className="text-sm font-semibold text-on-surface tracking-tight">
                    Viewing &amp; Meet-Up
                  </h3>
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

                  {viewingMode === 'Site Visit' && (
                    <div className="flex flex-col gap-3 rounded-xl border border-outline bg-background p-4">
                      <Field>
                        <FieldLabel htmlFor="meetup-place-search">Meet-Up Location</FieldLabel>
                        <div className="relative">
                          <div className="flex items-center gap-2">
                            <Input
                              id="meetup-place-search"
                              type="text"
                              autoComplete="off"
                              placeholder="Search a place, landmark, or address on Google Maps..."
                              value={meetupQuery}
                              onChange={(e) => {
                                setMeetupQuery(e.target.value);
                                setPlaceSearchError('');
                              }}
                              onFocus={() => {
                                if (placeSuggestions.length > 0) setSuggestionsOpen(true);
                              }}
                              onBlur={() => {
                                setTimeout(() => setSuggestionsOpen(false), 180);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  if (suggestionsOpen && placeSuggestions.length > 0) {
                                    void handleSelectSuggestion(placeSuggestions[0]);
                                  } else {
                                    void handleSearchCustomPlace();
                                  }
                                } else if (e.key === 'Escape') {
                                  setSuggestionsOpen(false);
                                }
                              }}
                            />
                            <Button
                              type="button"
                              variant="outline"
                              disabled={searchingPlace || !meetupQuery.trim()}
                              onClick={handleSearchCustomPlace}
                              className="min-h-11 shrink-0 gap-1.5"
                            >
                              {searchingPlace ? (
                                <Spinner size="sm" className="motion-safe:animate-spin" />
                              ) : (
                                <Search className="size-4" aria-hidden="true" />
                              )}
                              <span>Find</span>
                            </Button>
                          </div>

                          {suggestionsOpen && placeSuggestions.length > 0 && (
                            <ul
                              role="listbox"
                              aria-label="Google Maps location suggestions"
                              className="absolute left-0 right-0 top-full mt-1 z-30 rounded-lg border border-outline bg-surface shadow-md divide-y divide-outline overflow-hidden"
                            >
                              {placeSuggestions.map((item) => (
                                <li key={item.placeId} role="option">
                                  <button
                                    type="button"
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => handleSelectSuggestion(item)}
                                    className="w-full text-left px-3 py-2.5 min-h-11 flex items-start gap-2.5 hover:bg-background transition-colors"
                                  >
                                    <MapPin className="size-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                                    <span className="min-w-0 flex flex-col">
                                      <span className="text-sm font-medium text-on-surface truncate">
                                        {item.mainText}
                                      </span>
                                      {item.secondaryText && (
                                        <span className="text-xs text-on-surface-variant truncate">
                                          {item.secondaryText}
                                        </span>
                                      )}
                                    </span>
                                  </button>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                        {placeSearchError && (
                          <p className="text-xs text-red-600 mt-1">{placeSearchError}</p>
                        )}
                      </Field>

                      <div className="isolate z-0 rounded-lg overflow-hidden border border-outline">
                        <LocationPinMap
                          position={activePinCoords}
                          zoom={17}
                          title={resolvedMeetupLocation}
                          interactive
                          onChange={handlePinPositionChange}
                          className="h-48 w-full"
                        />
                      </div>
                      <p className="text-xs text-on-surface-variant">
                        Pinned location: <span className="font-medium text-on-surface">{resolvedMeetupLocation}</span> — search above or drag the pin to adjust.
                      </p>
                    </div>
                  )}
                </section>

                {/* Section 3: Your Details & Preferences */}
                <section className="flex flex-col gap-4 border-t border-outline pt-5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h3 className="text-sm font-semibold text-on-surface tracking-tight">
                      Your Details &amp; Preferences
                    </h3>
                    {autoFilledFromAccount && (
                      <Badge
                        variant="outline"
                        className="text-xs font-medium bg-primary/10 text-primary border-primary/25 normal-case tracking-normal"
                      >
                        Auto-filled from your account
                      </Badge>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                    <Field>
                      <FieldLabel htmlFor="schedule-movein">Target Move-In</FieldLabel>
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
                    {needsFinancingCheck && (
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
                    )}
                    {needsFinancingCheck && (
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
                    )}
                  </div>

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
                </section>
              </FieldGroup>
            </div>

            <DialogFooter className="px-6 py-4 border-t border-outline bg-background/50 flex items-center justify-end gap-2">
              <Button type="button" variant="outline" onClick={handleResetAndClose} className="min-h-11">
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting || hasSlotConflict}
                className="min-h-11 gap-2 bg-primary hover:bg-primary-hover text-white"
              >
                {isSubmitting ? (
                  <Spinner size="sm" className="text-white motion-safe:animate-spin" />
                ) : (
                  <CalendarIcon data-icon="inline-start" />
                )}
                {isSubmitting ? 'Scheduling...' : 'Confirm Viewing'}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
