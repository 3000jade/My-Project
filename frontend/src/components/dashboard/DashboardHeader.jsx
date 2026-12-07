import React, { useState, useEffect, useContext, useCallback } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Bell,
  Search,
  Menu,
  CheckCheck,
  Check,
  Circle,
  ChevronDown,
  User,
  LogOut,
  Home,
  LayoutDashboard,
  X,
  ExternalLink,
  Mail,
  Calendar,
  Clock,
  ShieldCheck,
  Banknote,
  Building2,
  MessageSquare,
  Users,
  Bookmark,
  Globe,
  Shield,
  Database,
  ClipboardCheck,
  FileText,
  TrendingUp,
} from 'lucide-react';
import {
  notificationService,
  formatNotificationTime,
  getNotificationTargetPath,
} from '../../services/notificationService';
import { inquiryService } from '../../services/inquiryService';
import { clientUserService } from '../../services/clientUserService';
import { salesAdminService } from '../../services/salesAdminService';
import { Button } from '@/components/ui/button';
import { useAuth } from '../../context/AuthContext';
import { useUserLocalDateTime } from '../../hooks/useUserLocalDateTime';
import { DashboardTitleContext } from './DashboardLayout';
import HeaderInboxPopover from './HeaderInboxPopover';
import { cn } from '@/utils/cn';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from '@/components/ui/empty';

const ROUTE_META = [
  ['/broker/dashboard', 'Dashboard', LayoutDashboard],
  ['/broker/properties/new', 'New Property', Building2],
  ['/broker/properties/create', 'New Property', Building2],
  ['/broker/properties', 'Properties', Building2],
  ['/broker/inquiries/team', 'Team Inquiries', MessageSquare],
  ['/broker/inquiries/my', 'My Inquiries', MessageSquare],
  ['/broker/inquiries', 'Inquiries Overview', MessageSquare],
  ['/broker/clients', 'Clients', Users],
  ['/broker/appointments', 'Appointments', Calendar],
  ['/broker/agents/invite', 'Invite Agent', Users],
  ['/broker/agents', 'Agents', Users],
  ['/broker/audit', 'Audit Log', ShieldCheck],
  ['/broker/sales', 'Sales', Banknote],
  ['/broker/notifications', 'Notifications', Bell],
  ['/broker/profile', 'Profile', User],
  ['/agent/dashboard', 'Dashboard', LayoutDashboard],
  ['/agent/properties/new', 'New Property', Building2],
  ['/agent/properties/create', 'New Property', Building2],
  ['/agent/properties', 'Properties', Building2],
  ['/agent/inquiries', 'Inquiries', MessageSquare],
  ['/agent/clients', 'Clients', Users],
  ['/agent/appointments', 'Appointments', Calendar],
  ['/agent/profile', 'Profile', User],
  ['/client/saved-properties', 'Saved Properties', Bookmark],
  ['/client/inquiries', 'Inquiries', MessageSquare],
  ['/client/appointments', 'Appointments', Calendar],
  ['/client/profile', 'Profile', User],
  ['/admin/cms', 'Website CMS', Globe],
  ['/admin/users', 'Users', Shield],
  ['/admin/data-management', 'Data Management', Database],
  ['/sales-admin/dashboard', 'Overall Monitoring', LayoutDashboard],
  ['/sales-admin/transactions', 'Sales Transactions', ClipboardCheck],
  ['/sales-admin/notifications', 'Notifications', Bell],
  ['/sales-admin/communication', 'Communication', MessageSquare],
  ['/sales-admin/reports', 'Reports', FileText],
  ['/sales-admin/analytics', 'Analytical Scale', TrendingUp],
];

function getRouteMeta(pathname) {
  if (
    (pathname.startsWith('/broker/properties/') || pathname.startsWith('/agent/properties/')) &&
    pathname.endsWith('/edit')
  ) {
    return { label: 'Edit Property', icon: Building2 };
  }
  if (pathname.startsWith('/broker/agents/') && pathname.endsWith('/edit')) {
    return { label: 'Edit Agent', icon: Users };
  }
  const match = ROUTE_META.find(([prefix]) => pathname.startsWith(prefix));
  return match ? { label: match[1], icon: match[2] } : null;
}

export default function DashboardHeader({
  role = 'broker',
  title = 'Dashboard',
  onMenuClick,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { pageTitle } = useContext(DashboardTitleContext);
  const { user, logout } = useAuth();
  const localDateTime = useUserLocalDateTime();
  // Prefer common route labels over verbose per-page titles
  const routeMeta = getRouteMeta(location.pathname);
  const resolvedTitle = routeMeta?.label || pageTitle || title;
  const PageIcon = routeMeta?.icon || LayoutDashboard;
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifFilter, setNotifFilter] = useState('ALL'); // 'ALL' | 'UNREAD'
  const [notifications, setNotifications] = useState([]);
  const [inboxItems, setInboxItems] = useState([]);
  const [inboxLoading, setInboxLoading] = useState(false);
  const [inboxUnreadCount, setInboxUnreadCount] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');

  const fetchInboxItems = useCallback(async () => {
    try {
      setInboxLoading(true);
      if (role === 'sales_admin' || role === 'admin') {
        const list = await salesAdminService.listTransactions({ status: 'pending_review' });
        if (Array.isArray(list)) {
          setInboxItems(list);
          setInboxUnreadCount(list.length);
        }
        return;
      }
      const list =
        role === 'client'
          ? await clientUserService.getClientInquiries()
          : await inquiryService.getInquiries(
              role === 'agent' && user?.id ? { agentId: user.id } : {}
            );
      if (!Array.isArray(list)) return;
      const sorted = [...list].sort((a, b) => {
        const ta = new Date(a?.updated_at || a?.created_at || 0).getTime();
        const tb = new Date(b?.updated_at || b?.created_at || 0).getTime();
        return tb - ta;
      });
      setInboxItems(sorted);
      const count = sorted.filter((item) => {
        const st = String(item.status || '').toUpperCase();
        return st === 'NEW' || st === 'REOPENED';
      }).length;
      setInboxUnreadCount(count);
    } catch {
      // Ignore silently when unauthenticated or offline
    } finally {
      setInboxLoading(false);
    }
  }, [role, user?.id]);

  useEffect(() => {
    fetchInboxItems();
  }, [fetchInboxItems, location.pathname]);

  useEffect(() => {
    let isMounted = true;
    const safeFetch = async () => {
      try {
        const data = await notificationService.getNotifications();
        if (isMounted && Array.isArray(data)) {
          setNotifications(data);
        }
      } catch {
        // Handled silently
      }
    };
    safeFetch();
    const timer = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        safeFetch();
      }
    }, 30_000);
    return () => {
      isMounted = false;
      clearInterval(timer);
    };
  }, []);

  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const badgeLabel = unreadCount > 9 ? '9+' : String(unreadCount);
  const visibleNotifications =
    notifFilter === 'UNREAD' ? notifications.filter((n) => !n.is_read) : notifications;

  const getNotifIcon = (type) => {
    switch (type) {
      case 'inquiry':
        return <Mail className="size-4 text-[#0F766E]" />;
      case 'appointment':
        return <Calendar className="size-4 text-blue-700" />;
      case 'verification':
        return <ShieldCheck className="size-4 text-amber-700" />;
      case 'sale':
        return <Banknote className="size-4 text-emerald-700" />;
      default:
        return <Building2 className="size-4 text-[#64748B]" />;
    }
  };

  const markAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    try {
      await notificationService.markAllAsRead();
    } catch (err) {
      console.warn('Failed to mark all read:', err.message);
    }
  };

  const toggleNotifRead = async (e, n) => {
    e.stopPropagation();
    const nextRead = !n.is_read;
    setNotifications((prev) =>
      prev.map((item) => (item.id === n.id ? { ...item, is_read: nextRead } : item))
    );
    try {
      await notificationService.markAsRead(n.id, nextRead);
    } catch (err) {
      console.warn('Failed to toggle notification status:', err.message);
    }
  };

  const handleNotificationClick = async (n) => {
    if (!n.is_read) {
      setNotifications((prev) =>
        prev.map((item) => (item.id === n.id ? { ...item, is_read: true } : item))
      );
      try {
        await notificationService.markAsRead(n.id, true);
      } catch (err) {
        console.warn('Failed to mark notification as read:', err.message);
      }
    }
    setShowNotifications(false);
    navigate(getNotificationTargetPath(n, role));
  };

  const handleLogout = async () => {
    try {
      if (logout) {
        await logout();
      }
    } catch (err) {
      console.warn('Logout failed:', err);
    } finally {
      navigate('/login');
    }
  };

  const fallbackRoleName = role === 'client'
    ? 'Valued Client'
    : role === 'agent'
      ? 'Associate Agent'
      : role === 'broker'
        ? 'Principal Broker'
        : 'Administrator';
  const effectiveUserName =
    user?.fullName ||
    user?.full_name ||
    user?.profile?.full_name ||
    user?.user_metadata?.full_name ||
    user?.name ||
    (user?.email ? user.email.split('@')[0] : fallbackRoleName);
  const roleLabel =
    role === 'client'
      ? 'Client'
      : role === 'agent'
      ? 'Sales Agent'
      : role === 'broker'
      ? 'Principal Broker'
      : role === 'sales_admin'
      ? 'Sales Admin'
      : 'Administrator';
  const roleInitials = effectiveUserName
    ? effectiveUserName.split(' ').filter(Boolean).map(n => n[0]).join('').slice(0, 2).toUpperCase()
    : (role === 'client' ? 'CL' : role === 'agent' ? 'AG' : role === 'broker' ? 'PB' : role === 'sales_admin' ? 'SA' : 'AD');

  const profilePath = role === 'client' ? '/client/profile' : role === 'agent' ? '/agent/profile' : role === 'sales_admin' ? '/sales-admin/notifications' : '/broker/profile';
  const dashboardPath = role === 'admin' ? '/admin/cms' : role === 'sales_admin' ? '/sales-admin/dashboard' : role === 'client' ? '/client/inquiries' : role === 'agent' ? '/agent/dashboard' : '/broker/dashboard';
  const inboxPath =
    role === 'sales_admin' || role === 'admin'
      ? '/sales-admin/communication'
      : role === 'agent'
      ? '/agent/inquiries'
      : role === 'client'
      ? '/client/inquiries'
      : '/broker/inquiries';
  const isInboxActive = location.pathname.startsWith(inboxPath);

  return (
    <header className="h-16 bg-white/95 backdrop-blur-md border-b border-[#E2E8F0] px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30 select-none gap-4">

      {/* Left: Mobile Toggle, Inline Page Title & Global Search */}
      <div className="flex items-center gap-4 flex-1 min-w-0">
        <button
          onClick={onMenuClick}
          className="md:hidden size-10 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors shrink-0"
          aria-label="Open navigation menu"
        >
          <Menu className="size-5" />
        </button>

        {resolvedTitle && (
          <div className="flex items-center gap-2 min-w-0 shrink-0">
            <PageIcon className="size-5 text-primary shrink-0" aria-hidden="true" />
            <h1 className="text-lg sm:text-xl font-bold text-[#1E293B] tracking-tight truncate">
              {resolvedTitle}
            </h1>
          </div>
        )}

        <span className="hidden sm:block h-6 w-px bg-[#E2E8F0] shrink-0" aria-hidden="true" />

        {/* Global Search Console with Clear Button and Keyboard Shortcut */}
        {!location.pathname.includes('/inquiries') && (
          <div className="relative w-full max-w-md min-w-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-5 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search properties, clients, or inquiries..."
              aria-label="Search properties, clients, or inquiries"
              className="w-full h-10 pl-10 pr-14 sm:pr-20 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-sm text-[#1E293B] placeholder-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]/20 focus-visible:border-[#0F766E] transition-colors"
            />
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="p-1 text-slate-400 hover:text-slate-600 rounded-md transition-colors"
                  aria-label="Clear search"
                >
                  <X className="size-4" />
                </button>
              )}
              <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-xs font-mono text-slate-400 bg-white border border-[#E2E8F0] rounded shadow-2xs">
                ⌘K
              </kbd>
            </div>
          </div>
        )}
      </div>

      {/* Right: Inbox, Notifications & User Avatar Profile Dropdown */}
      <div className="flex items-center gap-2 sm:gap-4 shrink-0">
        <HeaderInboxPopover
          role={role}
          items={inboxItems}
          unreadCount={inboxUnreadCount}
          loading={inboxLoading}
          isActive={isInboxActive}
          onRefresh={fetchInboxItems}
          onSelectItem={(item) => {
            if (role === 'sales_admin' || role === 'admin') {
              navigate('/sales-admin/transactions');
              return;
            }
            navigate(item?.id ? `${inboxPath}/${item.id}` : inboxPath);
          }}
          onOpenFullInbox={() => navigate(inboxPath)}
        />

        {/* Smart Notification Bell Popover (All / Unread + 9+ Badge) */}
        <Popover open={showNotifications} onOpenChange={setShowNotifications}>
          <PopoverTrigger
            render={
              <button
                type="button"
                className="size-10 rounded-lg text-slate-500 hover:text-[#1E293B] hover:bg-slate-100 flex items-center justify-center transition-colors relative cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
              />
            }
          >
            <Bell className="size-5" />
            {unreadCount > 0 && (
              <span
                data-testid="notification-unread-badge"
                className="absolute -top-0.5 -right-0.5 min-w-5 h-5 px-1 rounded-full bg-[#FF8559] text-white text-xs font-bold leading-none inline-flex items-center justify-center ring-2 ring-white tabular-nums"
              >
                {badgeLabel}
              </span>
            )}
          </PopoverTrigger>

          <PopoverContent
            align="end"
            positionMethod="fixed"
            className="w-88 sm:w-96 p-0 rounded-xl border border-[#E2E8F0] bg-white shadow-xl overflow-hidden font-sans"
          >
            {/* Header: Title + Mark all read + All / Unread Tabs */}
            <div className="p-3 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#1E293B]">
                  Notifications
                </span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllRead}
                    className="inline-flex items-center gap-1 text-[11px] text-[#0F766E] hover:underline font-semibold cursor-pointer"
                  >
                    <CheckCheck className="size-3.5" />
                    <span>Mark all read</span>
                  </button>
                )}
              </div>

              <Tabs value={notifFilter} onValueChange={setNotifFilter} className="w-full">
                <TabsList className="w-full grid grid-cols-2 bg-white border border-[#E2E8F0] p-0.5 h-8">
                  <TabsTrigger value="ALL" className="text-xs font-semibold h-7">
                    All ({notifications.length})
                  </TabsTrigger>
                  <TabsTrigger value="UNREAD" className="text-xs font-semibold h-7">
                    Unread ({unreadCount})
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            {/* Notification List */}
            <div className="max-h-80 overflow-y-auto overscroll-contain divide-y divide-[#E2E8F0]" data-lenis-prevent="true">
              {visibleNotifications.length === 0 ? (
                <Empty className="p-6">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <Bell />
                    </EmptyMedia>
                    <EmptyTitle className="text-sm">
                      {notifFilter === 'UNREAD' ? 'All caught up' : 'No notifications'}
                    </EmptyTitle>
                    <EmptyDescription className="text-xs">
                      {notifFilter === 'UNREAD'
                        ? 'You have no unread alerts right now.'
                        : 'New inquiries and updates will appear here.'}
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                visibleNotifications.map((n) => (
                  <div
                    key={n.id}
                    onClick={() => handleNotificationClick(n)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleNotificationClick(n);
                      }
                    }}
                    className={cn(
                      'group p-3 flex items-start gap-3 hover:bg-[#F8FAFC] transition-colors cursor-pointer text-left',
                      !n.is_read ? 'bg-teal-50/50' : 'bg-white'
                    )}
                  >
                    <div className="size-8 rounded-lg bg-white border border-[#E2E8F0] flex items-center justify-center shrink-0 mt-0.5">
                      {getNotifIcon(n.type)}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p
                          className={cn(
                            'text-xs leading-snug text-[#1E293B]',
                            !n.is_read ? 'font-semibold' : 'font-normal'
                          )}
                        >
                          {n.title || n.message}
                        </p>
                        {!n.is_read && (
                          <span
                            className="size-2 rounded-full bg-[#FF8559] shrink-0 mt-1"
                            aria-label="Unread"
                          />
                        )}
                      </div>
                      {n.message && n.title && (
                        <p className="text-[11px] text-[#64748B] line-clamp-1 mt-0.5">
                          {n.message}
                        </p>
                      )}
                      <span className="text-[10px] text-[#64748B] tabular-nums mt-1 block">
                        {formatNotificationTime(n.created_at)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => toggleNotifRead(e, n)}
                      aria-label={n.is_read ? 'Mark as unread' : 'Mark as read'}
                      title={n.is_read ? 'Mark as unread' : 'Mark as read'}
                      className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1.5 rounded-md text-[#64748B] hover:text-[#0F766E] hover:bg-teal-50 transition-opacity shrink-0"
                    >
                      {n.is_read ? <Circle className="size-3.5" /> : <Check className="size-3.5" />}
                    </button>
                  </div>
                ))
              )}
            </div>

            {role === 'broker' && (
              <div className="px-3 py-2 border-t border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-2">
                <Link
                  to="/broker/notifications"
                  onClick={() => setShowNotifications(false)}
                  className="text-xs font-semibold text-[#0F766E] hover:text-[#115E59] inline-flex items-center gap-1"
                >
                  <span>View all notifications</span>
                  <ExternalLink className="size-3.5" />
                </Link>
                <Link
                  to="/broker/notifications?tab=audit"
                  onClick={() => setShowNotifications(false)}
                  className="text-xs font-semibold text-[#64748B] hover:text-[#0F766E] inline-flex items-center gap-1"
                >
                  <span>Audit Trail</span>
                </Link>
              </div>
            )}
          </PopoverContent>
        </Popover>

        {/* User Profile Accessible Radix Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex items-center gap-2 pl-2 sm:pl-4 border-l border-[#E2E8F0] cursor-pointer hover:opacity-90 transition-opacity text-left select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] rounded-lg py-1"
              aria-label="User navigation menu"
            >
              <div className="size-9 rounded-full bg-[#0F766E] text-white font-bold flex items-center justify-center text-sm tracking-tight shadow-xs shrink-0 ring-1 ring-teal-600/30">
                {roleInitials}
              </div>
              <div className="hidden sm:block text-left leading-tight">
                <span className="block text-sm font-semibold text-[#1E293B]">{effectiveUserName}</span>
                <time
                  data-testid="header-user-datetime"
                  title={localDateTime.timeZoneName ? `Local time (${localDateTime.timeZoneName})` : undefined}
                  className="block text-xs text-[#64748B] tabular-nums whitespace-nowrap"
                >
                  {localDateTime.formatted}
                </time>
              </div>
              <ChevronDown className="size-5 text-slate-400 shrink-0 transition-transform duration-200" />
            </button>
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end" className="w-64 p-2 rounded-xl border border-[#E2E8F0] bg-white shadow-xl z-50">
            {/* Profile Info Header */}
            <div className="px-3 py-2 border-b border-[#E2E8F0] mb-1">
              <p className="text-sm font-semibold text-[#1E293B] truncate">{effectiveUserName}</p>
              <p className="text-xs text-[#64748B] truncate mt-0.5">
                {user?.email || (role === 'broker' ? 'broker@pt.com' : role === 'agent' ? 'agent@pt.com' : 'client@pt.com')}
              </p>
              <div className="mt-2 flex items-center gap-1.5">
                <span className="px-2 py-0.5 bg-teal-50 text-[#0F766E] border border-teal-200 font-semibold text-xs rounded-full uppercase tracking-wider">
                  {roleLabel}
                </span>
              </div>
              <div className="mt-2 flex items-center gap-1 text-xs text-[#64748B] sm:hidden">
                <Clock className="size-4 shrink-0 text-slate-400" aria-hidden="true" />
                <time
                  data-testid="dropdown-user-datetime"
                  title={localDateTime.timeZoneName ? `Local time (${localDateTime.timeZoneName})` : undefined}
                  className="tabular-nums truncate"
                >
                  {localDateTime.formatted}
                </time>
              </div>
            </div>

            {/* Navigation Destinations */}
            <DropdownMenuItem asChild>
              <Link
                to={profilePath}
                className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-[#1E293B] rounded-lg hover:bg-[#F8FAFC] hover:text-[#0F766E] cursor-pointer transition-colors"
              >
                <User className="size-5 text-slate-400 shrink-0" />
                <span>Profile</span>
              </Link>
            </DropdownMenuItem>

            <DropdownMenuItem asChild>
              <Link
                to={dashboardPath}
                className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-[#1E293B] rounded-lg hover:bg-[#F8FAFC] hover:text-[#0F766E] cursor-pointer transition-colors"
              >
                <LayoutDashboard className="size-5 text-slate-400 shrink-0" />
                <span>Dashboard</span>
              </Link>
            </DropdownMenuItem>

            <DropdownMenuItem asChild>
              <Link
                to="/"
                className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-[#1E293B] rounded-lg hover:bg-[#F8FAFC] hover:text-[#0F766E] cursor-pointer transition-colors"
              >
                <Home className="size-5 text-slate-400 shrink-0" />
                <span>Home</span>
              </Link>
            </DropdownMenuItem>

            <DropdownMenuSeparator className="my-1 bg-[#E2E8F0]" />

            {/* Sign Out Action */}
            <DropdownMenuItem
              onClick={handleLogout}
              className="flex items-center gap-2 px-3 py-2 text-sm font-semibold text-rose-600 rounded-lg hover:bg-rose-50 hover:text-rose-700 cursor-pointer transition-colors focus:bg-rose-50 focus:text-rose-700"
            >
              <LogOut className="size-5 text-rose-500 shrink-0" />
              <span>Sign Out</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

    </header>
  );
}
