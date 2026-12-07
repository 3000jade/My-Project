import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users, ShieldCheck, Send, UserPlus, RotateCw, Download,
  Search, SlidersHorizontal, ChevronDown, ChevronRight, MoreVertical,
  AlertCircle, Mail, Eye, Copy, X, Pencil, Trash2, Plus,
  MessageSquare, Activity, CheckCircle2, PauseCircle, Inbox,
  PanelRightClose, PanelRightOpen
} from 'lucide-react';
import { Input } from '../../../components/ui/input';
import { Badge } from '../../../components/ui/badge';
import DataTable from '../../../components/dashboard/DataTable';
import EmptyState from '../../../components/dashboard/EmptyState';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  useToast,
  Toaster
} from '../../../components/ui';
import { Tabs, TabsList, TabsTrigger } from '../../../components/ui/tabs';
import {
  PageContainer,
  SectionStack,
  BentoGrid,
  BentoMain,
  BentoRail,
} from '../../../components/ui/layout/LayoutPrimitives';
import { Button } from '../../../components/ui/button';
import { TableSkeleton } from '../../../components/dashboard/skeletons';
import AddAgentModal from '../../../components/dashboard/AddAgentModal';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '../../../components/ui/dropdown-menu';
import { agentService } from '../../../services/agentService';
import { invitationService } from '../../../services/invitationService';
import { cn } from '../../../utils/cn';

function AgentAvatar({ src, name, size = "w-8 h-8", textSize = "text-xs" }) {
  const [imgError, setImgError] = useState(false);
  const initials = (name || 'Agent')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0].toUpperCase())
    .join('') || 'A';

  if (src && !imgError) {
    return (
      <img
        src={src}
        alt={name || 'Agent'}
        onError={() => setImgError(true)}
        className={cn(size, "rounded-full object-cover border border-[#E2E8F0]")}
      />
    );
  }

  return (
    <div
      className={cn(
        size,
        "rounded-full bg-slate-100 border border-[#E2E8F0] flex items-center justify-center font-bold text-slate-600 select-none",
        textSize
      )}
      title={name || 'Agent'}
    >
      {initials}
    </div>
  );
}

export default function BrokerAgents() {
  const navigate = useNavigate();
  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [selectedKeys, setSelectedKeys] = useState(new Set());

  // Filter & Search states
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('newest');
  const [nowTs] = useState(() => Date.now());
  const menuRef = useRef(null);

  // Invitation & Teams state
  const [activeTab, setActiveTab] = useState('roster'); // 'roster' | 'invitations' | 'teams'
  const [isRailCollapsed, setIsRailCollapsed] = useState(false);
  const [invitationsFilter, setInvitationsFilter] = useState('ALL');
  const [invitations, setInvitations] = useState([]);
  const [selectedInvitation, setSelectedInvitation] = useState(null);
  const [teams, setTeams] = useState([]);
  const [newTeamName, setNewTeamName] = useState('');
  const [editingTeamId, setEditingTeamId] = useState(null);
  const [editingTeamName, setEditingTeamName] = useState('');
  const [recentAudits, setRecentAudits] = useState([]);
  const [addAgentModalOpen, setAddAgentModalOpen] = useState(false);
  const [messageModal, setMessageModal] = useState({ open: false, agent: null });
  const [messageChannel, setMessageChannel] = useState('both');
  const [messageSubject, setMessageSubject] = useState('');
  const [messageBody, setMessageBody] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);
  const { toast } = useToast();

  const displayInvitations = invitations || [];

  const showToast = (msg, variant = 'success') => {
    toast({
      title: variant === 'destructive' ? 'Action Failed' : variant === 'primary' ? 'Invitation Details' : 'Agent Directory',
      description: msg,
      variant,
    });
  };

  // Close context menu on outside click
  useEffect(() => {
    function handleClickOutside(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        // Menu closed via Radix DropdownMenu
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const loadAgents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [data, auditData, teamData] = await Promise.all([
        agentService.getAgents(),
        Promise.resolve(agentService.getAuditEvents?.(null, 5)).catch(() => []),
        Promise.resolve(agentService.getTeams?.()).catch(() => []),
      ]);
      setAgents(Array.isArray(data) ? data : []);
      setRecentAudits(Array.isArray(auditData) ? auditData : []);
      setTeams(Array.isArray(teamData) ? teamData : []);
    } catch (err) {
      console.warn('Agent loading error:', err);
      setError(`Failed to load consultant directory: ${err?.message || 'Connection error'}`);
      setAgents([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadInvitations = useCallback(async () => {
    try {
      const data = await invitationService.getInvitations();
      setInvitations(Array.isArray(data) ? data : []);
    } catch (err) {
      console.warn('Failed to load invitations:', err.message);
    }
  }, []);

  useEffect(() => {
    loadAgents();
    loadInvitations();
  }, [loadAgents, loadInvitations]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await Promise.all([loadAgents(), loadInvitations()]);
    setIsRefreshing(false);
    showToast('Agent directory refreshed');
  };

  const handleInviteSuccess = async ({ email }) => {
    showToast(`Invitation successfully sent to ${email}`);
    await Promise.all([loadInvitations(), loadAgents()]);
    setActiveTab('invitations');
  };

  const handleCreateAgentSuccess = async (created) => {
    showToast(`Agent "${created?.name || 'New Agent'}" added to roster`);
    await loadAgents();
    setActiveTab('roster');
  };

  const handleResend = async (agent) => {
    showToast(`Resending onboarding invitation to ${agent.email}...`, 'default');
    try {
      const targetEmail = String(agent?.email || '').trim().toLowerCase();
      const isInvitationRow = Boolean(agent?.expires_at && agent?.id);
      const inv = isInvitationRow
        ? agent
        : invitations.find(
            (i) =>
              String(i.email || '').trim().toLowerCase() === targetEmail &&
              (i.status === 'pending' || i.status === 'expired')
          );

      if (inv && inv.id) {
        const updated = await invitationService.resendInvitation(inv.id);
        await loadInvitations();
        if (updated?.delivery_status === 'failed') {
          showToast(
            `Invitation refreshed for ${agent.email}, but email delivery failed.`,
            'destructive'
          );
        } else {
          showToast(`Fresh 72-hour invitation email sent to ${agent.email}`);
        }
      } else {
        showToast(`Could not find an active or expired invitation for ${agent.email}`, 'destructive');
      }
    } catch (err) {
      showToast(err.message || `Failed to resend invite to ${agent.email}`, 'destructive');
    }
  };

  // Real client-side CSV Export
  const handleExportCSV = () => {
    const headers = [
      'Agent ID',
      'Name',
      'Role',
      'Email',
      'Phone',
      'Verification Status',
      'License Status',
      'PRC License No',
      'Assigned Listings',
      'Active Inquiries',
      'Closed Deals',
      'Last Activity'
    ];

    const rows = filteredAndSortedAgents.map(a => [
      `"${a.id || ''}"`,
      `"${(a.name || '').replace(/"/g, '""')}"`,
      `"${a.role || 'Agent'}"`,
      `"${a.email || ''}"`,
      `"${a.phone || ''}"`,
      `"${a.verification_status || 'PENDING'}"`,
      `"${a.license_status || '—'}"`,
      `"${a.prc_license_no || '—'}"`,
      a.assigned_properties_count ?? 0,
      a.active_inquiries_count ?? 0,
      a.recorded_sales_count ?? 0,
      `"${a.last_activity || ''}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `human_shelter_agents_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Agent directory exported to CSV');
  };

  // Copy Agent ID helper
  const handleCopyAgentId = (id) => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(id);
      showToast(`Copied agent ID: ${id}`);
    } else {
      showToast(`Agent ID: ${id}`);
    }
  };

  // Metrics computation
  const totalAgents = agents.length;
  const verifiedCount = agents.filter(a => (a.verification_status || '').toUpperCase() === 'VERIFIED').length;
  const pendingCount = agents.filter(a => (a.verification_status || '').toUpperCase() === 'PENDING').length;
  const suspendedCount = agents.filter(a => (a.verification_status || '').toUpperCase() === 'SUSPENDED').length;
  const availableRoutingCount = agents.filter(a => (a.routing_availability || '').toLowerCase() === 'available').length;
  const pausedRoutingCount = Math.max(0, totalAgents - availableRoutingCount);
  const needsAttentionAgents = agents
    .filter(a =>
      (a.verification_status || '').toUpperCase() === 'PENDING' ||
      ['EXPIRED', 'EXPIRING_SOON'].includes((a.license_status || '').toUpperCase())
    )
    .slice(0, 4);
  const formatRelativeTime = (iso) => {
    if (!iso) return 'Recent';
    const diffMs = Math.max(0, nowTs - new Date(iso).getTime());
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    return `${days}d ago`;
  };

  // Filter & Sort Logic
  const filteredAndSortedAgents = (() => {
    const q = search.toLowerCase();
    let result = agents.filter(ag => {
      const matchesSearch =
        !search ||
        (ag.name && ag.name.toLowerCase().includes(q)) ||
        (ag.email && ag.email.toLowerCase().includes(q)) ||
        (ag.prc_license_no && ag.prc_license_no.toLowerCase().includes(q)) ||
        (ag.phone && ag.phone.toLowerCase().includes(q));

      const matchesStatus =
        statusFilter === 'ALL' ||
        (ag.verification_status || '').toUpperCase() === statusFilter.toUpperCase();

      const matchesRole =
        roleFilter === 'ALL' ||
        (ag.role || '').toLowerCase() === roleFilter.toLowerCase();

      return matchesSearch && matchesStatus && matchesRole;
    });

    if (sortBy === 'name') {
      result = [...result].sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    } else if (sortBy === 'deals') {
      result = [...result].sort((a, b) => (b.recorded_sales_count || 0) - (a.recorded_sales_count || 0));
    } else if (sortBy === 'listings') {
      result = [...result].sort((a, b) => (b.assigned_properties_count || 0) - (a.assigned_properties_count || 0));
    }

    return result;
  })();

  // Invitations Filter Logic (Screen 8)
  const filteredInvitations = useMemo(() => {
    return displayInvitations.filter(inv => {
      if (invitationsFilter === 'ALL') return true;
      return (inv.status || '').toUpperCase() === invitationsFilter;
    });
  }, [displayInvitations, invitationsFilter]);

  const invitationColumns = [
    {
      header: "Email",
      accessor: "email",
      className: "font-semibold text-[#1E293B]"
    },
    {
      header: "Role",
      accessor: "role",
      hideBelow: "sm",
      className: "text-[#64748B]"
    },
    {
      header: "Status",
      className: "min-w-[100px]",
      render: (row) => {
        const s = (row.status || 'Pending').toLowerCase();
        return (
          <span className={cn(
            "px-2.5 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1.5",
            s === 'accepted' && "bg-emerald-50 text-emerald-700 border border-emerald-200",
            s === 'pending' && "bg-amber-50 text-amber-700 border border-amber-200",
            s === 'expired' && "bg-rose-50 text-rose-700 border border-rose-200"
          )}>
            <span className={cn(
              "w-1.5 h-1.5 rounded-full",
              s === 'accepted' && "bg-emerald-500",
              s === 'pending' && "bg-amber-500",
              s === 'expired' && "bg-rose-500"
            )}></span>
            {row.status}
          </span>
        );
      }
    },
    {
      header: "Sent Date",
      className: "text-[#64748B]",
      render: (row) => row.sent_date || (row.created_at ? new Date(row.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—')
    },
    {
      header: "Expires On",
      className: "text-[#64748B]",
      render: (row) => row.expires_on || (row.expires_at ? new Date(row.expires_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—')
    },
    {
      header: "Actions",
      className: "text-right",
      render: (row) => (
        <div className="flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
          {row.token && (
            <button
              type="button"
              onClick={() => {
                const url = `${window.location.origin}/register/agent?token=${row.token}`;
                navigator.clipboard.writeText(url);
                showToast(`Copied onboarding link for ${row.email}`);
              }}
              className="px-2.5 py-1 bg-teal-50 hover:bg-teal-100 text-[#0F766E] border border-teal-200 text-xs font-semibold rounded-lg transition-colors cursor-pointer shadow-2xs flex items-center gap-1"
              title="Copy single-use registration URL"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy Link</span>
            </button>
          )}
          {row.status?.toLowerCase() !== 'accepted' && (
            <button
              type="button"
              onClick={() => handleResend(row)}
              className="px-3 py-1 bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-xs font-semibold rounded-lg transition-colors cursor-pointer shadow-2xs"
            >
              Resend
            </button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setSelectedInvitation(row)}
          >
            View
          </Button>
        </div>
      )
    }
  ];

  // Status Badge Component Helper
  const renderVerificationBadge = (statusStr) => {
    const status = (statusStr || 'PENDING').toUpperCase();
    if (status === 'VERIFIED') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
          Verified
        </span>
      );
    }
    if (status === 'PENDING') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
          Pending
        </span>
      );
    }
    if (status === 'INVITED') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-sky-50 text-sky-700 border border-sky-200">
          <span className="w-1.5 h-1.5 rounded-full bg-sky-500"></span>
          Invited
        </span>
      );
    }
    if (status === 'DEPARTED') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200">
          <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
          Departed
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
        <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
        Suspended
      </span>
    );
  };

  // License Badge Helper
  const renderLicenseBadge = (licenseStr) => {
    const lic = (licenseStr || '').toUpperCase();
    if (lic === 'VALID') {
      return (
        <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          Valid
        </span>
      );
    }
    if (lic === 'EXPIRING_SOON') {
      return (
        <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
          Expiring Soon
        </span>
      );
    }
    if (lic === 'EXPIRED') {
      return (
        <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
          Expired
        </span>
      );
    }
    if (lic === 'UNKNOWN' || lic === 'FOR_REVIEW' || lic === 'FOR REVIEW') {
      return (
        <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
          Validity unknown
        </span>
      );
    }
    return <span className="text-[#94A3B8] text-xs font-mono">—</span>;
  };

  // 5 Scannable Columns for the 8-col Bento Main Table
  const columns = [
    {
      header: "Agent",
      className: "min-w-[200px]",
      render: (row) => (
        <div className="flex items-center gap-3">
          <div className="relative shrink-0">
            <AgentAvatar
              src={row.avatar}
              name={row.name}
              size="w-9 h-9"
              textSize="text-xs"
            />
            {row.verification_status === 'VERIFIED' && (
              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 border-2 border-white rounded-full" />
            )}
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-on-surface text-xs leading-snug truncate">{row.name}</p>
            <p className="text-[11px] text-on-surface-variant truncate">
              {row.email}
              {row.team_name ? ` · ${row.team_name}` : ''}
            </p>
          </div>
        </div>
      )
    },
    {
      header: "Status & License",
      className: "min-w-[140px]",
      render: (row) => (
        <div className="flex flex-col items-start gap-1">
          {renderVerificationBadge(row.verification_status)}
          {renderLicenseBadge(row.license_status)}
        </div>
      )
    },
    {
      header: "Workload",
      className: "min-w-[130px]",
      hideBelow: "md",
      render: (row) => (
        <div className="flex items-center gap-3 text-xs tabular-nums">
          <div>
            <span className="font-semibold text-on-surface">{row.assigned_properties_count ?? 0}</span>
            <span className="text-[11px] text-on-surface-variant ml-1">Listings</span>
          </div>
          <div>
            <span className="font-semibold text-on-surface">{row.active_inquiries_count ?? 0}</span>
            <span className="text-[11px] text-on-surface-variant ml-1">Leads</span>
          </div>
          <div>
            <span className="font-bold text-primary">{row.recorded_sales_count ?? 0}</span>
            <span className="text-[11px] text-on-surface-variant ml-1">Sales</span>
          </div>
        </div>
      )
    },
    {
      header: "Routing",
      className: "min-w-[95px]",
      hideBelow: "lg",
      render: (row) => {
        const isAvailable = (row.routing_availability || '').toLowerCase() === 'available';
        return (
          <span className={cn(
            "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold border",
            isAvailable
              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
              : "bg-slate-100 text-slate-600 border-slate-200"
          )}>
            <span className={cn("w-1.5 h-1.5 rounded-full", isAvailable ? "bg-emerald-500" : "bg-slate-400")} />
            {isAvailable ? 'Available' : 'Paused'}
          </span>
        );
      }
    },
    {
      header: "Actions",
      className: "text-right min-w-[130px]",
      render: (row) => {
        const status = (row.verification_status || '').toUpperCase();

        return (
          <div className="flex items-center justify-end gap-1.5 relative" onClick={(e) => e.stopPropagation()}>
            {status === 'PENDING' ? (
              <button
                type="button"
                onClick={() => navigate(`/broker/agents/${row.id}`)}
                className="px-3 py-1 bg-[#FF8559] hover:bg-[#F07144] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer shadow-2xs"
              >
                Review
              </button>
            ) : status === 'INVITED' ? (
              <button
                type="button"
                onClick={() => handleResend(row)}
                className="px-3 py-1 bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-xs font-semibold rounded-lg transition-colors cursor-pointer shadow-2xs"
              >
                Resend
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate(`/broker/agents/${row.id}`)}
                className="px-3 py-1 bg-white hover:bg-slate-50 text-on-surface border border-outline text-xs font-semibold rounded-lg transition-colors cursor-pointer shadow-2xs"
              >
                View
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setMessageChannel('both');
                setMessageSubject('');
                setMessageBody('');
                setMessageModal({ open: true, agent: row });
              }}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-on-surface-variant hover:text-primary transition-colors cursor-pointer"
              title="Message or Email Agent"
              aria-label={`Message ${row.name}`}
            >
              <MessageSquare className="w-4 h-4" />
            </button>

            {/* Accessible Radix Context Menu */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="p-1.5 rounded-lg hover:bg-slate-100 text-[#64748B] hover:text-[#1E293B] transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                  title="More options"
                  aria-label="More options"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48 p-1 rounded-xl border border-[#E2E8F0] bg-white shadow-lg text-xs z-30 font-sans">
                <DropdownMenuItem
                  onClick={() => navigate(`/broker/agents/${row.id}`)}
                  className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#1E293B] hover:bg-slate-50 rounded-lg cursor-pointer transition-colors"
                >
                  <Eye className="w-3.5 h-3.5 text-[#0F766E]" />
                  <span>View Dossier</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => {
                    setMessageChannel('both');
                    setMessageSubject('');
                    setMessageBody('');
                    setMessageModal({ open: true, agent: row });
                  }}
                  className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#1E293B] hover:bg-slate-50 rounded-lg cursor-pointer transition-colors"
                >
                  <Mail className="w-3.5 h-3.5 text-[#64748B]" />
                  <span>Message / Email</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator className="my-1 bg-[#E2E8F0]" />
                <DropdownMenuItem
                  onClick={() => handleCopyAgentId(row.id)}
                  className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#1E293B] hover:bg-slate-50 rounded-lg cursor-pointer transition-colors"
                >
                  <Copy className="w-3.5 h-3.5 text-[#64748B]" />
                  <span>Copy Agent ID</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      }
    }
  ];

  return (
    <PageContainer className="p-4 md:p-6">
      <SectionStack gap="4">
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-end gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsRailCollapsed((prev) => !prev)}
              className="h-9 px-3 bg-surface border-outline text-on-surface gap-2 normal-case text-xs"
              title={isRailCollapsed ? 'Show side panel' : 'Hide side panel'}
            >
              {isRailCollapsed ? (
                <>
                  <PanelRightOpen className="size-4 text-on-surface-variant" />
                  <span>Show Panel</span>
                </>
              ) : (
                <>
                  <PanelRightClose className="size-4 text-on-surface-variant" />
                  <span>Hide Panel</span>
                </>
              )}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleExportCSV}
              className="h-9 px-3 bg-surface border-outline text-on-surface gap-2 normal-case text-xs"
              title="Export agent data to CSV"
            >
              <Download className="size-4 text-on-surface-variant" />
              <span>Export</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="h-9 px-3 bg-surface border-outline text-on-surface gap-2 normal-case text-xs"
              title="Refresh roster"
            >
              <RotateCw className={cn("size-4 text-on-surface-variant", isRefreshing && "animate-spin")} />
              <span>Refresh</span>
            </Button>
            <Button
              type="button"
              onClick={() => setAddAgentModalOpen(true)}
              className="h-9 px-4 bg-primary hover:bg-primary-hover text-white gap-2 normal-case text-xs"
            >
              <UserPlus className="size-4 text-white" />
              <span>Add / Invite Agent</span>
            </Button>
          </div>
        </div>

        {/* 8 / 4 Asymmetric Bento Grid (Expands to 12 cols when rail is collapsed) */}
        <BentoGrid className="gap-4 lg:gap-6">
          <BentoMain className={isRailCollapsed ? 'lg:col-span-12' : ''}>
            <Card className="bg-surface border-outline rounded-xl shadow-2xs py-0">
              <CardHeader className="px-4 py-4 border-b border-outline">
                <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                  <TabsList className="w-full sm:w-auto justify-start bg-surface-variant p-1 rounded-lg">
                    <TabsTrigger value="roster" className="gap-2 normal-case tracking-normal text-xs">
                      <Users className="size-3.5" />
                      <span>Agents</span>
                      <span className="px-1.5 py-0.5 rounded-full text-xs bg-surface text-on-surface-variant border border-outline tabular-nums">
                        {totalAgents}
                      </span>
                    </TabsTrigger>
                    <TabsTrigger value="invitations" className="gap-2 normal-case tracking-normal text-xs">
                      <Send className="size-3.5" />
                      <span>Invitations</span>
                      <span className="sr-only">Pending Invitations</span>
                      <span className="px-1.5 py-0.5 rounded-full text-xs bg-surface text-on-surface-variant border border-outline tabular-nums">
                        {displayInvitations.length}
                      </span>
                    </TabsTrigger>
                    <TabsTrigger value="teams" className="gap-2 normal-case tracking-normal text-xs">
                      <ShieldCheck className="size-3.5" />
                      <span>Teams</span>
                      <span className="px-1.5 py-0.5 rounded-full text-xs bg-surface text-on-surface-variant border border-outline tabular-nums">
                        {teams.length}
                      </span>
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </CardHeader>

              <CardContent className="p-4">

      {/* Main Responsive Layout (Active Roster) */}
      {activeTab === 'roster' && (
        <div className="space-y-4 min-w-0">
          <div className="min-w-0 space-y-4">
            {/* Single-Row Inline Search + Filters Dropdown + Sort */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              {/* Search Input */}
              <div className="relative flex-1 min-w-0 h-9">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, email, or PRC..."
                  className="w-full h-full pl-9 pr-14 bg-white border border-[#E2E8F0] rounded-lg text-xs text-[#1E293B] placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#0F766E] focus:border-[#0F766E] transition-all shadow-2xs"
                />
                <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      className="p-1 text-slate-400 hover:text-slate-600 rounded"
                      aria-label="Clear search"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono text-slate-400 bg-[#F8FAFC] border border-[#E2E8F0] rounded">
                    ⌘K
                  </kbd>
                </div>
              </div>

              {/* Right Controls: Filters Dropdown + Sort + Reset */}
              <div className="flex items-center gap-2 shrink-0">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className={cn(
                        "h-9 px-3 bg-white hover:bg-slate-50 border rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer shadow-2xs shrink-0",
                        (statusFilter !== 'ALL' || roleFilter !== 'ALL')
                          ? "border-[#0F766E] text-[#0F766E] bg-teal-50/50"
                          : "border-[#E2E8F0] text-[#1E293B]"
                      )}
                      aria-label="Filters"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5 text-[#64748B]" />
                      <span>Filters</span>
                      {(statusFilter !== 'ALL' || roleFilter !== 'ALL') && (
                        <span className="w-2 h-2 rounded-full bg-[#0F766E]"></span>
                      )}
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-64 p-3 rounded-xl border border-[#E2E8F0] bg-white shadow-lg text-xs space-y-3 z-30 font-sans">
                    <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0]">
                      <span className="font-bold text-[#1E293B]">Filter Roster</span>
                      {(statusFilter !== 'ALL' || roleFilter !== 'ALL') && (
                        <button
                          type="button"
                          onClick={() => {
                            setStatusFilter('ALL');
                            setRoleFilter('ALL');
                          }}
                          className="text-[11px] font-semibold text-[#0F766E] hover:underline cursor-pointer"
                        >
                          Reset
                        </button>
                      )}
                    </div>

                    {/* Status Selector */}
                    <div className="space-y-1">
                      <label htmlFor="roster-status-filter" className="text-[11px] font-semibold text-[#64748B]">
                        Status
                      </label>
                      <select
                        id="roster-status-filter"
                        aria-label="Status"
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="w-full h-8 px-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md text-xs font-medium text-[#1E293B] focus:outline-none focus:ring-1 focus:ring-[#0F766E]"
                      >
                        <option value="ALL">All Agents ({totalAgents})</option>
                        <option value="PENDING">Pending Review ({pendingCount})</option>
                        <option value="VERIFIED">Verified ({verifiedCount})</option>
                        <option value="INVITED">
                          Invited ({agents.filter(a => (a.verification_status || '').toUpperCase() === 'INVITED').length})
                        </option>
                        <option value="SUSPENDED">Suspended ({suspendedCount})</option>
                      </select>
                    </div>

                    {/* Role Selector */}
                    <div className="space-y-1">
                      <label htmlFor="roster-role-filter" className="text-[11px] font-semibold text-[#64748B]">
                        Role
                      </label>
                      <select
                        id="roster-role-filter"
                        aria-label="Role"
                        value={roleFilter}
                        onChange={(e) => setRoleFilter(e.target.value)}
                        className="w-full h-8 px-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md text-xs font-medium text-[#1E293B] focus:outline-none focus:ring-1 focus:ring-[#0F766E]"
                      >
                        <option value="ALL">All Roles</option>
                        <option value="Senior Agent">Senior Agent</option>
                        <option value="Agent">Agent</option>
                      </select>
                    </div>
                  </DropdownMenuContent>
                </DropdownMenu>

                {/* Sort Dropdown */}
                <div className="relative shrink-0">
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="h-9 pl-3 pr-7 bg-white hover:bg-slate-50 border border-[#E2E8F0] rounded-lg text-xs font-semibold text-[#1E293B] focus:outline-none focus:ring-1 focus:ring-[#0F766E] focus:border-[#0F766E] transition-all appearance-none cursor-pointer shadow-2xs"
                    aria-label="Sort agents"
                  >
                    <option value="newest">Sort: Newest</option>
                    <option value="name">Sort: Name (A-Z)</option>
                    <option value="deals">Sort: Deals</option>
                    <option value="listings">Sort: Listings</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                {/* Reset Filters Icon Button (Visible when any non-default filter is active) */}
                {(search || statusFilter !== 'ALL' || roleFilter !== 'ALL' || sortBy !== 'newest') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setStatusFilter('ALL');
                      setRoleFilter('ALL');
                      setSortBy('newest');
                    }}
                    className="h-9 w-9 flex items-center justify-center rounded-lg border border-teal-200 bg-teal-50 text-[#0F766E] hover:bg-teal-100 transition-colors cursor-pointer shadow-2xs shrink-0"
                    title="Reset all filters"
                    aria-label="Reset all filters"
                  >
                    <RotateCw className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Error State with Retry */}
            {error && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-xs text-red-700 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>{error}</span>
                </div>
                <button
                  type="button"
                  onClick={loadAgents}
                  className="px-3 py-1 bg-red-600 hover:bg-red-700 text-white rounded text-xs font-semibold cursor-pointer shrink-0 shadow-2xs"
                >
                  Retry
                </button>
              </div>
            )}

            {/* Table / Mobile Cards View */}
            {loading ? (
              <TableSkeleton rows={6} />
            ) : filteredAndSortedAgents.length === 0 ? (
              <EmptyState
                icon="badge"
                title="No agents match your criteria"
                description="Try adjusting your search terms or clearing your status and role filters."
                action={
                  <button
                    onClick={() => {
                      setSearch('');
                      setStatusFilter('ALL');
                      setRoleFilter('ALL');
                    }}
                    className="px-4 py-2 bg-[#0F766E] text-white rounded-lg text-xs font-semibold uppercase tracking-wider cursor-pointer shadow-2xs"
                  >
                    Reset Filters
                  </button>
                }
              />
            ) : (
              <>
                {/* Mobile View (< md): Adaptive Cards */}
                <div className="md:hidden space-y-3">
                  {filteredAndSortedAgents.map((ag) => (
                    <div
                      key={ag.id}
                      onClick={() => navigate(`/broker/agents/${ag.id}`)}
                      className="bg-white rounded-lg border border-[#E2E8F0] p-4 shadow-2xs space-y-3 cursor-pointer hover:border-[#CBD5E1] transition-all"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <AgentAvatar
                            src={ag.avatar}
                            name={ag.name}
                            size="w-10 h-10"
                            textSize="text-sm"
                          />
                          <div>
                            <p className="font-semibold text-[#1E293B] text-sm">Consultant: {ag.name}</p>
                            <p className="text-xs text-[#64748B] capitalize">{ag.role || 'Agent'}</p>
                          </div>
                        </div>
                        <div onClick={(e) => e.stopPropagation()}>
                          {renderVerificationBadge(ag.verification_status)}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-[#F1F5F9] grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <span className="text-[10px] text-[#64748B] uppercase font-semibold block">Contact</span>
                          <p className="text-[#1E293B] font-medium">{ag.phone || 'Not provided'}</p>
                          <p className="text-[#64748B] text-[11px] truncate">{ag.email}</p>
                        </div>
                        <div>
                          <span className="text-[10px] text-[#64748B] uppercase font-semibold block">License Status</span>
                          <div className="mt-0.5">{renderLicenseBadge(ag.license_status)}</div>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-[#F1F5F9] flex items-center justify-between text-xs">
                        <div className="flex items-center gap-3">
                          <span><strong className="text-[#1E293B]">{ag.assigned_properties_count ?? 0}</strong> listings</span>
                          <span><strong className="text-[#0F766E]">{ag.recorded_sales_count ?? 0}</strong> deals</span>
                        </div>
                        <div onClick={(e) => e.stopPropagation()}>
                          {ag.verification_status === 'PENDING' ? (
                            <button
                              type="button"
                              onClick={() => navigate(`/broker/agents/${ag.id}`)}
                              className="px-3 py-1 bg-[#FF8559] hover:bg-[#F07144] text-white text-xs font-semibold rounded-lg shadow-2xs"
                            >
                              Review
                            </button>
                          ) : ag.verification_status === 'INVITED' ? (
                            <button
                              type="button"
                              onClick={() => handleResend(ag)}
                              className="px-3 py-1 bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-xs font-semibold rounded-lg shadow-2xs"
                            >
                              Resend
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => navigate(`/broker/agents/${ag.id}`)}
                              className="px-3 py-1 bg-white hover:bg-slate-50 text-[#1E293B] border border-[#E2E8F0] text-xs font-semibold rounded-lg shadow-2xs"
                            >
                              View
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Tablet & Desktop View (>= md): Full Data Table with Numbered Pagination */}
                <div className="hidden md:block min-w-0 w-full overflow-hidden">
                  <DataTable
                    columns={columns}
                    data={filteredAndSortedAgents}
                    selectable={true}
                    stickyFirstColumn={true}
                    selectedKeys={selectedKeys}
                    onToggleSelect={(id) => {
                      setSelectedKeys((prev) => {
                        const next = new Set(prev);
                        if (next.has(id)) next.delete(id);
                        else next.add(id);
                        return next;
                      });
                    }}
                    onToggleSelectAll={(ids) => {
                      setSelectedKeys((prev) => {
                        const allSelected = ids.every(id => prev.has(id));
                        const next = new Set(prev);
                        if (allSelected) {
                          ids.forEach(id => next.delete(id));
                        } else {
                          ids.forEach(id => next.add(id));
                        }
                        return next;
                      });
                    }}
                    onRowClick={(row) => navigate(`/broker/agents/${row.id}`)}
                  />
                </div>
              </>
            )}

          </div>
        </div>
      )}

      {/* Screen 8: Agent Invitations Manager */}
      {activeTab === 'invitations' && (
        <Card className="bg-surface border-outline rounded-xl shadow-2xs py-0">
          <CardHeader className="px-6 pt-5 pb-4 border-b border-outline flex flex-col sm:flex-row sm:items-center justify-between gap-4 space-y-0">
            <div>
              <CardTitle className="text-lg font-bold text-on-surface">Agent Invitations</CardTitle>
              <p className="text-xs text-on-surface-variant mt-0.5">Manage and track sent invitations.</p>
            </div>
            <Button
              type="button"
              onClick={() => setAddAgentModalOpen(true)}
              className="h-10 px-4 bg-primary hover:bg-primary-hover text-white gap-2 normal-case shrink-0"
            >
              <UserPlus className="size-4 text-white" />
              <span>Add Agent</span>
            </Button>
          </CardHeader>

          <CardContent className="p-6 space-y-5">
            <Tabs value={invitationsFilter} onValueChange={setInvitationsFilter} className="w-full">
              <TabsList className="w-full sm:w-auto justify-start bg-surface-variant p-1 rounded-lg">
                <TabsTrigger value="ALL" className="gap-2 rounded-md text-xs font-semibold">
                  <span>All Invitations</span>
                  <span className="px-1.5 py-0.5 rounded-full bg-surface text-on-surface-variant text-xs tabular-nums">
                    {displayInvitations.length}
                  </span>
                </TabsTrigger>
                <TabsTrigger value="PENDING" className="gap-2 rounded-md text-xs font-semibold">
                  <span>Pending</span>
                  <span className="px-1.5 py-0.5 rounded-full bg-surface text-on-surface-variant text-xs tabular-nums">
                    {displayInvitations.filter(i => (i.status || '').toLowerCase() === 'pending').length}
                  </span>
                </TabsTrigger>
                <TabsTrigger value="EXPIRED" className="gap-2 rounded-md text-xs font-semibold">
                  <span>Expired</span>
                  <span className="px-1.5 py-0.5 rounded-full bg-surface text-on-surface-variant text-xs tabular-nums">
                    {displayInvitations.filter(i => (i.status || '').toLowerCase() === 'expired').length}
                  </span>
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <DataTable
              columns={invitationColumns}
              data={filteredInvitations}
            />
          </CardContent>
        </Card>
      )}

      {/* Teams Management Tab */}
      {activeTab === 'teams' && (
        <Card className="bg-surface border border-outline shadow-xs">
          <CardHeader className="pb-4">
            <CardTitle className="text-lg font-semibold text-on-surface">Brokerage Teams</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-2">
              <Input
                value={newTeamName}
                onChange={(e) => setNewTeamName(e.target.value)}
                placeholder="New team name (e.g. Metro Manila Team)"
                aria-label="New team name"
                className="h-10 flex-1 text-sm"
              />
              <Button
                type="button"
                disabled={!newTeamName.trim()}
                onClick={async () => {
                  const name = newTeamName.trim();
                  if (!name) return;
                  try {
                    const created = await agentService.createTeam({ name });
                    setTeams((prev) => [...prev, created || { id: `team-${Date.now()}`, name }]);
                    setNewTeamName('');
                    showToast(`Team "${name}" created`);
                  } catch (err) {
                    showToast(err?.message || 'Unable to create team', 'destructive');
                  }
                }}
              >
                <Plus data-icon="inline-start" />
                <span>Add Team</span>
              </Button>
            </div>

            {teams.length === 0 ? (
              <p className="text-sm text-on-surface-variant py-4">No teams created yet.</p>
            ) : (
              <div className="divide-y divide-outline rounded-lg border border-outline">
                {teams.map((team) => (
                  <div key={team.id} className="flex items-center justify-between gap-3 p-3">
                    {editingTeamId === team.id ? (
                      <div className="flex items-center gap-2 flex-1">
                        <Input
                          value={editingTeamName}
                          onChange={(e) => setEditingTeamName(e.target.value)}
                          aria-label={`Edit team ${team.name}`}
                          className="h-9 max-w-xs text-sm"
                        />
                        <Button
                          type="button"
                          size="sm"
                          disabled={!editingTeamName.trim()}
                          onClick={async () => {
                            const name = editingTeamName.trim();
                            if (!name) return;
                            try {
                              await agentService.updateTeam(team.id, { name });
                              setTeams((prev) => prev.map((t) => (t.id === team.id ? { ...t, name } : t)));
                              setEditingTeamId(null);
                              showToast(`Renamed team to "${name}"`);
                            } catch (err) {
                              showToast(err?.message || 'Unable to rename team', 'destructive');
                            }
                          }}
                        >
                          Save
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setEditingTeamId(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-on-surface">{team.name}</span>
                          {typeof team.member_count === 'number' && (
                            <Badge variant="secondary">{team.member_count} members</Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Edit team ${team.name}`}
                            onClick={() => {
                              setEditingTeamId(team.id);
                              setEditingTeamName(team.name);
                            }}
                          >
                            <Pencil className="size-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Delete team ${team.name}`}
                            onClick={async () => {
                              try {
                                await agentService.deleteTeam(team.id);
                                setTeams((prev) => prev.filter((t) => t.id !== team.id));
                                showToast(`Deleted team "${team.name}"`);
                              } catch (err) {
                                showToast(err?.message || 'Unable to delete team', 'destructive');
                              }
                            }}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
              </CardContent>
            </Card>
          </BentoMain>

          {/* Right 4-Col Action & Health Bento Rail (Collapsible) */}
          {!isRailCollapsed && (
            <BentoRail className="gap-4">
              {/* 1. Needs Attention (Triage Inbox) */}
              <Card className="bg-surface border-outline rounded-xl shadow-2xs py-0 overflow-hidden">
                <CardHeader className="px-4 py-4 border-b border-outline flex flex-row items-center justify-between gap-2 space-y-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600 border border-rose-100">
                      <Inbox className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-on-surface truncate">Needs Attention</p>
                      <p className="text-xs text-on-surface-variant truncate">Agents awaiting compliance sign-off</p>
                    </div>
                  </div>
                  <Badge variant={needsAttentionAgents.length > 0 ? 'destructive' : 'secondary'} className="tabular-nums shrink-0">
                    {needsAttentionAgents.length} Pending
                  </Badge>
                </CardHeader>
                <CardContent className="p-0">
                  {needsAttentionAgents.length === 0 ? (
                    <div className="p-4 text-center space-y-1">
                      <p className="text-xs font-semibold text-on-surface">All caught up</p>
                      <p className="text-xs text-on-surface-variant">Every agent is verified with valid credentials.</p>
                    </div>
                  ) : (
                    <div className="divide-y divide-outline">
                      {needsAttentionAgents.map((ag) => (
                        <div
                          key={ag.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => navigate(`/broker/agents/${ag.id}`)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              navigate(`/broker/agents/${ag.id}`);
                            }
                          }}
                          className="group flex items-center justify-between gap-2 px-4 py-3 bg-surface hover:bg-surface-variant/40 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:bg-surface-variant/50"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="size-2 rounded-full bg-amber-500 shrink-0" />
                            <AgentAvatar
                              src={ag.avatar}
                              name={ag.name}
                              size="w-8 h-8"
                              textSize="text-xs"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1">
                                <p className="text-xs font-semibold text-on-surface truncate group-hover:text-primary transition-colors">
                                  {ag.name}
                                </p>
                                {ag.created_at && (
                                  <span className="text-xs text-on-surface-variant tabular-nums shrink-0">
                                    · {formatRelativeTime(ag.created_at)}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-on-surface-variant truncate mt-0.5">
                                {(ag.verification_status || '').toUpperCase() === 'PENDING'
                                  ? 'Pending verification review'
                                  : `PRC ${String(ag.license_status || '').replace('_', ' ').toLowerCase()}`}
                              </p>
                            </div>
                          </div>
                          <ChevronRight className="size-4 text-on-surface-variant group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0" />
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* 2. Agent Availability */}
              <Card className="bg-surface border-outline rounded-xl shadow-2xs py-0">
                <CardHeader className="px-4 py-4 border-b border-outline flex flex-row items-center justify-between gap-2 space-y-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-primary border border-teal-100">
                      <ShieldCheck className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-on-surface truncate">Agent Availability</p>
                      <p className="text-xs text-on-surface-variant truncate">Live lead distribution readiness</p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-on-surface tabular-nums shrink-0">
                    {availableRoutingCount} / {totalAgents}
                  </span>
                </CardHeader>
                <CardContent className="p-4 space-y-4">
                  <div className="h-2 w-full rounded-full bg-surface-variant overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full transition-all duration-300"
                      style={{ width: `${totalAgents > 0 ? Math.round((availableRoutingCount / totalAgents) * 100) : 0}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4 text-xs">
                    <div className="p-3 rounded-xl border border-outline bg-surface-variant/20">
                      <div className="flex items-center gap-1.5 text-on-surface-variant">
                        <CheckCircle2 className="size-3.5 text-primary shrink-0" />
                        <p className="text-xs font-medium">Available</p>
                      </div>
                      <p className="text-lg font-bold text-primary tabular-nums mt-1">{availableRoutingCount}</p>
                    </div>
                    <div className="p-3 rounded-xl border border-outline bg-surface-variant/20">
                      <div className="flex items-center gap-1.5 text-on-surface-variant">
                        <PauseCircle className="size-3.5 text-on-surface-variant shrink-0" />
                        <p className="text-xs font-medium">Paused</p>
                      </div>
                      <p className="text-lg font-bold text-on-surface tabular-nums mt-1">{pausedRoutingCount}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* 3. Recent Activity */}
              <Card className="bg-surface border-outline rounded-xl shadow-2xs py-0 overflow-hidden">
                <CardHeader className="px-4 py-4 border-b border-outline flex flex-row items-center justify-between gap-2 space-y-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 border border-slate-200">
                      <Activity className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-on-surface truncate">Recent Activity</p>
                      <p className="text-xs text-on-surface-variant truncate">Audit trail & status transitions</p>
                    </div>
                  </div>
                  <Badge variant="outline" className="text-xs font-medium shrink-0">Live</Badge>
                </CardHeader>
                <CardContent className="p-4">
                  {recentAudits.length === 0 ? (
                    <p className="text-xs text-on-surface-variant py-2 text-center">
                      No recent agent management events recorded.
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {recentAudits.slice(0, 5).map((ev, idx) => {
                        const eventLabel = String(ev.event_type || ev.action || 'EVENT').toUpperCase();
                        const dotColor = eventLabel.includes('SUSPEND') || eventLabel.includes('REJECT')
                          ? 'bg-rose-500'
                          : eventLabel.includes('PENDING') || eventLabel.includes('TRANS')
                            ? 'bg-amber-500'
                            : 'bg-primary';
                        return (
                          <div key={ev.id || idx} className="flex items-start justify-between gap-2 text-xs">
                            <div className="flex items-start gap-2 min-w-0">
                              <span className={cn('size-2 rounded-full mt-1.5 shrink-0', dotColor)} />
                              <div className="min-w-0 space-y-1">
                                <span className="inline-block px-2 py-0.5 rounded bg-surface-variant text-xs font-semibold text-on-surface tracking-wide">
                                  {eventLabel}
                                </span>
                                <p className="text-xs text-on-surface-variant truncate">
                                  {ev.reason || ev.notes || 'Agent profile event recorded'}
                                </p>
                              </div>
                            </div>
                            <span className="text-xs text-on-surface-variant shrink-0 tabular-nums mt-0.5">
                              {formatRelativeTime(ev.created_at)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
                <div className="border-t border-outline p-4 bg-surface">
                  <button
                    type="button"
                    onClick={() => navigate('/broker/audit')}
                    className="w-full flex items-center justify-between text-xs font-semibold text-on-surface hover:text-primary transition-colors cursor-pointer"
                  >
                    <span>View full audit log</span>
                    <ChevronRight className="size-4 text-on-surface-variant" />
                  </button>
                </div>
              </Card>
            </BentoRail>
          )}
        </BentoGrid>

      {/* Invitation Detail Dialog */}
      <Dialog open={Boolean(selectedInvitation)} onOpenChange={(open) => !open && setSelectedInvitation(null)}>
        <DialogContent className="max-w-md bg-surface border border-outline">
          <DialogHeader>
            <DialogTitle>Invitation Details</DialogTitle>
            <DialogDescription>Onboarding invitation metadata and actions.</DialogDescription>
          </DialogHeader>
          {selectedInvitation && (
            <div className="space-y-3 text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-on-surface-variant">Email</span>
                <span className="font-medium text-on-surface">{selectedInvitation.email}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-on-surface-variant">Name</span>
                <span className="font-medium text-on-surface">{selectedInvitation.full_name || '—'}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-on-surface-variant">Status</span>
                <Badge variant="secondary">{(selectedInvitation.status || 'PENDING').toUpperCase()}</Badge>
              </div>
              {selectedInvitation.expires_at && (
                <div className="flex justify-between gap-2">
                  <span className="text-on-surface-variant">Expires</span>
                  <span className="text-on-surface">{new Date(selectedInvitation.expires_at).toLocaleString()}</span>
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            {selectedInvitation?.token && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  const url = `${window.location.origin}/register/agent?token=${selectedInvitation.token}`;
                  navigator.clipboard?.writeText(url);
                  showToast(`Copied onboarding link for ${selectedInvitation.email}`);
                }}
              >
                <Copy data-icon="inline-start" />
                <span>Copy Link</span>
              </Button>
            )}
            <Button type="button" onClick={() => setSelectedInvitation(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Unified Add Agent Choice Modal (Create or Invite) */}
      <AddAgentModal
        isOpen={addAgentModalOpen}
        onClose={() => setAddAgentModalOpen(false)}
        onInviteSuccess={handleInviteSuccess}
        onCreateSuccess={handleCreateAgentSuccess}
      />

      {/* Contact Agent (Message / Email) Dialog */}
      <Dialog open={messageModal.open} onOpenChange={(open) => !open && setMessageModal({ open: false, agent: null })}>
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle>Message or Email {messageModal.agent?.name}</DialogTitle>
            <DialogDescription>
              Send an in-app notification, a direct email, or both.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <label htmlFor="dir-msg-channel" className="text-xs font-semibold text-[#1E293B]">
                Delivery Channel
              </label>
              <select
                id="dir-msg-channel"
                value={messageChannel}
                onChange={(e) => setMessageChannel(e.target.value)}
                className="w-full h-10 rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#1E293B]"
              >
                <option value="both">Both Email & In-App Notification</option>
                <option value="notification">In-App Notification Only</option>
                <option value="email">Direct Email Only ({messageModal.agent?.email})</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="dir-msg-subject" className="text-xs font-semibold text-[#1E293B]">
                Subject
              </label>
              <Input
                id="dir-msg-subject"
                value={messageSubject}
                onChange={(e) => setMessageSubject(e.target.value)}
                placeholder="e.g. Urgent viewing follow-up"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="dir-msg-body" className="text-xs font-semibold text-[#1E293B]">
                Message
              </label>
              <textarea
                id="dir-msg-body"
                rows={4}
                value={messageBody}
                onChange={(e) => setMessageBody(e.target.value)}
                placeholder="Write your message..."
                className="w-full rounded-lg border border-[#E2E8F0] bg-white p-3 text-sm text-[#1E293B]"
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setMessageModal({ open: false, agent: null })}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={sendingMessage || !messageSubject.trim() || !messageBody.trim()}
              onClick={async () => {
                if (!messageModal.agent) return;
                setSendingMessage(true);
                try {
                  await agentService.sendAgentMessage(messageModal.agent.id, {
                    channel: messageChannel,
                    subject: messageSubject.trim(),
                    message: messageBody.trim(),
                  });
                  showToast(`Message sent to ${messageModal.agent.name}`);
                  setMessageModal({ open: false, agent: null });
                } catch (err) {
                  showToast(err.message || 'Failed to send message.', 'destructive');
                } finally {
                  setSendingMessage(false);
                }
              }}
            >
              {sendingMessage ? 'Sending...' : 'Send Message'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Toaster position="top-right" />
      </SectionStack>
    </PageContainer>
  );
}
