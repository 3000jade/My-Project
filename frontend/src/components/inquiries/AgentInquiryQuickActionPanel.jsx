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
import { PropertyPickerModal } from '@/components/appointments/VisualAssignmentPickers';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
import QuickActionListingTab from './QuickActionListingTab';
import QuickActionScheduleTab from './QuickActionScheduleTab';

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
  onPipelineChange,
  onInquiryUpdated,
}) {
  const [activeAction, setActiveAction] = useState('details');
  const [activeFormModal, setActiveFormModal] = useState(null);
  const [suggestPickerOpen, setSuggestPickerOpen] = useState(false);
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
            <div className="flex flex-col gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setActiveFormModal('general')}
                className="w-full min-h-11 justify-between px-3 text-left font-medium"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <FileText className="size-4 text-primary shrink-0" />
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
                  <CalendarPlus className="size-4 text-primary shrink-0" />
                  <span className="truncate">Schedule Inquiry</span>
                </span>
                <ChevronRight className="size-4 text-on-surface-variant shrink-0" />
              </Button>

              <Button
                type="button"
                variant="outline"
                onClick={() => setActiveFormModal('reservation')}
                className="w-full min-h-11 justify-between px-3 text-left font-medium"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <BookmarkCheck className="size-4 text-primary shrink-0" />
                  <span className="truncate">Reservation Inquiry</span>
                </span>
                <ChevronRight className="size-4 text-on-surface-variant shrink-0" />
              </Button>
            </div>
          )}

          {activeAction === 'schedule' && (
            <QuickActionScheduleTab
              inquiry={inquiry}
              viewerRole={viewerRole}
              property={activeProperty}
              onPipelineChange={onPipelineChange}
              onSendReply={onSendReply}
              onOpenScheduleForm={() => setActiveFormModal('schedule')}
            />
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
        onPipelineChange={onPipelineChange}
        onInquiryUpdated={onInquiryUpdated}
      />
    </div>
  );
}
