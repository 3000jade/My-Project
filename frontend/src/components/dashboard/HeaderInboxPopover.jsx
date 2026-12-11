import React, { useState } from 'react';
import { Inbox, RefreshCw, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from '@/components/ui/empty';
import { formatNotificationTime } from '../../services/notificationService';
import { cn } from '@/utils/cn';

function isItemUnread(item, role) {
  if (role === 'sales_admin' || role === 'admin') {
    return true;
  }
  const st = String(item?.status || '').toUpperCase();
  return st === 'NEW' || st === 'REOPENED';
}

function getSenderName(item, role) {
  if (role === 'sales_admin' || role === 'admin') {
    return item?.buyer_name || item?.client_name || item?.agent_name || 'Pending Transaction';
  }
  return (
    item?.client_name ||
    item?.sender_name ||
    item?.full_name ||
    item?.email ||
    'Client Inquiry'
  );
}

function getInitials(name) {
  const parts = String(name || 'IN').trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return String(name || 'IN').slice(0, 2).toUpperCase();
}

function getStatusBadgeClass(status) {
  const st = String(status || '').toUpperCase();
  if (st === 'NEW' || st === 'PENDING_REVIEW') {
    return 'bg-amber-50 text-amber-700 border-amber-200';
  }
  if (st === 'REOPENED') {
    return 'bg-blue-50 text-blue-700 border-blue-200';
  }
  if (st === 'RESOLVED' || st === 'CLOSED') {
    return 'bg-slate-100 text-slate-600 border-slate-200';
  }
  return 'bg-teal-50 text-primary border-teal-200';
}

export default function HeaderInboxPopover({
  role = 'broker',
  items = [],
  unreadCount = 0,
  loading = false,
  isActive = false,
  onRefresh,
  onSelectItem,
  onOpenFullInbox,
}) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState('UNREAD');

  const unreadItems = items.filter((item) => isItemUnread(item, role));
  const visibleItems = (filter === 'UNREAD' ? unreadItems : items).slice(0, 10);
  const badgeLabel = unreadCount > 9 ? '9+' : String(unreadCount);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            data-testid="header-inbox-button"
            aria-label={`Inbox${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
            className={cn(
              'size-10 rounded-lg relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20',
              isActive
                ? 'bg-teal-50 text-primary hover:bg-teal-50 hover:text-primary'
                : 'text-slate-700 hover:text-on-surface hover:bg-surface-variant'
            )}
          />
        }
      >
        <Inbox className="size-5" />
        {unreadCount > 0 && (
          <span
            data-testid="inbox-unread-badge"
            className="absolute -top-0.5 -right-0.5 min-w-5 h-5 px-1 rounded-full bg-orange-600 text-white text-xs font-bold leading-none inline-flex items-center justify-center ring-2 ring-surface shadow-xs tabular-nums"
          >
            {badgeLabel}
          </span>
        )}
      </PopoverTrigger>

      <PopoverContent
        align="end"
        positionMethod="fixed"
        className="w-88 sm:w-96 p-0 rounded-xl border border-outline bg-surface shadow-xl overflow-hidden font-sans"
      >
        {/* Header: Title + Refresh + Unread / All Tabs */}
        <div className="p-4 border-b border-outline bg-background flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-on-surface">
                Inbox
              </span>
              {unreadCount > 0 && (
                <Badge variant="outline" className="bg-amber-100 text-amber-900 border-amber-300 font-semibold tabular-nums">
                  {unreadCount} unread
                </Badge>
              )}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => onRefresh?.()}
              disabled={loading}
              aria-label="Refresh inbox"
              title="Refresh inbox"
            >
              <RefreshCw className={cn('size-4', loading && 'motion-safe:animate-spin')} />
            </Button>
          </div>

          <Tabs value={filter} onValueChange={setFilter} className="w-full">
            <TabsList className="w-full grid grid-cols-2 bg-surface-variant border border-outline p-0.5 h-9">
              <TabsTrigger
                value="UNREAD"
                className="text-xs font-semibold h-8 text-slate-700 data-[state=active]:bg-surface data-[state=active]:text-on-surface data-[state=active]:shadow-xs"
              >
                Unread ({unreadItems.length})
              </TabsTrigger>
              <TabsTrigger
                value="ALL"
                className="text-xs font-semibold h-8 text-slate-700 data-[state=active]:bg-surface data-[state=active]:text-on-surface data-[state=active]:shadow-xs"
              >
                All ({items.length})
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {/* Inquiry List */}
        <div
          className="max-h-80 overflow-y-auto overscroll-contain divide-y divide-outline"
          data-lenis-prevent="true"
        >
          {loading && items.length === 0 ? (
            <div className="p-4 flex flex-col gap-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-14 w-full rounded-lg" />
              ))}
            </div>
          ) : visibleItems.length === 0 ? (
            <Empty className="p-6">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Inbox />
                </EmptyMedia>
                <EmptyTitle className="text-sm">
                  {filter === 'UNREAD' ? 'All caught up' : 'No messages yet'}
                </EmptyTitle>
                <EmptyDescription className="text-xs">
                  {filter === 'UNREAD'
                    ? 'No unread inquiries waiting for a reply.'
                    : 'Client inquiries and conversation threads will appear here.'}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            visibleItems.map((item) => {
              const unread = isItemUnread(item, role);
              const senderName = getSenderName(item, role);
              const propertyTitle =
                item?.property?.title ||
                item?.property_title ||
                item?.subject ||
                'Property Inquiry';
              const snippet =
                item?.latest_message ||
                item?.message ||
                item?.notes ||
                propertyTitle;
              const timestamp = item?.updated_at || item?.created_at;

              return (
                <Button
                  key={item.id || `${senderName}-${timestamp}`}
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setOpen(false);
                    onSelectItem?.(item);
                  }}
                  className={cn(
                    'w-full h-auto justify-start rounded-none p-3.5 flex items-start gap-3 text-left whitespace-normal transition-colors',
                    unread
                      ? 'bg-teal-50/80 hover:bg-teal-100/60 border-l-2 border-l-primary'
                      : 'bg-surface hover:bg-background'
                  )}
                >
                  <div className="size-9 rounded-full bg-teal-50 text-primary border border-teal-200 flex items-center justify-center text-xs font-semibold shrink-0 mt-0.5">
                    {getInitials(senderName)}
                  </div>

                  <div className="flex-1 min-w-0 flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={cn(
                          'text-sm text-on-surface truncate',
                          unread ? 'font-semibold' : 'font-medium'
                        )}
                      >
                        {senderName}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {item?.status && (
                          <Badge
                            variant="outline"
                            className={cn('text-xs capitalize', getStatusBadgeClass(item.status))}
                          >
                            {String(item.status).replace(/_/g, ' ').toLowerCase()}
                          </Badge>
                        )}
                        {unread && (
                          <span
                            className="size-2 rounded-full bg-primary shrink-0"
                            aria-label="Unread"
                          />
                        )}
                      </div>
                    </div>

                    <p className="text-xs font-medium text-on-surface truncate">
                      {propertyTitle}
                    </p>
                    <p className="text-xs text-slate-600 line-clamp-1">
                      {snippet}
                    </p>
                    {timestamp && (
                      <span className="text-xs text-slate-600 tabular-nums">
                        {formatNotificationTime(timestamp)}
                      </span>
                    )}
                  </div>
                </Button>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-outline bg-background flex items-center justify-between">
          <span className="text-xs text-on-surface-variant">
            {items.length > 10 ? `Showing 10 of ${items.length}` : `${items.length} total`}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setOpen(false);
              onOpenFullInbox?.();
            }}
            className="text-primary hover:text-primary-hover font-semibold"
          >
            <span>Open Full Inbox</span>
            <ArrowRight data-icon="inline-end" />
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
