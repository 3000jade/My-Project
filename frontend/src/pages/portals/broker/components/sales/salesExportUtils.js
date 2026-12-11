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

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function openA4PrintWindow({ title, subtitle, bodyHtml }) {
  if (typeof window === 'undefined') return false;
  const popup = window.open('', '_blank', 'width=900,height=1050');
  if (!popup) return false;

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    html, body { margin: 0; padding: 0; width: 100%; background: #fff; color: #0f172a; font-family: Arial, Helvetica, sans-serif; font-size: 9.5pt; line-height: 1.35; }
    .sheet { width: 100%; max-width: 186mm; margin: 0 auto; padding: 4mm 0; }
    header { border-bottom: 2px solid #0f766e; padding-bottom: 8px; margin-bottom: 12px; break-after: avoid; page-break-after: avoid; }
    .brand { font-size: 8.5pt; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #0f766e; }
    h1 { font-size: 14pt; font-weight: 700; margin: 2px 0; color: #0f172a; }
    .sub { font-size: 8.5pt; color: #475569; margin: 0; }
    .sec { margin-top: 12px; break-inside: avoid; page-break-inside: avoid; }
    .sec h2 { font-size: 9.5pt; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: #0f766e; margin: 0 0 6px; break-after: avoid; }
    .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
    .kpi { border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px; background: #f8fafc; }
    .kpi-lbl { font-size: 7.5pt; text-transform: uppercase; color: #475569; font-weight: 700; }
    .kpi-val { font-size: 12pt; font-weight: 700; margin-top: 2px; font-variant-numeric: tabular-nums; }
    table { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 8.5pt; }
    thead { display: table-header-group; }
    tr { break-inside: avoid; page-break-inside: avoid; }
    th, td { border: 1px solid #cbd5e1; padding: 5px 6px; text-align: left; vertical-align: top; overflow-wrap: anywhere; word-break: break-word; }
    th { background: #f1f5f9; font-size: 7.5pt; text-transform: uppercase; color: #334155; font-weight: 700; }
    @media print { .sheet { padding: 0; max-width: none; width: 100%; } }
  </style>
</head>
<body>
  <div class="sheet">
    <header>
      <div class="brand">Human Shelter Realty</div>
      <h1>${escapeHtml(title)}</h1>
      <p class="sub">${escapeHtml(subtitle)}</p>
    </header>
    ${bodyHtml}
  </div>
</body>
</html>`;

  popup.document.open();
  popup.document.write(html);
  popup.document.close();
  popup.focus();
  setTimeout(() => popup.print(), 300);
  return true;
}

export function printMonitoringReportA4(data) {
  if (!data) return false;
  const kpis = data.kpis || {};
  const php = (n) => `PHP ${Number(n || 0).toLocaleString('en-PH')}`;
  const locationRows = (data.locationDemand || [])
    .map(
      (loc) =>
        `<tr><td>${escapeHtml(loc.name)}</td><td>${loc.availableListings ?? 0}</td><td>${loc.inquiries ?? 0}</td><td>${loc.tours ?? 0}</td><td>${loc.closedSales ?? 0}</td><td>${escapeHtml(php(loc.closedVolume))}</td><td>${escapeHtml(loc.tag || 'BALANCED')}</td></tr>`
    )
    .join('');

  const bodyHtml = `
    <div class="sec">
      <h2>Executive Summary</h2>
      <div class="kpi-grid">
        <div class="kpi"><div class="kpi-lbl">Closed Sales</div><div class="kpi-val">${escapeHtml(php(kpis.closedSalesValue))}</div></div>
        <div class="kpi"><div class="kpi-lbl">Commission</div><div class="kpi-val">${escapeHtml(php(kpis.earnedBrokerageCommission))}</div></div>
        <div class="kpi"><div class="kpi-lbl">Active Pipeline</div><div class="kpi-val">${escapeHtml(php(kpis.activePipelineValue))}</div></div>
        <div class="kpi"><div class="kpi-lbl">Conversion</div><div class="kpi-val">${escapeHtml(String(kpis.conversionRate ?? 0))}%</div></div>
      </div>
    </div>
    <div class="sec">
      <h2>Location Demand Breakdown</h2>
      <table>
        <thead><tr><th>Location</th><th>Listings</th><th>Inquiries</th><th>Tours</th><th>Closed</th><th>Volume</th><th>Signal</th></tr></thead>
        <tbody>${locationRows || '<tr><td colspan="7">No location data recorded for this period.</td></tr>'}</tbody>
      </table>
    </div>`;

  return openA4PrintWindow({
    title: 'Broker Sales Monitoring Report',
    subtitle: `Period: ${data.periodKey || data.period || 'All Time'} · Generated ${new Date().toLocaleDateString('en-PH')}`,
    bodyHtml,
  });
}

export function printStructuredReportA4({ title, subtitle, columns = [], rows = [], formatCell }) {
  const headerCells = columns.map((col) => `<th>${escapeHtml(col.label)}</th>`).join('');
  const bodyRows = rows
    .map(
      (r) =>
        `<tr>${columns
          .map((col) => `<td>${escapeHtml(formatCell ? formatCell(col.key, r[col.key]) : (r[col.key] ?? '—'))}</td>`)
          .join('')}</tr>`
    )
    .join('');

  return openA4PrintWindow({
    title,
    subtitle,
    bodyHtml: `
      <div class="sec">
        <table>
          <thead><tr>${headerCells}</tr></thead>
          <tbody>${bodyRows || `<tr><td colspan="${Math.max(columns.length, 1)}">No records found for the selected filters.</td></tr>`}</tbody>
        </table>
      </div>`,
  });
}
