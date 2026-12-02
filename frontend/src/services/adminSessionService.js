import apiClient from './apiClient';

export const adminSessionService = {
  async listSessions({ search, role, status, page = 1, limit = 100 } = {}) {
    const res = await apiClient.get('/admin/sessions', {
      params: {
        search: search?.trim() || undefined,
        role: role && role !== 'all' ? role : undefined,
        status: status || 'active',
        page,
        limit,
      },
    });
    return res?.data || res;
  },

  async revokeSession(sessionId, reason) {
    const cleanReason = reason?.trim().slice(0, 200) || undefined;
    const res = await apiClient.delete(`/admin/sessions/${encodeURIComponent(sessionId)}`, {
      data: cleanReason ? { reason: cleanReason } : {},
    });
    return res?.data || res;
  },

  async revokeUserSessions(userId, reason) {
    const cleanReason = reason?.trim().slice(0, 200) || undefined;
    const res = await apiClient.post(`/admin/sessions/users/${encodeURIComponent(userId)}/revoke-all`, {
      ...(cleanReason ? { reason: cleanReason } : {}),
    });
    return res?.data || res;
  },

  async revokeAllSessions(reason) {
    const cleanReason = reason?.trim().slice(0, 200) || undefined;
    const res = await apiClient.post('/admin/sessions/revoke-all', {
      ...(cleanReason ? { reason: cleanReason } : {}),
    });
    return res?.data || res;
  },
};

export default adminSessionService;
