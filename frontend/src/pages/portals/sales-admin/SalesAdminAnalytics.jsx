import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { TrendingUp, Sliders, RotateCcw } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { SectionStack, BentoGrid, BentoMain, BentoRail } from '@/components/ui/layout/LayoutPrimitives';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/table';
import { Slider } from '@/components/ui/slider';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ACTION_LABELS } from '@/constants/uiLabels';
import { formatPhpCurrency, salesAdminService } from '@/services/salesAdminService';

export default function SalesAdminAnalytics() {
  const [period, setPeriod] = useState('monthly');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Interactive Forecast Simulator state
  const [simReservations, setSimReservations] = useState(6);
  const [simApprovalRate, setSimApprovalRate] = useState(75);
  const [simAvgDealMillions, setSimAvgDealMillions] = useState(85);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await salesAdminService.getAnalytics(period);
      setData(res);
      if (res?.defaults) {
        setSimReservations(res.defaults.monthlyReservations || 6);
        setSimApprovalRate(res.defaults.approvalRatePct || 75);
        setSimAvgDealMillions(res.defaults.avgDealValueMillions || 85);
      }
    } catch (err) {
      setError(err?.response?.data?.error || err.message || 'Unable to load analytical scale.');
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const forecast = useMemo(() => {
    const projectedApprovedDeals = Math.round((simReservations * simApprovalRate) / 100);
    const projectedVolume = projectedApprovedDeals * simAvgDealMillions * 1000000;
    const targetVolume = data?.defaults?.targetVolume || 450000000;
    const pacingPct = Math.min(100, Math.round((projectedVolume / Math.max(1, targetVolume)) * 100));
    return {
      projectedApprovedDeals,
      projectedVolume,
      targetVolume,
      pacingPct,
    };
  }, [simReservations, simApprovalRate, simAvgDealMillions, data]);

  const handleResetSimulator = () => {
    if (!data?.defaults) return;
    setSimReservations(data.defaults.monthlyReservations);
    setSimApprovalRate(data.defaults.approvalRatePct);
    setSimAvgDealMillions(data.defaults.avgDealValueMillions);
  };

  if (loading) {
    return (
      <SectionStack gap="6">
        <Skeleton className="h-12 w-72" />
        <BentoGrid>
          <BentoMain className="flex flex-col gap-6">
            <Skeleton className="h-72 w-full rounded-xl" />
            <Skeleton className="h-64 w-full rounded-xl" />
          </BentoMain>
          <BentoRail>
            <Skeleton className="h-96 w-full rounded-xl" />
          </BentoRail>
        </BentoGrid>
      </SectionStack>
    );
  }

  if (error || !data) {
    return (
      <Alert variant="destructive">
        <AlertDescription className="flex items-center justify-between gap-4">
          <span>{error || 'Analytics data could not be loaded.'}</span>
          <Button type="button" variant="outline" size="sm" onClick={loadAnalytics}>
            {ACTION_LABELS.retry}
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <SectionStack gap="6" data-testid="sales-admin-analytics">
      {/* Period Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Tabs value={period} onValueChange={setPeriod}>
          <TabsList>
            <TabsTrigger value="weekly">Weekly</TabsTrigger>
            <TabsTrigger value="monthly">Monthly</TabsTrigger>
            <TabsTrigger value="quarterly">Quarterly</TabsTrigger>
            <TabsTrigger value="yearly">Yearly</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <BentoGrid>
        <BentoMain className="flex flex-col gap-6">
          {/* Conversion Funnel Drop-Off */}
          <Card className="bg-surface border border-outline rounded-xl shadow-xs">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg font-semibold flex items-center gap-2">
                <TrendingUp className="size-4 text-primary" />
                <span>Reservation Conversion Funnel</span>
              </CardTitle>
              <CardDescription>
                Step-by-step progression from initial inquiry to completed sale
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4">
              <div className="h-64 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.funnel} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="step" tick={{ fill: '#64748B', fontSize: 12 }} />
                    <YAxis tick={{ fill: '#64748B', fontSize: 12 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E2E8F0',
                        borderRadius: '8px',
                      }}
                    />
                    <Bar dataKey="count" name="Volume Count" fill="#0F766E" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Agent Velocity Scorecard */}
          <Card className="bg-surface border border-outline rounded-xl shadow-xs">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg font-semibold">
                Agent Verification &amp; Velocity Scorecard
              </CardTitle>
              <CardDescription>
                First-pass approval rate and average review turnaround per agent
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0 pt-2">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-surface-variant">
                    <TableRow>
                      <TableHead>Agent</TableHead>
                      <TableHead>Submitted</TableHead>
                      <TableHead>Approved</TableHead>
                      <TableHead>Pass Rate</TableHead>
                      <TableHead>Avg Turnaround</TableHead>
                      <TableHead className="text-right">Approved Volume</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.agentScorecard.map((row) => (
                      <TableRow key={row.agent_id}>
                        <TableCell className="font-medium text-on-surface">
                          {row.agent_name}
                        </TableCell>
                        <TableCell className="tabular-nums">{row.submitted}</TableCell>
                        <TableCell className="tabular-nums">{row.approved}</TableCell>
                        <TableCell className="tabular-nums font-semibold text-primary">
                          {row.passRatePct}%
                        </TableCell>
                        <TableCell className="tabular-nums text-on-surface-variant">
                          {row.avgTurnaroundHours}h
                        </TableCell>
                        <TableCell className="text-right tabular-nums font-medium">
                          {formatPhpCurrency(row.volume)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </BentoMain>

        {/* Interactive Target Pacing & Forecast Simulator */}
        <BentoRail>
          <Card className="bg-surface border border-outline rounded-xl shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
              <div>
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <Sliders className="size-4 text-primary" />
                  <span>Target Pacing Simulator</span>
                </CardTitle>
                <CardDescription>Model what-if revenue scenarios</CardDescription>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleResetSimulator}
                aria-label="Reset simulator"
                className="h-9"
              >
                <RotateCcw className="size-4" />
              </Button>
            </CardHeader>
            <CardContent className="flex flex-col gap-6 pt-4">
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-on-surface-variant">Reservations Submitted</span>
                  <span className="font-semibold tabular-nums">{simReservations}</span>
                </div>
                <Slider
                  min={1}
                  max={30}
                  step={1}
                  value={[simReservations]}
                  onValueChange={(v) => setSimReservations(v[0])}
                />
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-on-surface-variant">Approval Pass Rate</span>
                  <span className="font-semibold tabular-nums">{simApprovalRate}%</span>
                </div>
                <Slider
                  min={20}
                  max={100}
                  step={5}
                  value={[simApprovalRate]}
                  onValueChange={(v) => setSimApprovalRate(v[0])}
                />
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-on-surface-variant">Avg Property Value</span>
                  <span className="font-semibold tabular-nums">₱{simAvgDealMillions}M</span>
                </div>
                <Slider
                  min={20}
                  max={250}
                  step={5}
                  value={[simAvgDealMillions]}
                  onValueChange={(v) => setSimAvgDealMillions(v[0])}
                />
              </div>

              <div className="p-4 rounded-lg bg-background border border-outline flex flex-col gap-3">
                <div className="flex items-center justify-between text-xs uppercase tracking-wider text-on-surface-variant font-medium">
                  <span>Projected Volume</span>
                  <span className="tabular-nums">{forecast.pacingPct}% of Target</span>
                </div>
                <div className="text-2xl font-bold text-on-surface tabular-nums">
                  {formatPhpCurrency(forecast.projectedVolume)}
                </div>
                <Progress
                  value={forecast.pacingPct}
                  className="h-2 bg-surface-variant [&>div]:bg-primary"
                />
                <p className="text-xs text-on-surface-variant tabular-nums">
                  Estimated {forecast.projectedApprovedDeals} approved deals vs{' '}
                  {formatPhpCurrency(forecast.targetVolume)} period target.
                </p>
              </div>
            </CardContent>
          </Card>
        </BentoRail>
      </BentoGrid>
    </SectionStack>
  );
}
