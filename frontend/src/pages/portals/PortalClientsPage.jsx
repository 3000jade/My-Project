import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  FileText,
  LayoutGrid,
  Mail,
  MapPin,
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
import { Alert, AlertDescription } from '@/components/ui/alert';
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
  const [viewMode, setViewMode] = useState('grid');
  const [selectedId, setSelectedId] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);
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

  const selectedClient =
    clients.find((c) => String(c.id) === String(selectedId)) || null;

  useEffect(() => {
    setBrokerNote(selectedClient?.brokerNote || '');
  }, [selectedClient?.id, selectedClient?.brokerNote]);

  const handleOpenClient = (client) => {
    setSelectedId(client.id);
    setDetailOpen(true);
  };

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
    if (selectedClient.reservationKyc && inquiryService.reviewReservationKyc) {
      inquiryService
        .reviewReservationKyc(selectedClient.inquiryId, { status, brokerNote })
        .catch(() => {});
    }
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
      reservationKyc: selectedClient.reservationKyc || null,
    };
  }, [selectedClient]);

  const tableColumns = useMemo(
    () => [
      {
        header: 'Client',
        render: (row) => (
          <div className="flex items-center gap-3.5 min-w-0 py-1">
            <Avatar className="size-12 shrink-0">
              <AvatarFallback className="bg-teal-100 text-primary font-bold text-base">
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
        header: 'Budget & Financing',
        render: (row) => (
          <div className="min-w-0">
            <p className="text-sm font-semibold text-on-surface tabular-nums">
              {row.budgetRange || 'Budget TBD'}
            </p>
            <p className="text-sm text-on-surface-variant">{row.financingMode}</p>
          </div>
        ),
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
          return (
            <div className="flex flex-col items-start gap-1">
              <Badge variant={badgeMeta.variant}>{badgeMeta.label}</Badge>
              {row.reservationKyc && (
                <Badge variant="outline" className="text-xs">
                  Stage 3 KYC Attached
                </Badge>
              )}
            </div>
          );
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
              className="min-h-10 px-4 text-sm"
            >
              <Eye data-icon="inline-start" />
              <span>{isBroker ? 'Review' : 'View Details'}</span>
            </Button>
          </div>
        ),
      },
    ],
    [isBroker]
  );

  return (
    <div
      className="flex flex-col gap-5 w-full min-w-0 max-w-full font-sans pb-8"
      data-testid={`${role}-clients-portal`}
    >
      <Toaster />
      <PageHeader title="Clients" className="mb-0" />

      {/* Medium-Scale Toolbar: Search, Filter, and Grid / Table View Switcher */}
      <Card className="bg-surface border border-outline shadow-xs">
        <CardContent className="p-4 flex flex-col md:flex-row md:items-center gap-3">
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

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <NativeSelect
              value={reviewFilter}
              onChange={(e) => setReviewFilter(e.target.value)}
              aria-label="Filter by broker review status"
              className="h-11 text-sm min-w-48"
            >
              <NativeSelectOption value="ALL">All Clients ({clients.length})</NativeSelectOption>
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
                  Submit client details from an inquiry Form tab or adjust your search filter.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </CardContent>
        </Card>
      ) : viewMode === 'grid' ? (
        /* Medium-Scale Grid View with Large Profile Icons */
        <div
          className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5"
          data-testid="clients-grid-view"
        >
          {filteredClients.map((client) => {
            const badgeMeta =
              REVIEW_BADGE_MAP[client.reviewStatus] || REVIEW_BADGE_MAP.not_submitted;
            return (
              <Card
                key={client.id}
                className="bg-surface border border-outline shadow-xs hover:border-primary/60 transition-colors flex flex-col justify-between"
              >
                <CardContent className="p-5 flex flex-col gap-4 flex-1">
                  <div className="flex items-start gap-4">
                    <Avatar className="size-14 shrink-0">
                      <AvatarFallback className="bg-teal-100 text-primary font-bold text-lg">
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
                        <span className="text-xs text-on-surface-variant tabular-nums">
                          Ref: {client.referenceCode}
                        </span>
                      </div>
                    </div>
                  </div>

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

                  <div className="rounded-lg border border-outline bg-background px-3.5 py-2.5 flex items-center justify-between gap-2 text-sm">
                    <span className="font-semibold text-primary tabular-nums truncate">
                      {client.budgetRange || 'Budget TBD'}
                    </span>
                    <span className="text-on-surface-variant truncate">
                      {client.financingMode}
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5 pt-1 mt-auto">
                    <Button
                      type="button"
                      onClick={() => handleOpenClient(client)}
                      className="flex-1 min-h-11 text-sm"
                    >
                      <Eye data-icon="inline-start" />
                      <span>{isBroker ? 'Review Client' : 'View Details'}</span>
                    </Button>
                    <Button asChild variant="outline" className="min-h-11 px-3.5 text-sm">
                      <Link to={`${inquiryBasePath}/${client.inquiryId}`}>
                        <span>Inquiry</span>
                        <ArrowRight data-icon="inline-end" />
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        /* Medium-Scale Table View with Large Profile Icons */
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

      {/* Medium-Scale Client Detail & Broker Review Dialog */}
      <Dialog open={detailOpen && Boolean(selectedClient)} onOpenChange={setDetailOpen}>
        <DialogContent className="max-w-2xl bg-surface border border-outline max-h-svh overflow-y-auto p-6 gap-5">
          {selectedClient && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-4 pr-6">
                  <Avatar className="size-16 shrink-0">
                    <AvatarFallback className="bg-teal-100 text-primary font-bold text-xl">
                      {getInitials(selectedClient.fullName)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <DialogTitle className="text-xl font-bold text-on-surface truncate">
                      {selectedClient.fullName}
                    </DialogTitle>
                    <DialogDescription className="sr-only">
                      Client profile and inquiry review details for {selectedClient.fullName}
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
                      <span className="text-sm text-on-surface-variant tabular-nums">
                        Ref: {selectedClient.referenceCode}
                      </span>
                    </div>
                  </div>
                </div>
              </DialogHeader>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl border border-outline bg-background p-4 flex flex-col gap-2.5 text-sm">
                  <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                    Contact &amp; Profile
                  </p>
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
                    <span>{selectedClient.currentCity || 'Not provided'}</span>
                  </div>
                  <div className="flex items-center gap-2.5 text-on-surface">
                    <User className="size-4 text-primary shrink-0" />
                    <span>Buyer Type: {selectedClient.buyerClass}</span>
                  </div>
                  <div className="flex items-center gap-2.5 text-on-surface-variant">
                    <User className="size-4 text-primary shrink-0" />
                    <span>Assigned Agent: {selectedClient.agentName}</span>
                  </div>
                </div>

                <div className="rounded-xl border border-outline bg-background p-4 flex flex-col gap-2.5 text-sm">
                  <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                    Property &amp; Transaction Needs
                  </p>
                  <div className="flex items-start gap-2.5 text-on-surface">
                    <Building2 className="size-4 text-primary shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">{selectedClient.propertyTitle}</p>
                      <p className="text-on-surface-variant">{selectedClient.propertyLocation}</p>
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

              <div className="rounded-xl border border-outline bg-background p-4 flex flex-col gap-1.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                  Client Inquiry Notes
                </p>
                <p className="text-sm text-on-surface leading-relaxed">
                  {selectedClient.clientMessage || 'No notes recorded yet.'}
                </p>
              </div>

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
                      This lead has not been formally submitted by the agent yet. Once the agent
                      submits the Client Form, you can approve or request revisions here.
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
                      <div className="flex flex-wrap items-center gap-2.5">
                        <Button
                          type="button"
                          onClick={() => handleBrokerReview('approved')}
                          className="min-h-11 text-sm"
                        >
                          <CheckCircle2 data-icon="inline-start" />
                          <span>Approve Client Details</span>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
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

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-outline">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSummaryOpen(true)}
                  className="min-h-11 text-sm"
                >
                  <FileText data-icon="inline-start" />
                  <span>View A4 Form</span>
                </Button>
                <Button asChild className="min-h-11 text-sm">
                  <Link to={`${inquiryBasePath}/${selectedClient.inquiryId}`}>
                    <span>Open Inquiry</span>
                    <ArrowRight data-icon="inline-end" />
                  </Link>
                </Button>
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
