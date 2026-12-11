import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import DataTable from '@/components/dashboard/DataTable';
import KpiCard from '@/components/ui/cards/KpiCard';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  Card,
  CardContent,
  useToast,
} from '@/components/ui';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import {
  Empty,
  EmptyContent,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import {
  AlertCircle,
  ArrowUpRight,
  Building2,
  Calculator,
  Eye,
  RefreshCw,
  Search,
  TrendingUp,
  X,
} from 'lucide-react';
import { TableSkeleton } from '@/components/dashboard/skeletons';
import { useAuth } from '@/context/AuthContext';
import { saleService } from '@/services/saleService';
import { agentService } from '@/services/agentService';

function formatPhp(amount) {
  return `₱${Math.round(Number(amount) || 0).toLocaleString('en-PH')}`;
}

export default function SalesRegistryTab() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [sales, setSales] = useState([]);
  const [agents, setAgents] = useState([]);
  const [brokers, setBrokers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState('');
  const [consultantFilter, setConsultantFilter] = useState('ALL');
  const [selectedSale, setSelectedSale] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [salesData, agentsData, brokersData] = await Promise.all([
        saleService.getSales(),
        agentService.getAgents().catch(() => []),
        agentService.listBrokers().catch(() => []),
      ]);
      setSales(Array.isArray(salesData) ? salesData : []);
      setAgents(Array.isArray(agentsData) ? agentsData : []);
      setBrokers(Array.isArray(brokersData) ? brokersData : []);
    } catch (err) {
      const msg = err.message
        ? `Failed to load property sales: ${err.message}`
        : 'Failed to load property sales.';
      setError(msg);
      toast({
        title: 'Error Loading Sales',
        description: 'Could not load property sales records.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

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

  const consultantOptions = useMemo(() => {
    const seen = new Set();
    const list = [];

    const addOption = (id, name, roleLabel) => {
      const key = String(id || '').trim();
      if (!key || seen.has(key)) return;
      seen.add(key);
      list.push({
        value: key,
        label: roleLabel ? `${name} (${roleLabel})` : name,
      });
    };

    const userRole = String(user?.role || '').toLowerCase();
    if (user?.id && (userRole === 'broker' || userRole === 'admin')) {
      const myName =
        user.full_name || user.fullName || user.profile?.full_name || user.name || user.email || 'Managing Broker';
      addOption(user.id, myName, 'Broker');
    }

    for (const b of brokers) {
      addOption(b.id, b.full_name || b.name || b.email || 'Broker', 'Broker');
    }

    for (const a of agents) {
      addOption(a.id, a.full_name || a.name || a.email || 'Agent', 'Agent');
    }

    return list;
  }, [agents, brokers, user]);

  const selectedConsultantLabel = useMemo(() => {
    if (consultantFilter === 'ALL') return 'All Brokers & Agents';
    const match = consultantOptions.find((opt) => opt.value === consultantFilter);
    return match ? match.label : 'All Brokers & Agents';
  }, [consultantFilter, consultantOptions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return completedSales.filter((s) => {
      const propertyTitle = (s.property_title || '').toLowerCase();
      const clientName = (s.client_name || '').toLowerCase();
      const propertyLocation = (s.property_location || '').toLowerCase();
      const agentName = (s.agent_name || '').toLowerCase();
      const matchesSearch =
        !q ||
        propertyTitle.includes(q) ||
        clientName.includes(q) ||
        propertyLocation.includes(q) ||
        agentName.includes(q);
      const matchesConsultant =
        consultantFilter === 'ALL' ||
        String(s.agent_id || '') === consultantFilter ||
        String(s.broker_id || '') === consultantFilter;
      return matchesSearch && matchesConsultant;
    });
  }, [completedSales, search, consultantFilter]);

  const totalSalesVolume = useMemo(
    () => filtered.reduce((acc, s) => acc + (Number(s.property_value) || 0), 0),
    [filtered]
  );

  const averageSalePrice = useMemo(
    () => (filtered.length > 0 ? totalSalesVolume / filtered.length : 0),
    [filtered.length, totalSalesVolume]
  );

  const columns = [
    {
      header: 'Property',
      render: (row) => (
        <div className="min-w-0">
          <p className="font-semibold text-sm text-on-surface truncate">{row.property_title}</p>
          <p className="text-xs text-on-surface-variant truncate">{row.property_location}</p>
        </div>
      ),
    },
    {
      header: 'Buyer',
      render: (row) => <span className="text-sm text-on-surface">{row.client_name || '—'}</span>,
    },
    {
      header: 'Agent',
      render: (row) => <span className="text-sm text-on-surface-variant">{row.agent_name || '—'}</span>,
    },
    {
      header: 'Sale Date',
      render: (row) => <span className="text-sm text-on-surface-variant tabular-nums">{row.sale_date || '—'}</span>,
    },
    {
      header: 'Valuation',
      render: (row) => (
        <span className="text-sm font-semibold text-primary tabular-nums">
          {formatPhp(row.property_value)}
        </span>
      ),
    },
    {
      header: 'Action',
      className: 'text-right',
      render: (row) => (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={(e) => {
            e.stopPropagation();
            setSelectedSale(row);
          }}
          aria-label={`Inspect ${row.property_title}`}
          className="min-h-9 gap-1.5 text-xs font-medium"
        >
          <Eye className="size-3.5" aria-hidden="true" />
          <span>Inspect</span>
        </Button>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-5 w-full min-w-0" data-testid="property-sales-datatable-view">
      {/* 3-Card KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiCard
          variant="trend"
          statusVariant="primary"
          title="Properties Sold"
          value={filtered.length}
          icon={Building2}
          footerText={
            consultantFilter === 'ALL' && !search.trim()
              ? 'All completed property sales'
              : `Matching current search & filter`
          }
        />
        <KpiCard
          variant="trend"
          statusVariant="success"
          title="Total Sales Volume"
          value={formatPhp(totalSalesVolume)}
          icon={TrendingUp}
          footerText="Combined contract value of sold properties"
        />
        <KpiCard
          variant="trend"
          statusVariant="primary"
          title="Average Sale Price"
          value={formatPhp(averageSalePrice)}
          icon={Calculator}
          footerText="Average valuation per sold property"
        />
      </div>

      {/* Toolbar */}
      <Card className="bg-surface border border-outline rounded-xl shadow-none">
        <CardContent className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1 min-w-0">
            <div className="relative flex-1 min-w-0">
              <Search
                className="size-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <Input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search property, buyer, location, or agent..."
                aria-label="Search sold properties"
                className="w-full h-11 pl-9 pr-10 rounded-lg border-outline bg-background text-sm text-on-surface placeholder:text-on-surface-variant"
              />
              {search && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  className="absolute right-1 top-1/2 -translate-y-1/2 size-9 text-on-surface-variant hover:text-on-surface"
                >
                  <X className="size-4" aria-hidden="true" />
                </Button>
              )}
            </div>

            <Select value={consultantFilter} onValueChange={setConsultantFilter}>
              <SelectTrigger
                className="h-11 w-full sm:w-64 bg-surface border-outline text-sm text-on-surface shrink-0"
                aria-label="Filter by broker or agent"
              >
                <SelectValue>{selectedConsultantLabel}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Brokers &amp; Agents</SelectItem>
                {consultantOptions.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={loadData}
              disabled={loading}
              aria-label="Refresh sales data"
              className="h-11 gap-2"
            >
              <RefreshCw
                className={`size-4 ${loading ? 'motion-safe:animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </Button>

            <Button asChild className="h-11 gap-2 font-semibold">
              <Link to="/broker/properties">
                <Building2 className="size-4" aria-hidden="true" />
                <span>Go to Properties</span>
                <ArrowUpRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {error && (
        <Alert variant="destructive" className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
            <div>
              <AlertTitle>Unable to Load Property Sales</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </div>
          </div>
          <Button type="button" size="sm" variant="destructive" onClick={loadData}>
            Retry
          </Button>
        </Alert>
      )}

      {/* Full-Width Sold Properties Table */}
      <Card
        data-testid="broker-sales-table-card"
        className="bg-surface border border-outline rounded-xl shadow-none overflow-hidden"
      >
        <CardContent className="p-0">
          {loading ? (
            <div className="p-5" role="status" aria-busy="true" aria-label="Loading property sales">
              <TableSkeleton rows={6} />
            </div>
          ) : filtered.length === 0 ? (
            <Empty className="p-12">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Building2 className="text-primary" />
                </EmptyMedia>
                <EmptyTitle>No sold properties match your filters</EmptyTitle>
              </EmptyHeader>
              <EmptyContent>
                <Button asChild className="h-11 gap-2">
                  <Link to="/broker/properties">
                    <Building2 className="size-4" aria-hidden="true" />
                    <span>Go to Properties</span>
                    <ArrowUpRight className="size-4" aria-hidden="true" />
                  </Link>
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <DataTable
              columns={columns}
              data={filtered}
              onRowClick={(row) => setSelectedSale(row)}
              emptyMessage="No sold properties match your filters."
            />
          )}
        </CardContent>
      </Card>

      {/* Sale Details Inspection Dialog */}
      <Dialog open={Boolean(selectedSale)} onOpenChange={(open) => !open && setSelectedSale(null)}>
        <DialogContent className="sm:max-w-lg bg-surface border border-outline rounded-xl p-6 gap-5">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-on-surface truncate pr-6">
              {selectedSale?.property_title || 'Sale Details'}
            </DialogTitle>
            <DialogDescription className="text-xs text-on-surface-variant mt-0.5">
              {selectedSale?.property_location || 'Metro Manila'}
            </DialogDescription>
          </DialogHeader>

          {selectedSale && (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-outline bg-background p-3">
                  <span className="text-xs text-on-surface-variant block">Recorded Valuation</span>
                  <span className="text-base font-bold text-primary tabular-nums">
                    {formatPhp(selectedSale.property_value)}
                  </span>
                </div>
                <div className="rounded-lg border border-outline bg-background p-3">
                  <span className="text-xs text-on-surface-variant block">Buyer</span>
                  <span className="text-sm font-semibold text-on-surface">
                    {selectedSale.client_name || '—'}
                  </span>
                </div>
                <div className="rounded-lg border border-outline bg-background p-3">
                  <span className="text-xs text-on-surface-variant block">Handling Agent</span>
                  <span className="text-sm font-semibold text-on-surface">
                    {selectedSale.agent_name || '—'}
                  </span>
                </div>
                <div className="rounded-lg border border-outline bg-background p-3">
                  <span className="text-xs text-on-surface-variant block">Sale Date</span>
                  <span className="text-sm font-medium text-on-surface tabular-nums">
                    {selectedSale.sale_date || '—'}
                  </span>
                </div>
              </div>

              {selectedSale.notes && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-on-surface-variant">Notes</span>
                  <p className="rounded-lg border border-outline bg-background p-3 text-sm text-on-surface leading-relaxed">
                    {selectedSale.notes}
                  </p>
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setSelectedSale(null)}
              className="h-11"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
