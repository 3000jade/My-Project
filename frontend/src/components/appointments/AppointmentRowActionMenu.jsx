import React from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Eye,
  MoreHorizontal,
  UserCheck,
  UserX,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export default function AppointmentRowActionMenu({
  appointment,
  role = 'broker',
  disabled = false,
  onViewDetails,
  onConfirm,
  onComplete,
  onNoShow,
  onReschedule,
  onReassign,
  onCancel,
}) {
  const isStaff = role === 'broker' || role === 'agent';
  const isBroker = role === 'broker';
  const isPending =
    Boolean(appointment.pending_reschedule) ||
    appointment.status === 'PENDING_APPROVAL' ||
    appointment.status === 'REQUESTED';
  const isActive = isPending || appointment.status === 'CONFIRMED';

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          disabled={disabled}
          aria-label={`Actions for ${appointment.property_title}`}
        >
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onSelect={() => onViewDetails?.(appointment)}>
          <Eye className="size-4 mr-2" />
          View Details
        </DropdownMenuItem>

        {isStaff && isPending && (
          <DropdownMenuItem onSelect={() => onConfirm?.(appointment)}>
            <CheckCircle2 className="size-4 mr-2 text-emerald-700" />
            {appointment.pending_reschedule ? 'Approve Reschedule' : 'Confirm'}
          </DropdownMenuItem>
        )}

        {isStaff && appointment.status === 'CONFIRMED' && (
          <>
            <DropdownMenuItem onSelect={() => onComplete?.(appointment)}>
              <CheckCircle2 className="size-4 mr-2 text-emerald-700" />
              Mark Completed
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onNoShow?.(appointment)}>
              <UserX className="size-4 mr-2 text-amber-700" />
              Mark No-Show
            </DropdownMenuItem>
          </>
        )}

        {isActive && (
          <DropdownMenuItem onSelect={() => onReschedule?.(appointment)}>
            <CalendarClock className="size-4 mr-2" />
            Reschedule
          </DropdownMenuItem>
        )}

        {isBroker && isActive && (
          <DropdownMenuItem onSelect={() => onReassign?.(appointment)}>
            <UserCheck className="size-4 mr-2" />
            Reassign Agent
          </DropdownMenuItem>
        )}

        {isActive && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => onCancel?.(appointment)}
              className="text-red-600 focus:text-red-600"
            >
              <XCircle className="size-4 mr-2" />
              Cancel Appointment
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
