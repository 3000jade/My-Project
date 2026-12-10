import React, { useState, useEffect, useContext, useRef } from 'react';
import { toast } from 'sonner';
import {
  Search,
  Shield,
  Ban,
  Check,
  ChevronLeft,
  ChevronRight,
  Award,
  Eye,
  Trash2,
  UserPlus,
  Briefcase,
  UserCheck,
  Users,
  ShieldCheck,
  KeyRound,
  Archive,
  RotateCcw,
  MoreHorizontal,
  Mail,
  ArrowLeftRight,
} from 'lucide-react';
import useAdminUsersSocket from '@/hooks/useAdminUsersSocket';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import apiClient from '../../services/apiClient';
import AuthContext from '../../context/AuthContext';
import { cn } from '@/utils/cn';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/table';
import EmptyState from '../dashboard/EmptyState';
import AuthFeedback from './AuthFeedback';
import UserMetricsStrip from './UserMetricsStrip';
import UserActionConfirmationModal from './UserActionConfirmationModal';
import AgentCredentialDrawer from './AgentCredentialDrawer';
import AddClientModal from './AddClientModal';
import AddPractitionerModal from './AddPractitionerModal';
import EditSalesAdminCredentialsModal from './EditSalesAdminCredentialsModal';
import ChangeAccountEmailModal from './ChangeAccountEmailModal';
import BrokerWorkspaceDirectory from './BrokerWorkspaceDirectory';

/**
 * RolePermissionEditor
 * Administrative interface for reviewing accounts by role, managing brokerages,
 * updating roles, and handling account suspension or deletion at medium scale.
 */
export default function RolePermissionEditor({ currentUserId: propUserId }) {
  const auth = useContext(AuthContext);
  const activeUser = auth?.user || null;
  const activeUserId = propUserId || activeUser?.id;
  const activeUserEmail = activeUser?.email;

  const searchInputRef = useRef(null);

  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('broker');
  const [statusFilter, setStatusFilter] = useState('all');
  const [brokersMap, setBrokersMap] = useState({});
  const [page, setPage] = useState(1);
  const [limit] = useState(100);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [actionLoadingId] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const [modalState, setModalState] = useState({
    isOpen: false,
    actionType: 'suspend',
    user: null,
    newRole: null,
  });
  const [rolePreview, setRolePreview] = useState(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const previewReqIdRef = React.useRef(0);
  const [isModalSubmitting, setIsModalSubmitting] = useState(false);
  const [drawerAgent, setDrawerAgent] = useState(null);
  const [addClientModalOpen, setAddClientModalOpen] = useState(false);
  const [practitionerModalState, setPractitionerModalState] = useState({
    isOpen: false,
    role: 'broker',
    lockedBrokerId: '',
  });
  const [editingSalesAdmin, setEditingSalesAdmin] = useState(null);
  const [changingEmailUser, setChangingEmailUser] = useState(null);
  const [brokerRefreshKey, setBrokerRefreshKey] = useState(0);

  const fetchStats = async () => {
    try {
      setStatsLoading(true);
      const res = await apiClient.get('/admin/users/stats');
      const statsPayload = res?.data?.totalUsers !== undefined ? res.data : (res?.data?.data || res);
      if (statsPayload && typeof statsPayload.totalUsers === 'number') {
        setStats(statsPayload);
      }
    } catch {
      // Gracefully fall back to local counts if stats endpoint unavailable
    } finally {
      setStatsLoading(false);
    }
  };

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const isArchivedTab = roleFilter === 'archived';
      const res = await apiClient.get('/admin/users', {
        params: {
          page,
          limit,
          search: search.trim() || undefined,
          role: !isArchivedTab && roleFilter !== 'all' ? roleFilter : undefined,
          status: isArchivedTab ? 'archived' : statusFilter !== 'all' ? statusFilter : undefined,
        },
      });

      if (res && res.data) {
        const data = res.data;
        const fetchedUsers = data.users || [];
        setUsers(fetchedUsers);
        if (roleFilter === 'broker') {
          const map = {};
          fetchedUsers.forEach((b) => {
            map[b.id] = b.fullName || b.full_name || b.email || 'Unnamed Broker';
          });
          setBrokersMap((prev) => ({ ...prev, ...map }));
        }
        const resolvedTotal = data.total ?? fetchedUsers.length;
        setTotal(resolvedTotal);
        setTotalPages(data.totalPages ?? Math.max(1, Math.ceil(resolvedTotal / limit)));
      }
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to load user accounts.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
    apiClient
      .get('/admin/users', { params: { role: 'broker', limit: 100 } })
      .then((res) => {
        const list = res?.data?.users || [];
        const map = {};
        list.forEach((b) => {
          map[b.id] = b.fullName || b.full_name || b.email || 'Unnamed Broker';
        });
        setBrokersMap(map);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchUsers();
    }, 250);

    const handlePrimaryAddClick = () => {
    if (roleFilter === 'client') {
      setAddClientModalOpen(true);
      return;
    }
    const targetRole =
      roleFilter === 'agent'
        ? 'agent'
        : roleFilter === 'admin'
          ? 'admin'
          : 'broker';
    setPractitionerModalState({
      isOpen: true,
      role: targetRole,
      lockedBrokerId: '',
    });
  };

  const primaryAddLabel =
    roleFilter === 'client'
      ? 'Add Client'
      : roleFilter === 'agent'
        ? 'Add Agent'
        : roleFilter === 'admin'
          ? 'Add Admin'
          : 'Add Broker';

  return () => clearTimeout(timer);
  }, [page, roleFilter, statusFilter, search]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    const handlePrimaryAddClick = () => {
    if (roleFilter === 'client') {
      setAddClientModalOpen(true);
      return;
    }
    const targetRole =
      roleFilter === 'agent'
        ? 'agent'
        : roleFilter === 'admin'
          ? 'admin'
          : 'broker';
    setPractitionerModalState({
      isOpen: true,
      role: targetRole,
      lockedBrokerId: '',
    });
  };

  const primaryAddLabel =
    roleFilter === 'client'
      ? 'Add Client'
      : roleFilter === 'agent'
        ? 'Add Agent'
        : roleFilter === 'admin'
          ? 'Add Admin'
          : 'Add Broker';

  return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useAdminUsersSocket({
    onUsersChanged: () => {
      fetchUsers();
      fetchStats();
    },
  });

  const handleSearchChange = (e) => {
    setSearch(e.target.value);
    setPage(1);
  };

  const handleRoleTabChange = (nextRole) => {
    setRoleFilter(nextRole);
    setPage(1);
  };

  const handleStatusFilterChange = (nextStatus) => {
    setStatusFilter(nextStatus);
    setPage(1);
  };

  const handleResetFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setPage(1);
  };

  const isSelfAccount = (u) => {
    if (activeUserId && u.id === activeUserId) return true;
    if (activeUserEmail && u.email && u.email.toLowerCase() === activeUserEmail.toLowerCase()) return true;
    return false;
  };

  const handleRoleSelectChange = async (u, targetRole) => {
    if (targetRole === u.role) return;
    const reqId = ++previewReqIdRef.current;
    setRolePreview(null);
    setPreviewError('');
    setIsLoadingPreview(true);
    setModalState({
      isOpen: true,
      actionType: 'role_change',
      user: u,
      newRole: targetRole,
    });

    try {
      const res = await apiClient.get(
        `/admin/users/${u.id}/role-change-preview?targetRole=${encodeURIComponent(targetRole)}`
      );
      if (previewReqIdRef.current !== reqId) return;
      const previewPayload =
        res?.data?.targetUser !== undefined
          ? res.data
          : res?.data?.data?.targetUser !== undefined
          ? res.data.data
          : res?.targetUser !== undefined
          ? res
          : null;
      if (!previewPayload) {
        setPreviewError('Could not read role-change preview from the server. Please try again.');
      } else {
        setRolePreview(previewPayload);
      }
    } catch (err) {
      if (previewReqIdRef.current !== reqId) return;
      setPreviewError(err.message || 'Could not load unfinished work check. Please try again.');
    } finally {
      if (previewReqIdRef.current === reqId) {
        setIsLoadingPreview(false);
      }
    }
  };

  const isUserSuspended = (u) => {
    const raw = String(u?.verification_status || u?.status || '').toUpperCase();
    return raw === 'SUSPENDED';
  };

  const isUserArchived = (u) => {
    const raw = String(u?.verification_status || u?.status || '').toUpperCase();
    return raw === 'ARCHIVED';
  };

  const getUserDisplayName = (u) => u?.fullName || u?.full_name || 'Unnamed';

  const loadAdvisoryWorkPreview = async (u) => {
    const reqId = ++previewReqIdRef.current;
    setRolePreview(null);
    setPreviewError('');
    if (u?.role !== 'agent' && u?.role !== 'broker') {
      setIsLoadingPreview(false);
      return;
    }
    setIsLoadingPreview(true);
    try {
      const res = await apiClient.get(`/admin/users/${u.id}/transfer-preview`);
      if (previewReqIdRef.current !== reqId) return;
      const previewPayload =
        res?.data?.targetUser !== undefined
          ? res.data
          : res?.data?.data?.targetUser !== undefined
          ? res.data.data
          : res?.targetUser !== undefined
          ? res
          : null;
      setRolePreview(previewPayload);
    } catch {
      // Advisory only: never block emergency suspend/archive
    } finally {
      if (previewReqIdRef.current === reqId) {
        setIsLoadingPreview(false);
      }
    }
  };

  const handleOpenActionModal = (u, isCurrentlySuspended) => {
    setModalState({
      isOpen: true,
      actionType: isCurrentlySuspended ? 'activate' : 'suspend',
      user: u,
      newRole: null,
    });
    if (!isCurrentlySuspended) {
      void loadAdvisoryWorkPreview(u);
    } else {
      previewReqIdRef.current += 1;
      setRolePreview(null);
      setIsLoadingPreview(false);
    }
  };

  const handleOpenArchiveModal = (u, isCurrentlyArchived = false) => {
    setModalState({
      isOpen: true,
      actionType: isCurrentlyArchived ? 'restore' : 'archive',
      user: u,
      newRole: null,
    });
    if (!isCurrentlyArchived) {
      void loadAdvisoryWorkPreview(u);
    } else {
      previewReqIdRef.current += 1;
      setRolePreview(null);
      setIsLoadingPreview(false);
    }
  };

  const handleOpenDeleteModal = (u) => {
    setModalState({
      isOpen: true,
      actionType: 'delete',
      user: u,
      newRole: null,
    });
  };

  const handleOpenTransferWorkModal = async (u) => {
    const reqId = ++previewReqIdRef.current;
    setRolePreview(null);
    setPreviewError('');
    setIsLoadingPreview(true);
    setModalState({
      isOpen: true,
      actionType: 'transfer_work',
      user: u,
      newRole: null,
    });

    try {
      const res = await apiClient.get(`/admin/users/${u.id}/transfer-preview`);
      if (previewReqIdRef.current !== reqId) return;
      const previewPayload =
        res?.data?.targetUser !== undefined
          ? res.data
          : res?.data?.data?.targetUser !== undefined
          ? res.data.data
          : res?.targetUser !== undefined
          ? res
          : null;
      if (!previewPayload) {
        setPreviewError('Could not load active work summary from the server. Please try again.');
      } else {
        setRolePreview(previewPayload);
      }
    } catch (err) {
      if (previewReqIdRef.current !== reqId) return;
      setPreviewError(err.message || 'Could not load active work preview. Please try again.');
    } finally {
      if (previewReqIdRef.current === reqId) {
        setIsLoadingPreview(false);
      }
    }
  };

  const handleConfirmActionModal = async (reason) => {
    const targetUser = modalState.user;
    if (!targetUser) return;

    if (modalState.actionType === 'delete') {
      try {
        setIsModalSubmitting(true);
        setFeedback(null);
        await apiClient.delete(`/admin/users/${targetUser.id}`, {
          data: { reason },
        });
        setUsers((prev) => prev.filter((u) => u.id !== targetUser.id));
        const msg = `Account for ${targetUser.email || 'user'} has been permanently deleted.`;
        setFeedback({ type: 'success', message: msg });
        toast.success(msg);
        setModalState({ isOpen: false, actionType: 'suspend', user: null, newRole: null });
        fetchStats();
        fetchUsers();
      } catch (err) {
        const errMsg = err.message || 'Failed to delete user account.';
        setFeedback({ type: 'error', message: errMsg });
        toast.error(errMsg);
      } finally {
        setIsModalSubmitting(false);
      }
      return;
    }

    if (modalState.actionType === 'transfer_work') {
      const payload =
        typeof reason === 'object' && reason !== null
          ? reason
          : { reason: String(reason || ''), transferTargetUserId: '' };
      try {
        setIsModalSubmitting(true);
        setFeedback(null);
        const res = await apiClient.post(`/admin/users/${targetUser.id}/transfer-work`, payload);
        const resultData =
          res?.data?.transferredSummary !== undefined
            ? res.data
            : res?.data?.data || res;
        const moved = resultData?.transferredSummary?.totalTransferred ?? 0;
        const msg = `Transferred ${moved} active item(s) from ${getUserDisplayName(targetUser)}.`;
        setFeedback({ type: 'success', message: msg });
        toast.success(msg);
        setModalState({ isOpen: false, actionType: 'suspend', user: null, newRole: null });
        setBrokerRefreshKey((prev) => prev + 1);
        fetchStats();
        fetchUsers();
      } catch (err) {
        const errMsg = err.message || 'Failed to transfer active work.';
        setFeedback({ type: 'error', message: errMsg });
        toast.error(errMsg);
      } finally {
        setIsModalSubmitting(false);
      }
      return;
    }

    if (modalState.actionType === 'role_change') {
      const newRole = modalState.newRole;
      const payload =
        typeof reason === 'object' && reason !== null
          ? { role: newRole, ...reason }
          : { role: newRole, reason: String(reason || '') };
      try {
        setIsModalSubmitting(true);
        setFeedback(null);
        const res = await apiClient.patch(`/admin/users/${targetUser.id}/role`, payload);
        const resultData =
          res?.data?.transferredSummary !== undefined
            ? res.data
            : res?.data?.data || res;
        setUsers((prev) =>
          prev.map((u) => (u.id === targetUser.id ? { ...u, role: newRole } : u))
        );
        const transferredCount = resultData?.transferredSummary
          ? (resultData.transferredSummary.agentItemsTransferred || 0) +
            (resultData.transferredSummary.supervisedAgentsTransferred || 0) +
            (resultData.transferredSummary.brokerListingsTransferred || 0)
          : 0;
        const msg =
          transferredCount > 0
            ? `User role updated to ${newRole}. Transferred ${transferredCount} active item(s) and signed out active sessions.`
            : `User role updated to ${newRole} and active sessions signed out.`;
        setFeedback({ type: 'success', message: msg });
        toast.success(msg);
        setModalState({ isOpen: false, actionType: 'suspend', user: null, newRole: null });
        fetchStats();
        fetchUsers();
      } catch (err) {
        const errMsg = err.message || 'Failed to update user role.';
        setFeedback({ type: 'error', message: errMsg });
        toast.error(errMsg);
      } finally {
        setIsModalSubmitting(false);
      }
      return;
    }

    const isSuspend = modalState.actionType === 'suspend';
    const isArchive = modalState.actionType === 'archive';
    const isRestore = modalState.actionType === 'restore';
    const nextApiStatus = isSuspend ? 'SUSPENDED' : isArchive ? 'ARCHIVED' : 'VERIFIED';
    const nextUiLabel = isSuspend ? 'suspended' : isArchive ? 'archived' : 'active';

    try {
      setIsModalSubmitting(true);
      setFeedback(null);
      await apiClient.patch(`/admin/users/${targetUser.id}/status`, {
        status: nextApiStatus,
        reason: reason || (isArchive ? 'Archived by administrator' : isRestore ? 'Restored by administrator' : undefined),
      });

      if (isArchive || isRestore) {
        setUsers((prev) => prev.filter((u) => u.id !== targetUser.id));
      } else {
        setUsers((prev) =>
          prev.map((u) =>
            u.id === targetUser.id
              ? { ...u, status: nextUiLabel, verification_status: nextApiStatus }
              : u
          )
        );
      }

      const msg = isArchive
        ? `${targetUser.email || 'Account'} moved to Archived.`
        : isRestore
          ? `${targetUser.email || 'Account'} restored to active status.`
          : `User status changed to ${nextUiLabel}.`;
      setFeedback({ type: 'success', message: msg });
      toast.success(msg);

      setModalState({ isOpen: false, actionType: 'suspend', user: null, newRole: null });
      fetchStats();
      if (isArchive || isRestore) {
        fetchUsers();
      }
    } catch (err) {
      const errMsg = err.message || 'Failed to update status.';
      setFeedback({ type: 'error', message: errMsg });
      toast.error(errMsg);
    } finally {
      setIsModalSubmitting(false);
    }
  };

  const hasActiveFilters = Boolean(search || statusFilter !== 'all');

  const formatJoinedDate = (value) => {
    if (!value) return '—';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const handlePrimaryAddClick = () => {
    if (roleFilter === 'client') {
      setAddClientModalOpen(true);
      return;
    }
    const targetRole =
      roleFilter === 'agent'
        ? 'agent'
        : roleFilter === 'admin'
          ? 'admin'
          : 'broker';
    setPractitionerModalState({
      isOpen: true,
      role: targetRole,
      lockedBrokerId: '',
    });
  };

  const primaryAddLabel =
    roleFilter === 'client'
      ? 'Add Client'
      : roleFilter === 'agent'
        ? 'Add Agent'
        : roleFilter === 'admin'
          ? 'Add Admin'
          : 'Add Broker';

  return (
    <div className="flex flex-col gap-6">
      <UserMetricsStrip
        stats={stats}
        loading={statsLoading}
        activeFilter={{ role: roleFilter, status: statusFilter }}
        onSelectFilter={(role, status) => {
          if (role && role !== 'all') {
            setRoleFilter(role);
          } else if (status === 'pending') {
            setRoleFilter('agent');
          }
          setStatusFilter(status);
          setPage(1);
        }}
      />

      {/* Toolbar directly on canvas (no outer nested Card wrapper) */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="size-10 bg-teal-50 border border-teal-200 rounded-lg text-primary flex items-center justify-center shrink-0">
              <Shield className="size-5" />
            </div>
            <h2 className="text-lg font-semibold text-on-surface tracking-tight">
              User &amp; Role Administration
            </h2>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            {hasActiveFilters && (
              <Button
                type="button"
                variant="ghost"
                onClick={handleResetFilters}
              >
                Reset Filters
              </Button>
            )}

            {roleFilter !== 'archived' && (
              <Button type="button" onClick={handlePrimaryAddClick}>
                <UserPlus data-icon="inline-start" />
                {primaryAddLabel}
              </Button>
            )}
          </div>
        </div>

        {/* Layer 2 Tabs & Filter Controls */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <Tabs value={roleFilter} onValueChange={handleRoleTabChange} className="w-full lg:w-auto">
            <TabsList className="w-full sm:w-auto flex-wrap h-auto">
              <TabsTrigger value="broker" className="gap-2">
                <Briefcase className="size-4" />
                <span>Brokers</span>
              </TabsTrigger>
              <TabsTrigger value="agent" className="gap-2">
                <UserCheck className="size-4" />
                <span>Agents</span>
              </TabsTrigger>
              <TabsTrigger value="client" className="gap-2">
                <Users className="size-4" />
                <span>Clients</span>
              </TabsTrigger>
              <TabsTrigger value="admin" className="gap-2">
                <ShieldCheck className="size-4" />
                <span>Admins</span>
              </TabsTrigger>
              <TabsTrigger value="archived" className="gap-2">
                <Archive className="size-4" />
                <span>Archived</span>
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto lg:min-w-96">
            <div className="relative flex-1">
              <Search className="size-4 absolute left-3 top-3 text-on-surface-variant pointer-events-none" />
              <Input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={handleSearchChange}
                placeholder={`Search ${roleFilter}s by name or email... (⌘K)`}
                className="h-10 pl-9 pr-14 text-sm bg-surface"
              />
              <div className="absolute right-3 top-2.5 pointer-events-none hidden sm:inline-block">
                <span className="text-xs font-mono text-on-surface-variant bg-surface-variant px-1.5 py-0.5 rounded border border-outline">
                  ⌘K
                </span>
              </div>
            </div>

            {roleFilter !== 'archived' && (
              <Select value={statusFilter} onValueChange={handleStatusFilterChange}>
                <SelectTrigger
                  aria-label="Filter by account status"
                  className="h-10 w-full sm:w-44 bg-surface text-sm"
                >
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="suspended">Suspended</SelectItem>
                  <SelectItem value="pending">Pending Review</SelectItem>
                </SelectContent>
              </Select>
            )}
          </div>
        </div>

        {feedback && (
          <AuthFeedback type={feedback.type} message={feedback.message} />
        )}
      </div>

      {/* Role-Specific Content */}
      {roleFilter === 'broker' ? (
        <BrokerWorkspaceDirectory
          brokers={users}
          loadingBrokers={loading}
          actionLoadingId={actionLoadingId}
          isSelfAccount={isSelfAccount}
          isUserSuspended={isUserSuspended}
          onRoleSelectChange={handleRoleSelectChange}
          onToggleSuspend={handleOpenActionModal}
          onArchiveUser={(u) => handleOpenArchiveModal(u, false)}
          onDeleteUser={handleOpenDeleteModal}
          onInspectAgent={(agent) => setDrawerAgent(agent)}
          onChangeEmail={(targetUser) => setChangingEmailUser(targetUser)}
          onTransferWork={handleOpenTransferWorkModal}
          refreshTrigger={brokerRefreshKey}
          onAddAgentForBroker={(brokerId) => {
            setPractitionerModalState({
              isOpen: true,
              role: 'agent',
              lockedBrokerId: brokerId,
            });
          }}
        />
      ) : loading ? (
        <div className="rounded-xl border border-outline bg-surface p-5 flex flex-col gap-3 shadow-xs">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-14 w-full rounded-lg" />
          ))}
        </div>
      ) : users.length === 0 ? (
        <div className="rounded-xl border border-outline bg-surface p-8 shadow-xs">
          <EmptyState
            icon="person_search"
            title="No accounts match the criteria"
            description="Try adjusting your search query or status filter."
            action={
              hasActiveFilters ? (
                <Button type="button" variant="outline" onClick={handleResetFilters}>
                  Clear all filters
                </Button>
              ) : null
            }
          />
        </div>
      ) : (
        <div className="rounded-xl border border-outline bg-surface shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>
                      {roleFilter === 'agent' ? 'Agent & Accreditation' : 'Account'}
                    </TableHead>
                    <TableHead>
                      {roleFilter === 'agent' ? 'Supervising Broker' : 'Joined'}
                    </TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((u) => {
                    const isSuspended = isUserSuspended(u);
                    const isArchived = isUserArchived(u) || roleFilter === 'archived';
                    const isWorking = actionLoadingId === u.id;
                    const isSelf = isSelfAccount(u);

                    return (
                      <TableRow key={u.id} className={cn(isArchived && 'bg-slate-50/70')}>
                        <TableCell>
                          <div className="flex flex-col gap-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={cn('text-sm font-medium', isArchived ? 'text-on-surface-variant' : 'text-on-surface')}>
                                {getUserDisplayName(u)}
                              </span>
                              {isSelf && (
                                <Badge variant="outline" className="bg-teal-50 text-primary border-teal-200">
                                  Your account
                                </Badge>
                              )}
                            </div>
                            <span className="text-xs text-on-surface-variant">{u.email}</span>
                            {u.role === 'agent' && !isArchived && (
                              <div className="flex items-center gap-2 flex-wrap pt-1">
                                {u.prc_license_no ? (
                                  <Badge variant="outline" className="bg-teal-50 text-primary border-teal-200 gap-1 tabular-nums">
                                    <Award className="size-3.5" />
                                    <span>PRC #{u.prc_license_no}</span>
                                  </Badge>
                                ) : (
                                  <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">
                                    PRC: Unregistered
                                  </Badge>
                                )}
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-sm text-on-surface-variant">
                          {roleFilter === 'agent'
                            ? (u.supervising_broker_id
                                ? brokersMap[u.supervising_broker_id] || 'Assigned Broker'
                                : 'Unassigned')
                            : formatJoinedDate(u.created_at)}
                        </TableCell>
                        <TableCell>
                          {isArchived ? (
                            <Badge variant="outline" className="capitalize bg-surface text-on-surface-variant border-outline">
                              {String(u.role || 'user').replace('_', ' ')}
                            </Badge>
                          ) : (
                            <Select
                              value={u.role || 'client'}
                              onValueChange={(nextRole) => handleRoleSelectChange(u, nextRole)}
                              disabled={isWorking || isSelf}
                            >
                              <SelectTrigger
                                aria-label={`Role for ${getUserDisplayName(u)}`}
                                className="h-9 w-36 bg-surface text-sm"
                              >
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="client">Client</SelectItem>
                                <SelectItem value="agent">Agent</SelectItem>
                                <SelectItem value="broker">Broker</SelectItem>
                                <SelectItem value="sales_admin">Sales Admin</SelectItem>
                                <SelectItem value="admin">Admin</SelectItem>
                              </SelectContent>
                            </Select>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={
                              isArchived
                                ? 'bg-slate-100 text-slate-600 border-slate-200'
                                : isSuspended
                                  ? 'bg-red-50 text-red-600 border-red-200'
                                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            }
                          >
                            {isArchived ? 'Archived' : isSuspended ? 'Suspended' : 'Active'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center justify-end gap-2">
                            {isArchived ? (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => handleOpenArchiveModal(u, true)}
                                disabled={isWorking}
                              >
                                <RotateCcw data-icon="inline-start" />
                                Restore
                              </Button>
                            ) : (
                              <>
                                {u.role === 'agent' && (
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setDrawerAgent(u)}
                                  >
                                    <Eye data-icon="inline-start" />
                                    Credentials
                                  </Button>
                                )}
                                {u.role === 'sales_admin' && !isSelf && (
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setEditingSalesAdmin(u)}
                                    disabled={isWorking}
                                    data-testid={`admin-edit-credentials-${u.id}`}
                                  >
                                    <KeyRound data-icon="inline-start" />
                                    Edit
                                  </Button>
                                )}
                                {!isSelf && u.hasSignedIn === false && (
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setChangingEmailUser(u)}
                                    disabled={isWorking}
                                    data-testid={`admin-change-email-${u.id}`}
                                  >
                                    <Mail data-icon="inline-start" />
                                    Change Email
                                  </Button>
                                )}
                              </>
                            )}

                            {!isSelf && (
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label="Account actions"
                                    disabled={isWorking}
                                  >
                                    <MoreHorizontal className="size-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-48">
                                  {!isArchived && (
                                    <>
                                      {(u.role === 'agent' || u.role === 'broker') && (
                                        <DropdownMenuItem
                                          onClick={() => handleOpenTransferWorkModal(u)}
                                        >
                                          <ArrowLeftRight className="size-3.5 mr-2 text-primary" />
                                          <span>Transfer Active Work</span>
                                        </DropdownMenuItem>
                                      )}
                                      <DropdownMenuItem
                                        onClick={() => handleOpenActionModal(u, isSuspended)}
                                      >
                                        {isSuspended ? (
                                          <>
                                            <Check className="size-3.5 mr-2 text-emerald-600" />
                                            <span>Activate Account</span>
                                          </>
                                        ) : (
                                          <>
                                            <Ban className="size-3.5 mr-2 text-amber-600" />
                                            <span>Suspend Account</span>
                                          </>
                                        )}
                                      </DropdownMenuItem>
                                      <DropdownMenuItem
                                        onClick={() => handleOpenArchiveModal(u, false)}
                                      >
                                        <Archive className="size-3.5 mr-2 text-slate-600" />
                                        <span>Archive Account</span>
                                      </DropdownMenuItem>
                                    </>
                                  )}
                                  {u.role !== 'admin' && (
                                    <>
                                      {!isArchived && <DropdownMenuSeparator />}
                                      <DropdownMenuItem
                                        onClick={() => handleOpenDeleteModal(u)}
                                        data-testid={`admin-delete-user-${u.id}`}
                                        className="text-red-600 focus:text-red-600 focus:bg-red-50"
                                      >
                                        <Trash2 className="size-3.5 mr-2" />
                                        <span>Delete Permanently</span>
                                      </DropdownMenuItem>
                                    </>
                                  )}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

          {total > 0 && (
            <div className="border-t border-outline px-4 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-on-surface-variant bg-background/50">
              <div>
                Showing <span className="font-semibold text-on-surface tabular-nums">{(page - 1) * limit + 1}</span> to{' '}
                <span className="font-semibold text-on-surface tabular-nums">{Math.min(page * limit, total)}</span> of{' '}
                <span className="font-semibold text-on-surface tabular-nums">{total}</span> accounts
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                >
                  <ChevronLeft data-icon="inline-start" />
                  Previous
                </Button>

                <span className="px-2 text-sm font-medium text-on-surface tabular-nums">
                  Page {page} of {Math.max(1, totalPages)}
                </span>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                >
                  Next
                  <ChevronRight data-icon="inline-end" />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      <UserActionConfirmationModal
        isOpen={modalState.isOpen}
        onClose={() => {
          setModalState({ isOpen: false, actionType: 'suspend', user: null, newRole: null });
          setRolePreview(null);
          setPreviewError('');
        }}
        onConfirm={handleConfirmActionModal}
        actionType={modalState.actionType}
        userName={modalState.user ? getUserDisplayName(modalState.user) : 'User'}
        userEmail={modalState.user?.email || ''}
        currentRole={modalState.user?.role || 'client'}
        newRole={modalState.newRole || ''}
        isSubmitting={isModalSubmitting}
        rolePreview={rolePreview}
        isLoadingPreview={isLoadingPreview}
        previewError={previewError}
        onSwitchToTransferWork={() => modalState.user && handleOpenTransferWorkModal(modalState.user)}
      />

      <AgentCredentialDrawer
        isOpen={Boolean(drawerAgent)}
        onClose={() => setDrawerAgent(null)}
        agent={drawerAgent}
        onVerificationUpdated={(agentId, nextStatus) => {
          setDrawerAgent((prev) =>
            prev && prev.id === agentId ? { ...prev, verification_status: nextStatus } : prev
          );
          const msg = `PRC verification updated to ${nextStatus === 'VERIFIED' ? 'Verified' : 'Pending'}.`;
          setFeedback({ type: 'success', message: msg });
          toast.success(msg);
          fetchUsers();
          fetchStats();
        }}
      />

      <AddClientModal
        isOpen={addClientModalOpen}
        onClose={() => setAddClientModalOpen(false)}
        onUserCreated={(created) => {
          const email = created?.user?.email || '';
          const msg = `Client account created for ${email}.`;
          setFeedback({ type: 'success', message: msg });
          toast.success(msg);
          fetchUsers();
          fetchStats();
        }}
        onInviteSuccess={({ email }) => {
          const msg = `Client invitation sent to ${email}.`;
          setFeedback({ type: 'success', message: msg });
          toast.success(msg);
          fetchStats();
        }}
      />

      <AddPractitionerModal
        isOpen={practitionerModalState.isOpen}
        targetRole={practitionerModalState.role}
        lockedSupervisingBrokerId={practitionerModalState.lockedBrokerId}
        onClose={() =>
          setPractitionerModalState({
            isOpen: false,
            role: 'broker',
            lockedBrokerId: '',
          })
        }
        onUserCreated={(created) => {
          const role = created?.user?.role || practitionerModalState.role || 'user';
          const email = created?.user?.email || '';
          const msg = `${role.charAt(0).toUpperCase() + role.slice(1)} account created for ${email}.`;
          setFeedback({ type: 'success', message: msg });
          toast.success(msg);
          fetchUsers();
          fetchStats();
        }}
        onInviteSuccess={({ email, role }) => {
          const roleLabel = role === 'broker' ? 'Broker' : 'Agent';
          const msg = `${roleLabel} invitation sent to ${email}.`;
          setFeedback({ type: 'success', message: msg });
          toast.success(msg);
          fetchStats();
        }}
      />

      <EditSalesAdminCredentialsModal
        isOpen={Boolean(editingSalesAdmin)}
        user={editingSalesAdmin}
        onClose={() => setEditingSalesAdmin(null)}
        onSaved={(updated) => {
          setFeedback({
            type: 'success',
            message: `Credentials updated for ${updated?.email || editingSalesAdmin?.email || 'Sales Admin'}.`,
          });
          fetchUsers();
        }}
      />

      <ChangeAccountEmailModal
        isOpen={Boolean(changingEmailUser)}
        user={changingEmailUser}
        onClose={() => setChangingEmailUser(null)}
        onSaved={(updated) => {
          const nextEmail = updated?.email || changingEmailUser?.email || 'user';
          const msg = updated?.emailSent
            ? `Email updated to ${nextEmail} and welcome email sent.`
            : `Email updated to ${nextEmail}.`;
          setFeedback({ type: 'success', message: msg });
          toast.success(msg);
          fetchUsers();
          setBrokerRefreshKey((k) => k + 1);
        }}
      />
    </div>
  );
}
