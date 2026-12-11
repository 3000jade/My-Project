import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Clock,
  CheckCircle2,
  Banknote,
  AlertTriangle,
  ArrowRight,
  Activity,
  BarChart3,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { SectionStack, BentoGrid, BentoMain, BentoRail } from '@/components/ui/layout/LayoutPrimitives';
import KpiCard from '@/components/ui/cards/KpiCard';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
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
import { AppMotionProvider } from '@/lib/motion';
import { formatPhpCurrency, salesAdminService } from '@/services/salesAdminService';

function formatRelativeHours(iso) {
  if (!iso) return 'Just now';
  const diffMs = Date.now() - new Date(iso).getTime();
  const hrs = Math.max(0, Math.round(diffMs / 3600000));
  return hrs < 1 ? 'Just now' : hrs < 24 ? `${hrs}h ago` : `${Math.round(hrs / 24)}d ago`;
}

function getReviewStatusMeta(status) {
  const s = String(status || '').toLowerCase();
  if (s === 'approved' || s === 'completed') {
    return { label: 'Completed', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
  }
  if (s === 'rejected' || s === 'needs_revision') {
    return { label: 'Flagged', className: 'bg-red-50 text-red-700 border-red-200' };
  }
  return { label: 'Open', className: 'bg-amber-50 text-amber-800 border-amber-200' };
}

function DashboardSkeleton() {
  return (
    <SectionStack gap="6">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <Card key={i} className="bg-surface border border-outline rounded-xl p-4">
            <Skeleton className="h-4 w-28 mb-4" />
            <Skeleton className="h-8 w-24 mb-2" />
            <Skeleton className="h-3 w-36" />
          </Card>
        ))}
      </div>
      <BentoGrid>
        <BentoMain className="flex flex-col gap-6">
          <Card className="bg-surface border border-outline rounded-xl p-6">
            <Skeleton className="h-5 w-48 mb-4" />
            <Skeleton className="h-64 w-full" />
          </Card>
          <Card className="bg-surface border border-outline rounded-xl p-6">
            <Skeleton className="h-5 w-44 mb-4" />
            <Skeleton className="h-40 w-full" />
          </Card>
        </BentoMain>
        <BentoRail>
          <Card className="bg-surface border border-outline rounded-xl p-6">
            <Skeleton className="h-5 w-40 mb-4" />
            <Skeleton className="h-44 w-full" />
          </Card>
          <Card className="bg-surface border border-outline rounded-xl p-6">
            <Skeleton className="h-5 w-40 mb-4" />
            <Skeleton className="h-48 w-full" />
          </Card>
        </BentoRail>
      </BentoGrid>
    </SectionStack>
  );
}

export default function SalesAdminDashboard() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await salesAdminService.getOverview();
      setData(res);
    } catch (err) {
      setError(err?.response?.data?.error || err.message || 'Unable to load monitoring dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (error || !data) {
    return (
      <Alert variant="destructive">
        <AlertDescription className="flex items-center justify-between gap-4">
          <span>{error || 'Monitoring data could not be loaded.'}</span>
          <Button type="button" variant="outline" size="sm" onClick={loadOverview}>
            {ACTION_LABELS.retry}
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  const { kpis, velocitySeries, urgentQueue, stageBreakdown, recentActivity } = data;

  return (
    <AppMotionProvider>
      <SectionStack gap="6" data-testid="sales-admin-dashboard">
        {/* Top KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <KpiCard
            size="md"
            variant="action"
            title="Pending Reviews"
            value={kpis.pendingReviews}
            icon={Clock}
            statusVariant="coral"
            statusLabel={
              kpis.oldestPendingHours > 0
                ? `Oldest waiting ${kpis.oldestPendingHours}h`
                : 'Queue is clear'
            }
            actionLabel="Open Analytics"
            onAction={() => navigate('/sales-admin/analytics')}
          />

          <KpiCard
            size="md"
            variant="trend"
            title="Approved Reservations"
            value={kpis.approvedMtd}
            icon={CheckCircle2}
            statusVariant="success"
            trend={`+${kpis.approvedTrendPct}%`}
            trendDirection="up"
            description="Month-to-date verified deals"
          />

          <KpiCard
            size="md"
            variant="progress"
            title="Gross Sales Volume"
            value={formatPhpCurrency(kpis.grossSalesVolume)}
            icon={Banknote}
            statusVariant="primary"
            progress={kpis.targetProgressPct}
            targetLabel={`${kpis.targetProgressPct}% of ${formatPhpCurrency(kpis.monthlyTarget)}`}
          />

          <KpiCard
            size="md"
            variant="action"
            title="Needs Revision & Flagged"
            value={kpis.revisionAndFlaggedCount}
            icon={AlertTriangle}
            statusVariant="warning"
            statusLabel="Requires agent follow-up"
            actionLabel="View Reports"
            onAction={() => navigate('/sales-admin/reports')}
          />
        </div>

        {/* Asymmetric 8/4 Bento Grid */}
        <BentoGrid>
          <BentoMain className="flex flex-col gap-6">
            {/* Velocity Chart Card */}
            <Card className="bg-surface border border-outline rounded-xl shadow-xs">
              <CardHeader className="flex flex-row items-center justify-between gap-4 pb-2">
                <div>
                  <CardTitle className="text-lg font-semibold flex items-center gap-2">
                    <BarChart3 className="size-4 text-primary" />
                    <span>Reservation &amp; Approved Sales Velocity</span>
                  </CardTitle>
                  <CardDescription>
                    Weekly approved transaction value vs pending review pipeline
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => navigate('/sales-admin/analytics')}
                  className="h-10 shrink-0"
                >
                  <span>Analytical Scale</span>
                  <ArrowRight className="size-4 ml-2" />
                </Button>
              </CardHeader>
              <CardContent className="pt-4">
                <div className="h-64 w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={velocitySeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="label" tick={{ fill: '#64748B', fontSize: 12 }} />
                      <YAxis
                        tickFormatter={(val) => `₱${Math.round(val / 1000000)}M`}
                        tick={{ fill: '#64748B', fontSize: 12 }}
                      />
                      <Tooltip
                        formatter={(value) => formatPhpCurrency(value)}
                        contentStyle={{
                          backgroundColor: '#FFFFFF',
                          borderColor: '#E2E8F0',
                          borderRadius: '8px',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="approvedVolume"
                        name="Approved Volume"
                        stroke="#0F766E"
                        fill="#CCFBF1"
                        strokeWidth={2}
                      />
                      <Area
                        type="monotone"
                        dataKey="pendingVolume"
                        name="Pending Pipeline"
                        stroke="#F68E61"
                        fill="#F68E61"
                        fillOpacity={0.15}
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Urgent Review Queue Preview */}
            <Card className="bg-surface border border-outline rounded-xl shadow-xs">
              <CardHeader className="flex flex-row items-center justify-between gap-4 pb-2">
                <div>
                  <CardTitle className="text-lg font-semibold">
                    Urgent Reservation Review Queue
                  </CardTitle>
                  <CardDescription>
                    Oldest client reservations awaiting verification
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  onClick={() => navigate('/sales-admin/reports')}
                  className="h-10 bg-primary hover:bg-primary-hover text-white shrink-0"
                >
                  <span>Review All</span>
                </Button>
              </CardHeader>
              <CardContent>
                {urgentQueue.length === 0 ? (
                  <Empty className="py-8">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <CheckCircle2 className="size-6 text-primary" />
                      </EmptyMedia>
                      <EmptyTitle>All reservations reviewed</EmptyTitle>
                      <EmptyDescription>
                        There are no pending client reservations waiting in the queue right now.
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                ) : (
                  <div className="flex flex-col divide-y divide-outline">
                    {urgentQueue.map((item) => (
                      <div
                        key={item.id}
                        className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-on-surface truncate">
                            {item.client_name} · <span className="font-normal text-on-surface-variant">{item.property_title}</span>
                          </p>
                          <p className="text-xs text-on-surface-variant mt-0.5 tabular-nums">
                            Fee: {formatPhpCurrency(item.reservation_fee_amount)} · Agent: {item.agent_name} · Waiting {formatRelativeHours(item.submitted_at)}
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => navigate('/sales-admin/reports')}
                          className="h-10 shrink-0"
                        >
                          <span>Inspect &amp; Review</span>
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </BentoMain>

          {/* Secondary Rail */}
          <BentoRail>
            {/* Stage Breakdown Card */}
            <Card className="bg-surface border border-outline rounded-xl shadow-xs">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold">
                  Reservation Pipeline Breakdown
                </CardTitle>
                <CardDescription>Distribution across review stages</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4 pt-2">
                {stageBreakdown.map((row) => {
                  const pct = row.total > 0 ? Math.round((row.count / row.total) * 100) : 0;
                  return (
                    <div key={row.stage} className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium text-on-surface">{row.stage}</span>
                        <span className="text-on-surface-variant tabular-nums">
                          {row.count} ({pct}%)
                        </span>
                      </div>
                      <Progress value={pct} className="h-2 bg-surface-variant [&>div]:bg-primary" />
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            {/* Recent Activity Feed */}
            <Card className="bg-surface border border-outline rounded-xl shadow-xs">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <Activity className="size-4 text-primary" />
                  <span>Recent Compliance Activity</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 pt-2">
                {recentActivity.map((act) => {
                  const meta = getReviewStatusMeta(act.review_status);
                  return (
                    <div
                      key={act.id}
                      className="flex items-start justify-between gap-3 pb-3 border-b border-outline last:border-b-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-on-surface truncate">
                          {act.client_name}
                        </p>
                        <p className="text-xs text-on-surface-variant truncate">
                          {act.property_title} · {act.agent_name}
                        </p>
                      </div>
                      <div className="flex flex-col items-end shrink-0 gap-1">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                          <span className={`size-2 rounded-full ${meta.dotClass}`} aria-hidden="true" />
                          <span className={meta.textClass}>{meta.label}</span>
                        </span>
                        <span className="text-xs text-on-surface-variant tabular-nums">
                          {formatRelativeHours(act.timestamp)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </BentoRail>
        </BentoGrid>
      </SectionStack>
    </AppMotionProvider>
  );
}
