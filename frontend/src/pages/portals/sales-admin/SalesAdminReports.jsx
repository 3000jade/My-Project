import React, { useState, useEffect, useCallback } from 'react';
import {
  FileSpreadsheet,
  Printer,
  Download,
  ClipboardCheck,
  TrendingUp,
  Users,
  AlertTriangle,
} from 'lucide-react';
import { SectionStack, BentoGrid, BentoMain, BentoRail } from '@/components/ui/layout/LayoutPrimitives';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/table';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ACTION_LABELS } from '@/constants/uiLabels';
import {
  exportRowsToCsv,
  formatPhpCurrency,
  salesAdminService,
} from '@/services/salesAdminService';

const REPORT_TEMPLATES = [
  {
    id: 'approval_log',
    title: 'Reservation Approval Log',
    description: 'All client reservations, decisions, and timestamps',
    icon: ClipboardCheck,
  },
  {
    id: 'monthly_summary',
    title: 'Monthly Sales Summary',
    description: 'Gross volume and fees grouped by property type',
    icon: TrendingUp,
  },
  {
    id: 'agent_performance',
    title: 'Agent Performance',
    description: 'Submission volume, approval pass rate, and turnaround',
    icon: Users,
  },
  {
    id: 'pending_compliance',
    title: 'Pending Compliance',
    description: 'Reservations waiting on KYC or payment verification',
    icon: AlertTriangle,
  },
];

function formatColumnHeader(key) {
  return key
    .replace(/([A-Z])/g, ' $1')
    .replace(/_/g, ' ')
    .replace(/^\w/, (c) => c.toUpperCase());
}

function formatCellValue(key, value) {
  if (value === null || value === undefined || value === '') return '—';
  const lower = key.toLowerCase();
  if (
    typeof value === 'number' &&
    (lower.includes('value') || lower.includes('volume') || lower.includes('fee'))
  ) {
    return formatPhpCurrency(value);
  }
  if (lower.includes('at') && typeof value === 'string' && value.includes('T')) {
    return new Date(value).toLocaleDateString('en-PH', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }
  return String(value);
}

export default function SalesAdminReports() {
  const [reportType, setReportType] = useState('approval_log');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await salesAdminService.getReport({
        reportType,
        status: statusFilter,
        dateFrom,
        dateTo,
      });
      setReportData(res);
    } catch (err) {
      setError(err?.response?.data?.error || err.message || 'Unable to generate report.');
    } finally {
      setLoading(false);
    }
  }, [reportType, statusFilter, dateFrom, dateTo]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const rows = reportData?.rows || [];
  const columns = rows.length > 0 ? Object.keys(rows[0]) : [];
  const activeTemplate = REPORT_TEMPLATES.find((t) => t.id === reportType);

  return (
    <SectionStack gap="6" data-testid="sales-admin-reports">
      {/* 4 Selectable Report Templates */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 print:hidden">
        {REPORT_TEMPLATES.map((tpl) => {
          const Icon = tpl.icon;
          const isSelected = tpl.id === reportType;
          return (
            <Card
              key={tpl.id}
              onClick={() => setReportType(tpl.id)}
              className={`cursor-pointer rounded-xl transition-colors ${
                isSelected
                  ? 'bg-teal-50/60 border-2 border-primary shadow-xs'
                  : 'bg-surface border border-outline hover:border-outline-variant shadow-xs'
              }`}
            >
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="size-8 rounded-lg bg-teal-50 text-primary flex items-center justify-center">
                    <Icon className="size-4" />
                  </div>
                  {isSelected && (
                    <span className="size-2 rounded-full bg-primary" aria-hidden="true" />
                  )}
                </div>
                <CardTitle className="text-base font-semibold pt-2">{tpl.title}</CardTitle>
                <CardDescription>{tpl.description}</CardDescription>
              </CardHeader>
            </Card>
          );
        })}
      </div>

      {/* Main 8/4 Bento Grid */}
      <BentoGrid>
        <BentoMain>
          <Card className="bg-surface border border-outline rounded-xl shadow-xs">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-outline pb-4">
              <div>
                <CardTitle className="text-lg font-semibold flex items-center gap-2">
                  <FileSpreadsheet className="size-4 text-primary" />
                  <span>{activeTemplate?.title || 'Report Preview'}</span>
                </CardTitle>
                <CardDescription>
                  {reportData?.summary
                    ? `${reportData.summary.totalRecords} records · Total Value: ${formatPhpCurrency(
                        reportData.summary.totalVolume
                      )}`
                    : 'Live preview based on selected filters'}
                </CardDescription>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              {loading ? (
                <div className="p-6 flex flex-col gap-3">
                  {[0, 1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-10 w-full" />
                  ))}
                </div>
              ) : error ? (
                <div className="p-6">
                  <Alert variant="destructive">
                    <AlertDescription className="flex items-center justify-between gap-4">
                      <span>{error}</span>
                      <Button type="button" variant="outline" size="sm" onClick={loadReport}>
                        {ACTION_LABELS.retry}
                      </Button>
                    </AlertDescription>
                  </Alert>
                </div>
              ) : rows.length === 0 ? (
                <div className="p-8 text-center text-sm text-on-surface-variant">
                  No records found for this filter combination.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader className="bg-surface-variant">
                      <TableRow>
                        {columns.map((col) => (
                          <TableHead key={col}>{formatColumnHeader(col)}</TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rows.map((row, idx) => (
                        <TableRow key={row.id || idx}>
                          {columns.map((col) => (
                            <TableCell key={col} className="tabular-nums text-sm">
                              {formatCellValue(col, row[col])}
                            </TableCell>
                          ))}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </BentoMain>

        <BentoRail className="print:hidden">
          <Card className="bg-surface border border-outline rounded-xl shadow-xs">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold">Filter &amp; Export</CardTitle>
              <CardDescription>Refine data before downloading</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4 pt-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="report-status">Review Status</Label>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger id="report-status" className="h-11 bg-surface border-outline">
                    <SelectValue placeholder="All Statuses" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Statuses</SelectItem>
                    <SelectItem value="pending_review">Pending Review</SelectItem>
                    <SelectItem value="needs_revision">Needs Revision</SelectItem>
                    <SelectItem value="approved">Approved</SelectItem>
                    <SelectItem value="rejected">Rejected</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="report-from">From Date</Label>
                <Input
                  id="report-from"
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="h-11 bg-surface border-outline"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="report-to">To Date</Label>
                <Input
                  id="report-to"
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="h-11 bg-surface border-outline"
                />
              </div>

              <div className="flex flex-col gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={rows.length === 0}
                  onClick={() =>
                    exportRowsToCsv(`sales-admin-${reportType}.csv`, rows)
                  }
                  className="h-11 w-full"
                >
                  <Download className="size-4 mr-2" />
                  <span>Download CSV</span>
                </Button>

                <Button
                  type="button"
                  disabled={rows.length === 0}
                  onClick={() => window.print()}
                  className="h-11 w-full bg-primary hover:bg-primary-hover text-white"
                >
                  <Printer className="size-4 mr-2" />
                  <span>Print or Save PDF</span>
                </Button>
              </div>
            </CardContent>
          </Card>
        </BentoRail>
      </BentoGrid>
    </SectionStack>
  );
}
