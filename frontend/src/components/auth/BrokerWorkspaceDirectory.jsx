import React, { useState, useEffect, useCallback } from 'react';
import {
  Briefcase,
  Users,
  ShieldAlert,
  UserPlus,
  Eye,
  Ban,
  Check,
  Trash2,
  Mail,
  BadgeCheck,
  Archive,
  Building2,
  ArrowLeftRight,
  KeyRound,
} from 'lucide-react';
import useAdminUsersSocket from '@/hooks/useAdminUsersSocket';
import apiClient from '../../services/apiClient';
import { authService } from '../../services/authService';
import { branchService } from '@/services/branchService';
import MoveBranchModal from './MoveBranchModal';
import { cn } from '@/utils/cn';
import { useToast } from '@/components/ui';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select';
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

const SHOW_MOVE_BRANCH = false;
const SHOW_TRANSFER_WORK = false;

export default function BrokerWorkspaceDirectory({
  brokers = [],
  loadingBrokers = false,
  actionLoadingId = null,
  isSelfAccount,
  isUserSuspended,
  onRoleSelectChange,
  onToggleSuspend,
  onArchiveUser,
  onDeleteUser,
  onInspectAgent,
  onAddAgentForBroker,
  onChangeEmail,
  onTransferWork,
  refreshTrigger = 0,
}) {
  const { toast } = useToast();
  const [selectedBrokerId, setSelectedBrokerId] = useState(null);
  const [branches, setBranches] = useState([]);
  const [moveBranchTarget, setMoveBranchTarget] = useState(null);
  const [resetPasswordTarget, setResetPasswordTarget] = useState(null);
  const [resettingPassword, setResettingPassword] = useState(false);

  const handleConfirmResetPassword = async () => {
    const email = String(resetPasswordTarget?.email || '').trim();
    if (!email || resettingPassword) return;
    setResettingPassword(true);
    try {
      await authService.forgotPassword(email, `${window.location.origin}/reset-password`);
      toast({
        title: 'Password Reset Email Sent',
        description: `Sent reset instructions to ${email}.`,
        variant: 'success',
      });
      setResetPasswordTarget(null);
    } catch (err) {
      toast({
        title: 'Reset Failed',
        description:
          err?.response?.data?.error ||
          err?.message ||
          'Unable to send password reset email right now.',
        variant: 'destructive',
      });
    } finally {
      setResettingPassword(false);
    }
  };

  useEffect(() => {
    branchService
      .listBranches()
      .then((list) => setBranches(Array.isArray(list) ? list : []))
      .catch(() => {});
  }, []);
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
  }, [selectedBrokerId, fetchWorkspace, refreshTrigger]);

  useAdminUsersSocket({
    enabled: Boolean(selectedBrokerId),
    onUsersChanged: () => {
      if (selectedBrokerId) {
        fetchWorkspace(selectedBrokerId);
      }
    },
  });

  const selectedBroker =
    workspaceData?.broker || brokers.find((b) => b.id === selectedBrokerId) || null;
  const agents = workspaceData?.agents || [];
  const metrics = workspaceData?.metrics || {
    totalAgents: agents.length,
    verifiedAgents: 0,
    pendingAgents: 0,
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
            Select a broker to manage their agents and account controls.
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
                  'w-full h-auto whitespace-normal justify-start text-left rounded-lg border p-3 transition-colors flex items-start gap-3',
                  isSelected
                    ? 'bg-teal-50/70 border-primary hover:bg-teal-50/90'
                    : 'bg-surface border-outline hover:bg-surface-variant/60'
                )}
              >
                <div
                  className={cn(
                    'size-9 rounded-lg flex items-center justify-center text-xs font-semibold shrink-0 mt-0.5',
                    isSelected
                      ? 'bg-primary text-white'
                      : 'bg-surface-variant text-on-surface'
                  )}
                >
                  {getInitials(name, broker.email)}
                </div>
                <div className="min-w-0 flex-1 flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <span className="text-sm font-semibold text-on-surface leading-snug truncate">
                      {name}
                    </span>
                    {suspended && (
                      <Badge variant="outline" className="bg-red-50 text-red-600 border-red-200 text-xs shrink-0">
                        Suspended
                      </Badge>
                    )}
                  </div>
                  {broker.branch_name && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-primary leading-snug truncate">
                      <Building2 className="size-3 shrink-0" />
                      <span className="truncate">{broker.branch_name}</span>
                    </span>
                  )}
                  <span className="text-xs text-on-surface-variant leading-snug truncate">
                    {broker.email}
                  </span>
                  {broker.prc_license_no && (
                    <span className="text-xs font-medium text-slate-500 tabular-nums">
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
            <CardHeader className="border-b border-outline pb-5">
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
                    <CardDescription className="flex items-center gap-3 flex-wrap">
                      {selectedBroker.branch_name && (
                        <span className="inline-flex items-center gap-1 font-medium text-primary">
                          <Building2 className="size-3.5" />
                          {selectedBroker.branch_name}
                        </span>
                      )}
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

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  {SHOW_MOVE_BRANCH && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setMoveBranchTarget(selectedBroker)}
                      className="h-11 gap-2"
                    >
                      <Building2 className="size-4 text-primary" aria-hidden="true" />
                      Move Branch
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    disabled={!selectedBroker.email || resettingPassword}
                    onClick={() => setResetPasswordTarget(selectedBroker)}
                    className="h-11 gap-2"
                  >
                    <KeyRound className="size-4 text-primary" aria-hidden="true" />
                    Reset Password
                  </Button>
                  {onAddAgentForBroker && (
                    <Button
                      type="button"
                      onClick={() => onAddAgentForBroker(selectedBroker.id)}
                      className="h-11"
                    >
                      <UserPlus data-icon="inline-start" />
                      Add Agent
                    </Button>
                  )}
                </div>
              </div>

              {/* Architectural Ledger Metric Strip (inline hairline dividers, no nested boxes) */}
              <div className="mt-4 pt-4 border-t border-outline flex flex-wrap items-center gap-6">
                <div className="flex items-center gap-2.5">
                  <Users className="size-4 text-primary shrink-0" />
                  <span className="text-xs font-medium text-on-surface-variant">
                    Supervised Agents
                  </span>
                  <span className="text-sm font-bold text-on-surface tabular-nums">
                    {workspaceLoading ? '—' : metrics.totalAgents}
                  </span>
                </div>

                <div className="h-4 w-px bg-outline hidden sm:block" aria-hidden="true" />

                <div className="flex items-center gap-2.5">
                  <ShieldAlert className="size-4 text-amber-600 shrink-0" />
                  <span className="text-xs font-medium text-on-surface-variant">
                    Pending Agent Reviews
                  </span>
                  <span className="text-sm font-bold text-on-surface tabular-nums">
                    {workspaceLoading ? '—' : metrics.pendingAgents}
                  </span>
                </div>
              </div>
            </CardHeader>

            <CardContent className="pt-5">
              {workspaceError && (
                <Alert variant="destructive" className="mb-4">
                  <AlertDescription>{workspaceError}</AlertDescription>
                </Alert>
              )}

              <Tabs value={workspaceTab} onValueChange={setWorkspaceTab} className="flex flex-col gap-4">
                <TabsList className="w-full sm:w-auto justify-start">
                  <TabsTrigger value="team" className="gap-2">
                    <Users className="size-4" />
                    <span>Agents ({agents.length})</span>
                  </TabsTrigger>
                  <TabsTrigger value="controls" className="gap-2">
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
                      description="Assign an existing agent or add a new agent under this broker."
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
                                <div className="inline-flex items-center justify-end gap-2">
                                  {onChangeEmail && agent.hasSignedIn === false && (
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      onClick={() => onChangeEmail(agent)}
                                      data-testid={`admin-change-email-${agent.id}`}
                                    >
                                      <Mail data-icon="inline-start" />
                                      Change Email
                                    </Button>
                                  )}
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => onInspectAgent?.(agent)}
                                  >
                                    <Eye data-icon="inline-start" />
                                    Credentials
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="controls">
                  <div className="flex flex-col gap-4">
                    {/* Role & Access Card */}
                    <div className="rounded-xl border border-outline bg-surface p-5 flex flex-col gap-4">
                      <div className="flex flex-col gap-0.5">
                        <h4 className="text-sm font-semibold text-on-surface">Role &amp; Access</h4>
                        <p className="text-xs text-on-surface-variant">
                          Manage this broker&apos;s portal permissions and sign-in availability.
                        </p>
                      </div>

                      <div className="border-t border-outline pt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="flex flex-col gap-0.5">
                          <span className="text-sm font-medium text-on-surface">
                            Portal Role
                          </span>
                          <span className="text-xs text-on-surface-variant">
                            Demoting a broker removes brokerage ownership.
                          </span>
                        </div>
                        <Select
                          value={selectedBroker.role || 'broker'}
                          disabled={isSelf || actionLoadingId === selectedBroker.id}
                          onValueChange={(nextRole) => onRoleSelectChange(selectedBroker, nextRole)}
                        >
                          <SelectTrigger aria-label="Broker portal role" className="h-10 sm:w-44 bg-surface text-sm">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="broker">Broker</SelectItem>
                            <SelectItem value="agent">Agent</SelectItem>
                            <SelectItem value="client">Client</SelectItem>
                            <SelectItem value="admin">Admin</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      {onChangeEmail && !isSelf && selectedBroker.hasSignedIn === false && (
                        <div className="border-t border-outline pt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                          <div className="flex flex-col gap-0.5">
                            <span className="text-sm font-medium text-on-surface">
                              Change Email Address
                            </span>
                            <span className="text-xs text-on-surface-variant">
                              Available because this broker has not signed in yet.
                            </span>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            disabled={actionLoadingId === selectedBroker.id}
                            onClick={() => onChangeEmail(selectedBroker)}
                            data-testid={`admin-change-email-${selectedBroker.id}`}
                            className="sm:w-36 justify-center"
                          >
                            <Mail data-icon="inline-start" />
                            Change Email
                          </Button>
                        </div>
                      )}

                      <div className="border-t border-outline pt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="flex flex-col gap-0.5">
                          <span className="text-sm font-medium text-on-surface">
                            {brokerSuspended ? 'Reactivate Broker Account' : 'Suspend Broker Account'}
                          </span>
                          <span className="text-xs text-on-surface-variant">
                            {brokerSuspended
                              ? 'Restore portal access for this broker.'
                              : 'Temporarily block this broker from signing in.'}
                          </span>
                        </div>
                        <Button
                          type="button"
                          variant={brokerSuspended ? 'outline' : 'secondary'}
                          disabled={isSelf || actionLoadingId === selectedBroker.id}
                          onClick={() => onToggleSuspend(selectedBroker, brokerSuspended)}
                          className="sm:w-36 justify-center"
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
                    </div>

                    {/* Danger Zone Card */}
                    <div className="rounded-xl border border-red-200 bg-red-50/40 p-5 flex flex-col gap-4">
                      {onArchiveUser && (
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                          <div className="flex flex-col gap-0.5">
                            <h4 className="text-sm font-semibold text-on-surface">
                              Archive Broker Account
                            </h4>
                            <p className="text-xs text-on-surface-variant">
                              Move this broker to the Archived tab and pause sign-in. Reversible anytime.
                            </p>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            disabled={isSelf || actionLoadingId === selectedBroker.id}
                            onClick={() => onArchiveUser(selectedBroker)}
                            className="shrink-0"
                          >
                            <Archive data-icon="inline-start" />
                            Archive
                          </Button>
                        </div>
                      )}

                      {SHOW_TRANSFER_WORK && onTransferWork && (
                        <div className="border-t border-outline pt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                          <div className="flex flex-col gap-0.5">
                            <h4 className="text-sm font-semibold text-on-surface">
                              Transfer Active Work
                            </h4>
                            <p className="text-xs text-on-surface-variant">
                              Hand off active listings, open inquiries, upcoming viewings, and supervised agents to another active broker.
                            </p>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            disabled={isSelf || actionLoadingId === selectedBroker.id}
                            onClick={() => onTransferWork(selectedBroker)}
                            className="shrink-0"
                          >
                            <ArrowLeftRight data-icon="inline-start" />
                            Transfer Work
                          </Button>
                        </div>
                      )}

                      <div className="border-t border-red-200/80 pt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div className="flex flex-col gap-0.5">
                          <h4 className="text-sm font-semibold text-red-700">
                            Danger Zone
                          </h4>
                          <p className="text-xs text-red-600/90">
                            Permanently remove this broker account. This action cannot be undone.
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="destructive"
                          disabled={isSelf || actionLoadingId === selectedBroker.id}
                          onClick={() => onDeleteUser(selectedBroker)}
                          className="shrink-0"
                        >
                          <Trash2 data-icon="inline-start" />
                          Delete Account
                        </Button>
                      </div>
                    </div>
                  </div>
                </TabsContent>
              </Tabs>
            </CardContent>
          </>
        )}
      </Card>

      <MoveBranchModal
        isOpen={Boolean(moveBranchTarget)}
        user={moveBranchTarget}
        branches={branches}
        onClose={() => setMoveBranchTarget(null)}
        onMoved={() => {
          setMoveBranchTarget(null);
          if (selectedBroker?.id) {
            fetchWorkspace(selectedBroker.id);
          }
        }}
      />

      <AlertDialog
        open={Boolean(resetPasswordTarget)}
        onOpenChange={(open) => {
          if (!open && !resettingPassword) setResetPasswordTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Send Password Reset Email?</AlertDialogTitle>
            <AlertDialogDescription>
              This will email a password reset link to{' '}
              <span className="font-semibold text-on-surface">
                {resetPasswordTarget?.email || 'this account'}
              </span>{' '}
              so they can choose a new password.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={resettingPassword}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleConfirmResetPassword();
              }}
              disabled={resettingPassword}
            >
              {resettingPassword ? 'Sending...' : 'Send Reset Link'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
