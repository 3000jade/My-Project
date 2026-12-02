import React from 'react';
import { Calendar, Clock, MapPin, User } from 'lucide-react';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card';
import { Badge } from '@/components/ui/badge';

const STATUS_LABEL = {
  REQUESTED: 'Requested',
  CONFIRMED: 'Confirmed',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  NO_SHOW: 'No-Show',
};

export default function CalendarEventHoverCard({ appointment, isStaff = true, trigger }) {
  return (
    <HoverCard>
      <HoverCardTrigger render={trigger} />
      <HoverCardContent align="start" className="w-72 p-4 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <Badge variant="outline">{appointment.appointment_type}</Badge>
          <Badge variant="secondary">
            {STATUS_LABEL[appointment.status] || appointment.status}
          </Badge>
        </div>
        <div className="text-sm font-semibold text-on-surface">{appointment.property_title}</div>
        <div className="flex flex-col gap-1 text-xs text-on-surface-variant">
          <span className="flex items-center gap-1 tabular-nums">
            <Calendar className="size-3.5 shrink-0" />
            {appointment.appointment_date}
          </span>
          <span className="flex items-center gap-1 tabular-nums">
            <Clock className="size-3.5 shrink-0" />
            {appointment.appointment_time} ({appointment.duration_minutes || 60}m)
          </span>
          {isStaff && appointment.client_name && (
            <span className="flex items-center gap-1">
              <User className="size-3.5 shrink-0" />
              Client: {appointment.client_name}
            </span>
          )}
          {appointment.agent_name && (
            <span className="flex items-center gap-1">
              <User className="size-3.5 shrink-0" />
              Agent: {appointment.agent_name}
            </span>
          )}
          {appointment.location && (
            <span className="flex items-center gap-1 truncate">
              <MapPin className="size-3.5 shrink-0" />
              <span className="truncate">{appointment.location}</span>
            </span>
          )}
        </div>
      </HoverCardContent>
    </HoverCard>
  );
}
