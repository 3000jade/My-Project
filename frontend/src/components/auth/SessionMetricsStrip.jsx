import React from 'react';
import { Monitor, Radio, Users, History } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/utils/cn';

export default function SessionMetricsStrip({
  stats,
  loading,
  activeStatus,
  onSelectStatus,
}) {
  const cards = [
    {
      id: 'active',
      title: 'Active Sessions',
      value: stats?.activeSessions ?? 0,
      footer: 'Devices currently signed in',
      icon: Monitor,
      iconBg: 'bg-teal-50 text-primary',
      targetStatus: 'active',
    },
    {
      id: 'online',
      title: 'Online Right Now',
      value: stats?.onlineUsers ?? 0,
      footer: 'Active in the last minute',
      icon: Radio,
      iconBg: 'bg-emerald-50 text-emerald-700',
      targetStatus: 'online',
    },
    {
      id: 'users',
      title: 'Signed-In Users',
      value: stats?.signedInUsers ?? 0,
      footer: 'Unique accounts active',
      icon: Users,
      iconBg: 'bg-blue-50 text-blue-700',
      targetStatus: 'active',
    },
    {
      id: 'history',
      title: 'Ended / History',
      value: stats?.endedSessions ?? 0,
      footer: 'Revoked or expired (24h)',
      icon: History,
      iconBg: 'bg-slate-100 text-slate-600',
      targetStatus: 'history',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card) => {
        const Icon = card.icon;
        const isSelected = activeStatus === card.targetStatus && card.id !== 'users';
        return (
          <Card
            key={card.id}
            role="button"
            tabIndex={0}
            onClick={() => onSelectStatus?.(card.targetStatus)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelectStatus?.(card.targetStatus);
              }
            }}
            className={cn(
              'cursor-pointer transition-colors hover:border-primary/40 gap-1',
              isSelected && 'border-primary ring-1 ring-primary/20'
            )}
          >
            <CardHeader className="flex flex-row items-center justify-between px-4 pt-2 pb-0">
              <span className="text-xs font-medium uppercase tracking-wider text-on-surface-variant">
                {card.title}
              </span>
              <span className={cn('size-8 rounded-lg flex items-center justify-center', card.iconBg)}>
                <Icon className="size-4" />
              </span>
            </CardHeader>
            <CardContent className="px-4 pb-2 pt-0">
              {loading ? (
                <Skeleton className="h-7 w-14 my-1" />
              ) : (
                <div className="text-2xl font-bold text-on-surface tabular-nums">
                  {card.value}
                </div>
              )}
              <p className="text-xs text-on-surface-variant mt-1">{card.footer}</p>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
