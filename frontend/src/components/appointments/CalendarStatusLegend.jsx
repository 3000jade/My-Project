import React from 'react';
import { Check, ChevronDown, Filter } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const STATUS_ITEMS = [
  { key: 'ALL', label: 'All Statuses', dot: 'bg-primary' },
  { key: 'PENDING_APPROVAL', label: 'Pending Approval', dot: 'bg-amber-500' },
  { key: 'REQUESTED', label: 'Requested', dot: 'bg-amber-400' },
  { key: 'CONFIRMED', label: 'Confirmed', dot: 'bg-blue-500' },
  { key: 'COMPLETED', label: 'Completed', dot: 'bg-emerald-500' },
  { key: 'CANCELLED', label: 'Cancelled', dot: 'bg-slate-400' },
  { key: 'NO_SHOW', label: 'No-Show', dot: 'bg-red-500' },
];

export default function CalendarStatusLegend({ activeStatus = 'ALL', onToggleStatus }) {
  const current = STATUS_ITEMS.find((item) => item.key === activeStatus) || STATUS_ITEMS[0];
  const isFiltered = activeStatus !== 'ALL';

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          size="sm"
          variant={isFiltered ? 'secondary' : 'outline'}
          aria-label="Filter calendar by status"
          className="h-9 gap-2 text-xs font-medium"
        >
          {isFiltered ? (
            <span className={`size-2 rounded-full ${current.dot}`} aria-hidden="true" />
          ) : (
            <Filter className="size-3.5 text-on-surface-variant" aria-hidden="true" />
          )}
          <span>{isFiltered ? current.label : 'Status'}</span>
          <ChevronDown className="size-3.5 text-on-surface-variant" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuLabel className="text-xs text-on-surface-variant font-medium">
          Filter by Status
        </DropdownMenuLabel>
        <DropdownMenuSeparator />

        {STATUS_ITEMS.map((item) => {
          const isActive = activeStatus === item.key;
          return (
            <DropdownMenuItem
              key={item.key}
              onClick={() => onToggleStatus?.(item.key)}
              className="flex items-center justify-between gap-2 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <span className={`size-2 rounded-full ${item.dot}`} aria-hidden="true" />
                <span className={isActive ? 'font-medium text-on-surface' : 'text-on-surface'}>
                  {item.label}
                </span>
              </span>
              {isActive && <Check className="size-3.5 text-primary" aria-hidden="true" />}
            </DropdownMenuItem>
          );
        })}

        <DropdownMenuSeparator />
        <div className="px-2.5 py-1.5 flex items-center gap-2 text-xs text-on-surface-variant">
          <span className="size-2 rounded-full bg-slate-500 shrink-0" aria-hidden="true" />
          <span>Blocked or Off Day</span>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
