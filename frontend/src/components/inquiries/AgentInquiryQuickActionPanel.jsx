import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CalendarPlus,
  FileText,
  Mail,
  MapPin,
  Phone,
  Search,
  User,
} from 'lucide-react';
import StatusBadge from '@/components/dashboard/StatusBadge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { mockProperties } from '@/mockData/mockProperties';
import { propertyService } from '@/services/propertyService';
import {
  CLIENT_RECORDS_UPDATED_EVENT,
  MAX_SUGGESTED_PROPERTIES,
  getSubmittedClientRecord,
  loadInquirySuggestions,
  normalizePropertyRecord,
} from './inquiryAutoFillHelper';
import QuickActionListingTab from './QuickActionListingTab';
import QuickActionSuggestionsTab from './QuickActionSuggestionsTab';
import QuickActionScheduleTab from './QuickActionScheduleTab';
import QuickActionInquiryFormTab from './QuickActionInquiryFormTab';

function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'IN';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function AgentInquiryQuickActionPanel({
  inquiry = null,
  propertyLinkTo = null,
  onSendReply,
  sendingReply = false,
  onPipelineChange,
}) {
  const [activeTab, setActiveTab] = useState('listing');
  const [catalog, setCatalog] = useState(() => mockProperties.map(normalizePropertyRecord));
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

  const activeProperty = useMemo(() => {
    if (!inquiry) return null;
    const matchById = catalog.find((p) => String(p.id) === String(inquiry.property_id));
    if (matchById) return matchById;
    const matchByTitle = inquiry.property_title
      ? catalog.find(
          (p) => String(p.title).toLowerCase() === String(inquiry.property_title).toLowerCase()
        )
      : null;
    if (matchByTitle) return matchByTitle;
    return normalizePropertyRecord({
      id: inquiry.property_id || 'listing-1',
      title: inquiry.property_title || 'Property Inquiry',
      price: inquiry.property_price || 'Price upon request',
      location: inquiry.property_location || inquiry.location || 'Metro Manila',
    });
  }, [catalog, inquiry]);

  if (!inquiry) return null;

  return (
    <div
      className="flex flex-col gap-4"
      data-testid="agent-inquiry-quick-action-panel"
    >
      {/* Full Client Details at Top */}
      <div className="rounded-xl border border-outline bg-background p-3 flex flex-col gap-2.5">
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
            <div className="flex items-center gap-1.5 mt-1 flex-wrap">
              <StatusBadge status={inquiry.status || 'NEW'} />
              <span className="text-xs text-on-surface-variant tabular-nums">
                {inquiry.reference_code || inquiry.id}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-1.5 pt-2 border-t border-outline text-xs text-on-surface-variant">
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

      {/* 4-Tab Quick Action Control Plane */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full flex flex-col gap-3">
        <TabsList className="grid grid-cols-4 w-full h-auto p-1 bg-background border border-outline">
          <TabsTrigger
            value="listing"
            className="flex flex-col items-center gap-1 py-2 px-1 text-xs font-semibold min-h-11"
          >
            <Building2 className="size-3.5 shrink-0" />
            <span>Listing</span>
          </TabsTrigger>
          <TabsTrigger
            value="suggest"
            className="flex flex-col items-center gap-1 py-2 px-1 text-xs font-semibold min-h-11"
          >
            <Search className="size-3.5 shrink-0" />
            <span className="tabular-nums">
              Suggest{selectedCount > 0 ? ` (${selectedCount}/${MAX_SUGGESTED_PROPERTIES})` : ''}
            </span>
          </TabsTrigger>
          <TabsTrigger
            value="schedule"
            className="flex flex-col items-center gap-1 py-2 px-1 text-xs font-semibold min-h-11"
          >
            <CalendarPlus className="size-3.5 shrink-0" />
            <span>Schedule</span>
          </TabsTrigger>
          <TabsTrigger
            value="form"
            className="flex flex-col items-center gap-1 py-2 px-1 text-xs font-semibold min-h-11"
          >
            <FileText className="size-3.5 shrink-0" />
            <span>Form</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="listing" className="mt-0">
          <QuickActionListingTab
            inquiry={inquiry}
            property={activeProperty}
            propertyLinkTo={propertyLinkTo}
          />
        </TabsContent>

        <TabsContent value="suggest" className="mt-0">
          <QuickActionSuggestionsTab
            inquiry={inquiry}
            properties={catalog}
            onSendReply={onSendReply}
            sendingReply={sendingReply}
            onSelectionCountChange={setSelectedCount}
          />
        </TabsContent>

        <TabsContent value="schedule" className="mt-0">
          <QuickActionScheduleTab
            inquiry={inquiry}
            property={activeProperty}
            onPipelineChange={onPipelineChange}
            onSendReply={onSendReply}
          />
        </TabsContent>

        <TabsContent value="form" className="mt-0">
          <QuickActionInquiryFormTab
            inquiry={inquiry}
            property={activeProperty}
            onSendReply={onSendReply}
            sendingReply={sendingReply}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
