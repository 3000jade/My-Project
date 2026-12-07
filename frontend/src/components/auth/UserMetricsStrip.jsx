import React from 'react';
import { Users, UserCheck, Award, AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/utils/cn';

/**
 * 4-card KPI summary strip for User Management at medium scale.
 */
export default function UserMetricsStrip({
  stats,
  loading,
  activeFilter,
  onSelectFilter,
}) {
  const cards = [
    {
      id: 'total',
      title: 'Total Accounts',
      value: stats?.totalUsers ?? 0,
      subtitle: 'Registered platform profiles',
      icon: Users,
      iconBg: 'bg-teal-50 text-primary',
      filterRole: 'all',
      filterStatus: 'all',
    },
    {
      id: 'active',
      title: 'Active Accounts',
      value: stats?.activeToday ?? stats?.activeUsers ?? 0,
      subtitle: 'Verified & active users',
      icon: UserCheck,
      iconBg: 'bg-emerald-50 text-emerald-700',
      filterRole: 'all',
      filterStatus: 'active',
    },
    {
      id: 'pending',
      title: 'Pending Accreditation',
      value: stats?.pendingAccreditation ?? 0,
      subtitle: 'Agents awaiting PRC review',
      icon: Award,
      iconBg: 'bg-amber-50 text-amber-700',
      filterRole: 'agent',
      filterStatus: 'pending',
    },
    {
      id: 'suspended',
      title: 'Suspended Accounts',
      value: stats?.suspendedAccounts ?? stats?.suspendedUsers ?? 0,
      subtitle: 'Restricted for compliance',
      icon: AlertTriangle,
      iconBg: 'bg-red-50 text-red-600',
      filterRole: 'all',
      filterStatus: 'suspended',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((c) => {
        const Icon = c.icon;
        const isSelected =
          (activeFilter?.role === c.filterRole || c.filterRole === 'all') &&
          activeFilter?.status === c.filterStatus;

        return (
          <Card
            key={c.id}
            role="button"
            tabIndex={0}
            onClick={() => onSelectFilter?.(c.filterRole, c.filterStatus)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelectFilter?.(c.filterRole, c.filterStatus);
              }
            }}
            className={cn(
              'cursor-pointer transition-colors hover:border-primary/40 gap-1',
              isSelected && 'border-primary ring-1 ring-primary/20'
            )}
          >
            <CardHeader className="flex flex-row items-center justify-between px-4 pt-3 pb-0">
              <span className="text-xs font-medium uppercase tracking-wider text-on-surface-variant">
                {c.title}
              </span>
              <span className={cn('size-8 rounded-lg flex items-center justify-center', c.iconBg)}>
                <Icon className="size-4" />
              </span>
            </CardHeader>
            <CardContent className="px-4 pb-3 pt-0">
              {loading ? (
                <Skeleton className="h-7 w-14 my-1" />
              ) : (
                <div className="text-2xl font-bold text-on-surface tabular-nums">
                  {c.value}
                </div>
              )}
              <p className="text-xs text-on-surface-variant mt-1">{c.subtitle}</p>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
