import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import SearchAndFilterBar from '@/components/dashboard/SearchAndFilterBar';
import StatusBadge from '@/components/dashboard/StatusBadge';
import DataTable from '@/components/dashboard/DataTable';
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
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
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
  Download,
  Eye,
  Printer,
  RefreshCw,
} from 'lucide-react';
import { TableSkeleton } from '@/components/dashboard/skeletons';
import { useAuth } from '@/context/AuthContext';
import { saleService } from '@/services/saleService';
import { agentService } from '@/services/agentService';
import { exportRowsToCsv } from '@/services/salesAdminService';
import { printStructuredReportA4 } from './salesExportUtils';

function formatPhp(amount) {
  return `₱${(Number(amount) || 0).toLocaleString('en-PH')}`;
}

export default function SalesRegistryTab() {
  const { toast } = useToast();
  const { user } = useAuth();
  const printedByName =
    user?.full_name ||
    user?.fullName ||
    user?.profile?.full_name ||
    user?.name ||
    user?.email ||
    'Managing Broker';
  const [sales, setSales] = useState([]);
  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [updating, setUpdating] = useState(false);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [agentFilter, setAgentFilter] = useState('ALL');
  const [selectedSale, setSelectedSale] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [salesData, agentsData] = await Promise.all([
        saleService.getSales(),
        agentService.getAgents().catch(() => []),
      ]);
      setSales(Array.isArray(salesData) ? salesData : []);
      setAgents(Array.isArray(agentsData) ? agentsData : []);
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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sales.filter((s) => {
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
      const matchesStatus =
        statusFilter === 'ALL' || (s.status || '').toUpperCase() === statusFilter.toUpperCase();
      const matchesAgent = agentFilter === 'ALL' || s.agent_id === agentFilter;
      return matchesSearch && matchesStatus && matchesAgent;
    });
  }, [sales, search, statusFilter, agentFilter]);

  const totalClosedValuation = useMemo(
    () =>
      filtered
        .filter((s) => (s.status || '').toUpperCase() === 'COMPLETED')
        .reduce((acc, s) => acc + (Number(s.property_value) || 0), 0),
    [filtered]
  );

  const handleUpdateStatus = async (id, newStatus) => {
    setUpdating(true);
    try {
      await saleService.updateSale(id, { status: newStatus });
      setSales((prev) => prev.map((s) => (s.id === id ? { ...s, status: newStatus } : s)));
      if (selectedSale && selectedSale.id === id) {
        setSelectedSale((prev) => ({ ...prev, status: newStatus }));
      }
      toast({
        title: 'Status Updated',
        description: `Property sale marked as ${newStatus}.`,
        variant: 'success',
      });
    } catch (err) {
      toast({
        title: 'Update Failed',
        description: err?.message || 'Unable to update sale status.',
        variant: 'destructive',
      });
    } finally {
      setUpdating(false);
    }
  };

  const handleExportCsv = () => {
    if (filtered.length === 0) return;
    const dateStamp = new Date().toISOString().split('T')[0];
    exportRowsToCsv(
      `property-sales-${dateStamp}.csv`,
      filtered.map((row) => ({
        Property: row.property_title,
        Location: row.property_location,
        Buyer: row.client_name,
        Agent: row.agent_name,
        'Sale Date': row.sale_date,
        'Valuation (PHP)': Number(row.property_value) || 0,
        'Commission (PHP)': Number(row.gross_commission) || 0,
        Status: row.status,
      }))
    );
    toast({
      title: 'CSV Exported',
      description: 'Property sales table downloaded.',
      variant: 'success',
    });
  };

  const handlePrintA4 = () => {
    const totalCommission = filtered.reduce((acc, r) => acc + (Number(r.gross_commission) || 0), 0);
    const totalValuation = filtered.reduce((acc, r) => acc + (Number(r.property_value) || 0), 0);
    const completedCount = filtered.filter((s) => String(s.status || '').toUpperCase() === 'COMPLETED').length;

    const ok = printStructuredReportA4({
      title: 'Property Sales Registry',
      subtitle: `${filtered.length} ${filtered.length === 1 ? 'property' : 'properties'} · Status: ${statusFilter === 'ALL' ? 'All Statuses' : statusFilter}`,
      printedBy: printedByName,
      summaryItems: [
        { label: 'Total Deals', value: String(filtered.length) },
        { label: 'Completed', value: String(completedCount) },
        { label: 'Closed Volume', value: formatPhp(totalClosedValuation), highlight: true },
        { label: 'Gross Commission', value: formatPhp(totalCommission) },
      ],
      columns: [
        { key: 'property_title', label: 'Property', width: '20%' },
        { key: 'property_location', label: 'Location', width: '15%' },
        { key: 'client_name', label: 'Buyer', width: '13%' },
        { key: 'agent_name', label: 'Agent', width: '12%' },
        { key: 'sale_date', label: 'Sale Date', width: '9%' },
        { key: 'property_value', label: 'Valuation', align: 'right', width: '12%' },
        { key: 'gross_commission', label: 'Commission', align: 'right', width: '11%' },
        { key: 'status', label: 'Status', width: '8%' },
      ],
      rows: filtered,
      totalsRow: {
        property_title: `Total (${filtered.length} records)`,
        property_value: formatPhp(totalValuation),
        gross_commission: formatPhp(totalCommission),
      },
      formatCell: (key, val) => {
        if (key === 'property_value' || key === 'gross_commission') return formatPhp(val);
        return val || '—';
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

  const agentOptions = [
    { label: 'All Consultants', value: 'ALL' },
    ...agents.map((a) => ({ label: a.full_name || a.name || a.email || 'Agent', value: a.id })),
  ];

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
      header: 'Commission',
      render: (row) => (
        <div className="tabular-nums">
          <span className="text-sm font-medium text-on-surface block">
            {formatPhp(row.gross_commission)}
          </span>
          <span className="text-xs text-on-surface-variant">
            {Number(row.commission_rate ?? 5)}% rate
          </span>
        </div>
      ),
    },
    {
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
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
    <div className="flex flex-col gap-4 w-full min-w-0" data-testid="property-sales-datatable-view">
      {/* Toolbar */}
      <Card className="bg-surface border border-outline rounded-xl shadow-none">
        <CardContent className="p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex-1 min-w-0">
            <SearchAndFilterBar
              searchValue={search}
              onSearchChange={setSearch}
              searchPlaceholder="Search property, buyer, location, or agent..."
              filters={[
                {
                  value: statusFilter,
                  onChange: setStatusFilter,
                  options: [
                    { label: 'All Statuses', value: 'ALL' },
                    { label: 'Completed', value: 'COMPLETED' },
                    { label: 'Pending', value: 'PENDING' },
                    { label: 'Cancelled', value: 'CANCELLED' },
                  ],
                },
                {
                  value: agentFilter,
                  onChange: setAgentFilter,
                  options: agentOptions,
                },
              ]}
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <Badge
              variant="outline"
              className="h-9 px-3 text-xs font-medium text-on-surface-variant border-outline bg-background tabular-nums"
            >
              {filtered.length} {filtered.length === 1 ? 'property' : 'properties'} · {formatPhp(totalClosedValuation)} closed
            </Badge>

            <Button
              type="button"
              variant="outline"
              onClick={loadData}
              disabled={loading}
              aria-label="Refresh sales data"
              className="min-h-11 gap-2"
            >
              <RefreshCw className={`size-4 ${loading ? 'motion-safe:animate-spin' : ''}`} />
              <span>Refresh</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={handleExportCsv}
              disabled={loading || filtered.length === 0}
              className="min-h-11 gap-2"
            >
              <Download className="size-4" />
              <span>Export CSV</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={handlePrintA4}
              disabled={loading || filtered.length === 0}
              className="min-h-11 gap-2"
            >
              <Printer className="size-4" />
              <span>Print A4 PDF</span>
            </Button>

            <Button asChild className="min-h-11 gap-2 font-semibold">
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
            <AlertCircle className="size-4 shrink-0" />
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

      {/* Full-Width Property Sales Data Table */}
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
                <EmptyTitle>No property sales recorded yet</EmptyTitle>
              </EmptyHeader>
              <EmptyContent>
                <Button asChild className="min-h-11 gap-2">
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
              emptyMessage="No property sales match your filters."
            />
          )}
        </CardContent>
      </Card>

      {/* Sale Details Inspection Dialog */}
      <Dialog open={Boolean(selectedSale)} onOpenChange={(open) => !open && setSelectedSale(null)}>
        <DialogContent className="sm:max-w-lg bg-surface border border-outline rounded-xl p-6 gap-5">
          <DialogHeader>
            <div className="flex items-start justify-between gap-3 pr-6">
              <div className="min-w-0">
                <DialogTitle className="text-lg font-bold text-on-surface truncate">
                  {selectedSale?.property_title || 'Sale Details'}
                </DialogTitle>
                <DialogDescription className="text-xs text-on-surface-variant mt-0.5">
                  {selectedSale?.property_location || 'Metro Manila'}
                </DialogDescription>
              </div>
              {selectedSale && <StatusBadge status={selectedSale.status} />}
            </div>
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
                  <span className="text-xs text-on-surface-variant block">
                    Gross Commission ({Number(selectedSale.commission_rate ?? 5)}%)
                  </span>
                  <span className="text-base font-bold text-on-surface tabular-nums">
                    {formatPhp(selectedSale.gross_commission)}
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
                <div className="rounded-lg border border-outline bg-background p-3">
                  <span className="text-xs text-on-surface-variant block">
                    Agent Share ({Number(selectedSale.agent_split_percentage ?? 60)}%)
                  </span>
                  <span className="text-sm font-semibold text-on-surface tabular-nums">
                    {formatPhp(selectedSale.agent_net_commission)}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="sale-detail-status" className="text-xs font-medium text-on-surface-variant">
                  Sale Status
                </Label>
                <NativeSelect
                  id="sale-detail-status"
                  value={selectedSale.status}
                  disabled={updating}
                  onChange={(e) => handleUpdateStatus(selectedSale.id, e.target.value)}
                  className="h-11"
                >
                  <NativeSelectOption value="PENDING">Pending</NativeSelectOption>
                  <NativeSelectOption value="COMPLETED">Completed</NativeSelectOption>
                  <NativeSelectOption value="CANCELLED">Cancelled</NativeSelectOption>
                </NativeSelect>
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
              className="min-h-11"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
