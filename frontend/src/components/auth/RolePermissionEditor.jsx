import React, { useState, useEffect, useContext, useRef } from 'react';
import {
  Search,
  Shield,
  Ban,
  Check,
  RefreshCw,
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
  ClipboardCheck,
  KeyRound,
} from 'lucide-react';
import apiClient from '../../services/apiClient';
import AuthContext from '../../context/AuthContext';
import { cn } from '@/utils/cn';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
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
import AuthFeedback from './AuthFeedback';
import UserMetricsStrip from './UserMetricsStrip';
import UserActionConfirmationModal from './UserActionConfirmationModal';
import AgentCredentialDrawer from './AgentCredentialDrawer';
import AddUserModal from './AddUserModal';
import EditSalesAdminCredentialsModal from './EditSalesAdminCredentialsModal';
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
  const [isModalSubmitting, setIsModalSubmitting] = useState(false);
  const [drawerAgent, setDrawerAgent] = useState(null);
  const [addUserModalOpen, setAddUserModalOpen] = useState(false);
  const [addUserBrokerId, setAddUserBrokerId] = useState('');
  const [editingSalesAdmin, setEditingSalesAdmin] = useState(null);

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
      const res = await apiClient.get('/admin/users', {
        params: {
          page,
          limit,
          search: search.trim() || undefined,
          role: roleFilter !== 'all' ? roleFilter : undefined,
          status: statusFilter !== 'all' ? statusFilter : undefined,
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
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleSearchChange = (e) => {
    setSearch(e.target.value);
    setPage(1);
  };

  const handleRoleTabChange = (nextRole) => {
    setRoleFilter(nextRole);
    setPage(1);
  };

  const handleStatusFilterChange = (e) => {
    setStatusFilter(e.target.value);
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

  const handleRoleSelectChange = (u, targetRole) => {
    if (targetRole === u.role) return;
    setModalState({
      isOpen: true,
      actionType: 'role_change',
      user: u,
      newRole: targetRole,
    });
  };

  const isUserSuspended = (u) => {
    const raw = String(u?.verification_status || u?.status || '').toUpperCase();
    return raw === 'SUSPENDED';
  };

  const getUserDisplayName = (u) => u?.fullName || u?.full_name || 'Unnamed';

  const handleOpenActionModal = (u, isCurrentlySuspended) => {
    setModalState({
      isOpen: true,
      actionType: isCurrentlySuspended ? 'activate' : 'suspend',
      user: u,
      newRole: null,
    });
  };

  const handleOpenDeleteModal = (u) => {
    setModalState({
      isOpen: true,
      actionType: 'delete',
      user: u,
      newRole: null,
    });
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
        setFeedback({
          type: 'success',
          message: `Account for ${targetUser.email || 'user'} has been permanently deleted.`,
        });
        setModalState({ isOpen: false, actionType: 'suspend', user: null, newRole: null });
        fetchStats();
        fetchUsers();
      } catch (err) {
        setFeedback({ type: 'error', message: err.message || 'Failed to delete user account.' });
      } finally {
        setIsModalSubmitting(false);
      }
      return;
    }

    if (modalState.actionType === 'role_change') {
      const newRole = modalState.newRole;
      try {
        setIsModalSubmitting(true);
        setFeedback(null);
        await apiClient.patch(`/admin/users/${targetUser.id}/role`, { role: newRole });
        setUsers((prev) =>
          prev.map((u) => (u.id === targetUser.id ? { ...u, role: newRole } : u))
        );
        setFeedback({ type: 'success', message: `User role successfully updated to ${newRole}.` });
        setModalState({ isOpen: false, actionType: 'suspend', user: null, newRole: null });
        fetchStats();
      } catch (err) {
        setFeedback({ type: 'error', message: err.message || 'Failed to update user role.' });
      } finally {
        setIsModalSubmitting(false);
      }
      return;
    }

    const isSuspend = modalState.actionType === 'suspend';
    const nextApiStatus = isSuspend ? 'SUSPENDED' : 'VERIFIED';
    const nextUiLabel = isSuspend ? 'suspended' : 'active';

    try {
      setIsModalSubmitting(true);
      setFeedback(null);
      await apiClient.patch(`/admin/users/${targetUser.id}/status`, {
        status: nextApiStatus,
        reason: reason || undefined,
      });

      setUsers((prev) =>
        prev.map((u) =>
          u.id === targetUser.id
            ? { ...u, status: nextUiLabel, verification_status: nextApiStatus }
            : u
        )
      );

      setFeedback({
        type: 'success',
        message: `User status changed to ${nextUiLabel}.`,
      });

      setModalState({ isOpen: false, actionType: 'suspend', user: null, newRole: null });
      fetchStats();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to update status.' });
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

      <Card className="border-outline bg-surface shadow-xs">
        <CardHeader className="border-b border-outline pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="size-10 bg-teal-50 rounded-lg text-primary flex items-center justify-center shrink-0">
                <Shield className="size-5" />
              </div>
              <div className="flex flex-col">
                <CardTitle className="text-lg font-semibold text-on-surface">
                  User &amp; Role Administration
                </CardTitle>
                <CardDescription className="text-sm">
                  Manage platform authority, brokerages, and account lifecycle
                </CardDescription>
              </div>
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

              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  fetchUsers();
                  fetchStats();
                }}
                disabled={loading}
              >
                <RefreshCw
                  data-icon="inline-start"
                  className={cn(loading && 'motion-safe:animate-spin')}
                />
                Refresh
              </Button>

              <Button
                type="button"
                onClick={() => {
                  setAddUserBrokerId('');
                  setAddUserModalOpen(true);
                }}
              >
                <UserPlus data-icon="inline-start" />
                Add User
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-5 flex flex-col gap-5">
          {/* Layer 2 Tabs: Account Categories */}
          <Tabs value={roleFilter} onValueChange={handleRoleTabChange} className="w-full">
            <TabsList className="w-full sm:w-auto flex-wrap h-auto p-1">
              <TabsTrigger value="broker" className="gap-2 h-9 px-4 text-sm">
                <Briefcase className="size-4" />
                <span>Brokers</span>
              </TabsTrigger>
              <TabsTrigger value="agent" className="gap-2 h-9 px-4 text-sm">
                <UserCheck className="size-4" />
                <span>Agents</span>
              </TabsTrigger>
              <TabsTrigger value="client" className="gap-2 h-9 px-4 text-sm">
                <Users className="size-4" />
                <span>Clients</span>
              </TabsTrigger>
              <TabsTrigger value="admin" className="gap-2 h-9 px-4 text-sm">
                <ShieldCheck className="size-4" />
                <span>Admins</span>
              </TabsTrigger>
              <TabsTrigger value="sales_admin" className="gap-2 h-9 px-4 text-sm">
                <ClipboardCheck className="size-4" />
                <span>Sales Admins</span>
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {feedback && (
            <AuthFeedback type={feedback.type} message={feedback.message} />
          )}

          {/* Filter and Search Bar */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="size-4 absolute left-3 top-3 text-on-surface-variant pointer-events-none" />
              <Input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={handleSearchChange}
                placeholder={`Search ${roleFilter}s by name or email... (⌘K / Ctrl+K)`}
                className="h-10 pl-9 pr-14 text-sm"
              />
              <div className="absolute right-3 top-2.5 pointer-events-none hidden sm:inline-block">
                <span className="text-xs font-mono text-on-surface-variant bg-surface-variant px-1.5 py-0.5 rounded border border-outline">
                  ⌘K
                </span>
              </div>
            </div>

            <NativeSelect
              value={statusFilter}
              onChange={handleStatusFilterChange}
              className="h-10 sm:w-48 text-sm"
            >
              <NativeSelectOption value="all">All Statuses</NativeSelectOption>
              <NativeSelectOption value="active">Active</NativeSelectOption>
              <NativeSelectOption value="suspended">Suspended</NativeSelectOption>
              <NativeSelectOption value="pending">Pending Review</NativeSelectOption>
            </NativeSelect>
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
              onDeleteUser={handleOpenDeleteModal}
              onInspectAgent={(agent) => setDrawerAgent(agent)}
              onAddAgentForBroker={(brokerId) => {
                setAddUserBrokerId(brokerId);
                setAddUserModalOpen(true);
              }}
            />
          ) : loading ? (
            <div className="flex flex-col gap-3 py-4">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-14 w-full rounded-lg" />
              ))}
            </div>
          ) : users.length === 0 ? (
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
          ) : (
            <div className="rounded-lg border border-outline overflow-x-auto">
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
                    const isWorking = actionLoadingId === u.id;
                    const isSelf = isSelfAccount(u);

                    return (
                      <TableRow key={u.id}>
                        <TableCell>
                          <div className="flex flex-col gap-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-medium text-on-surface">
                                {getUserDisplayName(u)}
                              </span>
                              {isSelf && (
                                <Badge variant="outline" className="bg-teal-50 text-primary border-teal-200">
                                  Your account
                                </Badge>
                              )}
                            </div>
                            <span className="text-xs text-on-surface-variant">{u.email}</span>
                            {u.role === 'agent' && (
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

                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setDrawerAgent(u)}
                                  className="h-8 px-2 text-xs text-primary"
                                >
                                  <Eye data-icon="inline-start" />
                                  Credentials
                                </Button>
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
                          <NativeSelect
                            value={u.role || 'client'}
                            onChange={(e) => handleRoleSelectChange(u, e.target.value)}
                            disabled={isWorking || isSelf}
                            title={isSelf ? 'Cannot modify your own administrative role' : undefined}
                            className="h-9 w-28 text-sm"
                          >
                            <NativeSelectOption value="client">Client</NativeSelectOption>
                            <NativeSelectOption value="agent">Agent</NativeSelectOption>
                            <NativeSelectOption value="broker">Broker</NativeSelectOption>
                            <NativeSelectOption value="sales_admin">Sales Admin</NativeSelectOption>
                            <NativeSelectOption value="admin">Admin</NativeSelectOption>
                          </NativeSelect>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={
                              isSuspended
                                ? 'bg-red-50 text-red-600 border-red-200'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            }
                          >
                            {isSuspended ? 'Suspended' : 'Active'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center justify-end gap-2">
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
                                Edit Credentials
                              </Button>
                            )}
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => handleOpenActionModal(u, isSuspended)}
                              disabled={isWorking || isSelf}
                              title={isSelf ? 'Cannot suspend your own account' : undefined}
                              className={
                                isSuspended
                                  ? 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                                  : 'border-red-200 text-red-600 hover:bg-red-50'
                              }
                            >
                              {isSuspended ? (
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
                            {u.role !== 'admin' && !isSelf && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => handleOpenDeleteModal(u)}
                                disabled={isWorking}
                                data-testid={`admin-delete-user-${u.id}`}
                                className="border-red-200 text-red-600 hover:bg-red-50"
                              >
                                <Trash2 data-icon="inline-start" />
                                Delete
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>

        {!loading && roleFilter !== 'broker' && total > 0 && (
          <CardFooter className="border-t border-outline pt-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-on-surface-variant">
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
          </CardFooter>
        )}
      </Card>

      <UserActionConfirmationModal
        isOpen={modalState.isOpen}
        onClose={() => setModalState({ isOpen: false, actionType: 'suspend', user: null, newRole: null })}
        onConfirm={handleConfirmActionModal}
        actionType={modalState.actionType}
        userName={modalState.user ? getUserDisplayName(modalState.user) : 'User'}
        userEmail={modalState.user?.email || ''}
        currentRole={modalState.user?.role || 'client'}
        newRole={modalState.newRole || ''}
        isSubmitting={isModalSubmitting}
      />

      <AgentCredentialDrawer
        isOpen={Boolean(drawerAgent)}
        onClose={() => setDrawerAgent(null)}
        agent={drawerAgent}
      />

      <AddUserModal
        isOpen={addUserModalOpen}
        defaultRole={
          addUserBrokerId
            ? 'agent'
            : roleFilter === 'client'
              ? 'client'
              : roleFilter === 'agent'
                ? 'agent'
                : roleFilter === 'sales_admin'
                  ? 'sales_admin'
                  : 'broker'
        }
        defaultSupervisingBrokerId={addUserBrokerId}
        onClose={() => {
          setAddUserModalOpen(false);
          setAddUserBrokerId('');
        }}
        onUserCreated={(created) => {
          const role = created?.user?.role || 'user';
          const email = created?.user?.email || '';
          setFeedback({
            type: 'success',
            message: `${role.charAt(0).toUpperCase() + role.slice(1)} account created for ${email}.`,
          });
          fetchUsers();
          fetchStats();
        }}
        onInviteSuccess={({ email, role }) => {
          const roleLabel = role === 'broker' ? 'Broker' : role === 'client' ? 'Client' : 'Agent';
          setFeedback({
            type: 'success',
            message: `${roleLabel} invitation sent to ${email}.`,
          });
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
    </div>
  );
}
