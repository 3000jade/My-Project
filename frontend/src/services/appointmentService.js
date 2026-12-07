// ==============================================================================
// Appointment & Viewing Scheduling Service
// Communicates with Express Backend RESTful API (/api/appointments)
// ==============================================================================

import apiClient from './apiClient';

/**
 * Normalizes appointment objects from database, backend API, or fallback mocks
 * into a uniform shape expected by all Agent, Broker, and Client appointment views.
 */
export function normalizeAppointment(raw = {}) {
  const statusStr = String(raw.status || 'REQUESTED').toUpperCase();
  const normalizedStatus = statusStr === 'PENDING' ? 'REQUESTED' : statusStr;
  const validStatus = [
    'REQUESTED',
    'PENDING_APPROVAL',
    'CONFIRMED',
    'COMPLETED',
    'CANCELLED',
    'REJECTED',
    'NO_SHOW',
  ].includes(normalizedStatus)
    ? normalizedStatus
    : 'REQUESTED';

  const dateStr =
    raw.appointment_date || raw.scheduled_date || new Date().toISOString().split('T')[0];
  const timeStr = raw.appointment_time || raw.time_slot || '10:00 AM';

  return {
    id: String(raw.id || `apt-${Date.now()}`),
    brokerage_id: raw.brokerage_id || '00000000-0000-0000-0000-000000000001',
    inquiry_id: raw.inquiry_id || null,
    client_id: raw.client_id || null,
    client_name: raw.client_name || raw.full_name || raw.name || 'Anonymous Client',
    client_email: raw.client_email || raw.email || 'confidential@client.ph',
    client_phone: raw.client_phone || raw.phone || '+63 900 000 0000',
    property_id: String(raw.property_id || raw.listing_id || '1'),
    property_title: raw.property_title || 'Premier Estate Portfolio Asset',
    property_address: raw.property_address || raw.location || null,
    agent_id: raw.agent_id !== undefined ? raw.agent_id : 'agent-1',
    agent_name: raw.agent_name || raw.assigned_agent || (raw.agent_id ? 'Elena Rossi' : 'Unassigned Queue'),
    appointment_date: dateStr,
    appointment_time: timeStr,
    start_at: raw.start_at || `${dateStr}T02:00:00.000Z`,
    end_at: raw.end_at || `${dateStr}T03:00:00.000Z`,
    duration_minutes: Number(raw.duration_minutes) || 60,
    buffer_minutes: raw.buffer_minutes !== undefined ? Number(raw.buffer_minutes) : 15,
    timezone: raw.timezone || 'Asia/Manila',
    appointment_type: raw.appointment_type || 'Site Visit',
    location: raw.location || raw.property_title || 'Metro Manila Cadastre',
    status: validStatus,
    notes: raw.notes || '',
    internal_notes: raw.internal_notes || '',
    cancellation_reason: raw.cancellation_reason || null,
    rejection_reason: raw.rejection_reason || null,
    reschedule_reason: raw.reschedule_reason || null,
    has_conflict: Boolean(raw.has_conflict),
    conflict_reason: raw.conflict_reason || null,
    reminders: Array.isArray(raw.reminders) ? raw.reminders : [],
    activity_history: Array.isArray(raw.activity_history) ? raw.activity_history : [],
    approval_token: raw.approval_token || null,
    created_at: raw.created_at || raw.timestamp || new Date().toISOString(),
    updated_at: raw.updated_at || raw.created_at || new Date().toISOString(),
  };
}

/**
 * Generate a downloadable .ics iCalendar file content string for an appointment
 */
export function generateAppointmentIcs(appointment) {
  const appt = normalizeAppointment(appointment);
  const startDt = new Date(appt.start_at || `${appt.appointment_date}T02:00:00.000Z`);
  const endDt = new Date(
    appt.end_at || new Date(startDt.getTime() + (appt.duration_minutes || 60) * 60 * 1000).toISOString()
  );

  const fmtIcsDate = (d) =>
    d
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}Z$/, 'Z');

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Human Shelter Realty//Calendar & Appointment Scheduling v2//EN',
    'BEGIN:VEVENT',
    `UID:${appt.id}@humanshelterrealty.ph`,
    `DTSTAMP:${fmtIcsDate(new Date())}`,
    `DTSTART:${fmtIcsDate(startDt)}`,
    `DTEND:${fmtIcsDate(endDt)}`,
    `SUMMARY:${appt.appointment_type}: ${appt.property_title} (${appt.client_name})`,
    `DESCRIPTION:Client: ${appt.client_name} (${appt.client_phone})\\nAgent: ${appt.agent_name}\\nNotes: ${appt.notes || 'None'}`,
    `LOCATION:${appt.location || appt.property_title}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export const appointmentService = {
  /**
   * Fetch appointment roster with optional status, agent, date range, or search filters
   */
  async getAppointments(params = {}) {
    const response = await apiClient.get('/appointments', { params });
    const rawList = response?.data || response;
    return Array.isArray(rawList) ? rawList.map(normalizeAppointment) : [];
  },

  /**
   * Fetch single appointment by ID
   */
  async getAppointmentById(id) {
    const response = await apiClient.get(`/appointments/${id}`);
    const raw = response?.data || response;
    return raw ? normalizeAppointment(raw) : null;
  },

  /**
   * Book an appointment (public booking modal or internal dashboard)
   */
  async createAppointment(appointmentData) {
    const response = await apiClient.post('/appointments', appointmentData);
    const raw = response?.data || response;
    return normalizeAppointment(raw);
  },

  /**
   * Update status or reschedule appointment
   */
  async updateAppointment(id, updateData) {
    const response = await apiClient.put(`/appointments/${id}`, updateData);
    const raw = response?.data || response;
    return normalizeAppointment(raw);
  },

  /**
   * Reassign appointment to another agent or Brokerage Unassigned Queue
   */
  async reassignAppointment(id, payload) {
    const response = await apiClient.patch(`/appointments/${id}/reassign`, payload);
    const raw = response?.data || response;
    return normalizeAppointment(raw);
  },

  /**
   * Look up a public appointment approval record by token
   */
  async getApprovalByToken(token) {
    const response = await apiClient.get(`/appointments/approve/${encodeURIComponent(token)}`);
    const payload = response?.data || response;
    if (!payload) return null;
    return {
      ...payload,
      appointment: payload.appointment ? normalizeAppointment(payload.appointment) : null,
    };
  },

  /**
   * Confirm a pending appointment using its public approval token
   */
  async approveAppointmentByToken(token) {
    const response = await apiClient.post('/appointments/approve', { token });
    const data = response?.data || response;
    return {
      ...data,
      appointment: data?.appointment ? normalizeAppointment(data.appointment) : null,
    };
  },

  /**
   * Fetch privacy-safe agent availability & booked time slots for client date pickers
   */
  async getAgentSchedule(agentId, params = {}) {
    if (!agentId) return null;
    const response = await apiClient.get(
      `/appointments/agent-schedule/${encodeURIComponent(agentId)}`,
      { params }
    );
    return response?.data || response || null;
  },

  /**
   * Delete appointment
   */
  async deleteAppointment(id) {
    await apiClient.delete(`/appointments/${id}`);
    return true;
  },
};

export default appointmentService;
