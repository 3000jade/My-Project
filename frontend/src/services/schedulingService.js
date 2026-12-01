import apiClient from './apiClient';

function normalizeError(err) {
  const payload = err?.response?.data;
  return {
    status: err?.response?.status || 500,
    code: payload?.code || 'VALIDATION_ERROR',
    message: payload?.message || payload?.error || err?.message || 'Request failed.',
    details: payload?.details || {},
  };
}

async function unwrap(promise) {
  try {
    const res = await promise;
    return res.data?.data ?? res.data;
  } catch (err) {
    throw normalizeError(err);
  }
}

export const schedulingService = {
  listResources: (params = {}) => unwrap(apiClient.get('/scheduling/resources', { params })),
  createResource: (body) => unwrap(apiClient.post('/scheduling/resources', body)),
  updateResource: (id, body) => unwrap(apiClient.patch(`/scheduling/resources/${id}`, body)),
  getAvailability: (resourceId) => unwrap(apiClient.get(`/scheduling/resources/${resourceId}/availability`)),
  saveAvailability: (resourceId, body) =>
    unwrap(apiClient.put(`/scheduling/resources/${resourceId}/availability`, body)),
  listPolicies: () => unwrap(apiClient.get('/scheduling/policies')),
  savePolicy: (scope, body) => unwrap(apiClient.put(`/scheduling/policies/${scope}`, body)),
  getOpenSlots: (params) => unwrap(apiClient.get('/scheduling/slots', { params })),
  listAllocations: (params = {}) => unwrap(apiClient.get('/scheduling/allocations', { params })),
  createAllocation: (body, idempotencyKey) =>
    unwrap(
      apiClient.post('/scheduling/allocations', body, {
        headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {},
      })
    ),
  rescheduleAllocation: (id, body) => unwrap(apiClient.patch(`/scheduling/allocations/${id}`, body)),
  cancelAllocation: (id) => unwrap(apiClient.delete(`/scheduling/allocations/${id}`)),
};
