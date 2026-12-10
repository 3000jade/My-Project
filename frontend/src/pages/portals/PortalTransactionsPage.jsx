import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  BookmarkCheck,
  Calendar,
  Compass,
  RefreshCw,
  Search,
} from 'lucide-react';
import { useDashboardHeaderTitle } from '@/components/dashboard/DashboardLayout';
import { PageContainer, SectionStack } from '@/components/ui/layout/LayoutPrimitives';
import { TableSkeleton } from '@/components/dashboard/skeletons';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Toaster } from '@/components/ui/toast';
import ReservationTransactionSheet, {
  getReservationStageMeta,
} from '@/components/reservations/ReservationTransactionSheet';
import { useAuth } from '@/context/AuthContext';
import { appointmentService } from '@/services/appointmentService';
import { inquiryService } from '@/services/inquiryService';

export default function PortalTransactionsPage({ role = 'client' }) {
  useDashboardHeaderTitle('Transactions');
  let user = null;
  try {
    user = useAuth()?.user || null;
  } catch {
    user = null;
  }

  const isStaff = role === 'broker' || role === 'agent';
  const [inquiries, setInquiries] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('ALL');
  const [selectedTx, setSelectedTx] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [inqRes, aptRes] = await Promise.allSettled([
        role === 'client' && typeof inquiryService?.getMyInquiries === 'function'
          ? inquiryService.getMyInquiries()
          : inquiryService.getInquiries(role === 'agent' && user?.id ? { agentId: user.id } : {}),
        typeof appointmentService?.getAppointments === 'function'
          ? appointmentService.getAppointments(role === 'agent' && user?.id ? { agent_id: user.id } : {})
          : Promise.resolve([]),
      ]);

      if (inqRes.status === 'rejected') {
        throw inqRes.reason || new Error('Unable to load transactions.');
      }

      setInquiries(Array.isArray(inqRes.value) ? inqRes.value : []);
      setAppointments(aptRes.status === 'fulfilled' && Array.isArray(aptRes.value) ? aptRes.value : []);
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || 'Unable to load reservation transactions.');
      setInquiries([]);
    } finally {
      setLoading(false);
    }
  }, [role, user?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const rows = useMemo(() => {
    return inquiries
      .map((inq) => {
        const stageMeta = getReservationStageMeta(inq, inq.reservationKyc);
        if (!stageMeta) return null;
        const linkedApt =
          appointments.find((a) => String(a.inquiry_id || '') === String(inq.id)) ||
          appointments.find(
            (a) =>
              String(a.client_email || '').toLowerCase() ===
                String(inq.client_email || '').toLowerCase() &&
              String(a.property_id || '') === String(inq.property_id || '')
          ) ||
          null;
        return { inquiry: inq, appointment: linkedApt, stageMeta };
      })
      .filter(Boolean);
  }, [inquiries, appointments]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter(({ inquiry, stageMeta }) => {
      const matchesStage = stageFilter === 'ALL' || stageMeta.stage === stageFilter;
      const matchesQuery =
        !q ||
        [inquiry.property_title, inquiry.client_name, inquiry.agent_name, inquiry.reference_code]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q));
      return matchesStage && matchesQuery;
    });
  }, [rows, search, stageFilter]);

  return (
    <PageContainer variant="portal">
      <Toaster />
      <SectionStack gap="5" data-testid={`${role}-transactions-portal`}>
        <Card className="bg-surface border border-outline shadow-xs">
          <CardContent className="p-4 flex flex-col md:flex-row md:items-center gap-3">
            <div className="relative flex-1 min-w-0">
              <Search className="size-4 text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search property, reference, or client..."
                aria-label="Search transactions"
                className="pl-10 h-11 text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <NativeSelect
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value)}
                aria-label="Filter transactions by stage"
                className="h-11 text-sm min-w-44"
              >
                <NativeSelectOption value="ALL">All Stages ({rows.length})</NativeSelectOption>
                <NativeSelectOption value="initiated">Initiated</NativeSelectOption>
                <NativeSelectOption value="kyc_submitted">KYC Submitted</NativeSelectOption>
                <NativeSelectOption value="review">In Broker Review</NativeSelectOption>
                <NativeSelectOption value="approved">Reservation Approved</NativeSelectOption>
                <NativeSelectOption value="needs_revision">Needs Revision</NativeSelectOption>
                <NativeSelectOption value="completed">Reserved &amp; Closed</NativeSelectOption>
              </NativeSelect>

              <Button
                type="button"
                variant="outline"
                onClick={loadData}
                disabled={loading}
                className="min-h-11 px-3.5 gap-1.5 text-sm"
              >
                <RefreshCw className="size-4" aria-hidden="true" />
                <span>Refresh</span>
              </Button>
            </div>
          </CardContent>
        </Card>

        {error && (
          <Alert variant="destructive" className="rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="size-4 mt-0.5 shrink-0" />
              <div>
                <AlertTitle className="text-sm font-semibold">Could not load transactions</AlertTitle>
                <AlertDescription className="text-xs mt-0.5">{error}</AlertDescription>
              </div>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={loadData} className="min-h-11 shrink-0">
              Retry
            </Button>
          </Alert>
        )}

        {loading ? (
          <TableSkeleton rows={5} />
        ) : filteredRows.length === 0 ? (
          <Card className="bg-surface border border-outline shadow-xs">
            <CardContent className="p-0">
              <Empty className="p-12">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <BookmarkCheck className="text-primary" />
                  </EmptyMedia>
                  <EmptyTitle>No reservation transactions yet</EmptyTitle>
                  <EmptyDescription>
                    {role === 'client'
                      ? 'Your property reservation progress and review updates will appear here once started.'
                      : 'Active reservation and KYC packages will appear here for tracking and review.'}
                  </EmptyDescription>
                </EmptyHeader>
                {role === 'client' && (
                  <EmptyContent>
                    <Button asChild className="min-h-11 px-5 text-sm">
                      <Link to="/properties">
                        <Compass data-icon="inline-start" />
                        <span>Explore Listings</span>
                      </Link>
                    </Button>
                  </EmptyContent>
                )}
              </Empty>
            </CardContent>
          </Card>
        ) : (
          <Card className="bg-surface border border-outline overflow-hidden shadow-xs">
            <CardContent className="p-0 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Property</TableHead>
                    {isStaff && <TableHead>Client</TableHead>}
                    <TableHead>Viewing Schedule</TableHead>
                    <TableHead>Reservation Stage</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRows.map(({ inquiry, appointment, stageMeta }) => (
                    <TableRow
                      key={inquiry.id}
                      onClick={() => setSelectedTx({ inquiry, appointment })}
                      className="cursor-pointer hover:bg-surface-variant/50"
                    >
                      <TableCell>
                        <div className="font-semibold text-on-surface">
                          {inquiry.property_title || 'Property Reservation'}
                        </div>
                        <div className="text-xs text-on-surface-variant tabular-nums">
                          {inquiry.reference_code || inquiry.id}
                          {inquiry.property_price ? ` · ${inquiry.property_price}` : ''}
                        </div>
                      </TableCell>
                      {isStaff && (
                        <TableCell>
                          <div className="text-sm font-medium text-on-surface">
                            {inquiry.client_name}
                          </div>
                          <div className="text-xs text-on-surface-variant">
                            {inquiry.client_email}
                          </div>
                        </TableCell>
                      )}
                      <TableCell className="tabular-nums whitespace-nowrap">
                        {appointment ? (
                          <div className="flex items-center gap-1.5 text-sm text-on-surface">
                            <Calendar className="size-3.5 text-primary shrink-0" aria-hidden="true" />
                            <span>
                              {appointment.appointment_date} · {appointment.appointment_time}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-on-surface-variant">No viewing linked</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={`text-xs font-semibold ${stageMeta.className}`}>
                          Step {stageMeta.step} of 4 · {stageMeta.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setSelectedTx({ inquiry, appointment })}
                          className="min-h-11 px-3.5 text-xs font-semibold gap-1.5"
                        >
                          <BookmarkCheck className="size-3.5 text-primary" aria-hidden="true" />
                          <span>{isStaff ? 'Open Transaction' : 'Track Progress'}</span>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}
      </SectionStack>

      <ReservationTransactionSheet
        open={Boolean(selectedTx)}
        onOpenChange={(open) => !open && setSelectedTx(null)}
        inquiry={selectedTx?.inquiry || null}
        appointment={selectedTx?.appointment || null}
        role={role}
        onUpdated={loadData}
      />
    </PageContainer>
  );
}
