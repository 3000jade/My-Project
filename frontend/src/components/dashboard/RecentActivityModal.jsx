import React, { useState, useEffect, useCallback } from 'react';
import { History, RefreshCw, AlertCircle, Clock } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  Spinner,
} from '@/components/ui';
import { Button } from '@/components/ui/button';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { auditService } from '@/services/auditService';
import { cn } from '@/utils/cn';

const ACTION_LABELS = {
  'property.created': 'Property Created',
  'property.updated': 'Property Updated',
  'property.deleted': 'Property Deleted',
  'property.edit_approved': 'Property Edit Approved',
  'property.status_changed': 'Property Status Updated',
  'property.sold': 'Property Marked Sold',
  'inquiry.created': 'Inquiry Submitted',
  'inquiry.assigned': 'Inquiry Assigned',
  'inquiry.form_sent': 'Form Sent',
  'inquiry.form_submitted': 'Form Submitted',
  'inquiry.reservation_kyc_submitted': 'Reservation Submitted',
  'inquiry.reservation_kyc_reviewed': 'Reservation Reviewed',
  'inquiry.closed': 'Inquiry Closed',
  'appointment.created': 'Appointment Scheduled',
  'appointment.updated': 'Appointment Updated',
  'appointment.deleted': 'Appointment Cancelled',
  'client.created': 'Client Added',
  'client.updated': 'Client Updated',
  'sale.created': 'Sale Recorded',
  'sale.updated': 'Sale Updated',
  'agent.verified': 'Agent Verified',
  'agent.updated': 'Agent Updated',
  'profile.updated': 'Profile Updated',
  'auth.login': 'Signed In',
  'auth.logout': 'Signed Out',
  'auth.password_updated': 'Password Updated',
  'cms.updated': 'Website Content Updated',
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RAW_HTTP_REGEX = /^(GET|POST|PUT|PATCH|DELETE)\s+\//i;

function toTitleCase(raw = '') {
  return String(raw)
    .replace(/[._-]+/g, ' ')
    .trim()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function formatAction(eventType) {
  if (!eventType) return 'Activity';
  const key = String(eventType).toLowerCase();
  return ACTION_LABELS[key] || toTitleCase(key);
}

function resolveItemTitle(item) {
  const next = item?.newValues && typeof item.newValues === 'object' ? item.newValues : {};
  const prev = item?.previousValues && typeof item.previousValues === 'object' ? item.previousValues : {};
  const candidates = [
    item?.targetTitle,
    next.property_title,
    next.title,
    next.full_name,
    next.agent_name,
    next.client_name,
    next.slug,
    prev.property_title,
    prev.title,
  ];
  for (const c of candidates) {
    const text = String(c || '').trim();
    if (text && !UUID_REGEX.test(text)) return text;
  }
  const rawId = String(item?.targetId || '').trim();
  if (rawId.includes('@')) return rawId.toLowerCase();
  if (rawId && !UUID_REGEX.test(rawId) && rawId.length <= 36) return toTitleCase(rawId);
  return toTitleCase(item?.targetType || 'Account');
}

function resolveSummary(item) {
  const reason = String(item?.reason || '').trim();
  if (reason && !RAW_HTTP_REGEX.test(reason)) return reason;
  return '';
}

function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return `${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} · ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
}

export default function RecentActivityModal({ open, onOpenChange }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadActivity = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await auditService.getMyRecentActivity(50);
      setItems(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || 'Unable to load your recent activity.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      loadActivity();
    }
  }, [open, loadActivity]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl bg-surface border border-outline rounded-xl p-0 overflow-hidden flex flex-col max-h-[85vh]">
        <DialogHeader className="p-5 sm:p-6 border-b border-outline flex flex-row items-start justify-between gap-3 space-y-0">
          <div className="min-w-0 pr-6">
            <DialogTitle className="text-lg font-bold text-on-surface flex items-center gap-2">
              <History className="size-5 text-primary shrink-0" aria-hidden="true" />
              <span>Recent Activity</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-on-surface-variant mt-1">
              Your latest actions across properties, inquiries, calendar, and account settings.
            </DialogDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={loadActivity}
            disabled={loading}
            aria-label="Refresh recent activity"
            className="h-9 px-3 gap-1.5 shrink-0 mr-6"
          >
            <RefreshCw
              className={cn('size-3.5 text-on-surface-variant', loading && 'motion-safe:animate-spin')}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </Button>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto p-5 sm:p-6" data-lenis-prevent="true">
          {error && (
            <Alert variant="destructive" className="mb-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                <div>
                  <AlertTitle>Could not load activity</AlertTitle>
                  <AlertDescription>{error}</AlertDescription>
                </div>
              </div>
              <Button type="button" size="sm" variant="outline" onClick={loadActivity} className="h-9 shrink-0">
                Retry
              </Button>
            </Alert>
          )}

          {loading ? (
            <div className="py-10">
              <Spinner centered size="md" text="Loading recent activity..." />
            </div>
          ) : items.length === 0 ? (
            <div className="py-10 text-center flex flex-col items-center gap-2">
              <History className="size-8 text-on-surface-variant/50" aria-hidden="true" />
              <p className="text-sm font-medium text-on-surface">No recent activity yet</p>
              <p className="text-xs text-on-surface-variant max-w-xs">
                Actions you take across the portal will appear here automatically.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-outline border border-outline rounded-lg bg-surface overflow-hidden">
              {items.map((item) => {
                const title = resolveItemTitle(item);
                const summary = resolveSummary(item);
                const isDenied = item.outcome === 'denied';
                return (
                  <li key={item.id} className="p-3.5 sm:p-4 hover:bg-background/60 transition-colors">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 flex flex-col gap-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={cn(
                              'inline-flex items-center px-2 py-0.5 rounded-sm text-xs font-medium border',
                              isDenied
                                ? 'bg-red-50 text-red-700 border-red-200'
                                : 'bg-teal-50 text-primary border-teal-200'
                            )}
                          >
                            {formatAction(item.eventType)}
                          </span>
                          <span className="text-sm font-semibold text-on-surface truncate">
                            {title}
                          </span>
                        </div>
                        {summary && (
                          <p className="text-xs text-on-surface-variant leading-relaxed">
                            {summary}
                          </p>
                        )}
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs text-on-surface-variant tabular-nums whitespace-nowrap shrink-0 mt-0.5">
                        <Clock className="size-3.5" aria-hidden="true" />
                        {formatDateTime(item.createdAt)}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <DialogFooter className="px-5 py-3.5 border-t border-outline bg-background/50">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="h-11"
          >
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
