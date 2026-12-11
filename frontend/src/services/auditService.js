import { axiosInstance } from './apiClient';

export const auditService = {
  /**
   * Fetch live audit events from the backend (/api/audit-events)
   */
  async listAuditEvents(params = {}) {
    const response = await axiosInstance.get('/audit-events', { params });
    if (Array.isArray(response?.data)) {
      return response.data;
    }
    if (Array.isArray(response)) {
      return response;
    }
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
