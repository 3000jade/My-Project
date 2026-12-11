import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Inbox, Eye, ArrowRight } from 'lucide-react';
import PageHeader from '../dashboard/PageHeader';
import DataTable from '../dashboard/DataTable';
import StatusBadge from '../dashboard/StatusBadge';
import InquiryFilterToolbar from './InquiryFilterToolbar';
import InquiryInboxSplitView from './InquiryInboxSplitView';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  KpiCard,
  Badge,
  Alert,
  AlertTitle,
  AlertDescription,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  ShadcnButton as Button,
  Tabs,
  TabsList,
  TabsTrigger,
  Toaster,
} from '../ui';
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
  EmptyContent,
} from '../ui/empty';
import { TableSkeleton } from '../dashboard/skeletons';

export default function InquiryOverviewShell({
  testId,
  title,
  subtitle,
  breadcrumbs,
  onRefresh,
  loading = false,
  error = null,
  kpis = [],
  kpiTestId,
  queueTabs = [],
  activeTab,
  onTabChange,
  tabsTestId,
  searchValue = '',
  onSearchChange,
  searchPlaceholder = 'Search inquiries...',
  filters = [],
  sortBy = 'newest',
  onSortChange,
  onResetFilters,
  items = [],
  columns = [],
  basePath = '/inquiries',
  onOpenItem,
  renderQuickView,
  viewerRole = 'agent',
  onSendReply,
  sendingReply = false,
  onConnectSession,
  connectingSession = false,
  typingByInquiryId = {},
  onTypingChange,
  initialSelectedId = null,
  defaultViewMode = 'table',
  reassignedByInquiryId = {},
  onInviteBroker,
  invitingBroker = false,
  onJoinBroker,
  joiningBroker = false,
  onSelectInquiry,
  onInquiryUpdated,
}) {
  const [quickViewItem, setQuickViewItem] = useState(null);
  const viewMode = defaultViewMode;

  const mergedFilters = filters;

  const filterToolbarEl = (
    <InquiryFilterToolbar
      searchValue={searchValue}
      onSearchChange={onSearchChange}
      searchPlaceholder={searchPlaceholder}
      filters={mergedFilters}
      sortBy={sortBy}
      onSortChange={onSortChange}
      onResetFilters={onResetFilters}
      layout={viewMode === 'table' ? 'inline' : 'stacked'}
    />
  );

  const tableColumns = [
    ...columns,
    {
      header: 'Actions',
      className: 'text-right',
      render: (row) => (
        <div
          className="inline-flex items-center justify-end gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          {renderQuickView && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setQuickViewItem(row)}
              aria-label={`Quick view inquiry ${row.client_name || row.property_title || row.id}`}
              className="min-h-11 sm:min-h-9 px-3 gap-1"
            >
              <Eye className="size-3.5" />
              <span className="hidden sm:inline">Quick View</span>
            </Button>
          )}
          {onOpenItem ? (
            <Button
              type="button"
              size="sm"
              onClick={() => onOpenItem(row)}
              className="min-h-11 sm:min-h-9"
            >
              <span>Open</span>
              <ArrowRight data-icon="inline-end" />
            </Button>
          ) : (
            <Button asChild size="sm" className="min-h-11 sm:min-h-9">
              <Link to={`${basePath}/${row.id}`}>
                <span>Open</span>
                <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
          )}
        </div>
      ),
    },
  ];

  const queueTabsEl =
    queueTabs.length > 0 && onTabChange ? (
      <div className="w-full min-w-0 overflow-x-auto">
        <Tabs
          value={activeTab ?? queueTabs[0]?.value ?? 'ALL'}
          onValueChange={onTabChange}
          data-testid={tabsTestId}
        >
          <TabsList
            className={
              viewMode === 'split'
                ? 'flex w-full flex-wrap items-center justify-start gap-1 h-auto p-1 rounded-xl bg-surface-variant border border-outline'
                : 'inline-flex w-max min-w-full sm:min-w-0 sm:w-auto items-center justify-start gap-1 h-auto p-1 rounded-xl bg-surface-variant border border-outline'
            }
          >
            {queueTabs.map((tab) => (
              <TabsTrigger
                key={tab.value}
                value={tab.value}
                className={
                  viewMode === 'split'
                    ? 'min-h-8 px-2.5 py-1 rounded-lg text-xs font-semibold text-on-surface-variant hover:text-on-surface data-[state=active]:bg-surface data-[state=active]:text-primary data-[state=active]:border data-[state=active]:border-outline data-[state=active]:shadow-xs'
                    : 'min-h-11 px-4 py-2 rounded-lg text-xs font-semibold text-on-surface-variant hover:text-on-surface data-[state=active]:bg-surface data-[state=active]:text-primary data-[state=active]:border data-[state=active]:border-outline data-[state=active]:shadow-xs'
                }
              >
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>
    ) : null;

  return (
    <div className="flex flex-col gap-4 w-full min-w-0 max-w-full font-sans" data-testid={testId}>
      <Toaster />
      <PageHeader
        title={title}
        subtitle={subtitle}
        breadcrumbs={breadcrumbs}
        className="mb-0"
      />

      {viewMode === 'table' && kpis.length > 0 && (
        <div data-testid={kpiTestId} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {kpis.map((kpi, idx) => (
            <KpiCard key={idx} size="md" {...kpi} />
          ))}
        </div>
      )}

      {error && (
        <Alert variant="destructive" className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AlertCircle className="size-4 shrink-0" />
            <div>
              <AlertTitle>Inquiry Sync Error</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </div>
          </div>
          {onRefresh && (
            <Button
              type="button"
              size="sm"
              variant="destructive"
              onClick={onRefresh}
              className="min-h-11 sm:min-h-9"
            >
              Retry
            </Button>
          )}
        </Alert>
      )}

      <div className="flex flex-col gap-4">
        {viewMode === 'table' && queueTabsEl}
        {viewMode === 'table' && filterToolbarEl}

        {loading ? (
          viewMode === 'split' ? (
            <div
              data-testid="split-inbox-skeleton"
              className="grid grid-cols-1 md:grid-cols-12 h-[calc(100dvh-12rem)] min-h-96 rounded-xl border border-outline bg-surface overflow-hidden md:divide-x md:divide-outline animate-pulse motion-reduce:animate-none"
            >
              <div className="md:col-span-5 xl:col-span-3 p-4 flex flex-col gap-4">
                <div className="h-10 rounded-lg bg-slate-200/70" />
                <div className="h-16 rounded-lg bg-slate-200/60" />
                <div className="h-16 rounded-lg bg-slate-200/60" />
                <div className="h-16 rounded-lg bg-slate-200/60" />
              </div>
              <div className="hidden md:flex md:col-span-7 xl:col-span-6 p-4 flex-col justify-between">
                <div className="h-10 rounded-lg bg-slate-200/70" />
                <div className="h-12 rounded-lg bg-slate-200/60" />
              </div>
              <div className="hidden xl:flex xl:col-span-3 p-4 flex-col gap-4">
                <div className="h-24 rounded-lg bg-slate-200/60" />
                <div className="h-10 rounded-lg bg-slate-200/70" />
              </div>
            </div>
          ) : (
            <TableSkeleton rows={5} />
          )
        ) : viewMode === 'split' ? (
          <InquiryInboxSplitView
            items={items}
            viewerRole={viewerRole}
            basePath={basePath}
            initialSelectedId={initialSelectedId}
            onSendReply={onSendReply}
            sendingReply={sendingReply}
            onConnectSession={onConnectSession}
            connectingSession={connectingSession}
            typingByInquiryId={typingByInquiryId}
            onTypingChange={onTypingChange}
            onResetFilters={onResetFilters}
            queueTabs={queueTabsEl}
            filterToolbar={filterToolbarEl}
            onSelectInquiry={onSelectInquiry}
            reassignedByInquiryId={reassignedByInquiryId}
            onInviteBroker={onInviteBroker}
            invitingBroker={invitingBroker}
            onJoinBroker={onJoinBroker}
            joiningBroker={joiningBroker}
            onInquiryUpdated={onInquiryUpdated}
          />
        ) : items.length === 0 ? (
          <Card className="bg-surface border border-outline shadow-xs">
            <CardContent className="p-0">
              <Empty className="p-10">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Inbox />
                  </EmptyMedia>
                  <EmptyTitle>No inquiries found</EmptyTitle>
                  <EmptyDescription>
                    Try switching queue tabs or clearing your search and filters.
                  </EmptyDescription>
                </EmptyHeader>
                {onResetFilters && (
                  <EmptyContent>
                    <Button type="button" onClick={onResetFilters} className="min-h-11">
                      Reset Filters
                    </Button>
                  </EmptyContent>
                )}
              </Empty>
            </CardContent>
          </Card>
        ) : (
          <Card className="bg-surface border border-outline overflow-hidden shadow-xs">
            <CardHeader className="px-4 py-3 border-b border-outline bg-background flex flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CardTitle className="text-xs font-semibold uppercase tracking-wider text-on-surface">
                  Inquiry Overview
                </CardTitle>
                <Badge variant="outline" className="tabular-nums">
                  {items.length} {items.length === 1 ? 'thread' : 'threads'}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <DataTable
                columns={tableColumns}
                data={items}
                onRowClick={(row) => onOpenItem && onOpenItem(row)}
              />
            </CardContent>
          </Card>
        )}
      </div>

      {/* Quick-View Modal */}
      {quickViewItem && renderQuickView && (
        <Dialog open={Boolean(quickViewItem)} onOpenChange={(open) => !open && setQuickViewItem(null)}>
          <DialogContent
            data-testid="inquiry-quick-view-modal"
            className="max-w-3xl max-h-[85vh] overflow-y-auto bg-surface border border-outline text-on-surface"
          >
            <DialogHeader className="pr-8">
              <div className="flex flex-wrap items-center gap-2">
                <DialogTitle className="text-lg font-bold text-on-surface">
                  {quickViewItem.client_name || quickViewItem.property_title || 'Inquiry Preview'}
                </DialogTitle>
                <StatusBadge status={quickViewItem.status} />
              </div>
              <DialogDescription>
                Ref: {quickViewItem.reference_code || quickViewItem.id} •{' '}
                {quickViewItem.property_title || 'Property Inquiry'}
              </DialogDescription>
            </DialogHeader>

            <div className="py-1">{renderQuickView(quickViewItem)}</div>

            <DialogFooter className="gap-2 pt-3 border-t border-outline">
              <Button
                type="button"
                variant="outline"
                onClick={() => setQuickViewItem(null)}
                className="h-11"
              >
                Close
              </Button>
              {onOpenItem && (
                <Button
                  type="button"
                  onClick={() => {
                    const target = quickViewItem;
                    setQuickViewItem(null);
                    onOpenItem(target);
                  }}
                  className="h-11"
                >
                  <span>Open in Inbox</span>
                  <ArrowRight data-icon="inline-end" />
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
