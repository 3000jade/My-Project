import React from 'react';
import { Users, UserCheck, Award, AlertTriangle } from 'lucide-react';
import KpiCard from '@/components/ui/cards/KpiCard';

/**
 * 4-card standard KpiCard summary strip for User Management.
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
      description: 'Registered platform profiles',
      icon: Users,
      tone: 'teal',
      filterRole: 'all',
      filterStatus: 'all',
    },
    {
      id: 'active',
      title: 'Active Accounts',
      value: stats?.activeToday ?? stats?.activeUsers ?? 0,
      description: 'Verified & active users',
      icon: UserCheck,
      tone: 'emerald',
      filterRole: 'all',
      filterStatus: 'active',
    },
    {
      id: 'pending',
      title: 'Pending Accreditation',
      value: stats?.pendingAccreditation ?? 0,
      description: 'Agents awaiting PRC review',
      icon: Award,
      tone: 'amber',
      filterRole: 'agent',
      filterStatus: 'pending',
    },
    {
      id: 'suspended',
      title: 'Suspended Accounts',
      value: stats?.suspendedAccounts ?? stats?.suspendedUsers ?? 0,
      description: 'Restricted for compliance',
      icon: AlertTriangle,
      tone: 'rose',
      filterRole: 'all',
      filterStatus: 'suspended',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((c) => {
        const isSelected =
          (activeFilter?.role === c.filterRole || c.filterRole === 'all') &&
          activeFilter?.status === c.filterStatus;

        return (
          <KpiCard
            key={c.id}
            compact
            title={c.title}
            value={c.value}
            description={c.description}
            icon={c.icon}
            tone={c.tone}
            loading={loading}
            active={isSelected}
            onClick={() => onSelectFilter?.(c.filterRole, c.filterStatus)}
          />
        );
      })}
    </div>
  );
}
