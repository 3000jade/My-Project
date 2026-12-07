import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, ArrowRight, Circle } from 'lucide-react';
import { SectionStack, BentoGrid, BentoMain, BentoRail } from '@/components/ui/layout/LayoutPrimitives';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from '@/components/ui/empty';
import { ACTION_LABELS } from '@/constants/uiLabels';
import { notificationService, formatNotificationTime } from '@/services/notificationService';

export default function SalesAdminNotifications() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('ALL');
  const [prefs, setPrefs] = useState({
    newReservations: true,
    slaOverdue: true,
    revisions: true,
  });

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await notificationService.getNotifications();
      setItems(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err?.message || 'Unable to load notifications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const unreadCount = useMemo(() => items.filter((n) => !n.is_read).length, [items]);

  const filtered = useMemo(() => {
    return items.filter((n) => {
      if (tab === 'UNREAD') return !n.is_read;
      if (tab === 'SALES') return n.type === 'sale' || n.type === 'verification';
      if (tab === 'INQUIRIES') return n.type === 'inquiry' || n.type === 'appointment';
      return true;
    });
  }, [items, tab]);

  const handleMarkRead = async (id) => {
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    try {
      await notificationService.markAsRead(id);
    } catch {
      // Optimistic state retained
    }
  };

  const handleMarkAllRead = async () => {
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    try {
      await notificationService.markAllAsRead();
    } catch {
      // Optimistic state retained
    }
  };

  return (
    <SectionStack gap="6" data-testid="sales-admin-notifications">
      <BentoGrid>
        <BentoMain>
          <Card className="bg-surface border border-outline rounded-xl shadow-xs">
            <CardHeader className="flex flex-col gap-4 pb-4 border-b border-outline">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <CardTitle className="text-lg font-semibold">
                    Sales &amp; Compliance Alerts
                  </CardTitle>
                  <CardDescription>
                    Real-time updates on reservation submissions and follow-ups
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  disabled={unreadCount === 0}
                  onClick={handleMarkAllRead}
                  className="h-10 shrink-0"
                >
                  <CheckCheck className="size-4 mr-2" />
                  <span>Mark All Read</span>
                </Button>
              </div>

              <Tabs value={tab} onValueChange={setTab}>
                <TabsList>
                  <TabsTrigger value="ALL">All ({items.length})</TabsTrigger>
                  <TabsTrigger value="UNREAD">Unread ({unreadCount})</TabsTrigger>
                  <TabsTrigger value="SALES">Reservations &amp; Sales</TabsTrigger>
                  <TabsTrigger value="INQUIRIES">Inquiries</TabsTrigger>
                </TabsList>
              </Tabs>
            </CardHeader>

            <CardContent className="p-0">
              {loading ? (
                <div className="p-6 flex flex-col gap-3">
                  {[0, 1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-16 w-full" />
                  ))}
                </div>
              ) : error ? (
                <div className="p-6">
                  <Alert variant="destructive">
                    <AlertDescription className="flex items-center justify-between gap-4">
                      <span>{error}</span>
                      <Button type="button" variant="outline" size="sm" onClick={loadNotifications}>
                        {ACTION_LABELS.retry}
                      </Button>
                    </AlertDescription>
                  </Alert>
                </div>
              ) : filtered.length === 0 ? (
                <div className="p-8">
                  <Empty>
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <Bell className="size-6 text-primary" />
                      </EmptyMedia>
                      <EmptyTitle>No notifications here</EmptyTitle>
                      <EmptyDescription>
                        You are all caught up on alerts in this category.
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                </div>
              ) : (
                <div className="divide-y divide-outline">
                  {filtered.map((n) => (
                    <div
                      key={n.id}
                      className={`p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        !n.is_read ? 'bg-teal-50/40' : 'bg-surface'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <Circle
                          className={`size-2.5 mt-1.5 shrink-0 ${
                            !n.is_read ? 'fill-primary text-primary' : 'fill-slate-300 text-slate-300'
                          }`}
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-on-surface">{n.title}</p>
                          <p className="text-sm text-on-surface-variant mt-0.5">{n.message}</p>
                          <span className="text-xs text-on-surface-variant mt-1 block">
                            {formatNotificationTime(n.created_at) || n.timestamp}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {!n.is_read && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleMarkRead(n.id)}
                            className="h-9"
                          >
                            Mark Read
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => navigate('/sales-admin/transactions')}
                          className="h-9"
                        >
                          <span>View</span>
                          <ArrowRight className="size-3.5 ml-1.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </BentoMain>

        <BentoRail>
          <Card className="bg-surface border border-outline rounded-xl shadow-xs">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold">Alert Summary</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 pt-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-on-surface-variant">Unread Alerts</span>
                <span className="font-semibold text-on-surface tabular-nums">{unreadCount}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-on-surface-variant">Total Recorded</span>
                <span className="font-semibold text-on-surface tabular-nums">{items.length}</span>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-surface border border-outline rounded-xl shadow-xs">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold">Highlight Preferences</CardTitle>
              <CardDescription>Choose which alerts appear in your bell</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4 pt-2">
              <div className="flex items-center justify-between gap-4">
                <Label htmlFor="pref-new-res" className="text-sm font-medium">
                  New Reservations
                </Label>
                <Switch
                  id="pref-new-res"
                  checked={prefs.newReservations}
                  onCheckedChange={(v) => setPrefs((p) => ({ ...p, newReservations: v }))}
                />
              </div>
              <div className="flex items-center justify-between gap-4">
                <Label htmlFor="pref-sla" className="text-sm font-medium">
                  48h SLA Overdue
                </Label>
                <Switch
                  id="pref-sla"
                  checked={prefs.slaOverdue}
                  onCheckedChange={(v) => setPrefs((p) => ({ ...p, slaOverdue: v }))}
                />
              </div>
              <div className="flex items-center justify-between gap-4">
                <Label htmlFor="pref-rev" className="text-sm font-medium">
                  Resubmitted Revisions
                </Label>
                <Switch
                  id="pref-rev"
                  checked={prefs.revisions}
                  onCheckedChange={(v) => setPrefs((p) => ({ ...p, revisions: v }))}
                />
              </div>
            </CardContent>
          </Card>
        </BentoRail>
      </BentoGrid>
    </SectionStack>
  );
}
