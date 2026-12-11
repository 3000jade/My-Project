import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  AlertCircle,
  Building2,
  Download,
  FileSpreadsheet,
  Printer,
  RefreshCw,
  Search,
  TrendingUp,
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { TableSkeleton } from '@/components/dashboard/skeletons';
import { useToast } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { propertyService } from '@/services/propertyService';
import { saleService } from '@/services/saleService';
import { agentService } from '@/services/agentService';
import { exportRowsToCsv } from '@/services/salesAdminService';
import { printStructuredReportA4 } from './salesExportUtils';

const REPORT_VIEWS = [
  {
    id: 'inventory',
    label: 'Sold & Unsold Properties',
    icon: Building2,
  },
  {
    id: 'performance',
    label: 'Performance',
    icon: TrendingUp,
  },
];

function parsePhpAmount(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  const cleaned = String(value ?? '').replace(/[^0-9.-]+/g, '');
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

function formatPhp(amount) {
  const num = parsePhpAmount(amount);
  if (num <= 0) return '₱0';
  return `₱${Math.round(num).toLocaleString('en-PH')}`;
}

function isPropertySold(prop, salesByPropId) {
  if (salesByPropId.has(String(prop?.id || ''))) return true;
  const status = String(prop?.status || '').toLowerCase();
  const std = String(prop?.standardStatus || prop?.standard_status || '').toLowerCase();
  return status === 'sold' || std === 'closed';
}

function resolveLocation(prop) {
  if (typeof prop?.location === 'string' && prop.location.trim()) return prop.location.trim();
  const city = prop?.location?.city || prop?.city || '';
  const prov = prop?.location?.stateOrProvince || prop?.state_or_province || '';
  const combined = [city, prov].filter(Boolean).join(', ');
  return combined || prop?.location?.address || prop?.address || 'Metro Manila';
}

export default function SalesReportsTab() {
  const { toast } = useToast();
  const { user } = useAuth();
  const printedByName =
    user?.full_name ||
    user?.fullName ||
    user?.profile?.full_name ||
    user?.name ||
    user?.email ||
    'Managing Broker';
  const [activeView, setActiveView] = useState('inventory');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [properties, setProperties] = useState([]);
  const [sales, setSales] = useState([]);
  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [propsRes, salesRes, agentsRes] = await Promise.all([
        // shortcut: fetches first 100 properties (backend max), paginate when brokerages exceed 100 listings
        propertyService.getProperties({ limit: 100 }),
        saleService.getSales(),
        agentService.getAgents().catch(() => []),
      ]);
      const propList = Array.isArray(propsRes)
        ? propsRes
        : propsRes?.properties || propsRes?.items || propsRes?.data || [];
      setProperties(Array.isArray(propList) ? propList : []);
      setSales(Array.isArray(salesRes) ? salesRes : []);
      setAgents(Array.isArray(agentsRes) ? agentsRes : []);
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || 'Unable to load report data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const completedSales = useMemo(
    () =>
      sales.filter((s) => {
        const st = String(s.status || '').toUpperCase();
        const stage = String(s.deal_stage || '').toUpperCase();
        return st === 'COMPLETED' || stage === 'COMPLETED';
      }),
    [sales]
  );

  const salesByPropertyId = useMemo(() => {
    const map = new Map();
    for (const s of completedSales) {
      if (s.property_id) map.set(String(s.property_id), s);
    }
    return map;
  }, [completedSales]);

  const agentNameById = useMemo(() => {
    const map = new Map();
    for (const a of agents) {
      map.set(String(a.id), a.full_name || a.name || a.email || 'Agent');
    }
    return map;
  }, [agents]);

  // 1. Sold & Unsold Properties rows
  const inventoryRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = properties.map((prop) => {
      const propId = String(prop.id || '');
      const sale = salesByPropertyId.get(propId) || null;
      const sold = isPropertySold(prop, salesByPropertyId);
      const agentId = String(sale?.agent_id || prop.listAgentKey || prop.list_agent_key || prop.agent_id || '');
      const agentName =
        sale?.agent_name ||
        prop.agentName ||
        prop.agent_name ||
        (agentId ? agentNameById.get(agentId) : '') ||
        'Broker Direct';
      const priceValue = parsePhpAmount(sale?.property_value ?? prop.price_raw ?? prop.price ?? 0);
      const closingDate = sale?.sale_date || '';

      return {
        id: propId || prop.title,
        property: prop.title || 'Untitled Property',
        location: resolveLocation(prop),
        type: prop.propertyType || prop.property_type || prop.type || 'Residential',
        price: priceValue,
        status: sold ? 'Sold' : 'Unsold',
        buyer: sold ? sale?.client_name || 'Recorded Buyer' : '—',
        agent: agentName,
        closingDate: sold ? closingDate || '—' : '—',
        rawClosingDate: closingDate,
      };
    });

    return rows
      .filter((r) => {
        if (statusFilter === 'SOLD' && r.status !== 'Sold') return false;
        if (statusFilter === 'UNSOLD' && r.status !== 'Unsold') return false;
        if (fromDate && r.rawClosingDate && r.rawClosingDate < fromDate) return false;
        if (toDate && r.rawClosingDate && r.rawClosingDate > toDate) return false;
        if ((fromDate || toDate) && r.status === 'Unsold') return false;
        if (q) {
          const hay = `${r.property} ${r.location} ${r.type} ${r.buyer} ${r.agent}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === 'Sold' ? -1 : 1;
        return b.price - a.price;
      });
  }, [properties, salesByPropertyId, agentNameById, statusFilter, fromDate, toDate, search]);

  // 2. Performance rows (grouped by Agent)
  const performanceRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const buckets = new Map();

    const ensureBucket = (key, name) => {
      if (!buckets.has(key)) {
        buckets.set(key, {
          id: key,
          agent: name,
          totalListings: 0,
          soldCount: 0,
          unsoldCount: 0,
          soldVolume: 0,
          grossCommission: 0,
          agentNet: 0,
        });
      }
      return buckets.get(key);
    };

    for (const a of agents) {
      ensureBucket(String(a.id), a.full_name || a.name || a.email || 'Agent');
    }

    for (const prop of properties) {
      const propId = String(prop.id || '');
      const sale = salesByPropertyId.get(propId) || null;
      const sold = isPropertySold(prop, salesByPropertyId);
      const rawAgentId = String(sale?.agent_id || prop.listAgentKey || prop.list_agent_key || prop.agent_id || '');
      const key = rawAgentId || 'broker-direct';
      const name =
        sale?.agent_name ||
        prop.agentName ||
        prop.agent_name ||
        (rawAgentId ? agentNameById.get(rawAgentId) : '') ||
        'Broker Direct';

      const b = ensureBucket(key, name);
      b.totalListings += 1;

      const withinDateRange =
        (!fromDate || !sale?.sale_date || sale.sale_date >= fromDate) &&
        (!toDate || !sale?.sale_date || sale.sale_date <= toDate);

      if (sold && withinDateRange) {
        b.soldCount += 1;
        const val = parsePhpAmount(sale?.property_value ?? prop.price_raw ?? prop.price ?? 0);
        const gross = parsePhpAmount(sale?.gross_commission ?? val * 0.05);
        const net = parsePhpAmount(sale?.agent_net_commission ?? gross * 0.6);
        b.soldVolume += val;
        b.grossCommission += gross;
        b.agentNet += net;
      } else if (!sold) {
        b.unsoldCount += 1;
      }
    }

    return Array.from(buckets.values())
      .map((b) => ({
        ...b,
        closeRate: b.totalListings > 0 ? Math.round((b.soldCount / b.totalListings) * 100) : 0,
      }))
      .filter((b) => {
        if (q && !b.agent.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => b.soldVolume - a.soldVolume || b.soldCount - a.soldCount);
  }, [agents, properties, salesByPropertyId, agentNameById, fromDate, toDate, search]);

  const summary = useMemo(() => {
    const sold = inventoryRows.filter((r) => r.status === 'Sold');
    const unsold = inventoryRows.filter((r) => r.status === 'Unsold');
    const volume = sold.reduce((sum, r) => sum + r.price, 0);
    return {
      total: inventoryRows.length,
      soldCount: sold.length,
      unsoldCount: unsold.length,
      soldVolume: volume,
    };
  }, [inventoryRows]);

  const activeRows = activeView === 'inventory' ? inventoryRows : performanceRows;

  const handleExportCsv = () => {
    if (activeRows.length === 0) return;
    const dateStamp = new Date().toISOString().split('T')[0];
    if (activeView === 'inventory') {
      exportRowsToCsv(
        `broker-sold-unsold-properties-${dateStamp}.csv`,
        inventoryRows.map((r) => ({
          Property: r.property,
          Location: r.location,
          Type: r.type,
          'Price (PHP)': r.price,
          Status: r.status,
          Buyer: r.buyer,
          Agent: r.agent,
          'Closing Date': r.closingDate,
        }))
      );
    } else {
      exportRowsToCsv(
        `broker-performance-report-${dateStamp}.csv`,
        performanceRows.map((r) => ({
          Agent: r.agent,
          Listings: r.totalListings,
          Sold: r.soldCount,
          Unsold: r.unsoldCount,
          'Sold Volume (PHP)': r.soldVolume,
          'Gross Commission (PHP)': r.grossCommission,
          'Agent Net (PHP)': r.agentNet,
          'Close Rate (%)': `${r.closeRate}%`,
        }))
      );
    }
    toast({
      title: 'CSV Exported',
      description: 'Report downloaded as CSV.',
      variant: 'success',
    });
  };

  const handlePrintA4 = () => {
    const rangeLabel =
      fromDate || toDate ? `${fromDate || 'Start'} to ${toDate || 'Present'}` : 'All Dates';
    const isInventory = activeView === 'inventory';
    const perfTotals = performanceRows.reduce(
      (acc, r) => ({
        listings: acc.listings + r.totalListings,
        sold: acc.sold + r.soldCount,
        unsold: acc.unsold + r.unsoldCount,
        volume: acc.volume + r.soldVolume,
        gross: acc.gross + r.grossCommission,
        net: acc.net + r.agentNet,
      }),
      { listings: 0, sold: 0, unsold: 0, volume: 0, gross: 0, net: 0 }
    );
    const totalInventoryPrice = inventoryRows.reduce((acc, r) => acc + r.price, 0);

    const ok = printStructuredReportA4({
      title: isInventory ? 'Sold & Unsold Properties Report' : 'Brokerage Performance Report',
      subtitle: `Period: ${rangeLabel} · ${activeRows.length} ${activeRows.length === 1 ? 'record' : 'records'}`,
      printedBy: printedByName,
      summaryItems: isInventory
        ? [
            { label: 'Total Listings', value: String(summary.total) },
            { label: 'Sold Properties', value: String(summary.soldCount) },
            { label: 'Unsold Properties', value: String(summary.unsoldCount) },
            { label: 'Sold Volume', value: formatPhp(summary.soldVolume), highlight: true },
          ]
        : [
            { label: 'Agents', value: String(performanceRows.length) },
            { label: 'Sold Deals', value: String(perfTotals.sold) },
            { label: 'Sold Volume', value: formatPhp(perfTotals.volume), highlight: true },
            { label: 'Gross Commission', value: formatPhp(perfTotals.gross) },
          ],
      columns: isInventory
        ? [
            { key: 'property', label: 'Property', width: '22%' },
            { key: 'location', label: 'Location', width: '16%' },
            { key: 'type', label: 'Type', width: '10%' },
            { key: 'price', label: 'Price', align: 'right', width: '12%' },
            { key: 'status', label: 'Status', width: '8%' },
            { key: 'buyer', label: 'Buyer', width: '12%' },
            { key: 'agent', label: 'Agent', width: '11%' },
            { key: 'closingDate', label: 'Closing Date', width: '9%' },
          ]
        : [
            { key: 'agent', label: 'Agent', width: '22%' },
            { key: 'totalListings', label: 'Listings', align: 'right', width: '9%' },
            { key: 'soldCount', label: 'Sold', align: 'right', width: '8%' },
            { key: 'unsoldCount', label: 'Unsold', align: 'right', width: '8%' },
            { key: 'soldVolume', label: 'Sold Volume', align: 'right', width: '16%' },
            { key: 'grossCommission', label: 'Gross Commission', align: 'right', width: '15%' },
            { key: 'agentNet', label: 'Agent Net', align: 'right', width: '14%' },
            { key: 'closeRate', label: 'Close Rate', align: 'right', width: '8%' },
          ],
      rows: activeRows,
      totalsRow: isInventory
        ? {
            property: `Total (${inventoryRows.length} properties)`,
            price: formatPhp(totalInventoryPrice),
            status: `${summary.soldCount} Sold`,
          }
        : {
            agent: `Total (${performanceRows.length} agents)`,
            totalListings: String(perfTotals.listings),
            soldCount: String(perfTotals.sold),
            unsoldCount: String(perfTotals.unsold),
            soldVolume: formatPhp(perfTotals.volume),
            grossCommission: formatPhp(perfTotals.gross),
            agentNet: formatPhp(perfTotals.net),
            closeRate:
              perfTotals.listings > 0
                ? `${Math.round((perfTotals.sold / perfTotals.listings) * 100)}%`
                : '0%',
          },
      formatCell: (key, val) => {
        if (['price', 'soldVolume', 'grossCommission', 'agentNet'].includes(key)) {
          return formatPhp(val);
        }
        if (key === 'closeRate') return `${val}%`;
        return val ?? '—';
      },
    });
    if (!ok) {
      toast({
        title: 'Pop-up Blocked',
        description: 'Please allow pop-ups in your browser to print or save the A4 PDF.',
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="flex flex-col gap-5 w-full min-w-0" data-testid="broker-sales-reports-tab">
      {/* Report View Switcher + Compact Summary Strip */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2 flex-wrap">
          {REPORT_VIEWS.map((view) => {
            const Icon = view.icon;
            const isActive = activeView === view.id;
            return (
              <Button
                key={view.id}
                type="button"
                variant={isActive ? 'default' : 'outline'}
                aria-pressed={isActive}
                onClick={() => setActiveView(view.id)}
                className="min-h-11 gap-2"
              >
                <Icon className="size-4" aria-hidden="true" />
                <span>{view.label}</span>
              </Button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Badge variant="outline" className="h-9 px-3 text-xs font-medium bg-surface border-outline tabular-nums">
            {summary.soldCount} Sold
          </Badge>
          <Badge variant="outline" className="h-9 px-3 text-xs font-medium bg-surface border-outline tabular-nums">
            {summary.unsoldCount} Unsold
          </Badge>
          <Badge variant="outline" className="h-9 px-3 text-xs font-semibold text-primary bg-primary/5 border-primary/20 tabular-nums">
            {formatPhp(summary.soldVolume)} Sold Volume
          </Badge>
        </div>
      </div>

      {/* Filters & Export Toolbar */}
      <Card className="bg-surface border border-outline rounded-xl shadow-none">
        <CardContent className="p-4 flex flex-col xl:flex-row xl:items-end justify-between gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 flex-1">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="broker-report-search" className="text-xs font-medium text-on-surface-variant">
                Search
              </Label>
              <div className="relative">
                <Search className="size-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  id="broker-report-search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={activeView === 'inventory' ? 'Property, buyer, or agent...' : 'Search agent...'}
                  className="h-11 pl-9"
                />
              </div>
            </div>

            {activeView === 'inventory' && (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="broker-report-status" className="text-xs font-medium text-on-surface-variant">
                  Property Status
                </Label>
                <NativeSelect
                  id="broker-report-status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-11"
                >
                  <NativeSelectOption value="ALL">All Properties</NativeSelectOption>
                  <NativeSelectOption value="SOLD">Sold Only</NativeSelectOption>
                  <NativeSelectOption value="UNSOLD">Unsold Only</NativeSelectOption>
                </NativeSelect>
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="broker-report-from" className="text-xs font-medium text-on-surface-variant">
                Closing From
              </Label>
              <Input
                id="broker-report-from"
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="h-11 tabular-nums"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="broker-report-to" className="text-xs font-medium text-on-surface-variant">
                Closing To
              </Label>
              <Input
                id="broker-report-to"
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="h-11 tabular-nums"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={loadData}
              disabled={loading}
              className="min-h-11 gap-2"
            >
              <RefreshCw className={`size-4 ${loading ? 'motion-safe:animate-spin' : ''}`} />
              <span>Refresh</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleExportCsv}
              disabled={loading || activeRows.length === 0}
              className="min-h-11 gap-2"
            >
              <Download className="size-4" />
              <span>Export CSV</span>
            </Button>
            <Button
              type="button"
              onClick={handlePrintA4}
              disabled={loading || activeRows.length === 0}
              className="min-h-11 gap-2"
            >
              <Printer className="size-4" />
              <span>Print A4 PDF</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Error State */}
      {error && (
        <Alert variant="destructive" className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AlertCircle className="size-4 shrink-0" />
            <div>
              <AlertTitle>Unable to Load Report</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </div>
          </div>
          <Button type="button" size="sm" variant="destructive" onClick={loadData}>
            Retry
          </Button>
        </Alert>
      )}

      {/* Report Data Table */}
      <Card className="bg-surface border border-outline rounded-xl shadow-none overflow-hidden">
        <CardContent className="p-0">
          {loading ? (
            <div className="p-5" role="status" aria-busy="true" aria-label="Loading report">
              <TableSkeleton rows={6} />
            </div>
          ) : activeRows.length === 0 ? (
            <Empty className="p-12">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <FileSpreadsheet className="text-primary" />
                </EmptyMedia>
                <EmptyTitle>No records match the selected filters</EmptyTitle>
              </EmptyHeader>
            </Empty>
          ) : activeView === 'inventory' ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-background/60">
                    <TableHead>Property</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-right">Price</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Buyer</TableHead>
                    <TableHead>Agent</TableHead>
                    <TableHead>Closing Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {inventoryRows.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-on-surface truncate max-w-64">
                            {row.property}
                          </p>
                          <p className="text-xs text-on-surface-variant truncate max-w-64">
                            {row.location}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-on-surface-variant">{row.type}</TableCell>
                      <TableCell className="text-right font-semibold text-sm text-on-surface tabular-nums">
                        {formatPhp(row.price)}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={
                            row.status === 'Sold'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-slate-50 text-slate-700 border-slate-200'
                          }
                        >
                          {row.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm text-on-surface">{row.buyer}</TableCell>
                      <TableCell className="text-sm text-on-surface-variant">{row.agent}</TableCell>
                      <TableCell className="text-sm text-on-surface-variant tabular-nums">
                        {row.closingDate}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-background/60">
                    <TableHead>Agent</TableHead>
                    <TableHead className="text-right">Listings</TableHead>
                    <TableHead className="text-right">Sold</TableHead>
                    <TableHead className="text-right">Unsold</TableHead>
                    <TableHead className="text-right">Sold Volume</TableHead>
                    <TableHead className="text-right">Gross Commission</TableHead>
                    <TableHead className="text-right">Agent Net</TableHead>
                    <TableHead className="text-right">Close Rate</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {performanceRows.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="font-semibold text-sm text-on-surface">
                        {row.agent}
                      </TableCell>
                      <TableCell className="text-right text-sm tabular-nums">{row.totalListings}</TableCell>
                      <TableCell className="text-right text-sm font-semibold text-emerald-700 tabular-nums">
                        {row.soldCount}
                      </TableCell>
                      <TableCell className="text-right text-sm text-on-surface-variant tabular-nums">
                        {row.unsoldCount}
                      </TableCell>
                      <TableCell className="text-right text-sm font-semibold text-primary tabular-nums">
                        {formatPhp(row.soldVolume)}
                      </TableCell>
                      <TableCell className="text-right text-sm text-on-surface tabular-nums">
                        {formatPhp(row.grossCommission)}
                      </TableCell>
                      <TableCell className="text-right text-sm text-on-surface-variant tabular-nums">
                        {formatPhp(row.agentNet)}
                      </TableCell>
                      <TableCell className="text-right text-sm font-medium tabular-nums">
                        {row.closeRate}%
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
