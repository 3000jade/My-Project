import { axiosInstance } from './apiClient';

export const auditService = {
  /**
   * Fetch live audit events plus exact database summary counts (/api/audit-events)
   */
  async listAuditEventsWithMeta(params = {}) {
    const response = await axiosInstance.get('/audit-events', { params });
    const events = Array.isArray(response?.data)
      ? response.data
      : Array.isArray(response)
      ? response
      : [];
    const meta = response?.meta && typeof response.meta === 'object' ? response.meta : null;
    return { events, meta };
  },

  /**
   * Fetch live audit events from the backend (/api/audit-events)
   */
  async listAuditEvents(params = {}) {
    const { events } = await this.listAuditEventsWithMeta(params);
    return events;
  },

  /**
   * Fetch the signed-in user's own recent activity (/api/audit-events/my)
   */
  async getMyRecentActivity(limit = 50) {
    const response = await axiosInstance.get('/audit-events/my', { params: { limit } });
    if (Array.isArray(response?.data)) return response.data;
    if (Array.isArray(response)) return response;
    return [];
  },

  /**
   * Export live audit log snapshot from the backend (/api/audit-events/export)
   */
  async exportAuditEvents(params = {}) {
    const response = await axiosInstance.get('/audit-events/export', { params });
    return response?.data ?? response;
  },
};

export default auditService;
