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

function formatPrintedTimestamp(date = new Date()) {
  try {
    return date.toLocaleString('en-PH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return date.toISOString();
  }
}

function openA4PrintWindow({
  title,
  subtitle,
  printedBy = 'Managing Broker',
  printedAt = new Date(),
  summaryItems = [],
  bodyHtml,
}) {
  if (typeof window === 'undefined') return false;
  const popup = window.open('', '_blank', 'width=1180,height=820');
  if (!popup) return false;

  const origin = window.location.origin || '';
  const logoUrl = `${origin}/images/human-shelter-logo.webp`;
  const printedTimestamp = formatPrintedTimestamp(
    printedAt instanceof Date ? printedAt : new Date(printedAt)
  );

  const summaryHtml =
    Array.isArray(summaryItems) && summaryItems.length > 0
      ? `<div class="summary-strip">${summaryItems
          .map(
            (item) =>
              `<div class="summary-item${item.highlight ? ' summary-highlight' : ''}">
                <span class="summary-lbl">${escapeHtml(item.label)}</span>
                <span class="summary-val">${escapeHtml(item.value)}</span>
              </div>`
          )
          .join('')}</div>`
      : '';

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { size: A4 landscape; margin: 8mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      background: #fff;
      color: #0f172a;
      font-family: "Inter", "Segoe UI", Arial, Helvetica, sans-serif;
      font-size: 8.5pt;
      line-height: 1.3;
    }
    .sheet { width: 100%; max-width: 281mm; margin: 0 auto; padding: 2mm 0; }
    header.report-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      border-bottom: 1.5px solid #0f766e;
      padding-bottom: 7px;
      margin-bottom: 9px;
      break-after: avoid;
      page-break-after: avoid;
    }
    .header-left { display: flex; align-items: center; gap: 10px; min-width: 0; }
    .brand-logo {
      width: 34px;
      height: 34px;
      object-fit: contain;
      border-radius: 6px;
      border: 1px solid #e2e8f0;
      padding: 2px;
      background: #fff;
      flex-shrink: 0;
    }
    .brand-kicker {
      font-size: 7pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      color: #0f766e;
      line-height: 1.1;
    }
    h1 {
      font-size: 12.5pt;
      font-weight: 700;
      margin: 2px 0 1px;
      color: #0f172a;
      letter-spacing: -0.01em;
    }
    .sub { font-size: 7.5pt; color: #475569; margin: 0; }
    .header-meta {
      text-align: right;
      font-size: 7.5pt;
      color: #475569;
      line-height: 1.45;
      flex-shrink: 0;
      font-variant-numeric: tabular-nums;
    }
    .header-meta strong { color: #0f172a; font-weight: 600; }
    .summary-strip {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 9px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .summary-item {
      flex: 1 1 120px;
      border: 1px solid #e2e8f0;
      border-radius: 5px;
      padding: 5px 8px;
      background: #f8fafc;
      display: flex;
      flex-direction: column;
      gap: 1px;
    }
    .summary-highlight {
      border-color: #99f6e4;
      background: #f0fdfa;
    }
    .summary-lbl {
      font-size: 6.8pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #64748b;
    }
    .summary-val {
      font-size: 10pt;
      font-weight: 700;
      color: #0f172a;
      font-variant-numeric: tabular-nums;
    }
    .summary-highlight .summary-val { color: #0f766e; }
    .sec { margin-top: 8px; }
    .sec h2 {
      font-size: 8.5pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #0f766e;
      margin: 0 0 5px;
      break-after: avoid;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      font-size: 8pt;
    }
    thead { display: table-header-group; }
    tfoot { display: table-row-group; }
    tr { break-inside: avoid; page-break-inside: avoid; }
    th, td {
      border-bottom: 1px solid #e2e8f0;
      padding: 4.5px 6px;
      text-align: left;
      vertical-align: top;
      overflow-wrap: anywhere;
      word-break: break-word;
    }
    th {
      background: #f1f5f9;
      border-top: 1px solid #cbd5e1;
      border-bottom: 1.5px solid #cbd5e1;
      font-size: 7pt;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #334155;
      font-weight: 700;
    }
    tbody tr:nth-child(even) { background: #f8fafc; }
    tfoot td {
      background: #f0fdfa;
      border-top: 1.5px solid #0f766e;
      border-bottom: 1.5px solid #0f766e;
      font-weight: 700;
      color: #0f172a;
      padding: 5.5px 6px;
    }
    .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    footer.report-footer {
      margin-top: 10px;
      padding-top: 5px;
      border-top: 1px solid #e2e8f0;
      display: flex;
      justify-content: space-between;
      font-size: 7pt;
      color: #64748b;
    }
    @media print { .sheet { padding: 0; max-width: none; width: 100%; } }
  </style>
</head>
<body>
  <div class="sheet">
    <header class="report-header">
      <div class="header-left">
        <img id="report-brand-logo" class="brand-logo" src="${escapeHtml(logoUrl)}" alt="Human Shelter Realty" />
        <div>
          <div class="brand-kicker">Human Shelter Realty</div>
          <h1>${escapeHtml(title)}</h1>
          <p class="sub">${escapeHtml(subtitle)}</p>
        </div>
      </div>
      <div class="header-meta">
        <div>Printed: <strong>${escapeHtml(printedTimestamp)}</strong></div>
        <div>Printed by: <strong>${escapeHtml(printedBy || 'Managing Broker')}</strong></div>
      </div>
    </header>
    ${summaryHtml}
    ${bodyHtml}
    <footer class="report-footer">
      <span>Human Shelter Realty · Official Sales Report</span>
      <span>Generated ${escapeHtml(printedTimestamp)}</span>
    </footer>
  </div>
</body>
</html>`;

  popup.document.open();
  popup.document.write(html);
  popup.document.close();
  popup.focus();

  let triggered = false;
  const triggerPrint = () => {
    if (triggered) return;
    triggered = true;
    try {
      popup.print();
    } catch {
      // Ignore if user closed preview window
    }
  };

  const logoEl = popup.document.getElementById('report-brand-logo');
  if (logoEl && !logoEl.complete) {
    logoEl.addEventListener('load', triggerPrint, { once: true });
    logoEl.addEventListener('error', triggerPrint, { once: true });
    setTimeout(triggerPrint, 700);
  } else {
    setTimeout(triggerPrint, 200);
  }
  return true;
}

export function printMonitoringReportA4(data, options = {}) {
  if (!data) return false;
  const kpis = data.kpis || {};
  const php = (n) => `PHP ${Number(n || 0).toLocaleString('en-PH')}`;
  const locationRows = (data.locationDemand || [])
    .map(
      (loc) =>
        `<tr><td>${escapeHtml(loc.name)}</td><td class="num">${loc.availableListings ?? 0}</td><td class="num">${loc.inquiries ?? 0}</td><td class="num">${loc.tours ?? 0}</td><td class="num">${loc.closedSales ?? 0}</td><td class="num">${escapeHtml(php(loc.closedVolume))}</td><td>${escapeHtml(loc.tag || 'BALANCED')}</td></tr>`
    )
    .join('');

  const bodyHtml = `
    <div class="sec">
      <h2>Location Demand Breakdown</h2>
      <table>
        <thead><tr><th>Location</th><th class="num">Listings</th><th class="num">Inquiries</th><th class="num">Tours</th><th class="num">Closed</th><th class="num">Volume</th><th>Signal</th></tr></thead>
        <tbody>${locationRows || '<tr><td colspan="7">No location data recorded for this period.</td></tr>'}</tbody>
      </table>
    </div>`;

  return openA4PrintWindow({
    title: 'Broker Sales Monitoring Report',
    subtitle: `Period: ${data.periodKey || data.period || 'All Time'}`,
    printedBy: options.printedBy || 'Managing Broker',
    summaryItems: [
      { label: 'Closed Sales', value: php(kpis.closedSalesValue), highlight: true },
      { label: 'Commission', value: php(kpis.earnedBrokerageCommission) },
      { label: 'Active Pipeline', value: php(kpis.activePipelineValue) },
      { label: 'Conversion', value: `${kpis.conversionRate ?? 0}%` },
    ],
    bodyHtml,
  });
}

export function printStructuredReportA4({
  title,
  subtitle,
  printedBy = 'Managing Broker',
  summaryItems = [],
  columns = [],
  rows = [],
  totalsRow = null,
  formatCell,
}) {
  const headerCells = columns
    .map((col) => {
      const cls = col.align === 'right' ? ' class="num"' : '';
      const style = col.width ? ` style="width:${escapeHtml(col.width)}"` : '';
      return `<th${cls}${style}>${escapeHtml(col.label)}</th>`;
    })
    .join('');

  const bodyRows = rows
    .map(
      (r) =>
        `<tr>${columns
          .map((col) => {
            const cls = col.align === 'right' ? ' class="num"' : '';
            const val = formatCell ? formatCell(col.key, r[col.key]) : (r[col.key] ?? '—');
            return `<td${cls}>${escapeHtml(val)}</td>`;
          })
          .join('')}</tr>`
    )
    .join('');

  const footerHtml = totalsRow
    ? `<tfoot><tr>${columns
        .map((col) => {
          const cls = col.align === 'right' ? ' class="num"' : '';
          const val = totalsRow[col.key] ?? '';
          return `<td${cls}>${escapeHtml(val)}</td>`;
        })
        .join('')}</tr></tfoot>`
    : '';

  return openA4PrintWindow({
    title,
    subtitle,
    printedBy,
    summaryItems,
    bodyHtml: `
      <div class="sec">
        <table>
          <thead><tr>${headerCells}</tr></thead>
          <tbody>${bodyRows || `<tr><td colspan="${Math.max(columns.length, 1)}">No records found for the selected filters.</td></tr>`}</tbody>
          ${footerHtml}
        </table>
      </div>`,
  });
}
