import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Eye,
  FileText,
  LayoutGrid,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  RotateCcw,
  Search,
  Table2,
  User,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import DataTable from '@/components/dashboard/DataTable';
import PageHeader from '@/components/dashboard/PageHeader';
import InquirySummaryModal from '@/components/appointments/InquirySummaryModal';
import { TableSkeleton } from '@/components/dashboard/skeletons';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Spinner } from '@/components/ui/spinner';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { Toaster } from '@/components/ui';
import {
  CLIENT_RECORDS_UPDATED_EVENT,
  listSubmittedClientRecords,
  reviewSubmittedClientRecord,
} from '@/components/inquiries/inquiryAutoFillHelper';
import { useAuth } from '@/context/AuthContext';
import { appointmentService } from '@/services/appointmentService';
import { inquiryService } from '@/services/inquiryService';

function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CL';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function normalizeClientKey({ email, clientId, fallbackKey }) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (cleanEmail && cleanEmail !== 'confidential@client.ph') {
    return `email:${cleanEmail}`;
  }
  if (clientId) {
    return `client:${String(clientId)}`;
  }
  return fallbackKey;
}

function toTimestamp(value) {
  if (!value) return 0;
  const ms = new Date(value).getTime();
  return Number.isFinite(ms) ? ms : 0;
}

function formatAppointmentStatus(status = '') {
  const upper = String(status).toUpperCase();
  if (upper === 'CONFIRMED') return { label: 'Confirmed', variant: 'success' };
  if (upper === 'COMPLETED') return { label: 'Completed', variant: 'secondary' };
  if (upper === 'CANCELLED' || upper === 'REJECTED' || upper === 'NO_SHOW') {
    return { label: upper.replace('_', ' '), variant: 'destructive' };
  }
  return { label: 'Requested', variant: 'outline' };
}

const REVIEW_BADGE_MAP = {
  approved: { label: 'Broker Approved', variant: 'success' },
  needs_revision: { label: 'Needs Revision', variant: 'destructive' },
  pending_review: { label: 'Pending Review', variant: 'secondary' },
  not_submitted: { label: 'Draft Lead', variant: 'outline' },
};

const REVIEW_PRIORITY = {
  pending_review: 4,
  needs_revision: 3,
  approved: 2,
  not_submitted: 1,
};

export default function PortalClientsPage({ role = 'agent' }) {
  const isBroker = role === 'broker';
  let user = null;
  try {
    user = useAuth()?.user || null;
  } catch {
    user = null;
  }
  const effectiveAgentId = user?.id || 'agent-1';

  const [inquiries, setInquiries] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [submittedRecords, setSubmittedRecords] = useState(() => listSubmittedClientRecords());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [formTypeFilter, setFormTypeFilter] = useState('ALL');
  const [reviewFilter, setReviewFilter] = useState('ALL');
  const [viewMode, setViewMode] = useState('grid');
  const [selectedId, setSelectedId] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailTab, setDetailTab] = useState('inquiry');
  const [brokerNote, setBrokerNote] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [inqResult, aptResult] = await Promise.allSettled([
        inquiryService.getInquiries(isBroker ? {} : { agentId: effectiveAgentId }),
        typeof appointmentService?.getAppointments === 'function'
          ? appointmentService.getAppointments(isBroker ? {} : { agent_id: effectiveAgentId })
          : Promise.resolve([]),
      ]);

      const nextInquiries =
        inqResult.status === 'fulfilled' && Array.isArray(inqResult.value) ? inqResult.value : [];
      const nextAppointments =
        aptResult.status === 'fulfilled' && Array.isArray(aptResult.value) ? aptResult.value : [];

      setInquiries(nextInquiries);
      setAppointments(nextAppointments);

      if (inqResult.status === 'rejected' && aptResult.status === 'rejected') {
        setError('Unable to load client records right now. Please try again.');
      }
    } catch {
      setInquiries([]);
      setAppointments([]);
      setError('Unable to load client records right now. Please try again.');
    } finally {
      setSubmittedRecords(listSubmittedClientRecords());
      setLoading(false);
    }
  }, [isBroker, effectiveAgentId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const sync = () => setSubmittedRecords(listSubmittedClientRecords());
    window.addEventListener(CLIENT_RECORDS_UPDATED_EVENT, sync);
    return () => window.removeEventListener(CLIENT_RECORDS_UPDATED_EVENT, sync);
  }, []);

  const clients = useMemo(() => {
    const byKey = new Map();
    const inquiryIdToClientKey = new Map();

    const ensureClient = (key, seed = {}) => {
      if (!byKey.has(key)) {
        byKey.set(key, {
          id: key,
          inquiryId: seed.inquiryId || '',
          referenceCode: seed.referenceCode || '',
          fullName: seed.fullName || 'Client',
          email: seed.email || '',
          mobile: seed.mobile || '',
          currentCity: seed.currentCity || '',
          buyerClass: seed.buyerClass || 'Direct Buyer',
          propertyId: seed.propertyId || '',
          propertyTitle: seed.propertyTitle || 'Property Inquiry',
          propertyLocation: seed.propertyLocation || 'Metro Manila',
          budgetRange: seed.budgetRange || '',
          financingMode: seed.financingMode || 'To be confirmed',
          purchaseTimeline: seed.purchaseTimeline || 'To be confirmed',
          clientMessage: seed.clientMessage || '',
          agentId: seed.agentId || effectiveAgentId,
          agentName: seed.agentName || 'Assigned Consultant',
          reviewStatus: 'not_submitted',
          brokerNote: '',
          submittedAt: null,
          isSubmitted: false,
          reservationKyc: null,
          inquiries: [],
          appointments: [],
          reservations: [],
          latestActivityAt: 0,
        });
      }
      const existing = byKey.get(key);
      if (seed.fullName && (!existing.fullName || existing.fullName === 'Client')) {
        existing.fullName = seed.fullName;
      }
      if (seed.email && !existing.email) existing.email = seed.email;
      if (seed.mobile && !existing.mobile) existing.mobile = seed.mobile;
      if (seed.currentCity && !existing.currentCity) existing.currentCity = seed.currentCity;
      if (seed.propertyTitle && (!existing.propertyTitle || existing.propertyTitle === 'Property Inquiry')) {
        existing.propertyTitle = seed.propertyTitle;
      }
      if (seed.propertyLocation && existing.propertyLocation === 'Metro Manila') {
        existing.propertyLocation = seed.propertyLocation;
      }
      if (seed.budgetRange && !existing.budgetRange) existing.budgetRange = seed.budgetRange;
      if (seed.agentName && existing.agentName === 'Assigned Consultant') {
        existing.agentName = seed.agentName;
      }
      if (seed.inquiryId && !existing.inquiryId) existing.inquiryId = seed.inquiryId;
      if (seed.referenceCode && !existing.referenceCode) existing.referenceCode = seed.referenceCode;
      if (seed.clientMessage && !existing.clientMessage) existing.clientMessage = seed.clientMessage;
      return existing;
    };

    const mergeReviewState = (client, nextStatus, nextNote, submittedAt) => {
      const normalized = REVIEW_BADGE_MAP[nextStatus] ? nextStatus : 'pending_review';
      if ((REVIEW_PRIORITY[normalized] || 0) >= (REVIEW_PRIORITY[client.reviewStatus] || 0)) {
        client.reviewStatus = normalized;
        if (nextNote) client.brokerNote = nextNote;
      }
      client.isSubmitted = true;
      if (submittedAt && toTimestamp(submittedAt) >= toTimestamp(client.submittedAt)) {
        client.submittedAt = submittedAt;
      }
    };

    // 1. Inquiries + DB-backed Reservation KYC
    inquiries.forEach((inq) => {
      const inqId = String(inq.id);
      const clientKey = normalizeClientKey({
        email: inq.client_email,
        clientId: inq.client_id,
        fallbackKey: `inq:${inqId}`,
      });
      inquiryIdToClientKey.set(inqId, clientKey);

      const client = ensureClient(clientKey, {
        inquiryId: inqId,
        referenceCode: inq.reference_code || inqId,
        fullName: inq.client_name || 'Client',
        email: inq.client_email && inq.client_email !== 'confidential@client.ph' ? inq.client_email : '',
        mobile: inq.client_phone && inq.client_phone !== '+63 900 000 0000' ? inq.client_phone : '',
        currentCity: inq.client_city || '',
        propertyId: inq.property_id || '',
        propertyTitle: inq.property_title || 'Property Inquiry',
        propertyLocation: inq.property_location || inq.location || 'Metro Manila',
        budgetRange: inq.property_price || '',
        clientMessage: inq.last_message || inq.message || '',
        agentId: inq.agent_id || effectiveAgentId,
        agentName: inq.agent_name || 'Assigned Consultant',
      });

      client.inquiries.push({
        id: inqId,
        referenceCode: inq.reference_code || inqId,
        propertyId: inq.property_id || '',
        propertyTitle: inq.property_title || 'Property Inquiry',
        propertyLocation: inq.property_location || inq.location || 'Metro Manila',
        budgetRange: inq.property_price || '',
        message: inq.message || inq.last_message || '',
        status: inq.status || 'NEW',
        createdAt: inq.created_at || '',
        agentName: inq.agent_name || 'Assigned Consultant',
      });

      const inqTs = toTimestamp(inq.created_at);
      if (inqTs > client.latestActivityAt) client.latestActivityAt = inqTs;

      if (inq.reservationKyc) {
        const kyc = inq.reservationKyc;
        const kycReviewStatus = kyc.reviewStatus || kyc.review_status || 'pending_review';
        const kycNote = kyc.brokerNote || kyc.broker_note || '';
        const kycSubmittedAt = kyc.submittedAt || kyc.updatedAt || kyc.createdAt || inq.created_at;

        client.reservations.push({
          id: kyc.id || `kyc-${inqId}`,
          inquiryId: inqId,
          referenceCode: inq.reference_code || inqId,
          propertyTitle: inq.property_title || 'Property Reservation',
          reviewStatus: kycReviewStatus,
          brokerNote: kycNote,
          submittedAt: kycSubmittedAt,
          data: kyc,
        });
        if (!client.reservationKyc) client.reservationKyc = kyc;
        mergeReviewState(client, kycReviewStatus, kycNote, kycSubmittedAt);
        const kycTs = toTimestamp(kycSubmittedAt);
        if (kycTs > client.latestActivityAt) client.latestActivityAt = kycTs;
      }
    });

    // 2. Scheduling / Site Inspection Forms (appointments)
    appointments.forEach((apt) => {
      const aptId = String(apt.id);
      const linkedKey = apt.inquiry_id ? inquiryIdToClientKey.get(String(apt.inquiry_id)) : null;
      const clientKey =
        linkedKey ||
        normalizeClientKey({
          email: apt.client_email,
          clientId: apt.client_id,
          fallbackKey: `apt:${aptId}`,
        });

      const client = ensureClient(clientKey, {
        inquiryId: apt.inquiry_id ? String(apt.inquiry_id) : '',
        referenceCode: `APT-${aptId.slice(0, 6).toUpperCase()}`,
        fullName: apt.client_name || 'Client',
        email: apt.client_email && apt.client_email !== 'confidential@client.ph' ? apt.client_email : '',
        mobile: apt.client_phone && apt.client_phone !== '+63 900 000 0000' ? apt.client_phone : '',
        propertyId: apt.property_id || '',
        propertyTitle: apt.property_title || 'Scheduled Viewing',
        propertyLocation: apt.property_address || apt.location || 'Metro Manila',
        clientMessage: apt.notes || '',
        agentId: apt.agent_id || effectiveAgentId,
        agentName: apt.agent_name || 'Assigned Consultant',
      });

      client.appointments.push({
        id: aptId,
        inquiryId: apt.inquiry_id ? String(apt.inquiry_id) : '',
        propertyId: apt.property_id || '',
        propertyTitle: apt.property_title || 'Scheduled Viewing',
        location: apt.property_address || apt.location || 'Metro Manila',
        appointmentDate: apt.appointment_date || '',
        appointmentTime: apt.appointment_time || '',
        appointmentType: apt.appointment_type || 'Site Visit',
        status: apt.status || 'REQUESTED',
        notes: apt.notes || '',
        agentName: apt.agent_name || 'Assigned Consultant',
        createdAt: apt.created_at || '',
      });

      const aptTs = toTimestamp(apt.created_at || apt.start_at || apt.appointment_date);
      if (aptTs > client.latestActivityAt) client.latestActivityAt = aptTs;
    });

    // 3. Local submitted client/reservation records fallback (same-browser drafts & reviews)
    submittedRecords.forEach((rec) => {
      if (!isBroker && rec.agentId && String(rec.agentId) !== String(effectiveAgentId)) {
        if (rec.agentId !== 'agent-1') return;
      }
      const recInqId = String(rec.inquiryId || rec.id || '');
      const linkedKey = recInqId ? inquiryIdToClientKey.get(recInqId) : null;
      const clientKey =
        linkedKey ||
        normalizeClientKey({
          email: rec.email,
          clientId: rec.clientId,
          fallbackKey: `rec:${recInqId || rec.id}`,
        });

      const client = ensureClient(clientKey, {
        inquiryId: recInqId,
        referenceCode: rec.referenceCode || recInqId,
        fullName: rec.fullName || 'Client',
        email: rec.email || '',
        mobile: rec.mobile || '',
        currentCity: rec.currentCity || '',
        buyerClass: rec.buyerClass || 'Direct Buyer',
        propertyId: rec.propertyId || '',
        propertyTitle: rec.propertyTitle || 'Property Inquiry',
        propertyLocation: rec.propertyLocation || 'Metro Manila',
        budgetRange: rec.budgetRange || '',
        financingMode: rec.financingMode || 'To be confirmed',
        purchaseTimeline: rec.purchaseTimeline || 'To be confirmed',
        clientMessage: rec.clientMessage || '',
        agentId: rec.agentId || effectiveAgentId,
        agentName: rec.agentName || 'Assigned Consultant',
      });

      if (rec.financingMode) client.financingMode = rec.financingMode;
      if (rec.purchaseTimeline) client.purchaseTimeline = rec.purchaseTimeline;
      if (rec.buyerClass) client.buyerClass = rec.buyerClass;
      if (rec.budgetRange) client.budgetRange = rec.budgetRange;
      if (rec.currentCity) client.currentCity = rec.currentCity;

      const alreadyHasReservation = client.reservations.some(
        (r) => String(r.inquiryId) === recInqId
      );
      if (!alreadyHasReservation) {
        client.reservations.push({
          id: rec.id || `local-${recInqId}`,
          inquiryId: recInqId,
          referenceCode: rec.referenceCode || recInqId,
          propertyTitle: rec.propertyTitle || client.propertyTitle,
          reviewStatus: rec.reviewStatus || 'pending_review',
          brokerNote: rec.brokerNote || '',
          submittedAt: rec.submittedAt || null,
          data: rec.reservationKyc || rec,
        });
      }
      if (rec.reservationKyc && !client.reservationKyc) {
        client.reservationKyc = rec.reservationKyc;
      }
      mergeReviewState(client, rec.reviewStatus || 'pending_review', rec.brokerNote, rec.submittedAt);

      const recTs = toTimestamp(rec.submittedAt);
      if (recTs > client.latestActivityAt) client.latestActivityAt = recTs;
    });

    return Array.from(byKey.values())
      .map((client) => ({
        ...client,
        hasInquiry: client.inquiries.length > 0,
        hasScheduling: client.appointments.length > 0,
        hasReservation: client.reservations.length > 0,
      }))
      .sort((a, b) => {
        if (a.isSubmitted !== b.isSubmitted) return a.isSubmitted ? -1 : 1;
        return b.latestActivityAt - a.latestActivityAt;
      });
  }, [inquiries, appointments, submittedRecords, isBroker, effectiveAgentId]);

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((c) => {
      const matchesSearch =
        !q ||
        String(c.fullName || '').toLowerCase().includes(q) ||
        String(c.email || '').toLowerCase().includes(q) ||
        String(c.propertyTitle || '').toLowerCase().includes(q) ||
        String(c.agentName || '').toLowerCase().includes(q);
      const matchesFormType =
        formTypeFilter === 'ALL' ||
        (formTypeFilter === 'INQUIRY' && c.hasInquiry) ||
        (formTypeFilter === 'SCHEDULING' && c.hasScheduling) ||
        (formTypeFilter === 'RESERVATION' && c.hasReservation);
      const matchesStatus = reviewFilter === 'ALL' || c.reviewStatus === reviewFilter;
      return matchesSearch && matchesFormType && matchesStatus;
    });
  }, [clients, search, formTypeFilter, reviewFilter]);

  const selectedClient =
    clients.find((c) => String(c.id) === String(selectedId)) || null;

  useEffect(() => {
    setBrokerNote(selectedClient?.brokerNote || '');
  }, [selectedClient?.id, selectedClient?.brokerNote]);

  const handleOpenClient = useCallback((client) => {
    setSelectedId(client.id);
    if (client.hasReservation) setDetailTab('reservation');
    else if (client.hasScheduling && !client.hasInquiry) setDetailTab('scheduling');
    else setDetailTab('inquiry');
    setDetailOpen(true);
  }, []);

  const handleBrokerReview = async (status) => {
    if (!selectedClient || reviewing) return;
    if (status === 'needs_revision' && !brokerNote.trim()) {
      toast.error('Please add a brief broker note explaining what needs revision.');
      return;
    }

    const targetInquiryId =
      selectedClient.reservations[0]?.inquiryId || selectedClient.inquiryId;
    if (!targetInquiryId) return;

    setReviewing(true);
    try {
      reviewSubmittedClientRecord(targetInquiryId, {
        status,
        brokerNote,
        reviewedBy: user?.name || 'Supervising Broker',
      });

      if (selectedClient.reservationKyc && inquiryService.reviewReservationKyc) {
        await inquiryService.reviewReservationKyc(targetInquiryId, { status, brokerNote });
        setInquiries((prev) =>
          prev.map((inq) =>
            String(inq.id) === String(targetInquiryId) && inq.reservationKyc
              ? {
                  ...inq,
                  reservationKyc: {
                    ...inq.reservationKyc,
                    reviewStatus: status,
                    brokerNote,
                  },
                }
              : inq
          )
        );
      }

      setSubmittedRecords(listSubmittedClientRecords());
      toast.success(
        status === 'approved'
          ? `Approved client details for ${selectedClient.fullName}.`
          : `Revision requested for ${selectedClient.fullName}.`
      );
    } catch (err) {
      toast.error(err?.message || 'Failed to save broker review.');
    } finally {
      setReviewing(false);
    }
  };

  const inquiryBasePath = isBroker ? '/broker/inquiries' : '/agent/inquiries';
  const appointmentsPath = isBroker ? '/broker/appointments' : '/agent/appointments';

  const summaryAppointment = useMemo(() => {
    if (!selectedClient) return null;
    const latestApt = selectedClient.appointments[0];
    return {
      id: latestApt?.id || selectedClient.inquiryId || selectedClient.id,
      inquiry_id: selectedClient.referenceCode || selectedClient.inquiryId,
      client_name: selectedClient.fullName,
      client_email: selectedClient.email,
      client_phone: selectedClient.mobile,
      property_id: selectedClient.propertyId || '1',
      property_title: selectedClient.propertyTitle,
      location: selectedClient.propertyLocation,
      agent_name: selectedClient.agentName,
      appointment_date: latestApt?.appointmentDate || new Date().toISOString().split('T')[0],
      appointment_time: latestApt?.appointmentTime || '10:00 AM',
      appointment_type: latestApt?.appointmentType || 'Site Visit',
      status: latestApt?.status || 'REQUESTED',
      notes: selectedClient.clientMessage,
    };
  }, [selectedClient]);

  const summaryOverrides = useMemo(() => {
    if (!selectedClient) return null;
    return {
      client: {
        full_name: selectedClient.fullName,
        email: selectedClient.email,
        mobile: selectedClient.mobile,
        current_city: selectedClient.currentCity || 'Metro Manila',
        buyer_class: selectedClient.buyerClass,
      },
      property: {
        target_reference: selectedClient.propertyTitle,
        location: selectedClient.propertyLocation,
        budget_range: selectedClient.budgetRange || 'To be confirmed',
        financing_mode: selectedClient.financingMode,
        purchase_timeline: selectedClient.purchaseTimeline,
        client_message: selectedClient.clientMessage,
      },
      reservationKyc: selectedClient.reservationKyc || null,
    };
  }, [selectedClient]);

  const renderFormBadges = (client) => (
    <div className="flex flex-wrap items-center gap-1.5" data-testid={`client-form-badges-${client.id}`}>
      {client.hasInquiry && (
        <Badge
          variant="outline"
          className="text-xs normal-case tracking-normal bg-surface-variant text-on-surface border-outline gap-1"
        >
          <MessageSquare className="size-3 text-primary" aria-hidden="true" />
          <span>Inquiry{client.inquiries.length > 1 ? ` (${client.inquiries.length})` : ''}</span>
        </Badge>
      )}
      {client.hasScheduling && (
        <Badge
          variant="outline"
          className="text-xs normal-case tracking-normal bg-tertiary-container/60 text-on-tertiary-container border-primary/25 gap-1"
        >
          <Calendar className="size-3 text-primary" aria-hidden="true" />
          <span>Scheduled{client.appointments.length > 1 ? ` (${client.appointments.length})` : ''}</span>
        </Badge>
      )}
      {client.hasReservation && (
        <Badge
          variant="outline"
          className="text-xs normal-case tracking-normal bg-accent/10 text-on-surface border-accent/30 gap-1"
        >
          <ClipboardCheck className="size-3 text-accent" aria-hidden="true" />
          <span>Reservation{client.reservations.length > 1 ? ` (${client.reservations.length})` : ''}</span>
        </Badge>
      )}
    </div>
  );

  const tableColumns = useMemo(
    () => [
      {
        header: 'Client',
        render: (row) => (
          <div className="flex items-center gap-3.5 min-w-0 py-1">
            <Avatar className="size-12 shrink-0">
              <AvatarFallback className="bg-tertiary-container text-primary font-bold text-base">
                {getInitials(row.fullName)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="text-base font-semibold text-on-surface truncate">{row.fullName}</p>
              <p className="text-sm text-on-surface-variant truncate">
                {row.email || 'No email provided'}
              </p>
              {row.mobile && (
                <p className="text-sm text-on-surface-variant tabular-nums truncate">
                  {row.mobile}
                </p>
              )}
            </div>
          </div>
        ),
      },
      {
        header: 'Target Property',
        render: (row) => (
          <div className="min-w-0">
            <p className="text-sm font-semibold text-primary truncate max-w-60">
              {row.propertyTitle}
            </p>
            <p className="text-sm text-on-surface-variant truncate">{row.propertyLocation}</p>
          </div>
        ),
      },
      {
        header: 'Submitted Forms',
        render: (row) => renderFormBadges(row),
      },
      {
        header: 'Assigned Agent',
        render: (row) => (
          <span className="text-sm text-on-surface">{row.agentName}</span>
        ),
      },
      {
        header: 'Review Status',
        render: (row) => {
          const badgeMeta = REVIEW_BADGE_MAP[row.reviewStatus] || REVIEW_BADGE_MAP.not_submitted;
          return <Badge variant={badgeMeta.variant}>{badgeMeta.label}</Badge>;
        },
      },
      {
        header: 'Action',
        className: 'text-right',
        render: (row) => (
          <div
            className="inline-flex justify-end"
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              type="button"
              variant="outline"
              size="default"
              onClick={() => handleOpenClient(row)}
              className="min-h-11 px-4 text-sm"
            >
              <Eye data-icon="inline-start" />
              <span>{isBroker ? 'Review' : 'View Details'}</span>
            </Button>
          </div>
        ),
      },
    ],
    [isBroker, handleOpenClient]
  );

  return (
    <div
      className="flex flex-col gap-5 w-full min-w-0 max-w-full font-sans pb-8"
      data-testid={`${role}-clients-portal`}
    >
      <Toaster />
      <PageHeader title="Clients" className="mb-0" />

      {/* Toolbar: Search, Form-Type Filter, Broker Review Filter, and Grid / Table View Switcher */}
      <Card className="bg-surface border border-outline shadow-xs">
        <CardContent className="p-4 flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="size-4 text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search client name, email, property, or agent..."
              aria-label="Search clients"
              className="pl-10 h-11 text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <NativeSelect
              value={formTypeFilter}
              onChange={(e) => setFormTypeFilter(e.target.value)}
              aria-label="Filter by submitted form type"
              data-testid="clients-form-type-filter"
              className="h-11 text-sm min-w-44"
            >
              <NativeSelectOption value="ALL">All Forms ({clients.length})</NativeSelectOption>
              <NativeSelectOption value="INQUIRY">
                Inquiries ({clients.filter((c) => c.hasInquiry).length})
              </NativeSelectOption>
              <NativeSelectOption value="SCHEDULING">
                Scheduling ({clients.filter((c) => c.hasScheduling).length})
              </NativeSelectOption>
              <NativeSelectOption value="RESERVATION">
                Reservations ({clients.filter((c) => c.hasReservation).length})
              </NativeSelectOption>
            </NativeSelect>

            <NativeSelect
              value={reviewFilter}
              onChange={(e) => setReviewFilter(e.target.value)}
              aria-label="Filter by broker review status"
              className="h-11 text-sm min-w-44"
            >
              <NativeSelectOption value="ALL">All Statuses</NativeSelectOption>
              <NativeSelectOption value="pending_review">Pending Broker Review</NativeSelectOption>
              <NativeSelectOption value="approved">Broker Approved</NativeSelectOption>
              <NativeSelectOption value="needs_revision">Needs Revision</NativeSelectOption>
              <NativeSelectOption value="not_submitted">Draft Leads</NativeSelectOption>
            </NativeSelect>

            <div className="inline-flex items-center rounded-lg border border-outline bg-background p-1">
              <Button
                type="button"
                variant={viewMode === 'grid' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setViewMode('grid')}
                className="min-h-9 px-3.5 gap-1.5 text-sm"
              >
                <LayoutGrid className="size-4" />
                <span>Grid</span>
              </Button>
              <Button
                type="button"
                variant={viewMode === 'table' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setViewMode('table')}
                className="min-h-9 px-3.5 gap-1.5 text-sm"
              >
                <Table2 className="size-4" />
                <span>Table</span>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {error && (
        <Alert variant="destructive" className="rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="size-4 mt-0.5 shrink-0" />
            <div>
              <AlertTitle className="text-sm font-semibold">Could not load clients</AlertTitle>
              <AlertDescription className="text-xs mt-0.5">{error}</AlertDescription>
            </div>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={loadData} className="min-h-11 shrink-0">
            Retry
          </Button>
        </Alert>
      )}

      {loading ? (
        <TableSkeleton rows={5} />
      ) : filteredClients.length === 0 ? (
        <Card className="bg-surface border border-outline shadow-xs">
          <CardContent className="p-0">
            <Empty className="p-12">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Users />
                </EmptyMedia>
                <EmptyTitle>No clients found</EmptyTitle>
                <EmptyDescription>
                  Client inquiry, scheduling, and reservation forms will appear here automatically.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </CardContent>
        </Card>
      ) : viewMode === 'grid' ? (
        <div
          className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5"
          data-testid="clients-grid-view"
        >
          {filteredClients.map((client) => {
            const badgeMeta =
              REVIEW_BADGE_MAP[client.reviewStatus] || REVIEW_BADGE_MAP.not_submitted;
            const latestApt = client.appointments[0] || null;
            return (
              <Card
                key={client.id}
                className="bg-surface border border-outline shadow-xs hover:border-primary/60 transition-colors flex flex-col justify-between"
              >
                <CardContent className="p-5 flex flex-col gap-4 flex-1">
                  <div className="flex items-start gap-4">
                    <Avatar className="size-14 shrink-0">
                      <AvatarFallback className="bg-tertiary-container text-primary font-bold text-lg">
                        {getInitials(client.fullName)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1 flex flex-col gap-1.5">
                      <h3 className="text-base font-bold text-on-surface truncate">
                        {client.fullName}
                      </h3>
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant={badgeMeta.variant} className="text-xs">
                          {badgeMeta.label}
                        </Badge>
                        {client.referenceCode && (
                          <span className="text-xs text-on-surface-variant tabular-nums">
                            Ref: {client.referenceCode}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Submitted Forms Strip inside Client Card */}
                  {renderFormBadges(client)}

                  <div className="flex flex-col gap-2 text-sm text-on-surface-variant pt-3 border-t border-outline">
                    <div className="flex items-center gap-2.5">
                      <Mail className="size-4 shrink-0 text-primary" />
                      <span className="truncate">{client.email || 'No email provided'}</span>
                    </div>
                    <div className="flex items-center gap-2.5 tabular-nums">
                      <Phone className="size-4 shrink-0 text-primary" />
                      <span className="truncate">{client.mobile || 'No phone provided'}</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Building2 className="size-4 shrink-0 text-primary" />
                      <span className="font-medium text-on-surface truncate">
                        {client.propertyTitle}
                      </span>
                    </div>
                  </div>

                  {latestApt ? (
                    <div className="rounded-lg border border-outline bg-background px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                      <span className="flex items-center gap-1.5 font-semibold text-on-surface truncate">
                        <Calendar className="size-3.5 text-primary shrink-0" />
                        <span className="truncate">
                          {latestApt.appointmentDate} · {latestApt.appointmentTime}
                        </span>
                      </span>
                      <Badge variant={formatAppointmentStatus(latestApt.status).variant} className="text-xs shrink-0">
                        {formatAppointmentStatus(latestApt.status).label}
                      </Badge>
                    </div>
                  ) : (
                    <div className="rounded-lg border border-outline bg-background px-3.5 py-2.5 flex items-center justify-between gap-2 text-sm">
                      <span className="font-semibold text-primary tabular-nums truncate">
                        {client.budgetRange || 'Budget TBD'}
                      </span>
                      <span className="text-on-surface-variant truncate">
                        {client.financingMode}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center gap-2 pt-1 mt-auto">
                    <Button
                      type="button"
                      onClick={() => handleOpenClient(client)}
                      className="flex-1 min-h-11 text-sm"
                    >
                      <Eye data-icon="inline-start" />
                      <span>{isBroker ? 'Review Client' : 'View Details'}</span>
                    </Button>
                    {client.inquiryId ? (
                      <Button asChild variant="outline" className="min-h-11 px-3.5 text-sm">
                        <Link to={`${inquiryBasePath}/${client.inquiryId}`}>
                          <span>Inquiry</span>
                          <ArrowRight data-icon="inline-end" />
                        </Link>
                      </Button>
                    ) : client.hasScheduling ? (
                      <Button asChild variant="outline" className="min-h-11 px-3.5 text-sm">
                        <Link to={appointmentsPath}>
                          <span>Schedule</span>
                          <ArrowRight data-icon="inline-end" />
                        </Link>
                      </Button>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card
          className="bg-surface border border-outline overflow-hidden shadow-xs"
          data-testid="clients-table-view"
        >
          <CardContent className="p-0">
            <DataTable
              columns={tableColumns}
              data={filteredClients}
              onRowClick={handleOpenClient}
              emptyMessage="No clients match your search."
            />
          </CardContent>
        </Card>
      )}

      {/* Client Detail & Tabbed Forms Dialog */}
      <Dialog open={detailOpen && Boolean(selectedClient)} onOpenChange={setDetailOpen}>
        <DialogContent className="max-w-2xl bg-surface border border-outline max-h-svh overflow-y-auto p-6 gap-5">
          {selectedClient && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-4 pr-6">
                  <Avatar className="size-16 shrink-0">
                    <AvatarFallback className="bg-tertiary-container text-primary font-bold text-xl">
                      {getInitials(selectedClient.fullName)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <DialogTitle className="text-xl font-bold text-on-surface truncate">
                      {selectedClient.fullName}
                    </DialogTitle>
                    <DialogDescription className="sr-only">
                      Client profile and submitted inquiry, scheduling, and reservation forms for {selectedClient.fullName}
                    </DialogDescription>
                    <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                      <Badge
                        variant={
                          (
                            REVIEW_BADGE_MAP[selectedClient.reviewStatus] ||
                            REVIEW_BADGE_MAP.not_submitted
                          ).variant
                        }
                      >
                        {
                          (
                            REVIEW_BADGE_MAP[selectedClient.reviewStatus] ||
                            REVIEW_BADGE_MAP.not_submitted
                          ).label
                        }
                      </Badge>
                      {selectedClient.referenceCode && (
                        <span className="text-sm text-on-surface-variant tabular-nums">
                          Ref: {selectedClient.referenceCode}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </DialogHeader>

              {/* Contact Summary Strip */}
              <div className="rounded-xl border border-outline bg-background p-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm">
                <div className="flex items-center gap-2.5 text-on-surface">
                  <Mail className="size-4 text-primary shrink-0" />
                  <span className="truncate">{selectedClient.email || 'Not provided'}</span>
                </div>
                <div className="flex items-center gap-2.5 text-on-surface tabular-nums">
                  <Phone className="size-4 text-primary shrink-0" />
                  <span>{selectedClient.mobile || 'Not provided'}</span>
                </div>
                <div className="flex items-center gap-2.5 text-on-surface">
                  <MapPin className="size-4 text-primary shrink-0" />
                  <span>{selectedClient.currentCity || selectedClient.propertyLocation || 'Not provided'}</span>
                </div>
                <div className="flex items-center gap-2.5 text-on-surface-variant">
                  <User className="size-4 text-primary shrink-0" />
                  <span className="truncate">Agent: {selectedClient.agentName}</span>
                </div>
              </div>

              {/* Tabbed Submitted Forms: Inquiry / Scheduling / Reservation */}
              <Tabs value={detailTab} onValueChange={setDetailTab} className="w-full">
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="inquiry" className="gap-1.5 text-xs sm:text-sm">
                    <MessageSquare className="size-3.5" aria-hidden="true" />
                    <span>Inquiry ({selectedClient.inquiries.length})</span>
                  </TabsTrigger>
                  <TabsTrigger value="scheduling" className="gap-1.5 text-xs sm:text-sm">
                    <Calendar className="size-3.5" aria-hidden="true" />
                    <span>Scheduling ({selectedClient.appointments.length})</span>
                  </TabsTrigger>
                  <TabsTrigger value="reservation" className="gap-1.5 text-xs sm:text-sm">
                    <ClipboardCheck className="size-3.5" aria-hidden="true" />
                    <span>Reservation ({selectedClient.reservations.length})</span>
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="inquiry" className="mt-4 flex flex-col gap-3">
                  {selectedClient.inquiries.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-outline p-6 text-center text-sm text-on-surface-variant">
                      No inquiry form submitted for this client yet.
                    </div>
                  ) : (
                    selectedClient.inquiries.map((inq) => (
                      <div
                        key={inq.id}
                        className="rounded-xl border border-outline bg-background p-4 flex flex-col gap-2.5 text-sm"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-on-surface truncate">{inq.propertyTitle}</p>
                            <p className="text-xs text-on-surface-variant tabular-nums">
                              Ref: {inq.referenceCode}
                              {inq.createdAt ? ` · ${inq.createdAt}` : ''}
                            </p>
                          </div>
                          <Badge variant="outline" className="text-xs">
                            {inq.status}
                          </Badge>
                        </div>
                        <p className="text-sm text-on-surface leading-relaxed">
                          {inq.message || 'No inquiry message recorded.'}
                        </p>
                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-outline">
                          <span className="text-xs font-semibold text-primary tabular-nums">
                            {inq.budgetRange || selectedClient.budgetRange || 'Budget TBD'}
                          </span>
                          <Button asChild variant="outline" size="sm" className="min-h-9 text-xs">
                            <Link to={`${inquiryBasePath}/${inq.id}`}>
                              <span>Open Inquiry</span>
                              <ArrowRight data-icon="inline-end" />
                            </Link>
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </TabsContent>

                <TabsContent value="scheduling" className="mt-4 flex flex-col gap-3">
                  {selectedClient.appointments.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-outline p-6 text-center text-sm text-on-surface-variant">
                      No viewing or site inspection scheduled for this client yet.
                    </div>
                  ) : (
                    selectedClient.appointments.map((apt) => {
                      const statusMeta = formatAppointmentStatus(apt.status);
                      return (
                        <div
                          key={apt.id}
                          className="rounded-xl border border-outline bg-background p-4 flex flex-col gap-2.5 text-sm"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-semibold text-on-surface truncate">{apt.propertyTitle}</p>
                              <p className="text-xs text-on-surface-variant truncate">{apt.location}</p>
                            </div>
                            <Badge variant={statusMeta.variant} className="text-xs">
                              {statusMeta.label}
                            </Badge>
                          </div>
                          <div className="flex flex-wrap items-center gap-4 text-xs text-on-surface tabular-nums">
                            <span className="flex items-center gap-1.5 font-medium">
                              <Calendar className="size-3.5 text-primary" />
                              {apt.appointmentDate}
                            </span>
                            <span className="flex items-center gap-1.5 font-medium">
                              <Clock className="size-3.5 text-primary" />
                              {apt.appointmentTime}
                            </span>
                            <Badge variant="outline" className="text-xs">
                              {apt.appointmentType}
                            </Badge>
                          </div>
                          {apt.notes && (
                            <p className="text-xs text-on-surface-variant leading-relaxed pt-2 border-t border-outline">
                              {apt.notes}
                            </p>
                          )}
                        </div>
                      );
                    })
                  )}
                  {selectedClient.appointments.length > 0 && (
                    <div className="flex justify-end">
                      <Button asChild variant="outline" size="sm" className="min-h-10 text-xs">
                        <Link to={appointmentsPath}>
                          <span>Open Appointments</span>
                          <ArrowRight data-icon="inline-end" />
                        </Link>
                      </Button>
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="reservation" className="mt-4 flex flex-col gap-4">
                  {selectedClient.reservations.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-outline p-6 text-center text-sm text-on-surface-variant">
                      No reservation or Stage 3 KYC form submitted for this client yet.
                    </div>
                  ) : (
                    selectedClient.reservations.map((res) => {
                      const kyc = res.data || {};
                      const resBadge =
                        REVIEW_BADGE_MAP[res.reviewStatus] || REVIEW_BADGE_MAP.pending_review;
                      return (
                        <div
                          key={res.id}
                          className="rounded-xl border border-outline bg-background p-4 flex flex-col gap-2.5 text-sm"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-semibold text-on-surface truncate">
                                {res.propertyTitle || selectedClient.propertyTitle}
                              </p>
                              <p className="text-xs text-on-surface-variant tabular-nums">
                                Ref: {res.referenceCode}
                              </p>
                            </div>
                            <Badge variant={resBadge.variant} className="text-xs">
                              {resBadge.label}
                            </Badge>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-outline text-xs">
                            <div className="flex justify-between gap-2">
                              <span className="text-on-surface-variant">Civil Status</span>
                              <span className="font-semibold text-on-surface">
                                {kyc.civilStatus || kyc.civil_status || 'Not provided'}
                              </span>
                            </div>
                            <div className="flex justify-between gap-2">
                              <span className="text-on-surface-variant">Source of Funds</span>
                              <span className="font-semibold text-on-surface">
                                {kyc.sourceOfFunds || kyc.source_of_funds || selectedClient.financingMode}
                              </span>
                            </div>
                            <div className="flex justify-between gap-2">
                              <span className="text-on-surface-variant">Buyer Type</span>
                              <span className="font-semibold text-on-surface">
                                {kyc.buyerClass || selectedClient.buyerClass}
                              </span>
                            </div>
                            <div className="flex justify-between gap-2">
                              <span className="text-on-surface-variant">Timeline</span>
                              <span className="font-semibold text-on-surface">
                                {kyc.purchaseTimeline || selectedClient.purchaseTimeline}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}

                  {!isBroker && selectedClient.brokerNote && (
                    <Alert className="border-outline bg-background">
                      <AlertDescription className="text-sm leading-relaxed">
                        <strong>Broker Review Note:</strong> {selectedClient.brokerNote}
                      </AlertDescription>
                    </Alert>
                  )}

                  {isBroker && (
                    <div
                      className="rounded-xl border border-outline bg-background p-4 flex flex-col gap-3"
                      data-testid="broker-client-review-panel"
                    >
                      <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                        Broker Review
                      </p>

                      {!selectedClient.isSubmitted ? (
                        <p className="text-sm text-on-surface-variant">
                          This client has not submitted a Reservation Form yet. Once submitted, you
                          can approve or request revisions here.
                        </p>
                      ) : (
                        <>
                          <div className="flex flex-col gap-1.5">
                            <Label htmlFor="broker-client-review-note" className="text-sm">
                              Broker Review Note (required when requesting revision)
                            </Label>
                            <Textarea
                              id="broker-client-review-note"
                              value={brokerNote}
                              onChange={(e) => setBrokerNote(e.target.value)}
                              placeholder="Add approval remarks or note any missing client info..."
                              rows={2}
                              className="text-sm resize-none"
                            />
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <Button
                              type="button"
                              disabled={reviewing}
                              onClick={() => handleBrokerReview('approved')}
                              className="min-h-11 text-sm"
                            >
                              {reviewing ? (
                                <Spinner className="size-4 mr-1.5" />
                              ) : (
                                <CheckCircle2 data-icon="inline-start" />
                              )}
                              <span>Approve Client Details</span>
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              disabled={reviewing}
                              onClick={() => handleBrokerReview('needs_revision')}
                              className="min-h-11 text-sm"
                            >
                              <RotateCcw data-icon="inline-start" />
                              <span>Request Revision</span>
                            </Button>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </TabsContent>
              </Tabs>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-outline">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSummaryOpen(true)}
                  className="min-h-11 text-sm"
                >
                  <FileText data-icon="inline-start" />
                  <span>View A4 Form</span>
                </Button>
                {selectedClient.inquiryId ? (
                  <Button asChild className="min-h-11 text-sm">
                    <Link to={`${inquiryBasePath}/${selectedClient.inquiryId}`}>
                      <span>Open Inquiry</span>
                      <ArrowRight data-icon="inline-end" />
                    </Link>
                  </Button>
                ) : selectedClient.hasScheduling ? (
                  <Button asChild className="min-h-11 text-sm">
                    <Link to={appointmentsPath}>
                      <span>Open Appointments</span>
                      <ArrowRight data-icon="inline-end" />
                    </Link>
                  </Button>
                ) : null}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <InquirySummaryModal
        open={summaryOpen}
        onOpenChange={setSummaryOpen}
        appointment={summaryAppointment}
        role={role}
        formOverrides={summaryOverrides}
      />
    </div>
  );
}
