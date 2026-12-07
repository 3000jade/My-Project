import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  RefreshCw,
  LogOut,
  ChevronDown,
  ChevronRight,
  Monitor,
  ShieldAlert,
  ChevronLeft,
} from 'lucide-react';
import { adminSessionService } from '@/services/adminSessionService';
import { parseUserAgent, formatRevokeReason } from '@/utils/userAgentParser';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import SessionMetricsStrip from './SessionMetricsStrip';
import SessionRevokeModal from './SessionRevokeModal';

function formatRelativeTime(timestamp) {
  if (!timestamp) return 'Unknown';
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(timestamp).toLocaleDateString();
}

export default function AdminSessionManagementPanel() {
  const [stats, setStats] = useState(null);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('active');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [expandedUserIds, setExpandedUserIds] = useState(() => new Set());
  const [feedback, setFeedback] = useState(null);

  const [modal, setModal] = useState({
    open: false,
    mode: 'single',
    target: null,
  });
  const [submitting, setSubmitting] = useState(false);

  const loadSessions = useCallback(async () => {
    try {
      setLoading(true);
      const data = await adminSessionService.listSessions({
        search,
        role: roleFilter,
        status: statusFilter,
        page,
        limit: 100,
      });
      setStats(data?.stats || null);
      setGroups(data?.groups || []);
      setTotal(data?.total ?? 0);
      setTotalPages(data?.totalPages ?? 1);
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to load sessions.' });
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter, statusFilter, page]);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const toggleExpand = (userId) => {
    setExpandedUserIds((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
  };

  const handleResetFilters = () => {
    setSearch('');
    setRoleFilter('all');
    setStatusFilter('active');
    setPage(1);
  };

  const handleConfirmRevoke = async (reason) => {
    try {
      setSubmitting(true);
      setFeedback(null);
      if (modal.mode === 'single' && modal.target?.sessionId) {
        await adminSessionService.revokeSession(modal.target.sessionId, reason);
        setFeedback({ type: 'success', message: `Signed out ${modal.target.userName} from ${modal.target.deviceLabel}.` });
      } else if (modal.mode === 'user' && modal.target?.userId) {
        const res = await adminSessionService.revokeUserSessions(modal.target.userId, reason);
        setFeedback({
          type: 'success',
          message: `Signed out ${res?.revokedCount ?? 0} active device(s) for ${modal.target.userName}.`,
        });
      } else if (modal.mode === 'all') {
        const res = await adminSessionService.revokeAllSessions(reason);
        setFeedback({
          type: 'success',
          message: `Signed out ${res?.revokedCount ?? 0} active session(s) across ${res?.affectedUsersCount ?? 0} user(s).`,
        });
      }
      setModal({ open: false, mode: 'single', target: null });
      await loadSessions();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to sign out session.' });
      setModal({ open: false, mode: 'single', target: null });
      await loadSessions();
    } finally {
      setSubmitting(false);
    }
  };

  const hasActiveFilters = Boolean(search.trim()) || roleFilter !== 'all' || statusFilter !== 'active';

  return (
    <div className="flex flex-col gap-6">
      <SessionMetricsStrip
        stats={stats}
        loading={loading && !stats}
        activeStatus={statusFilter}
        onSelectStatus={(nextStatus) => {
          setStatusFilter(nextStatus);
          setPage(1);
        }}
      />

      {feedback && (
        <Alert variant={feedback.type === 'error' ? 'destructive' : 'default'}>
          <AlertDescription>{feedback.message}</AlertDescription>
        </Alert>
      )}

      <Card className="border-outline bg-surface shadow-xs">
        <CardContent className="p-6 flex flex-col gap-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
              <div className="relative flex-1 max-w-sm">
                <Search className="size-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search user name or email..."
                  className="h-10 pl-9 text-sm"
                  aria-label="Search sessions by user"
                />
              </div>

              <NativeSelect
                value={roleFilter}
                onChange={(e) => {
                  setRoleFilter(e.target.value);
                  setPage(1);
                }}
                className="h-10 text-sm"
                aria-label="Filter by role"
              >
                <NativeSelectOption value="all">All Roles</NativeSelectOption>
                <NativeSelectOption value="admin">Admin</NativeSelectOption>
                <NativeSelectOption value="broker">Broker</NativeSelectOption>
                <NativeSelectOption value="agent">Agent</NativeSelectOption>
                <NativeSelectOption value="client">Client</NativeSelectOption>
              </NativeSelect>

              <NativeSelect
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="h-10 text-sm"
                aria-label="Filter by session status"
              >
                <NativeSelectOption value="active">Active</NativeSelectOption>
                <NativeSelectOption value="online">Online Now</NativeSelectOption>
                <NativeSelectOption value="history">Past Sessions</NativeSelectOption>
                <NativeSelectOption value="all">All Sessions</NativeSelectOption>
              </NativeSelect>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={loadSessions}
                disabled={loading}
              >
                <RefreshCw data-icon="inline-start" className={loading ? 'motion-safe:animate-spin' : ''} />
                <span>Refresh</span>
              </Button>

              <Button
                type="button"
                variant="destructive"
                disabled={loading || !stats?.revocableActiveSessions}
                onClick={() =>
                  setModal({
                    open: true,
                    mode: 'all',
                    target: { revocableCount: stats?.revocableActiveSessions ?? 0 },
                  })
                }
              >
                <ShieldAlert data-icon="inline-start" />
                <span>Sign Out All Users</span>
              </Button>
            </div>
          </div>

          {loading ? (
            <div className="flex flex-col gap-2 py-4">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : groups.length === 0 ? (
            <div className="py-10 text-center flex flex-col items-center gap-2">
              <p className="text-sm font-medium text-on-surface">No sessions found</p>
              <p className="text-xs text-on-surface-variant">
                No user sessions match your current search or filter settings.
              </p>
              {hasActiveFilters && (
                <Button type="button" variant="outline" size="sm" onClick={handleResetFilters}>
                  Clear Filters
                </Button>
              )}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10" />
                  <TableHead>User</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Presence</TableHead>
                  <TableHead>Devices</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {groups.map((group) => {
                  const isExpanded = expandedUserIds.has(group.userId);
                  return (
                    <React.Fragment key={group.userId}>
                      <TableRow>
                        <TableCell>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Expand sessions for ${group.fullName}`}
                            aria-expanded={isExpanded}
                            onClick={() => toggleExpand(group.userId)}
                          >
                            {isExpanded ? (
                              <ChevronDown className="size-4" />
                            ) : (
                              <ChevronRight className="size-4" />
                            )}
                          </Button>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-sm text-on-surface">{group.fullName}</span>
                            {group.isCurrentUser && (
                              <Badge variant="secondary">You</Badge>
                            )}
                          </div>
                          <div className="text-xs text-on-surface-variant">{group.email}</div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="capitalize">
                            {group.role}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {group.isOnline && group.activeCount > 0 ? (
                            <span className="inline-flex items-center gap-2 text-xs font-medium text-emerald-700">
                              <span className="size-2 rounded-full bg-emerald-500" />
                              Online now
                            </span>
                          ) : (
                            <span className="text-xs text-on-surface-variant">
                              {group.lastActiveAt ? `Last active ${formatRelativeTime(group.lastActiveAt)}` : 'No recent activity'}
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Badge variant={group.activeCount > 0 ? 'default' : 'secondary'}>
                              {group.activeCount} active
                            </Badge>
                            {group.endedCount > 0 && (
                              <span className="text-xs text-on-surface-variant">
                                {group.endedCount} ended
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={group.revocableActiveCount === 0}
                            onClick={() =>
                              setModal({
                                open: true,
                                mode: 'user',
                                target: {
                                  userId: group.userId,
                                  userName: group.fullName,
                                  revocableCount: group.revocableActiveCount,
                                  isCurrentUser: group.isCurrentUser,
                                },
                              })
                            }
                          >
                            <LogOut className="size-4" />
                            <span>Sign Out All Devices</span>
                          </Button>
                        </TableCell>
                      </TableRow>

                      {isExpanded && (
                        <TableRow className="bg-surface-variant/40 hover:bg-surface-variant/40">
                          <TableCell colSpan={6} className="p-4">
                            <div className="flex flex-col gap-2">
                              {group.sessions.map((session) => {
                                const parsed = parseUserAgent(session.userAgent);
                                return (
                                  <div
                                    key={session.id}
                                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-outline bg-surface p-4"
                                  >
                                    <div className="flex flex-col gap-1">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <Monitor className="size-4 text-on-surface-variant" />
                                        <span className="text-sm font-medium text-on-surface" title={session.userAgent}>
                                          {parsed.label}
                                        </span>
                                        {session.isCurrent ? (
                                          <Badge variant="default">Current Device</Badge>
                                        ) : session.status === 'active' ? (
                                          <Badge variant="secondary">Active</Badge>
                                        ) : session.status === 'revoked' ? (
                                          <Badge variant="destructive">
                                            Revoked · {formatRevokeReason(session.revokeReason)}
                                          </Badge>
                                        ) : (
                                          <Badge variant="outline">Expired</Badge>
                                        )}
                                      </div>
                                      <div className="flex flex-wrap gap-4 text-xs text-on-surface-variant">
                                        <span>IP: {session.ipAddress || 'Unavailable'}</span>
                                        <span>Started: {new Date(session.createdAt).toLocaleString()}</span>
                                        <span>Last active: {formatRelativeTime(session.lastActiveAt)}</span>
                                        {session.status === 'active' && session.idleExpiresAt && (
                                          <span>Idle expires: {new Date(session.idleExpiresAt).toLocaleTimeString()}</span>
                                        )}
                                      </div>
                                    </div>

                                    {session.status === 'active' && !session.isCurrent && (
                                      <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() =>
                                          setModal({
                                            open: true,
                                            mode: 'single',
                                            target: {
                                              sessionId: session.id,
                                              userName: group.fullName,
                                              deviceLabel: parsed.label,
                                              ipAddress: session.ipAddress,
                                            },
                                          })
                                        }
                                      >
                                        Sign Out
                                      </Button>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </React.Fragment>
                  );
                })}
              </TableBody>
            </Table>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 border-t border-outline">
              <span className="text-xs text-on-surface-variant">
                Showing page {page} of {totalPages} ({total} users)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="size-4" />
                  <span>Previous</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  <span>Next</span>
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <SessionRevokeModal
        open={modal.open}
        mode={modal.mode}
        target={modal.target}
        submitting={submitting}
        onConfirm={handleConfirmRevoke}
        onCancel={() => setModal({ open: false, mode: 'single', target: null })}
      />
    </div>
  );
}
