import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CalendarPlus,
  Columns3,
  FileText,
  Search,
  Table2,
} from 'lucide-react';
import StatusBadge from '@/components/dashboard/StatusBadge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { mockProperties } from '@/mockData/mockProperties';
import { propertyService } from '@/services/propertyService';
import {
  MAX_SUGGESTED_PROPERTIES,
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
  showOpenFullLink = false,
  fullInquiryPath = null,
  viewMode = 'split',
  onViewModeChange,
}) {
  const [activeTab, setActiveTab] = useState('listing');
  const [catalog, setCatalog] = useState(() => mockProperties.map(normalizePropertyRecord));
  const [selectedCount, setSelectedCount] = useState(
    () => loadInquirySuggestions(inquiry?.id).length
  );

  useEffect(() => {
    setSelectedCount(loadInquirySuggestions(inquiry?.id).length);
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
      {/* View Mode Switcher (when hosted inside Overview Split Inbox) */}
      {onViewModeChange && (
        <div className="grid grid-cols-2 gap-1 rounded-lg border border-outline bg-background p-1">
          <Button
            type="button"
            variant={viewMode === 'split' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => onViewModeChange('split')}
            className="min-h-9 px-2.5 gap-1.5 text-xs"
          >
            <Columns3 className="size-3.5 shrink-0" />
            <span>Split Inbox</span>
          </Button>
          <Button
            type="button"
            variant={viewMode === 'table' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => onViewModeChange('table')}
            className="min-h-9 px-2.5 gap-1.5 text-xs"
          >
            <Table2 className="size-3.5 shrink-0" />
            <span>Table</span>
          </Button>
        </div>
      )}

      {/* Client Identity Strip */}
      <div className="flex items-center gap-3">
        <Avatar size="lg">
          <AvatarFallback className="bg-teal-100 text-primary font-semibold">
            {getInitials(inquiry.client_name)}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-on-surface text-sm truncate">
            {inquiry.client_name || 'Client Inquiry'}
          </p>
          <div className="flex items-center gap-2 mt-1 flex-wrap">
            <StatusBadge status={inquiry.status || 'NEW'} />
            <span className="text-xs text-on-surface-variant tabular-nums">
              {inquiry.reference_code || inquiry.id}
            </span>
          </div>
        </div>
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

      {showOpenFullLink && fullInquiryPath && (
        <Button asChild variant="outline" className="w-full min-h-11 mt-1">
          <Link to={fullInquiryPath}>
            <span>Open Full Inquiry Workspace</span>
            <ArrowRight data-icon="inline-end" />
          </Link>
        </Button>
      )}
    </div>
  );
}
