import React, { useState } from 'react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card';
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Users, Clock, AlertTriangle } from 'lucide-react';

const TAG_BADGE = {
  HOT_EVENT: {
    label: 'Hot — Event',
    className: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  SLOW_CAMPAIGN: {
    label: 'Slow — Campaign',
    className: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  BALANCED: {
    label: 'Balanced',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
};

function formatPesoShort(amount) {
  const value = Number(amount || 0);
  if (value >= 1_000_000) return `₱${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `₱${(value / 1_000).toFixed(0)}K`;
  return `₱${value.toLocaleString()}`;
}

export default function LocationDemandTable({
  locationDemand = [],
  propertyTypeDemand = [],
  funnel = {},
  teamCapacity = {},
}) {
  const [groupBy, setGroupBy] = useState('location');
  const rows = groupBy === 'location' ? locationDemand : propertyTypeDemand;

  const funnelSteps = [
    { label: 'Buyer Inquiries', value: funnel.inquiries || 0 },
    { label: 'Scheduled Tours', value: funnel.tours || 0 },
    { label: 'Pending Deals', value: funnel.pendingDeals || 0 },
    { label: 'Closed Sales', value: funnel.closedSales || 0 },
  ];
  const maxFunnel = Math.max(1, ...funnelSteps.map((s) => s.value));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Demand vs Sales Breakdown */}
      <div className="lg:col-span-8 min-w-0">
        <Card className="border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
          <CardHeader className="pb-4 border-b border-[#E2E8F0] dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <CardTitle className="text-base font-semibold text-[#1E293B] dark:text-slate-100">
                Demand & Sales Breakdown
              </CardTitle>
              <CardDescription className="text-xs text-[#64748B] dark:text-slate-400">
                Spot hot areas ready for open houses and slow inventory needing campaigns
              </CardDescription>
            </div>
            <Tabs value={groupBy} onValueChange={setGroupBy} className="print:hidden">
              <TabsList>
                <TabsTrigger value="location">By Location</TabsTrigger>
                <TabsTrigger value="propertyType">By Property Type</TabsTrigger>
              </TabsList>
            </Tabs>
          </CardHeader>

          <CardContent className="p-0 overflow-x-auto">
            {rows.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#64748B] dark:text-slate-400">
                No listings or buyer activity recorded for this period yet.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{groupBy === 'location' ? 'Location' : 'Property Type'}</TableHead>
                    <TableHead className="text-right">Available</TableHead>
                    <TableHead className="text-right">Inquiries</TableHead>
                    <TableHead className="text-right">Tours</TableHead>
                    <TableHead className="text-right">Closed</TableHead>
                    <TableHead className="text-right">Volume</TableHead>
                    <TableHead className="text-right">Signal</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((item) => {
                    const badge = TAG_BADGE[item.tag] || TAG_BADGE.BALANCED;
                    return (
                      <TableRow key={item.name}>
                        <TableCell className="font-medium text-[#1E293B] dark:text-slate-100">
                          {item.name}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{item.availableListings}</TableCell>
                        <TableCell className="text-right tabular-nums">{item.inquiries}</TableCell>
                        <TableCell className="text-right tabular-nums">{item.tours}</TableCell>
                        <TableCell className="text-right tabular-nums">{item.closedSales}</TableCell>
                        <TableCell className="text-right font-semibold text-[#0F766E] dark:text-teal-400 tabular-nums">
                          {formatPesoShort(item.closedVolume)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge variant="outline" className={`text-xs ${badge.className}`}>
                            {badge.label}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Right: Funnel + Team Capacity */}
      <div className="lg:col-span-4 min-w-0 flex flex-col gap-6">
        <Card className="border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
          <CardHeader className="pb-4 border-b border-[#E2E8F0] dark:border-slate-800">
            <CardTitle className="text-base font-semibold text-[#1E293B] dark:text-slate-100">
              Sales Funnel
            </CardTitle>
            <CardDescription className="text-xs text-[#64748B] dark:text-slate-400">
              How buyer inquiries move toward closed deals
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4 flex flex-col gap-4">
            {funnelSteps.map((step) => {
              const pct = Math.round((step.value / maxFunnel) * 100);
              return (
                <div key={step.label} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#1E293B] dark:text-slate-200">{step.label}</span>
                    <span className="font-semibold text-[#0F766E] dark:text-teal-400 tabular-nums">
                      {step.value}
                    </span>
                  </div>
                  <Progress value={pct} className="h-2" />
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card className="border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
          <CardHeader className="pb-4 border-b border-[#E2E8F0] dark:border-slate-800">
            <CardTitle className="text-base font-semibold text-[#1E293B] dark:text-slate-100">
              Team Capacity Snapshot
            </CardTitle>
            <CardDescription className="text-xs text-[#64748B] dark:text-slate-400">
              Current brokerage workload across active agents
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4 flex flex-col gap-3">
            <div className="flex items-center justify-between p-3 rounded-lg border border-[#E2E8F0] dark:border-slate-800">
              <span className="flex items-center gap-2 text-sm text-[#1E293B] dark:text-slate-200">
                <Users className="size-4 text-[#0F766E]" />
                Active Agents
              </span>
              <span className="text-sm font-semibold tabular-nums">{teamCapacity.activeAgents ?? 0}</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg border border-[#E2E8F0] dark:border-slate-800">
              <span className="flex items-center gap-2 text-sm text-[#1E293B] dark:text-slate-200">
                <AlertTriangle className="size-4 text-amber-600" />
                Unassigned & Overdue
              </span>
              <span className="text-sm font-semibold tabular-nums">
                {(teamCapacity.unassignedInquiries ?? 0) + (teamCapacity.overdueInquiries ?? 0)}
              </span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg border border-[#E2E8F0] dark:border-slate-800">
              <span className="flex items-center gap-2 text-sm text-[#1E293B] dark:text-slate-200">
                <Clock className="size-4 text-blue-600" />
                Avg Load per Agent
              </span>
              <span className="text-sm font-semibold tabular-nums">
                {teamCapacity.avgLoadPerAgent ?? 0} items
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
