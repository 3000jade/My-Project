import React, { useState, useEffect, useCallback } from 'react';
import {
  Briefcase,
  Users,
  Building2,
  ShieldAlert,
  UserPlus,
  Eye,
  Ban,
  Check,
  Trash2,
  RefreshCw,
  Mail,
  BadgeCheck,
} from 'lucide-react';
import apiClient from '../../services/apiClient';
import { cn } from '@/utils/cn';
import { Button } from '@/components/ui/button';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card';
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/table';
import EmptyState from '../dashboard/EmptyState';

function formatCurrency(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return '—';
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    maximumFractionDigits: 0,
  }).format(num);
}

function getInitials(name, email) {
  const source = (name && name !== 'Unnamed' ? name : email) || 'BR';
  const parts = source.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function getVerificationBadge(u) {
  const raw = String(u?.verification_status || u?.status || '').toUpperCase();
  if (raw === 'SUSPENDED') {
    return (
      <Badge variant="outline" className="bg-red-50 text-red-600 border-red-200">
        Suspended
      </Badge>
    );
  }
  if (raw === 'VERIFIED' || u?.prc_license_no) {
    return (
      <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200">
        Verified
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">
      Pending
    </Badge>
  );
}

export default function BrokerWorkspaceDirectory({
  brokers = [],
  loadingBrokers = false,
  actionLoadingId = null,
  isSelfAccount,
  isUserSuspended,
  onRoleSelectChange,
  onToggleSuspend,
  onDeleteUser,
  onInspectAgent,
  onAddAgentForBroker,
}) {
  const [selectedBrokerId, setSelectedBrokerId] = useState(null);
  const [workspaceTab, setWorkspaceTab] = useState('team');
  const [workspaceData, setWorkspaceData] = useState(null);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [workspaceError, setWorkspaceError] = useState(null);

  useEffect(() => {
    if (brokers.length === 0) {
      setSelectedBrokerId(null);
      setWorkspaceData(null);
      return;
    }
    const stillExists = brokers.some((b) => b.id === selectedBrokerId);
    if (!stillExists) {
      setSelectedBrokerId(brokers[0].id);
    }
  }, [brokers, selectedBrokerId]);

  const fetchWorkspace = useCallback(async (brokerId) => {
    if (!brokerId) return;
    try {
      setWorkspaceLoading(true);
      setWorkspaceError(null);
      const res = await apiClient.get(`/admin/brokers/${brokerId}/workspace`);
      const payload = res?.data?.broker ? res.data : res?.data?.data || res?.data;
      setWorkspaceData(payload || null);
    } catch (err) {
      setWorkspaceError(err?.message || 'Unable to load this brokerage workspace.');
    } finally {
      setWorkspaceLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedBrokerId) {
      fetchWorkspace(selectedBrokerId);
    }
  }, [selectedBrokerId, fetchWorkspace]);

  const selectedBroker =
    workspaceData?.broker || brokers.find((b) => b.id === selectedBrokerId) || null;
  const agents = workspaceData?.agents || [];
  const listings = workspaceData?.listings || [];
  const metrics = workspaceData?.metrics || {
    totalAgents: agents.length,
    verifiedAgents: 0,
    pendingAgents: 0,
    totalListings: listings.length,
    availableListings: 0,
  };

  if (loadingBrokers) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <Card className="lg:col-span-4 border-outline bg-surface shadow-xs">
          <CardHeader>
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-4 w-48" />
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-16 w-full rounded-lg" />
            ))}
          </CardContent>
        </Card>
        <Card className="lg:col-span-8 border-outline bg-surface shadow-xs">
          <CardHeader>
            <Skeleton className="h-6 w-56" />
            <Skeleton className="h-4 w-72" />
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="grid grid-cols-3 gap-4">
              <Skeleton className="h-20 w-full rounded-lg" />
              <Skeleton className="h-20 w-full rounded-lg" />
              <Skeleton className="h-20 w-full rounded-lg" />
            </div>
            <Skeleton className="h-48 w-full rounded-lg" />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (brokers.length === 0) {
    return (
      <Card className="border-outline bg-surface shadow-xs">
        <CardContent className="py-12">
          <EmptyState
            icon="business_center"
            title="No brokerages found"
            description="No broker accounts match your current search or status filter."
          />
        </CardContent>
      </Card>
    );
  }

  const brokerSuspended = selectedBroker ? isUserSuspended(selectedBroker) : false;
  const isSelf = selectedBroker ? isSelfAccount(selectedBroker) : false;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Rail: Brokerages Directory */}
      <Card className="lg:col-span-4 min-w-0 border-outline bg-surface shadow-xs">
        <CardHeader className="border-b border-outline pb-4">
          <CardTitle className="text-base font-semibold text-on-surface flex items-center gap-2">
            <Briefcase className="size-4 text-primary" />
            <span>Brokerages ({brokers.length})</span>
          </CardTitle>
          <CardDescription>
            Select a broker to inspect their separate workspace, team, and listings.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-3 flex flex-col gap-2 max-h-96 overflow-y-auto">
          {brokers.map((broker) => {
            const isSelected = broker.id === selectedBrokerId;
            const suspended = isUserSuspended(broker);
            const name = broker.fullName || broker.full_name || 'Unnamed Broker';
            return (
              <Button
                key={broker.id}
                type="button"
                variant="ghost"
                onClick={() => setSelectedBrokerId(broker.id)}
                className={cn(
                  'w-full h-auto justify-start text-left rounded-lg border p-3 transition-colors flex items-start gap-3',
                  isSelected
                    ? 'bg-teal-50/70 border-primary hover:bg-teal-50/90'
                    : 'bg-surface border-outline hover:bg-surface-variant/60'
                )}
              >
                <div
                  className={cn(
                    'size-10 rounded-full flex items-center justify-center text-xs font-semibold shrink-0',
                    isSelected
                      ? 'bg-primary text-white'
                      : 'bg-surface-variant text-on-surface'
                  )}
                >
                  {getInitials(name, broker.email)}
                </div>
                <div className="min-w-0 flex-1 flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-on-surface truncate">
                      {name}
                    </span>
                    <span
                      className={cn(
                        'size-2 rounded-full shrink-0',
                        suspended ? 'bg-red-500' : 'bg-emerald-500'
                      )}
                      title={suspended ? 'Suspended' : 'Active'}
                    />
                  </div>
                  <span className="text-xs text-on-surface-variant truncate">
                    {broker.email}
                  </span>
                  {broker.prc_license_no && (
                    <span className="text-xs text-on-surface-variant tabular-nums">
                      PRC #{broker.prc_license_no}
                    </span>
                  )}
                </div>
              </Button>
            );
          })}
        </CardContent>
      </Card>

      {/* Right Panel: Selected Broker Workspace */}
      <Card className="lg:col-span-8 min-w-0 border-outline bg-surface shadow-xs">
        {selectedBroker && (
          <>
            <CardHeader className="border-b border-outline pb-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="size-12 rounded-xl bg-teal-50 text-primary border border-teal-200 flex items-center justify-center text-sm font-bold shrink-0">
                    {getInitials(
                      selectedBroker.fullName || selectedBroker.full_name,
                      selectedBroker.email
                    )}
                  </div>
                  <div className="min-w-0 flex flex-col gap-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <CardTitle className="text-lg font-semibold text-on-surface truncate">
                        {selectedBroker.fullName || selectedBroker.full_name || 'Unnamed Broker'}
                      </CardTitle>
                      {getVerificationBadge(selectedBroker)}
                    </div>
                    <CardDescription className="flex items-center gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1 truncate">
                        <Mail className="size-3.5" />
                        {selectedBroker.email}
                      </span>
                      {selectedBroker.prc_license_no && (
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <BadgeCheck className="size-3.5 text-primary" />
                          PRC #{selectedBroker.prc_license_no}
                        </span>
                      )}
                    </CardDescription>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    variant="outline"
                    onClick={() => fetchWorkspace(selectedBroker.id)}
                    disabled={workspaceLoading}
                  >
                    <RefreshCw
                      data-icon="inline-start"
                      className={cn(workspaceLoading && 'motion-safe:animate-spin')}
                    />
                    Refresh
                  </Button>
                  {onAddAgentForBroker && (
                    <Button
                      onClick={() => onAddAgentForBroker(selectedBroker.id)}
                    >
                      <UserPlus data-icon="inline-start" />
                      Add Agent
                    </Button>
                  )}
                </div>
              </div>

              {/* Compact 3-Stat Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4">
                <div className="rounded-lg border border-outline bg-background p-3 flex items-center gap-3">
                  <div className="size-8 rounded-lg bg-teal-50 text-primary flex items-center justify-center shrink-0">
                    <Users className="size-4" />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-xs text-on-surface-variant">Supervised Agents</span>
                    <span className="text-base font-bold text-on-surface tabular-nums">
                      {workspaceLoading ? '—' : metrics.totalAgents}
                    </span>
                  </div>
                </div>
                <div className="rounded-lg border border-outline bg-background p-3 flex items-center gap-3">
                  <div className="size-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                    <Building2 className="size-4" />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-xs text-on-surface-variant">Active Listings</span>
                    <span className="text-base font-bold text-on-surface tabular-nums">
                      {workspaceLoading
                        ? '—'
                        : `${metrics.availableListings} / ${metrics.totalListings}`}
                    </span>
                  </div>
                </div>
                <div className="rounded-lg border border-outline bg-background p-3 flex items-center gap-3">
                  <div className="size-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                    <ShieldAlert className="size-4" />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-xs text-on-surface-variant">Pending Agent Reviews</span>
                    <span className="text-base font-bold text-on-surface tabular-nums">
                      {workspaceLoading ? '—' : metrics.pendingAgents}
                    </span>
                  </div>
                </div>
              </div>
            </CardHeader>

            <CardContent className="pt-4">
              {workspaceError && (
                <Alert variant="destructive" className="mb-4">
                  <AlertDescription>{workspaceError}</AlertDescription>
                </Alert>
              )}

              <Tabs value={workspaceTab} onValueChange={setWorkspaceTab} className="flex flex-col gap-4">
                <TabsList className="h-10 p-1">
                  <TabsTrigger value="team" className="gap-2 h-8 px-4 text-sm">
                    <Users className="size-4" />
                    <span>Team ({agents.length})</span>
                  </TabsTrigger>
                  <TabsTrigger value="listings" className="gap-2 h-8 px-4 text-sm">
                    <Building2 className="size-4" />
                    <span>Listings ({listings.length})</span>
                  </TabsTrigger>
                  <TabsTrigger value="controls" className="gap-2 h-8 px-4 text-sm">
                    <ShieldAlert className="size-4" />
                    <span>Account Controls</span>
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="team">
                  {workspaceLoading ? (
                    <div className="flex flex-col gap-3">
                      <Skeleton className="h-10 w-full" />
                      <Skeleton className="h-10 w-full" />
                    </div>
                  ) : agents.length === 0 ? (
                    <EmptyState
                      icon="group"
                      title="No agents in this brokerage yet"
                      description="Assign an existing agent or invite a new agent under this broker."
                    />
                  ) : (
                    <div className="rounded-lg border border-outline overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Agent</TableHead>
                            <TableHead>PRC License</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {agents.map((agent) => (
                            <TableRow key={agent.id}>
                              <TableCell>
                                <div className="flex flex-col">
                                  <span className="font-medium text-on-surface">
                                    {agent.fullName || agent.full_name || 'Unnamed'}
                                  </span>
                                  <span className="text-xs text-on-surface-variant">
                                    {agent.email}
                                  </span>
                                </div>
                              </TableCell>
                              <TableCell className="tabular-nums text-sm text-on-surface-variant">
                                {agent.prc_license_no || 'Not provided'}
                              </TableCell>
                              <TableCell>{getVerificationBadge(agent)}</TableCell>
                              <TableCell className="text-right">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => onInspectAgent?.(agent)}
                                >
                                  <Eye data-icon="inline-start" />
                                  Credentials
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="listings">
                  {workspaceLoading ? (
                    <div className="flex flex-col gap-3">
                      <Skeleton className="h-10 w-full" />
                      <Skeleton className="h-10 w-full" />
                    </div>
                  ) : listings.length === 0 ? (
                    <EmptyState
                      icon="domain"
                      title="No listings under this brokerage"
                      description="Properties created by this broker or their team will appear here."
                    />
                  ) : (
                    <div className="rounded-lg border border-outline overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Property</TableHead>
                            <TableHead>Type</TableHead>
                            <TableHead>Price</TableHead>
                            <TableHead>Status</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {listings.map((property) => (
                            <TableRow key={property.id}>
                              <TableCell>
                                <div className="flex flex-col">
                                  <span className="font-medium text-on-surface">
                                    {property.title || 'Untitled Property'}
                                  </span>
                                  <span className="text-xs text-on-surface-variant">
                                    {property.city || 'Location not set'}
                                  </span>
                                </div>
                              </TableCell>
                              <TableCell className="text-sm text-on-surface-variant">
                                {property.property_type || '—'}
                              </TableCell>
                              <TableCell className="tabular-nums text-sm font-medium text-on-surface">
                                {formatCurrency(property.price)}
                              </TableCell>
                              <TableCell>
                                <Badge variant="outline">
                                  {property.status || 'Draft'}
                                </Badge>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="controls">
                  <div className="flex flex-col gap-4 rounded-lg border border-outline bg-background p-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div className="flex flex-col gap-1">
                        <span className="text-sm font-semibold text-on-surface">
                          Account Role
                        </span>
                        <span className="text-xs text-on-surface-variant">
                          Change this user&apos;s portal role. Demoting a broker removes brokerage ownership.
                        </span>
                      </div>
                      <NativeSelect
                        value={selectedBroker.role || 'broker'}
                        disabled={isSelf || actionLoadingId === selectedBroker.id}
                        onChange={(e) => onRoleSelectChange(selectedBroker, e.target.value)}
                      >
                        <NativeSelectOption value="broker">Broker</NativeSelectOption>
                        <NativeSelectOption value="agent">Agent</NativeSelectOption>
                        <NativeSelectOption value="client">Client</NativeSelectOption>
                        <NativeSelectOption value="admin">Admin</NativeSelectOption>
                      </NativeSelect>
                    </div>

                    <div className="border-t border-outline pt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div className="flex flex-col gap-1">
                        <span className="text-sm font-semibold text-on-surface">
                          {brokerSuspended ? 'Reactivate Broker Account' : 'Suspend Broker Account'}
                        </span>
                        <span className="text-xs text-on-surface-variant">
                          {brokerSuspended
                            ? 'Restore portal access for this broker.'
                            : 'Temporarily block this broker from signing in.'}
                        </span>
                      </div>
                      <Button
                        variant={brokerSuspended ? 'outline' : 'secondary'}
                        disabled={isSelf || actionLoadingId === selectedBroker.id}
                        onClick={() => onToggleSuspend(selectedBroker, brokerSuspended)}
                      >
                        {brokerSuspended ? (
                          <>
                            <Check data-icon="inline-start" />
                            Activate
                          </>
                        ) : (
                          <>
                            <Ban data-icon="inline-start" />
                            Suspend
                          </>
                        )}
                      </Button>
                    </div>

                    <div className="border-t border-outline pt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div className="flex flex-col gap-1">
                        <span className="text-sm font-semibold text-red-600">
                          Delete Broker Account
                        </span>
                        <span className="text-xs text-on-surface-variant">
                          Permanently remove this broker account. This action cannot be undone.
                        </span>
                      </div>
                      <Button
                        variant="destructive"
                        disabled={isSelf || actionLoadingId === selectedBroker.id}
                        onClick={() => onDeleteUser(selectedBroker)}
                      >
                        <Trash2 data-icon="inline-start" />
                        Delete Account
                      </Button>
                    </div>
                  </div>
                </TabsContent>
              </Tabs>
            </CardContent>
          </>
        )}
      </Card>
    </div>
  );
}
