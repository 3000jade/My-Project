import React from 'react';
import { Link } from 'react-router-dom';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  UserPlus,
  Megaphone,
  CalendarRange,
  CheckCircle2,
  ArrowUpRight,
} from 'lucide-react';

const SIGNAL_META = {
  hiring: {
    icon: UserPlus,
    iconBg: 'bg-amber-50 text-amber-700 border-amber-200',
    badgeLabel: 'Hiring Signal',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  campaign: {
    icon: Megaphone,
    iconBg: 'bg-blue-50 text-blue-700 border-blue-200',
    badgeLabel: 'Campaign Signal',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  event: {
    icon: CalendarRange,
    iconBg: 'bg-teal-50 text-[#0F766E] border-teal-200',
    badgeLabel: 'Sales Event Signal',
    badgeClass: 'bg-teal-50 text-[#0F766E] border-teal-200',
  },
};

export default function DecisionSignalsPanel({ signals = [] }) {
  return (
    <Card className="border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
      <CardHeader className="pb-4 border-b border-[#E2E8F0] dark:border-slate-800 flex flex-row items-center justify-between gap-4">
        <div>
          <CardTitle className="text-base font-semibold text-[#1E293B] dark:text-slate-100">
            Broker Decision Signals
          </CardTitle>
          <CardDescription className="text-xs text-[#64748B] dark:text-slate-400">
            Automatic prompts based on live inquiries, listings, tours, and team workload
          </CardDescription>
        </div>
        <Badge variant="outline" className="tabular-nums text-xs">
          {signals.length} active
        </Badge>
      </CardHeader>

      <CardContent className="pt-4">
        {signals.length === 0 ? (
          <div className="flex items-center gap-4 p-4 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700">
            <CheckCircle2 className="size-5 shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-semibold">All Clear — No Urgent Bottlenecks</p>
              <p className="text-xs text-emerald-700">
                Agent response speeds, listing demand, and sales activity look balanced for this period.
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {signals.map((signal) => {
              const meta = SIGNAL_META[signal.category] || SIGNAL_META.campaign;
              const Icon = meta.icon;
              return (
                <div
                  key={signal.id}
                  className="flex flex-col justify-between gap-4 p-4 rounded-lg border border-[#E2E8F0] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/40"
                >
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`inline-flex items-center justify-center size-8 rounded-lg border ${meta.iconBg}`}>
                        <Icon className="size-4" />
                      </span>
                      <Badge variant="outline" className={`text-xs ${meta.badgeClass}`}>
                        {meta.badgeLabel}
                      </Badge>
                    </div>
                    <h3 className="text-sm font-semibold text-[#1E293B] dark:text-slate-100">
                      {signal.title}
                    </h3>
                    <p className="text-xs leading-relaxed text-[#64748B] dark:text-slate-400">
                      {signal.reason}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-[#E2E8F0] dark:border-slate-700 print:hidden">
                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                      className="w-full justify-between text-xs font-semibold border-[#E2E8F0] hover:bg-white"
                    >
                      <Link to={signal.actionPath}>
                        <span>{signal.actionLabel}</span>
                        <ArrowUpRight className="size-4 text-[#0F766E]" />
                      </Link>
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
