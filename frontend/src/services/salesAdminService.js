import apiClient from './apiClient';

export const salesAdminService = {
  async getOverview() {
    const res = await apiClient.get('/sales-admin/overview');
    return res?.data?.data || res?.data || null;
  },

  async listTransactions(params = {}) {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== 'ALL')
    );
    const res = await apiClient.get('/sales-admin/transactions', { params: cleanParams });
    return res?.data?.data || res?.data || [];
  },

  async getTransactionById(id) {
    const res = await apiClient.get(`/sales-admin/transactions/${id}`);
    return res?.data?.data || res?.data || null;
  },

  async reviewTransaction(id, payload = {}) {
    const res = await apiClient.patch(`/sales-admin/transactions/${id}/review`, payload);
    return res?.data?.data || res?.data || null;
  },

  async reviewRefund(id, payload = {}) {
    const res = await apiClient.post(`/sales-admin/transactions/${id}/refund`, payload);
    return res?.data?.data || res?.data || null;
  },

  async createStageTransaction(payload = {}) {
    const res = await apiClient.post('/sales-admin/transactions/stage', payload);
    return res?.data?.data || res?.data || null;
  },

  async getAnalytics(period = 'monthly') {
    const res = await apiClient.get('/sales-admin/analytics', { params: { period } });
    return res?.data?.data || res?.data || null;
  },

  async getReport(params = {}) {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== 'ALL')
    );
    const res = await apiClient.get('/sales-admin/reports', { params: cleanParams });
    return res?.data?.data || res?.data || null;
  },
};

export function formatPhpCurrency(value) {
  const num = Number(value || 0);
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    maximumFractionDigits: 0,
  }).format(num);
}

export function exportRowsToCsv(filename, rows = []) {
  if (!Array.isArray(rows) || rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const escapeCell = (val) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvLines = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => headers.map((h) => escapeCell(row[h])).join(',')),
  ];
  const blob = new Blob([`\uFEFF${csvLines.join('\r\n')}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
