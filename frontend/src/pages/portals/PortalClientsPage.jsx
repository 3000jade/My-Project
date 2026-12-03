import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  FileText,
  Mail,
  MapPin,
  Phone,
  RotateCcw,
  Search,
  User,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import PageHeader from '@/components/dashboard/PageHeader';
import InquirySummaryModal from '@/components/appointments/InquirySummaryModal';
import { TableSkeleton } from '@/components/dashboard/skeletons';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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
import { Textarea } from '@/components/ui/textarea';
import { Toaster } from '@/components/ui';
import {
  CLIENT_RECORDS_UPDATED_EVENT,
  listSubmittedClientRecords,
  reviewSubmittedClientRecord,
} from '@/components/inquiries/inquiryAutoFillHelper';
import { useAuth } from '@/context/AuthContext';
import { inquiryService } from '@/services/inquiryService';

function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CL';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const REVIEW_BADGE_MAP = {
  approved: { label: 'Broker Approved', variant: 'success' },
  needs_revision: { label: 'Needs Revision', variant: 'destructive' },
  pending_review: { label: 'Pending Review', variant: 'secondary' },
  not_submitted: { label: 'Draft Lead', variant: 'outline' },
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
  const [submittedRecords, setSubmittedRecords] = useState(() => listSubmittedClientRecords());
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [reviewFilter, setReviewFilter] = useState('ALL');
  const [selectedId, setSelectedId] = useState(null);
  const [brokerNote, setBrokerNote] = useState('');
  const [summaryOpen, setSummaryOpen] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const list = await inquiryService.getInquiries(
        isBroker ? {} : { agentId: effectiveAgentId }
      );
      setInquiries(Array.isArray(list) ? list : []);
    } catch {
      setInquiries([]);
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

  // Merge submitted client records with active inquiries
  const clients = useMemo(() => {
    const byId = new Map();

    inquiries.forEach((inq) => {
      const id = String(inq.id);
      byId.set(id, {
        id,
        inquiryId: id,
        referenceCode: inq.reference_code || id,
        fullName: inq.client_name || 'Client',
        email: inq.client_email || '',
        mobile: inq.client_phone || '',
        currentCity: inq.client_city || '',
        buyerClass: 'Direct Buyer',
        propertyId: inq.property_id || '',
        propertyTitle: inq.property_title || 'Property Inquiry',
        propertyLocation: inq.property_location || inq.location || 'Metro Manila',
        budgetRange: inq.property_price || '',
        financingMode: 'To be confirmed',
        purchaseTimeline: 'To be confirmed',
        clientMessage: inq.last_message || inq.message || '',
        agentId: inq.agent_id || effectiveAgentId,
        agentName: inq.agent_name || 'Assigned Consultant',
        reviewStatus: 'not_submitted',
        brokerNote: '',
        submittedAt: null,
        isSubmitted: false,
      });
    });

    submittedRecords.forEach((rec) => {
      if (!isBroker && rec.agentId && String(rec.agentId) !== String(effectiveAgentId)) {
        // Still include records created in mock sessions for current agent
        if (rec.agentId !== 'agent-1') return;
      }
      const id = String(rec.inquiryId || rec.id);
      const base = byId.get(id) || {};
      byId.set(id, {
        ...base,
        ...rec,
        id,
        inquiryId: id,
        isSubmitted: true,
      });
    });

    return Array.from(byId.values()).sort((a, b) => {
      if (a.isSubmitted !== b.isSubmitted) return a.isSubmitted ? -1 : 1;
      return new Date(b.submittedAt || 0).getTime() - new Date(a.submittedAt || 0).getTime();
    });
  }, [inquiries, submittedRecords, isBroker, effectiveAgentId]);

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((c) => {
      const matchesSearch =
        !q ||
        String(c.fullName || '').toLowerCase().includes(q) ||
        String(c.email || '').toLowerCase().includes(q) ||
        String(c.propertyTitle || '').toLowerCase().includes(q) ||
        String(c.agentName || '').toLowerCase().includes(q);
      const matchesStatus = reviewFilter === 'ALL' || c.reviewStatus === reviewFilter;
      return matchesSearch && matchesStatus;
    });
  }, [clients, search, reviewFilter]);

  useEffect(() => {
    if (filteredClients.length === 0) {
      setSelectedId(null);
      return;
    }
    const stillThere = filteredClients.some((c) => String(c.id) === String(selectedId));
    if (!stillThere) {
      setSelectedId(filteredClients[0].id);
    }
  }, [filteredClients, selectedId]);

  const selectedClient =
    filteredClients.find((c) => String(c.id) === String(selectedId)) ||
    filteredClients[0] ||
    null;

  useEffect(() => {
    setBrokerNote(selectedClient?.brokerNote || '');
  }, [selectedClient?.id, selectedClient?.brokerNote]);

  const handleBrokerReview = (status) => {
    if (!selectedClient) return;
    if (status === 'needs_revision' && !brokerNote.trim()) {
      toast.error('Please add a brief broker note explaining what needs revision.');
      return;
    }
    const updated = reviewSubmittedClientRecord(selectedClient.inquiryId, {
      status,
      brokerNote,
      reviewedBy: user?.name || 'Supervising Broker',
    });
    if (updated) {
      setSubmittedRecords(listSubmittedClientRecords());
      toast.success(
        status === 'approved'
          ? `Approved client details for ${selectedClient.fullName}.`
          : `Revision requested for ${selectedClient.fullName}.`
      );
    }
  };

  const inquiryBasePath = isBroker ? '/broker/inquiries' : '/agent/inquiries';

  const summaryAppointment = useMemo(() => {
    if (!selectedClient) return null;
    return {
      id: selectedClient.inquiryId,
      inquiry_id: selectedClient.referenceCode || selectedClient.inquiryId,
      client_name: selectedClient.fullName,
      client_email: selectedClient.email,
      client_phone: selectedClient.mobile,
      property_id: selectedClient.propertyId || '1',
      property_title: selectedClient.propertyTitle,
      location: selectedClient.propertyLocation,
      agent_name: selectedClient.agentName,
      appointment_date: new Date().toISOString().split('T')[0],
      appointment_time: '10:00 AM',
      appointment_type: 'Site Visit',
      status: 'REQUESTED',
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
    };
  }, [selectedClient]);

  return (
    <div
      className="flex flex-col gap-4 w-full min-w-0 max-w-full font-sans"
      data-testid={`${role}-clients-portal`}
    >
      <Toaster />
      <PageHeader title="Clients" className="mb-0" />

      {loading ? (
        <TableSkeleton rows={5} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-stretch min-w-0 h-[calc(100dvh-7.5rem)] lg:h-[calc(100dvh-7rem)] min-h-96">
          {/* Left Pane: Searchable Client Directory */}
          <Card className="lg:col-span-5 xl:col-span-4 bg-surface border border-outline shadow-xs flex flex-col overflow-hidden min-w-0 h-full">
            <div className="p-3 border-b border-outline bg-background/50 flex flex-col gap-2 shrink-0">
              <div className="relative">
                <Search className="size-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search client, property, or agent..."
                  aria-label="Search clients"
                  className="pl-9 h-10 text-xs"
                />
              </div>
              <NativeSelect
                value={reviewFilter}
                onChange={(e) => setReviewFilter(e.target.value)}
                aria-label="Filter by broker review status"
                className="w-full h-9 text-xs"
              >
                <NativeSelectOption value="ALL">All Clients ({clients.length})</NativeSelectOption>
                <NativeSelectOption value="pending_review">Pending Broker Review</NativeSelectOption>
                <NativeSelectOption value="approved">Broker Approved</NativeSelectOption>
                <NativeSelectOption value="needs_revision">Needs Revision</NativeSelectOption>
                <NativeSelectOption value="not_submitted">Draft Leads</NativeSelectOption>
              </NativeSelect>
            </div>

            <CardContent className="p-2 flex flex-col gap-1.5 flex-1 min-h-0 overflow-y-auto custom-scrollbar">
              {filteredClients.length === 0 ? (
                <Empty className="p-6">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <Users />
                    </EmptyMedia>
                    <EmptyTitle>No clients found</EmptyTitle>
                    <EmptyDescription>
                      Submit client details from an inquiry Form tab or adjust your search.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                filteredClients.map((client) => {
                  const isSelected = String(client.id) === String(selectedClient?.id);
                  const badgeMeta =
                    REVIEW_BADGE_MAP[client.reviewStatus] || REVIEW_BADGE_MAP.not_submitted;
                  return (
                    <Button
                      key={client.id}
                      type="button"
                      variant="outline"
                      onClick={() => setSelectedId(client.id)}
                      className={`w-full h-auto p-3 normal-case tracking-normal font-normal whitespace-normal text-left justify-start items-start gap-3 rounded-xl transition-colors ${
                        isSelected
                          ? 'border-primary bg-tertiary-container/40 hover:bg-tertiary-container/50'
                          : 'border-transparent bg-surface hover:bg-surface-variant/60'
                      }`}
                    >
                      <Avatar size="default" className="mt-0.5 shrink-0">
                        <AvatarFallback className="bg-teal-100 text-primary font-semibold text-xs">
                          {getInitials(client.fullName)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1 flex flex-col gap-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-sm text-on-surface truncate">
                            {client.fullName}
                          </span>
                          <Badge variant={badgeMeta.variant} className="text-xs shrink-0">
                            {badgeMeta.label}
                          </Badge>
                        </div>
                        <p className="text-xs font-medium text-primary truncate">
                          {client.propertyTitle}
                        </p>
                        <p className="text-xs text-on-surface-variant truncate tabular-nums">
                          {client.budgetRange || 'Budget TBD'} • {client.financingMode}
                        </p>
                      </div>
                    </Button>
                  );
                })
              )}
            </CardContent>
          </Card>

          {/* Right Pane: Full Client Details & Broker Review Panel */}
          <Card className="lg:col-span-7 xl:col-span-8 bg-surface border border-outline shadow-xs flex flex-col overflow-hidden min-w-0 h-full">
            <CardContent className="p-5 flex-1 min-h-0 overflow-y-auto custom-scrollbar">
              {!selectedClient ? (
                <Empty className="p-10">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <Users />
                    </EmptyMedia>
                    <EmptyTitle>Select a client</EmptyTitle>
                    <EmptyDescription>
                      Choose a client from the list to view their full profile and inquiry details.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <div className="flex flex-col gap-5">
                  {/* Top Identity + Actions */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-outline">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar size="lg">
                        <AvatarFallback className="bg-teal-100 text-primary font-semibold">
                          {getInitials(selectedClient.fullName)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <h2 className="text-base font-bold text-on-surface truncate">
                          {selectedClient.fullName}
                        </h2>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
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
                          <span className="text-xs text-on-surface-variant tabular-nums">
                            Ref: {selectedClient.referenceCode}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setSummaryOpen(true)}
                        className="min-h-10"
                      >
                        <FileText data-icon="inline-start" />
                        <span>View A4 Form</span>
                      </Button>
                      <Button asChild size="sm" className="min-h-10">
                        <Link to={`${inquiryBasePath}/${selectedClient.inquiryId}`}>
                          <span>Open Inquiry</span>
                          <ArrowRight data-icon="inline-end" />
                        </Link>
                      </Button>
                    </div>
                  </div>

                  {/* Client Contact & Profile Details */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="rounded-xl border border-outline bg-background p-4 flex flex-col gap-2.5 text-xs">
                      <p className="font-semibold uppercase tracking-wider text-on-surface-variant">
                        Contact &amp; Profile
                      </p>
                      <div className="flex items-center gap-2 text-on-surface">
                        <Mail className="size-4 text-primary shrink-0" />
                        <span className="truncate">{selectedClient.email || 'Not provided'}</span>
                      </div>
                      <div className="flex items-center gap-2 text-on-surface tabular-nums">
                        <Phone className="size-4 text-primary shrink-0" />
                        <span>{selectedClient.mobile || 'Not provided'}</span>
                      </div>
                      <div className="flex items-center gap-2 text-on-surface">
                        <MapPin className="size-4 text-primary shrink-0" />
                        <span>{selectedClient.currentCity || 'Not provided'}</span>
                      </div>
                      <div className="flex items-center gap-2 text-on-surface">
                        <User className="size-4 text-primary shrink-0" />
                        <span>Buyer Type: {selectedClient.buyerClass}</span>
                      </div>
                      <div className="flex items-center gap-2 text-on-surface-variant">
                        <User className="size-4 text-primary shrink-0" />
                        <span>Assigned Agent: {selectedClient.agentName}</span>
                      </div>
                    </div>

                    <div className="rounded-xl border border-outline bg-background p-4 flex flex-col gap-2.5 text-xs">
                      <p className="font-semibold uppercase tracking-wider text-on-surface-variant">
                        Property &amp; Transaction Needs
                      </p>
                      <div className="flex items-start gap-2 text-on-surface">
                        <Building2 className="size-4 text-primary shrink-0 mt-0.5" />
                        <div>
                          <p className="font-semibold">{selectedClient.propertyTitle}</p>
                          <p className="text-on-surface-variant">
                            {selectedClient.propertyLocation}
                          </p>
                        </div>
                      </div>
                      <div className="flex justify-between gap-2 pt-2 border-t border-outline">
                        <span className="text-on-surface-variant">Budget Range</span>
                        <span className="font-semibold text-on-surface tabular-nums">
                          {selectedClient.budgetRange || 'To be confirmed'}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-on-surface-variant">Financing Mode</span>
                        <span className="font-semibold text-on-surface">
                          {selectedClient.financingMode}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-on-surface-variant">Target Timeline</span>
                        <span className="font-semibold text-on-surface">
                          {selectedClient.purchaseTimeline}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Client Notes */}
                  <div className="rounded-xl border border-outline bg-background p-4 flex flex-col gap-1.5 text-xs">
                    <p className="font-semibold uppercase tracking-wider text-on-surface-variant">
                      Client Inquiry Notes
                    </p>
                    <p className="text-sm text-on-surface leading-relaxed">
                      {selectedClient.clientMessage || 'No notes recorded yet.'}
                    </p>
                  </div>

                  {/* Existing Broker Note (for Agent visibility) */}
                  {!isBroker && selectedClient.brokerNote && (
                    <Alert className="border-outline bg-background">
                      <AlertDescription className="text-xs leading-relaxed">
                        <strong>Broker Review Note:</strong> {selectedClient.brokerNote}
                      </AlertDescription>
                    </Alert>
                  )}

                  {/* Broker Review Controls */}
                  {isBroker && (
                    <div
                      className="rounded-xl border border-outline bg-background p-4 flex flex-col gap-3"
                      data-testid="broker-client-review-panel"
                    >
                      <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                        Broker Review
                      </p>

                      {!selectedClient.isSubmitted ? (
                        <p className="text-xs text-on-surface-variant">
                          This lead has not been formally submitted by the agent yet. Once the
                          agent submits the Client Form, you can approve or request revisions here.
                        </p>
                      ) : (
                        <>
                          <div className="flex flex-col gap-1.5">
                            <Label htmlFor="broker-client-review-note" className="text-xs">
                              Broker Review Note (required when requesting revision)
                            </Label>
                            <Textarea
                              id="broker-client-review-note"
                              value={brokerNote}
                              onChange={(e) => setBrokerNote(e.target.value)}
                              placeholder="Add approval remarks or note any missing client info..."
                              rows={2}
                              className="text-xs resize-none"
                            />
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <Button
                              type="button"
                              onClick={() => handleBrokerReview('approved')}
                              className="min-h-10"
                            >
                              <CheckCircle2 data-icon="inline-start" />
                              <span>Approve Client Details</span>
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() => handleBrokerReview('needs_revision')}
                              className="min-h-10"
                            >
                              <RotateCcw data-icon="inline-start" />
                              <span>Request Revision</span>
                            </Button>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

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
