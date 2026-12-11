import React, { useState, useEffect, useCallback } from 'react';
import {
  RefreshCw,
  Target,
  Download,
  Printer,
  TrendingUp,
  Banknote,
  Briefcase,
  Activity,
  AlertCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import KpiCard from '@/components/ui/cards/KpiCard';
import { MetricCardsSkeleton, TableSkeleton } from '@/components/dashboard/skeletons';
import { useToast } from '@/components/ui';
import { saleService } from '@/services/saleService';
import DecisionSignalsPanel from './DecisionSignalsPanel';
import LocationDemandTable from './LocationDemandTable';
import SalesTargetDialog from './SalesTargetDialog';
import { downloadMonitoringCsv, printMonitoringReportA4 } from './salesExportUtils';

function formatPesoCompact(amount) {
  const value = Number(amount || 0);
  if (value >= 1_000_000) return `₱${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `₱${(value / 1_000).toFixed(0)}K`;
  return `₱${value.toLocaleString()}`;
}

export default function SalesMonitoringView() {
  const { toast } = useToast();
  const [period, setPeriod] = useState('quarter');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [targetDialogOpen, setTargetDialogOpen] = useState(false);

  const loadMonitoring = useCallback(async (selectedPeriod) => {
    setLoading(true);
    setError(null);
    try {
      const payload = await saleService.getBrokerMonitoring(selectedPeriod);
      setData(payload);
    } catch (err) {
      setError(err?.message || 'Unable to load sales monitoring data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMonitoring(period);
  }, [period, loadMonitoring]);

  const handleSaveTarget = async (payload) => {
    await saleService.saveSalesTarget(payload);
    toast({
      title: 'Sales Goal Updated',
      description: `Saved target of ₱${Number(payload.targetAmount).toLocaleString()} for ${payload.periodKey}.`,
      variant: 'success',
    });
    await loadMonitoring(period);
  };

  const handleExportCsv = () => {
    if (!data) return;
    downloadMonitoringCsv(data);
    toast({
      title: 'CSV Exported',
      description: 'Sales monitoring report downloaded.',
      variant: 'success',
    });
  };

  const handlePrintReport = () => {
    const ok = printMonitoringReportA4(data);
    if (!ok) {
      toast({
        title: 'Pop-up Blocked',
        description: 'Please allow pop-ups in your browser to print or save the A4 PDF.',
        variant: 'destructive',
      });
    }
  };

  const kpis = data?.kpis || {};
  const canSetTarget = period !== 'all';

  return (
    <div className="flex flex-col gap-6 w-full min-w-0">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div className="flex items-center gap-2 flex-wrap">
          <Select value={period} onValueChange={setPeriod}>
            <SelectTrigger className="w-44 h-11 bg-surface border-outline">
              <SelectValue placeholder="Select period" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="month">This Month</SelectItem>
              <SelectItem value="quarter">This Quarter</SelectItem>
              <SelectItem value="year">This Year</SelectItem>
              <SelectItem value="all">All Time</SelectItem>
            </SelectContent>
          </Select>

          {data?.periodKey && (
            <span className="text-xs font-medium text-on-surface-variant px-2 tabular-nums">
              Period: {data.periodKey}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            type="button"
            variant="outline"
            onClick={() => loadMonitoring(period)}
            disabled={loading}
            className="h-11 gap-2 border-outline"
          >
            <RefreshCw className={`size-4 ${loading ? 'motion-safe:animate-spin' : ''}`} />
            <span>Refresh</span>
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                disabled={!data || loading}
                className="h-11 gap-2 border-outline"
              >
                <Download className="size-4" />
                <span>Export</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={handleExportCsv} className="gap-2 cursor-pointer">
                <Download className="size-4" />
                <span>Export CSV</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handlePrintReport} className="gap-2 cursor-pointer">
                <Printer className="size-4" />
                <span>Print A4 PDF</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            type="button"
            onClick={() => setTargetDialogOpen(true)}
            disabled={!canSetTarget || loading}
            className="h-11 gap-2"
          >
            <Target className="size-4" />
            <span>Set Target</span>
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive" className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AlertCircle className="size-4 shrink-0" />
            <div>
              <AlertTitle>Unable to Load Monitoring Data</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </div>
          </div>
          <Button type="button" size="sm" variant="destructive" onClick={() => loadMonitoring(period)}>
            Retry
          </Button>
        </Alert>
      )}

      {loading ? (
        <div className="flex flex-col gap-6" role="status" aria-busy="true" aria-label="Loading sales monitoring">
          <MetricCardsSkeleton count={4} />
          <TableSkeleton rows={4} />
        </div>
      ) : (
        <>
          {/* Top 4 Executive KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {kpis.targetAmount ? (
              <KpiCard
                variant="progress"
                statusVariant={kpis.targetProgressPercent >= 100 ? 'success' : 'primary'}
                title="Closed Sales vs. Goal"
                value={formatPesoCompact(kpis.closedSalesValue)}
                progress={kpis.targetProgressPercent ?? 0}
                targetLabel={`${kpis.targetProgressPercent ?? 0}% of ${formatPesoCompact(kpis.targetAmount)} goal`}
              />
            ) : (
              <KpiCard
                variant="trend"
                statusVariant="primary"
                title="Closed Sales"
                value={formatPesoCompact(kpis.closedSalesValue)}
                icon={TrendingUp}
                trend={`${kpis.closedDealsCount || 0} deals`}
                trendDirection="up"
                footerText={canSetTarget ? 'No goal set yet — click Set Target' : 'All-time verified sales'}
              />
            )}

            <KpiCard
              variant="trend"
              statusVariant="success"
              title="Brokerage Commission"
              value={formatPesoCompact(kpis.earnedBrokerageCommission)}
              icon={Banknote}
              footerText={`+${formatPesoCompact(kpis.projectedBrokerageCommission)} projected from pending`}
            />

            <KpiCard
              variant="trend"
              statusVariant="warning"
              title="Active Pipeline"
              value={formatPesoCompact(kpis.activePipelineValue)}
              icon={Briefcase}
              footerText={`${kpis.activePipelineCount || 0} deals currently in progress`}
            />

            <KpiCard
              variant="trend"
              statusVariant={kpis.avgFirstHumanResponseMinutes > 60 ? 'coral' : 'primary'}
              title="Lead-to-Sale Conversion"
              value={`${kpis.conversionRate ?? 0}%`}
              icon={Activity}
              footerText={`Avg response: ${kpis.avgFirstHumanResponseMinutes ?? 0} mins`}
            />
          </div>

          {/* Decision Signals */}
          <DecisionSignalsPanel signals={data?.signals || []} />

          {/* Demand Breakdown + Funnel + Team Capacity */}
          <LocationDemandTable
            locationDemand={data?.locationDemand || []}
            propertyTypeDemand={data?.propertyTypeDemand || []}
            funnel={data?.funnel || {}}
            teamCapacity={data?.teamCapacity || {}}
          />
        </>
      )}

      <SalesTargetDialog
        open={targetDialogOpen}
        onOpenChange={setTargetDialogOpen}
        periodType={data?.periodType || 'QUARTERLY'}
        periodKey={data?.periodKey || ''}
        currentAmount={kpis.targetAmount}
        onSave={handleSaveTarget}
      />
    </div>
  );
}
