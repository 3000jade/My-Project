import apiClient from './apiClient';

export const clientService = {
  async getClients(params = {}) {
    const res = await apiClient.get('/clients', { params });
    if (Array.isArray(res?.data)) return res.data;
    if (Array.isArray(res?.data?.data)) return res.data.data;
    if (Array.isArray(res)) return res;
    return [];
  },

  async createClient(payload) {
    const res = await apiClient.post('/clients', payload);
    return res?.data?.data || res?.data || res;
  },

  async updateClient(id, payload) {
    const res = await apiClient.patch(`/clients/${id}`, payload);
    return res?.data?.data || res?.data || res;
  },

  async deleteClient(id) {
    const res = await apiClient.delete(`/clients/${id}`);
    return res?.data?.data || res?.data || res;
  },
};

export default clientService;
