import React, { useEffect, useMemo, useState } from 'react';
import {
  BookmarkCheck,
  Building2,
  CalendarPlus,
  ChevronRight,
  ClipboardList,
  Clock,
  CreditCard,
  FileText,
  Mail,
  MapPin,
  Phone,
  Search,
  User,
  Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import StatusBadge from '@/components/dashboard/StatusBadge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/context/AuthContext';
import { PropertyPickerModal } from '@/components/appointments/VisualAssignmentPickers';
import NewAppointmentModal from '@/components/appointments/NewAppointmentModal';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { agentService } from '@/services/agentService';
import { propertyService } from '@/services/propertyService';
import {
  CLIENT_RECORDS_UPDATED_EVENT,
  MAX_SUGGESTED_PROPERTIES,
  getSubmittedClientRecord,
  loadInquirySuggestions,
  normalizePropertyRecord,
  saveInquirySuggestions,
} from './inquiryAutoFillHelper';
import AgentInquiryFormModal from './AgentInquiryFormModal';
import UnifiedInquiryFormModal from './UnifiedInquiryFormModal';
import QuickActionListingTab from './QuickActionListingTab';

function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'IN';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function AgentInquiryQuickActionPanel({
  inquiry = null,
  viewerRole = 'agent',
  propertyLinkTo = null,
  onSendReply,
  sendingReply = false,
  onInquiryUpdated,
}) {
  const { user: currentUser } = useAuth();
  const [activeAction, setActiveAction] = useState('details');
  const [activeFormModal, setActiveFormModal] = useState(null);
  const [reviewInventoryForm, setReviewInventoryForm] = useState(null);
  const [suggestPickerOpen, setSuggestPickerOpen] = useState(false);
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [agentsList, setAgentsList] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [selectedCount, setSelectedCount] = useState(
    () => loadInquirySuggestions(inquiry?.id).length
  );
  const [submittedRecord, setSubmittedRecord] = useState(() =>
    getSubmittedClientRecord(inquiry?.id)
  );

  useEffect(() => {
    setSelectedCount(loadInquirySuggestions(inquiry?.id).length);
    setSubmittedRecord(getSubmittedClientRecord(inquiry?.id));
  }, [inquiry?.id]);

  useEffect(() => {
    const syncRecord = () => setSubmittedRecord(getSubmittedClientRecord(inquiry?.id));
    window.addEventListener(CLIENT_RECORDS_UPDATED_EVENT, syncRecord);
    return () => window.removeEventListener(CLIENT_RECORDS_UPDATED_EVENT, syncRecord);
  }, [inquiry?.id]);

  useEffect(() => {
    let active = true;
    async function loadCatalog() {
      try {
        const res = await propertyService.getProperties?.();
        const rawList = Array.isArray(res)
          ? res
          : Array.isArray(res?.properties)
          ? res.properties
          : Array.isArray(res?.data)
          ? res.data
          : [];
        if (active && rawList.length > 0) {
          setCatalog(rawList.map(normalizePropertyRecord));
        }
      } catch {
        // Keep normalized mockProperties fallback
      }
    }
    loadCatalog();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!scheduleModalOpen || viewerRole !== 'broker' || agentsList.length > 0) return;
    let active = true;
    agentService
      .getAgents()
      .then((res) => {
        if (!active) return;
        const rows = Array.isArray(res) ? res : res?.agents || res?.data || [];
        setAgentsList(rows);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [scheduleModalOpen, viewerRole, agentsList.length]);

  const { activeProperty, hasSelectedProperty } = useMemo(() => {
    if (!inquiry) return { activeProperty: null, hasSelectedProperty: false };
    const genericTitles = new Set([
      '',
      'property inquiry',
      'general inquiry',
      'premier estate portfolio',
      'premier estate portfolio asset',
      'no property selected',
    ]);
    const cleanTitle = String(inquiry.property_title || '').trim().toLowerCase();
    const matchById = inquiry.property_id
      ? catalog.find((p) => String(p.id) === String(inquiry.property_id))
      : null;
    if (matchById) return { activeProperty: matchById, hasSelectedProperty: true };
    const matchByTitle =
      cleanTitle && !genericTitles.has(cleanTitle)
        ? catalog.find((p) => String(p.title || '').trim().toLowerCase() === cleanTitle)
        : null;
    if (matchByTitle) return { activeProperty: matchByTitle, hasSelectedProperty: true };

    const hasExplicit = Boolean(inquiry.property_id) && !genericTitles.has(cleanTitle);

    return {
      activeProperty: hasExplicit
        ? normalizePropertyRecord({
            id: inquiry.property_id,
            title: inquiry.property_title,
            price: inquiry.property_price || 'Price upon request',
            location: inquiry.property_location || inquiry.location || 'Metro Manila',
          })
        : null,
      hasSelectedProperty: hasExplicit,
    };
  }, [catalog, inquiry]);

  const formsInventory = useMemo(() => {
    const msgs = Array.isArray(inquiry?.messages) ? inquiry.messages : [];
    const byId = new Map();
    for (const m of msgs) {
      const atts = Array.isArray(m?.attachments) ? m.attachments : [];
      for (const a of atts) {
        if (a?.formType === 'reservation') continue;
        if (a?.type === 'inquiry_form') {
          const fid = String(a.formId || a.id || `${a.formType || 'general'}-${m.created_at}`);
          byId.set(fid, {
            formId: fid,
            formType: a.formType || 'general',
            formTitle: a.formTitle || 'Inquiry Form',
            formStatus: a.formStatus || 'sent',
            formData: a.formData || {},
            reviewNote: '',
            createdAt: m.created_at || m.timestamp || '',
          });
        } else if (a?.type === 'inquiry_form_submission' && (a.formId || a.id)) {
          const fid = String(a.formId || a.id);
          const prev = byId.get(fid) || {
            formId: fid,
            formType: a.formType || 'general',
            formTitle: a.formTitle || 'Inquiry Form',
            createdAt: m.created_at || '',
          };
          byId.set(fid, {
            ...prev,
            formStatus: prev.formStatus === 'approved' ? 'approved' : a.formStatus || 'pending_review',
            formData: { ...(prev.formData || {}), ...(a.formData || {}) },
            reviewNote: '',
          });
        } else if (a?.type === 'inquiry_form_approval' && (a.formId || a.id)) {
          const fid = String(a.formId || a.id);
          const prev = byId.get(fid) || {
            formId: fid,
            formType: a.formType || 'general',
            formTitle: a.formTitle || 'Inquiry Form',
            createdAt: m.created_at || '',
          };
          byId.set(fid, {
            ...prev,
            formStatus: 'approved',
            formData: { ...(prev.formData || {}), ...(a.formData || {}) },
            reviewNote: '',
          });
        } else if (a?.type === 'inquiry_form_rejection' && (a.formId || a.id)) {
          const fid = String(a.formId || a.id);
          const prev = byId.get(fid) || {
            formId: fid,
            formType: a.formType || 'general',
            formTitle: a.formTitle || 'Inquiry Form',
            createdAt: m.created_at || '',
          };
          byId.set(fid, {
            ...prev,
            formStatus: 'rejected',
            formData: { ...(prev.formData || {}), ...(a.formData || {}) },
            reviewNote: a.reviewNote || a.decisionNote || '',
          });
        }
      }
    }
    return Array.from(byId.values()).reverse();
  }, [inquiry?.messages]);

  const schedulePrefillInquiry = useMemo(() => {
    if (!inquiry) return null;
    const fullName = submittedRecord?.fullName || inquiry.client_name || '';
    const email = submittedRecord?.email || inquiry.client_email || '';
    const phone = submittedRecord?.mobile || inquiry.client_phone || '';
    return {
      inquiry_id: inquiry.id,
      client:
        inquiry.client_id || email || fullName
          ? {
              id: inquiry.client_id || null,
              full_name: fullName,
              email,
              phone,
            }
          : null,
      property: activeProperty || null,
      agent: inquiry.agent_id
        ? {
            id: inquiry.agent_id,
            full_name: inquiry.agent_name || 'Assigned Agent',
            name: inquiry.agent_name || 'Assigned Agent',
          }
        : null,
      notes: '',
    };
  }, [inquiry, submittedRecord, activeProperty]);

  if (!inquiry) return null;

  const handleSelectSuggestedProperty = async (picked) => {
    if (!picked || !inquiry) return;
    const normalized = normalizePropertyRecord(picked);
    const existing = loadInquirySuggestions(inquiry.id);
    const nextList = [
      normalized,
      ...existing.filter((item) => String(item.id) !== String(normalized.id)),
    ].slice(0, MAX_SUGGESTED_PROPERTIES);
    saveInquirySuggestions(inquiry.id, nextList);
    setSelectedCount(nextList.length);

    if (onSendReply) {
      const cardAttachment = {
        type: 'property_card',
        id: normalized.id,
        title: normalized.title,
        price: normalized.price,
        location: normalized.location,
        image: normalized.image,
        propertyType: normalized.propertyType,
        status: normalized.status,
      };
      await onSendReply(
        `I'd like to recommend ${normalized.title} (${normalized.price}) for your consideration:`,
        [cardAttachment]
      );
      toast.success(`Sent ${normalized.title} to client chat.`);
    } else {
      toast.success(`Selected ${normalized.title}.`);
    }
  };

  return (
    <div
      className="flex flex-col gap-4 flex-1 min-h-0"
      data-testid="agent-inquiry-quick-action-panel"
    >
      {/* Full Client Details at Top */}
      <div className="pb-4 border-b border-outline flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <Avatar size="lg">
            <AvatarFallback className="bg-teal-100 text-primary font-semibold">
              {getInitials(submittedRecord?.fullName || inquiry.client_name)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-on-surface text-sm truncate">
              {submittedRecord?.fullName || inquiry.client_name || 'Client Inquiry'}
            </p>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <StatusBadge status={inquiry.status || 'NEW'} />
              <span className="text-xs text-on-surface-variant tabular-nums">
                {inquiry.reference_code || inquiry.id}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2 pt-2 border-t border-outline text-xs text-on-surface-variant">
          <div className="flex items-center gap-2">
            <Mail className="size-3.5 shrink-0 text-primary" />
            <span className="truncate">
              {submittedRecord?.email || inquiry.client_email || 'No email provided'}
            </span>
          </div>
          <div className="flex items-center gap-2 tabular-nums">
            <Phone className="size-3.5 shrink-0 text-primary" />
            <span className="truncate">
              {submittedRecord?.mobile || inquiry.client_phone || 'No phone provided'}
            </span>
          </div>
          {(submittedRecord?.currentCity || inquiry.client_city) && (
            <div className="flex items-center gap-2">
              <MapPin className="size-3.5 shrink-0 text-primary" />
              <span className="truncate">
                {submittedRecord?.currentCity || inquiry.client_city}
              </span>
            </div>
          )}
          {inquiry.agent_name && (
            <div className="flex items-center gap-2">
              <User className="size-3.5 shrink-0 text-primary" />
              <span className="truncate">Assigned: {inquiry.agent_name}</span>
            </div>
          )}
        </div>

        {submittedRecord && (
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-outline flex-wrap">
            <span className="text-xs font-medium text-on-surface tabular-nums truncate">
              {submittedRecord.budgetRange || 'Budget TBD'} • {submittedRecord.financingMode}
            </span>
            <Badge
              variant={
                submittedRecord.reviewStatus === 'approved'
                  ? 'success'
                  : submittedRecord.reviewStatus === 'needs_revision'
                  ? 'destructive'
                  : 'secondary'
              }
              className="text-xs"
            >
              {submittedRecord.reviewStatus === 'approved'
                ? 'Broker Approved'
                : submittedRecord.reviewStatus === 'needs_revision'
                ? 'Needs Revision'
                : 'Pending Broker Review'}
            </Badge>
          </div>
        )}
      </div>

      {/* Quick Action Tabs */}
      <div className="flex flex-col gap-4">
        <Tabs value={activeAction} onValueChange={setActiveAction} className="w-full">
          <TabsList className="grid w-full grid-cols-2 gap-1 h-auto p-1 rounded-xl bg-surface-variant border border-outline">
            <TabsTrigger
              value="details"
              className="min-h-11 w-full justify-center gap-2 px-2 py-2 rounded-lg text-xs font-semibold text-on-surface-variant hover:text-on-surface data-[state=active]:bg-surface data-[state=active]:text-primary data-[state=active]:border data-[state=active]:border-outline data-[state=active]:shadow-xs"
            >
              <ClipboardList className="size-4 shrink-0" aria-hidden="true" />
              <span>Details</span>
            </TabsTrigger>
            <TabsTrigger
              value="form"
              className="min-h-11 w-full justify-center gap-2 px-2 py-2 rounded-lg text-xs font-semibold text-on-surface-variant hover:text-on-surface data-[state=active]:bg-surface data-[state=active]:text-primary data-[state=active]:border data-[state=active]:border-outline data-[state=active]:shadow-xs"
            >
              <FileText className="size-4 shrink-0" aria-hidden="true" />
              <span>Forms</span>
            </TabsTrigger>
            <TabsTrigger
              value="schedule"
              className="min-h-11 w-full justify-center gap-2 px-2 py-2 rounded-lg text-xs font-semibold text-on-surface-variant hover:text-on-surface data-[state=active]:bg-surface data-[state=active]:text-primary data-[state=active]:border data-[state=active]:border-outline data-[state=active]:shadow-xs"
            >
              <CalendarPlus className="size-4 shrink-0" aria-hidden="true" />
              <span>Schedule</span>
            </TabsTrigger>
            <TabsTrigger
              value="suggest"
              className="min-h-11 w-full justify-center gap-2 px-2 py-2 rounded-lg text-xs font-semibold text-on-surface-variant hover:text-on-surface data-[state=active]:bg-surface data-[state=active]:text-primary data-[state=active]:border data-[state=active]:border-outline data-[state=active]:shadow-xs"
            >
              <Building2 className="size-4 shrink-0" aria-hidden="true" />
              <span>Suggest</span>
              {selectedCount > 0 && (
                <span
                  data-testid="suggest-tab-count"
                  className="inline-flex items-center justify-center min-w-5 h-5 px-1 rounded-full bg-teal-100 text-primary text-xs font-bold tabular-nums"
                >
                  {selectedCount}
                </span>
              )}
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="border-t border-outline pt-4 flex flex-col gap-4 flex-1 min-h-0">
          {activeAction === 'details' && (
            <div className="rounded-xl border border-outline bg-background p-4 flex flex-col gap-4 text-xs">
              <span className="inline-flex items-center gap-2 font-semibold uppercase tracking-wider text-on-surface-variant">
                <ClipboardList className="size-3.5 text-primary shrink-0" />
                <span>Inquiry Details</span>
              </span>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-outline">
                <div className="flex items-start gap-2 min-w-0">
                  <Wallet className="size-3.5 text-primary shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <span className="text-on-surface-variant block">Budget</span>
                    <span className="font-semibold text-on-surface tabular-nums truncate block">
                      {submittedRecord?.budgetRange ||
                        (hasSelectedProperty ? inquiry.property_price : '') ||
                        'Undecided'}
                    </span>
                  </div>
                </div>
                <div className="flex items-start gap-2 min-w-0">
                  <CreditCard className="size-3.5 text-primary shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <span className="text-on-surface-variant block">Financing</span>
                    <span className="font-semibold text-on-surface truncate block">
                      {submittedRecord?.financingMode || 'Undecided'}
                    </span>
                  </div>
                </div>
                <div className="col-span-2 flex items-start gap-2 min-w-0">
                  <Clock className="size-3.5 text-primary shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <span className="text-on-surface-variant block">Target Timeline</span>
                    <span className="font-semibold text-on-surface truncate block">
                      {submittedRecord?.purchaseTimeline || 'Undecided'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-outline">
                <QuickActionListingTab
                  inquiry={inquiry}
                  property={activeProperty}
                  propertyLinkTo={propertyLinkTo}
                  hasProperty={hasSelectedProperty}
                  embedded
                />
              </div>
            </div>
          )}

          {activeAction === 'form' && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setActiveFormModal('general')}
                  className="w-full min-h-11 justify-between px-3 text-left font-medium"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <FileText className="size-4 text-slate-600 shrink-0" />
                    <span className="truncate">General Client Detail</span>
                  </span>
                  <ChevronRight className="size-4 text-on-surface-variant shrink-0" />
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setActiveFormModal('schedule')}
                  className="w-full min-h-11 justify-between px-3 text-left font-medium"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <CalendarPlus className="size-4 text-blue-600 shrink-0" />
                    <span className="truncate">Schedule Inquiry</span>
                  </span>
                  <ChevronRight className="size-4 text-on-surface-variant shrink-0" />
                </Button>
              </div>

              {/* Scrollable Forms Inventory (Sent & Reviewed Forms) */}
              <div
                className="pt-3 border-t border-outline flex flex-col gap-2"
                data-testid="forms-inventory-section"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                    My Forms
                  </span>
                  <Badge variant="outline" className="text-xs tabular-nums">
                    {formsInventory.length}
                  </Badge>
                </div>

                {formsInventory.length === 0 ? (
                  <p className="text-xs text-on-surface-variant rounded-lg border border-outline bg-background p-3">
                    No forms sent or reviewed in this conversation yet.
                  </p>
                ) : (
                  <div
                    data-lenis-prevent="true"
                    className="max-h-72 overflow-y-auto overscroll-contain custom-scrollbar flex flex-col gap-2 pr-1"
                  >
                    {formsInventory.map((item) => {
                      const typeMeta =
                        item.formType === 'schedule'
                          ? { label: 'Viewing', border: 'border-l-blue-600', pill: 'bg-blue-50 text-blue-700 border-blue-200' }
                          : { label: 'Profile', border: 'border-l-slate-500', pill: 'bg-slate-100 text-slate-700 border-slate-200' };
                      const statusMeta =
                        item.formStatus === 'approved'
                          ? { label: 'Approved', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
                          : item.formStatus === 'rejected'
                          ? { label: 'Needs Edit', cls: 'bg-red-50 text-red-700 border-red-200' }
                          : item.formStatus === 'pending_review' || item.formStatus === 'submitted'
                          ? { label: 'Pending Review', cls: 'bg-amber-50 text-amber-800 border-amber-200' }
                          : { label: 'Sent', cls: 'bg-surface-variant text-on-surface-variant border-outline' };

                      return (
                        <Button
                          key={item.formId}
                          type="button"
                          variant="outline"
                          onClick={() => setReviewInventoryForm(item)}
                          className={`h-auto w-full p-2.5 border-l-4 ${typeMeta.border} bg-surface hover:bg-background flex flex-col items-start gap-1.5 text-left whitespace-normal`}
                        >
                          <div className="w-full flex items-center justify-between gap-1.5">
                            <span className="text-xs font-semibold text-on-surface truncate">
                              {item.formTitle}
                            </span>
                            <Badge variant="outline" className={`text-xs py-0 px-1.5 shrink-0 ${statusMeta.cls}`}>
                              {statusMeta.label}
                            </Badge>
                          </div>
                          <div className="w-full flex items-center justify-between gap-2 text-xs text-on-surface-variant">
                            <span className="truncate">
                              {item.formData?.propertyTitle || item.formData?.scheduleDate || typeMeta.label}
                            </span>
                            {item.createdAt && (
                              <span className="shrink-0 tabular-nums">
                                {new Date(item.createdAt).toLocaleDateString('en-PH', {
                                  month: 'short',
                                  day: 'numeric',
                                })}
                              </span>
                            )}
                          </div>
                        </Button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeAction === 'schedule' && (
            <div
              className="rounded-xl border border-outline bg-background p-4 flex flex-col gap-4"
              data-testid="quick-action-schedule-card"
            >
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                <CalendarPlus className="size-3.5 text-primary shrink-0" />
                <span>Schedule Appointment</span>
              </div>

              <div className="flex flex-col gap-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-on-surface-variant">Client</span>
                  <span className="font-semibold text-on-surface truncate">
                    {submittedRecord?.fullName || inquiry.client_name || 'Fill manually in modal'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-on-surface-variant">Property</span>
                  <span className="font-semibold text-on-surface truncate">
                    {activeProperty?.title || 'Select in modal'}
                  </span>
                </div>
              </div>

              <Button
                type="button"
                onClick={() => setScheduleModalOpen(true)}
                className="w-full min-h-11"
                data-testid="quick-action-create-appointment-btn"
              >
                <CalendarPlus data-icon="inline-start" />
                <span>Create Appointment</span>
              </Button>
            </div>
          )}

          {activeAction === 'suggest' && (
            <div className="rounded-xl border border-outline bg-background p-4 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                  <Building2 className="size-3.5 text-primary shrink-0" />
                  <span>Property Suggestions</span>
                </div>
                {selectedCount > 0 && (
                  <Badge variant="outline" className="text-xs tabular-nums">
                    {selectedCount}/{MAX_SUGGESTED_PROPERTIES} sent
                  </Badge>
                )}
              </div>

              <Button
                type="button"
                onClick={() => setSuggestPickerOpen(true)}
                disabled={sendingReply}
                className="w-full min-h-11"
              >
                <Search data-icon="inline-start" />
                <span>Select Property</span>
              </Button>
            </div>
          )}
        </div>
      </div>

      <NewAppointmentModal
        open={scheduleModalOpen}
        onOpenChange={setScheduleModalOpen}
        isBroker={viewerRole === 'broker'}
        currentUserId={currentUser?.id || null}
        currentUser={currentUser}
        agents={agentsList}
        properties={catalog}
        prefillInquiry={schedulePrefillInquiry}
        onCreated={() => {
          onInquiryUpdated?.();
        }}
      />

      <PropertyPickerModal
        open={suggestPickerOpen}
        onOpenChange={setSuggestPickerOpen}
        properties={catalog}
        selectedPropertyId={activeProperty?.id || ''}
        onSelect={handleSelectSuggestedProperty}
      />

      <AgentInquiryFormModal
        open={Boolean(activeFormModal)}
        onOpenChange={(open) => {
          if (!open) setActiveFormModal(null);
        }}
        formType={activeFormModal}
        inquiry={inquiry}
        property={activeProperty}
        properties={catalog}
        onSendReply={onSendReply}
        sendingReply={sendingReply}
        onInquiryUpdated={onInquiryUpdated}
      />

      <UnifiedInquiryFormModal
        open={Boolean(reviewInventoryForm)}
        onOpenChange={(open) => {
          if (!open) setReviewInventoryForm(null);
        }}
        mode="review"
        readOnly
        formCard={
          reviewInventoryForm
            ? {
                ...reviewInventoryForm,
                effectiveStatus: reviewInventoryForm.formStatus,
              }
            : null
        }
        inquiry={inquiry}
        property={activeProperty}
        properties={catalog}
        submittingExternal={sendingReply}
        canApprove={
          (viewerRole === 'broker' ||
            viewerRole === 'sales_admin' ||
            viewerRole === 'admin' ||
            viewerRole === 'agent') &&
          (reviewInventoryForm?.formStatus === 'pending_review' ||
            reviewInventoryForm?.formStatus === 'submitted')
        }
        onApproveForm={async ({ formId, formType, formData }) => {
          if (!onSendReply) return;
          const atts = [
            {
              type: 'inquiry_form_approval',
              id: `app-${formId}`,
              formId,
              formType,
              formStatus: 'approved',
              formData: { ...(formData || {}) },
            },
          ];
          await onSendReply('Approved client inquiry form and saved to Clients.', atts);
          setReviewInventoryForm(null);
        }}
        onRejectForm={async ({ formId, formType, formData, note }) => {
          if (!onSendReply) return;
          await onSendReply(
            `Requested edits on ${formType === 'schedule' ? 'Viewing Schedule' : 'Client Detail'} form: ${note}`,
            [
              {
                type: 'inquiry_form_rejection',
                id: `rej-${formId}-${Date.now()}`,
                formId,
                formType,
                formStatus: 'rejected',
                reviewNote: note,
                rejectedAt: new Date().toISOString(),
                formData: { ...(formData || {}) },
              },
            ]
          );
          setReviewInventoryForm(null);
        }}
      />
    </div>
  );
}
