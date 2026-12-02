const FORMULA_PREFIX = /^[=+\-@]/;

export function escapeCsvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = FORMULA_PREFIX.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(safe) || safe !== raw) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function row(cells) {
  return cells.map(escapeCsvCell).join(',');
}

export function buildMonitoringCsv(data) {
  if (!data) return '';
  const kpis = data.kpis || {};
  const lines = [
    row(['Broker Sales Monitoring Report']),
    row(['Period', data.periodKey || data.period || 'ALL']),
    row(['Generated At', data.generatedAt || new Date().toISOString()]),
    '',
    row(['Metric', 'Value']),
    row(['Closed Sales Value (PHP)', kpis.closedSalesValue ?? 0]),
    row(['Closed Deals Count', kpis.closedDealsCount ?? 0]),
    row(['Sales Target (PHP)', kpis.targetAmount ?? 'Not Set']),
    row(['Target Progress (%)', kpis.targetProgressPercent ?? 'N/A']),
    row(['Earned Brokerage Commission (PHP)', kpis.earnedBrokerageCommission ?? 0]),
    row(['Projected Brokerage Commission (PHP)', kpis.projectedBrokerageCommission ?? 0]),
    row(['Active Pipeline Value (PHP)', kpis.activePipelineValue ?? 0]),
    row(['Active Pipeline Count', kpis.activePipelineCount ?? 0]),
    row(['Lead-to-Sale Conversion (%)', kpis.conversionRate ?? 0]),
    row(['Avg First Human Response (mins)', kpis.avgFirstHumanResponseMinutes ?? 0]),
    '',
    row(['Decision Signals']),
    row(['Category', 'Title', 'Reason']),
    ...((data.signals || []).length > 0
      ? data.signals.map((s) => row([s.category, s.title, s.reason]))
      : [row(['none', 'All Clear', 'No urgent bottlenecks detected'])]),
    '',
    row(['Location Demand Breakdown']),
    row(['Location', 'Available Listings', 'Inquiries', 'Tours', 'Closed Sales', 'Closed Volume (PHP)', 'Signal Tag']),
    ...(data.locationDemand || []).map((loc) =>
      row([
        loc.name,
        loc.availableListings,
        loc.inquiries,
        loc.tours,
        loc.closedSales,
        loc.closedVolume,
        loc.tag,
      ])
    ),
  ];

  return lines.join('\r\n');
}

export function downloadMonitoringCsv(data) {
  const csv = buildMonitoringCsv(data);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const dateStamp = new Date().toISOString().split('T')[0];
  const periodLabel = (data?.periodKey || data?.period || 'all').toLowerCase();
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `sales-monitoring-${periodLabel}-${dateStamp}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
