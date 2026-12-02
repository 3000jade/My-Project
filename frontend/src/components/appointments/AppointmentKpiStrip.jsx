import React, { useMemo } from 'react';
import { AlertTriangle, CalendarCheck, CalendarClock, Clock } from 'lucide-react';
import KpiCard from '@/components/ui/cards/KpiCard';

export default function AppointmentKpiStrip({
  appointments = [],
  activeFilter = 'ALL',
  onSelectFilter,
  loading = false,
}) {
  const stats = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    let today = 0;
    let pending = 0;
    let confirmed = 0;
    let conflicts = 0;

    for (const apt of appointments) {
      if (apt.appointment_date === todayStr && apt.status !== 'CANCELLED') today += 1;
      if (apt.status === 'REQUESTED') pending += 1;
      if (apt.status === 'CONFIRMED') confirmed += 1;
      if (apt.has_conflict && apt.status !== 'CANCELLED') conflicts += 1;
    }
    return { today, pending, confirmed, conflicts };
  }, [appointments]);

  const cards = [
    {
      key: 'TODAY',
      title: "Today's Viewings",
      value: stats.today,
      icon: CalendarClock,
      helperText: 'Scheduled for today',
    },
    {
      key: 'REQUESTED',
      title: 'Pending Approval',
      value: stats.pending,
      icon: Clock,
      helperText: 'Awaiting confirmation',
    },
    {
      key: 'CONFIRMED',
      title: 'Confirmed',
      value: stats.confirmed,
      icon: CalendarCheck,
      helperText: 'Ready for tour',
    },
    {
      key: 'CONFLICTS',
      title: 'Schedule Conflicts',
      value: stats.conflicts,
      icon: AlertTriangle,
      helperText: 'Overlaps blocked dates',
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card) => {
        const isActive = activeFilter === card.key;
        return (
          <KpiCard
            key={card.key}
            size="sm"
            title={card.title}
            value={card.value}
            icon={card.icon}
            helperText={card.helperText}
            active={isActive}
            loading={loading}
            onClick={() => onSelectFilter?.(isActive ? 'ALL' : card.key)}
            className="cursor-pointer transition-colors hover:border-primary/50"
          />
        );
      })}
    </div>
  );
}
