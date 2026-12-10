import apiClient from './apiClient';

export const DEFAULT_BRANCH_FALLBACKS = [
  {
    id: 'branch-marikina-main',
    name: 'Marikina (Main)',
    address: '26 Domitilla St., Provident Village, Tañong, Marikina City',
    phone: '+63 917 320 6778',
    email: 'marikina@humanshelter.info',
    office_hours: 'Mon–Fri, 8:30 AM – 5:30 PM',
    is_active: true,
  },
  {
    id: 'branch-pampanga',
    name: 'Pampanga',
    address: 'MacArthur Highway, San Fernando, Pampanga',
    phone: '+63 917 320 6778',
    email: 'pampanga@humanshelter.info',
    office_hours: 'Mon–Fri, 8:30 AM – 5:30 PM',
    is_active: true,
  },
  {
    id: 'branch-tarlac',
    name: 'Tarlac',
    address: 'McArthur Highway, Tarlac City, Tarlac',
    phone: '+63 917 320 6778',
    email: 'tarlac@humanshelter.info',
    office_hours: 'Mon–Fri, 8:30 AM – 5:30 PM',
    is_active: true,
  },
  {
    id: 'branch-batangas',
    name: 'Batangas',
    address: 'National Highway, Lipa City, Batangas',
    phone: '+63 917 320 6778',
    email: 'batangas@humanshelter.info',
    office_hours: 'Mon–Fri, 8:30 AM – 5:30 PM',
    is_active: true,
  },
  {
    id: 'branch-bulacan',
    name: 'Bulacan',
    address: 'MacArthur Highway, Malolos, Bulacan',
    phone: '+63 917 320 6778',
    email: 'bulacan@humanshelter.info',
    office_hours: 'Mon–Fri, 8:30 AM – 5:30 PM',
    is_active: true,
  },
  {
    id: 'branch-cavite',
    name: 'Cavite',
    address: 'Aguinaldo Highway, Imus, Cavite',
    phone: '+63 917 320 6778',
    email: 'cavite@humanshelter.info',
    office_hours: 'Mon–Fri, 8:30 AM – 5:30 PM',
    is_active: true,
  },
];

export const branchService = {
  async listBranches({ includeInactive = false } = {}) {
    const res = await apiClient.get('/branches', {
      params: includeInactive ? { includeInactive: 'true' } : undefined,
    });
    const list = res?.data?.data ?? res?.data ?? [];
    return Array.isArray(list) ? list : [];
  },

  async createBranch(payload) {
    const res = await apiClient.post('/branches', payload);
    return res?.data?.data ?? res?.data;
  },

  async updateBranch(id, payload) {
    const res = await apiClient.patch(`/branches/${id}`, payload);
    return res?.data?.data ?? res?.data;
  },

  async deleteBranch(id) {
    const res = await apiClient.delete(`/branches/${id}`);
    return res?.data?.data ?? res?.data;
  },

  async moveUserBranch(userId, payload) {
    const res = await apiClient.patch(`/admin/users/${userId}/branch`, payload);
    return res?.data?.data ?? res?.data;
  },
};

export default branchService;
