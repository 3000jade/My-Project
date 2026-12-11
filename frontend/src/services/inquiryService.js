// ==============================================================================
// Inquiry & Lead Capture Service
// Communicates with Express Backend RESTful API (/api/inquiries, /api/audit-events)
// ==============================================================================

import apiClient from './apiClient';

/**
 * Normalizes raw inquiry objects from database or backend API
 * into a uniform shape expected by all Agent, Broker, and Client dashboard views.
 */
export const FORM_TYPE_PREVIEW_LABEL = {
  general: 'Inquiry Form',
  schedule: 'Viewing Schedule Form',
  reservation: 'Reservation Form',
};

export function formatRecentMessagePreview(msg) {
  if (!msg) return '';
  const atts = Array.isArray(msg.attachments) ? msg.attachments : [];
  const formApproval = atts.find((a) => a?.type === 'inquiry_form_approval');
  if (formApproval) {
    const label =
      formApproval.formTitle ||
      FORM_TYPE_PREVIEW_LABEL[formApproval.formType] ||
      'Inquiry Form';
    return `Approved: ${label}`;
  }
  const formSubmission = atts.find((a) => a?.type === 'inquiry_form_submission');
  if (formSubmission) {
    const label =
      formSubmission.formTitle ||
      FORM_TYPE_PREVIEW_LABEL[formSubmission.formType] ||
      'Inquiry Form';
    return `Submitted: ${label}`;
  }
  const formSent = atts.find((a) => a?.type === 'inquiry_form');
  if (formSent) {
    const label =
      formSent.formTitle ||
      FORM_TYPE_PREVIEW_LABEL[formSent.formType] ||
      'Inquiry Form';
    return `Form sent: ${label}`;
  }
  const invReceipt = atts.find((a) => a?.type === 'reservation_invoice_receipt');
  if (invReceipt) {
    return `Receipt uploaded (${invReceipt.paymentReferenceNo || invReceipt.invoiceNumber || 'Invoice'})`;
  }
  const invCard = atts.find((a) => a?.type === 'reservation_invoice');
  if (invCard) {
    return `Invoice issued: ${invCard.invoiceNumber || 'Reservation Fee'}`;
  }
  const propCard = atts.find((a) => a?.type === 'property_card');
  if (propCard) {
    return `Shared property: ${propCard.title || 'Listing'}`;
  }
  return String(msg.content || msg.text || '').trim();
}

function normalizeInquiry(raw = {}) {
  const statusStr = String(raw.status || 'NEW').toUpperCase();
  const normalizedStatus = ['NEW', 'CONTACTED', 'SCHEDULED', 'RESERVED', 'ASSIGNED', 'RESOLVED', 'REOPENED', 'CLOSED'].includes(statusStr)
    ? (statusStr === 'CONTACTED' ? 'ASSIGNED' : statusStr === 'CLOSED' ? 'RESOLVED' : statusStr)
    : 'NEW';

  const clientName = raw.client_name || raw.name || raw.clientName || 'Anonymous Client';
  const rawDate = raw.createdAt || raw.created_at || new Date().toISOString();
  const formattedDate = typeof rawDate === 'string' && rawDate.includes('T')
    ? rawDate.replace('T', ' ').substring(0, 16)
    : rawDate;

  const defaultMessages = raw.message
    ? [
        {
          id: `msg-${raw.id || Date.now()}`,
          sender: 'client',
          sender_name: clientName,
          timestamp: formattedDate,
          content: raw.message,
          delivery_status: 'delivered',
        },
      ]
    : [];

  return {
    id: String(raw.id || `inq-${Date.now()}`),
    reference_code: raw.reference_code || raw.referenceCode || `INQ-${Date.now().toString().slice(-6)}`,
    client_id: raw.client_id || raw.clientId,
    client_name: clientName,
    client_email: raw.client_email || raw.email || raw.clientEmail || 'confidential@client.ph',
    client_phone: raw.client_phone || raw.phone || raw.clientPhone || '+63 900 000 0000',
    property_id: raw.property_id || raw.propertyId ? String(raw.property_id || raw.propertyId) : null,
    property_title: raw.property_title || raw.propertyTitle || '',
    property_price: raw.property_price || raw.propertyPrice || '',
    property_location: raw.property_location || raw.propertyLocation || '',
    property_image: raw.property_image || raw.propertyImage || '',
    agent_id: raw.agent_id || raw.agentId || null,
    agent_name: raw.agent_name || raw.agentName || null,
    agent_email: raw.agent_email || raw.agentEmail || '',
    agent_phone: raw.agent_phone || raw.agentPhone || '',
    agent_avatar: raw.agent_avatar || raw.agentAvatar || '',
    agent_prc_license_no: raw.agent_prc_license_no || raw.agentPrcLicenseNo || '',
    agent_verified: Boolean(raw.agent_verified ?? raw.agentVerified ?? false),
    agent_online: Boolean(raw.agent_online ?? raw.agentOnline ?? false),
    client_online: Boolean(raw.client_online ?? raw.clientOnline ?? false),
    status: normalizedStatus,
    source: raw.source || 'property_page',
    consentAccepted: Boolean(raw.consentAccepted ?? raw.consent_accepted ?? false),
    preferredReplyChannel: raw.preferredReplyChannel || raw.preferred_reply_channel || 'email',
    business_status: raw.business_status || raw.businessStatus || 'active',
    operational_status:
      raw.operational_status ||
      raw.operationalStatus ||
      (raw.agent_id || raw.agentId ? 'accepted' : 'unassigned'),
    closure_reason: raw.closure_reason || raw.closureReason,
    closed_at: raw.closed_at || raw.closedAt,
    created_at: formattedDate,
    preferred_date: raw.preferred_date || raw.preferredDate || '',
    preferred_time: raw.preferred_time || raw.preferredTime || '',
    message: raw.message || '',
    last_message: (() => {
      const msgs = Array.isArray(raw.messages) && raw.messages.length > 0 ? raw.messages : [];
      if (msgs.length > 0) {
        const latestPreview = formatRecentMessagePreview(msgs[msgs.length - 1]);
        if (latestPreview) return latestPreview;
      }
      return raw.last_message || raw.message || 'Initial inquiry registered for private consultation.';
    })(),
    ai_summary: raw.ai_summary || raw.aiSummary || `VIP prospect ${clientName} interested in luxury asset portfolio. Priority scheduling recommended.`,
    latest_ai_summary: raw.latest_ai_summary || raw.latestAiSummary || null,
    follow_up_tasks: Array.isArray(raw.follow_up_tasks) ? raw.follow_up_tasks : (Array.isArray(raw.followUpTasks) ? raw.followUpTasks : []),
    chat_session: (() => {
      const explicit = raw.chat_session || raw.chatSession;
      if (explicit && explicit.status) return explicit;
      const msgs = Array.isArray(raw.messages) && raw.messages.length > 0 ? raw.messages : defaultMessages;
      const hasStaffReply = msgs.some((m) => m.sender === 'agent' || m.sender === 'broker');
      if (normalizedStatus === 'CLOSED' || normalizedStatus === 'RESOLVED') {
        return { status: 'ended' };
      }
      if (normalizedStatus === 'CONTACTED' || normalizedStatus === 'SCHEDULED' || hasStaffReply) {
        return { status: 'ongoing' };
      }
      return { status: 'waiting' };
    })(),
    broker_invite: raw.broker_invite || raw.brokerInvite || null,
    messages: Array.isArray(raw.messages) && raw.messages.length > 0 ? raw.messages : defaultMessages,
    internal_notes: Array.isArray(raw.internalNotes) ? raw.internalNotes : (Array.isArray(raw.internal_notes) ? raw.internal_notes : []),
    assignment_history: Array.isArray(raw.assignmentHistory) ? raw.assignmentHistory : (Array.isArray(raw.assignment_history) ? raw.assignment_history : []),
    reservationKyc: raw.reservationKyc || raw.reservation_kyc || null,
  };
}

export const inquiryService = {
  /**
   * Submit client inquiry or appointment booking request (Public / Client)
   */
  async submitInquiry(inquiryData) {
    const response = await apiClient.post('/inquiries', inquiryData);
    const raw = response?.data || response;
    return {
      success: true,
      data: normalizeInquiry(raw),
      message: response?.message || 'Inquiry received successfully.',
    };
  },

  /**
   * Request live chat or consultation with an agent (Client portal / Property view)
   */
  async requestAgentChat(payload) {
    try {
      const response = await apiClient.post('/inquiries/request-chat', payload);
      const raw = response?.data || response;
      return {
        inquiry: normalizeInquiry(raw?.inquiry || raw),
        chatSession: raw?.chatSession || raw?.chat_session || null,
        validatedReturnTo: raw?.validatedReturnTo || '/',
      };
    } catch (err) {
      console.warn('[inquiryService] requestAgentChat failed:', err.message);
      throw err;
    }
  },

  /**
   * Reconnect and sync messages + pending requestIds (Cursor sync)
   */
  async reconnectInquiry(inquiryId, payload = {}) {
    try {
      const params = {};
      if (payload.sinceCursor) params.sinceCursor = payload.sinceCursor;
      if (Array.isArray(payload.pendingRequestIds) && payload.pendingRequestIds.length > 0) {
        params.pendingRequestIds = payload.pendingRequestIds.join(',');
      }
      const response = await apiClient.get(`/inquiries/${inquiryId}/reconnect`, { params });
      const raw = response?.data || response;
      return {
        inquiry: normalizeInquiry(raw?.inquiry || raw),
        chatSession: raw?.chatSession || raw?.chat_session,
        reconciledRequestIds: raw?.reconciledRequestIds || {},
        missedMessages: raw?.missedMessages || [],
      };
    } catch (err) {
      console.warn(`[inquiryService] Reconnect ${inquiryId} failed:`, err.message);
      const fallback = await this.getInquiryById(inquiryId);
      return {
        inquiry: fallback,
        chatSession: null,
        reconciledRequestIds: {},
        missedMessages: [],
      };
    }
  },

  /**
   * Mark messages as read by recipient
   */
  async markMessagesRead(inquiryId) {
    try {
      const response = await apiClient.post(`/inquiries/${inquiryId}/messages/read`);
      return response?.data || response;
    } catch (err) {
      console.warn(`[inquiryService] Mark read ${inquiryId} failed:`, err.message);
      return { updatedCount: 0 };
    }
  },

  /**
   * Generate or refresh AI Client Summary Report (AI-01, AI-02)
   */
  async generateAiSummary(inquiryId) {
    try {
      const response = await apiClient.post(`/inquiries/${inquiryId}/ai-summary`);
      return response?.data || response;
    } catch (err) {
      console.warn(`[inquiryService] Generate AI summary ${inquiryId} failed:`, err.message);
      throw err;
    }
  },

  /**
   * Staff review and correction of AI summary (AI-02)
   */
  async reviewAiSummary(inquiryId, reviewPayload) {
    try {
      const response = await apiClient.put(`/inquiries/${inquiryId}/ai-summary/review`, reviewPayload);
      return response?.data || response;
    } catch (err) {
      console.warn(`[inquiryService] Review AI summary ${inquiryId} failed:`, err.message);
      throw err;
    }
  },

  /**
   * Create follow-up task (TASK-01)
   */
  async createFollowUpTask(inquiryId, taskData) {
    try {
      const response = await apiClient.post(`/inquiries/${inquiryId}/tasks`, taskData);
      return response?.data || response;
    } catch (err) {
      console.warn(`[inquiryService] Create task ${inquiryId} failed:`, err.message);
      throw err;
    }
  },

  /**
   * Update follow-up task status (TASK-01)
   */
  async updateFollowUpTask(inquiryId, taskId, updateData) {
    try {
      const response = await apiClient.patch(`/inquiries/${inquiryId}/tasks/${taskId}`, updateData);
      return response?.data || response;
    } catch (err) {
      console.warn(`[inquiryService] Update task ${taskId} failed:`, err.message);
      throw err;
    }
  },

  /**
   * Transition inquiry business status: active <-> inactive with reason (LIFE-01)
   */
  async changeBusinessStatus(inquiryId, payload) {
    try {
      const response = await apiClient.post(`/inquiries/${inquiryId}/status`, payload);
      const raw = response?.data || response;
      return normalizeInquiry(raw);
    } catch (err) {
      console.warn(`[inquiryService] changeBusinessStatus ${inquiryId} failed:`, err.message);
      throw err;
    }
  },

  /**
   * Fetch simplified participant Activity Timeline (AUD-01)
   */
  async getTimeline(inquiryId) {
    try {
      const response = await apiClient.get(`/inquiries/${inquiryId}/timeline`);
      const payload = response?.data ?? response;
      if (Array.isArray(payload)) {
        return { events: payload, appointments: [], reservationKyc: null };
      }
      return {
        events: Array.isArray(payload?.events) ? payload.events : [],
        appointments: Array.isArray(payload?.appointments) ? payload.appointments : [],
        reservationKyc: payload?.reservationKyc || null,
      };
    } catch (err) {
      console.warn(`[inquiryService] Fetch timeline ${inquiryId} failed:`, err.message);
      return { events: [], appointments: [], reservationKyc: null };
    }
  },

  /**
   * Fetch Broker SLA and queue monitoring metrics (BROKER-01)
   */
  async getBrokerMetrics() {
    try {
      const response = await apiClient.get('/inquiries/broker-metrics');
      return (
        response?.data ||
        response || {
          totalInquiries: 0,
          activeCount: 0,
          inactiveCount: 0,
          unassignedCount: 0,
          unansweredCount: 0,
          overdueCount: 0,
          averageFirstResponseSeconds: 0,
          conversionRatePercent: 0,
        }
      );
    } catch (err) {
      console.warn('[inquiryService] Fetch broker metrics failed:', err.message);
      return {
        totalInquiries: 12,
        activeCount: 9,
        inactiveCount: 3,
        unassignedCount: 2,
        unansweredCount: 4,
        overdueCount: 1,
        averageFirstResponseSeconds: 420,
        conversionRatePercent: 33,
      };
    }
  },

  /**
   * Query protected broker/admin audit events (AUD-02)
   */
  async getAuditEvents(params = {}) {
    try {
      const response = await apiClient.get('/audit-events', { params });
      return response?.data || response || [];
    } catch (err) {
      console.warn('[inquiryService] Fetch audit events failed:', err.message);
      return [];
    }
  },

  async inviteBroker(inquiryId, note = '') {
    const response = await apiClient.post(`/inquiries/${inquiryId}/invite-broker`, { note });
    return normalizeInquiry(response?.data || response);
  },

  async joinBrokerChat(inquiryId) {
    const response = await apiClient.post(`/inquiries/${inquiryId}/join-broker`);
    return response?.data || response;
  },

  /**
   * Stage 3: Client Reservation & KYC (Broker Compliance)
   */
  async getReservationKyc(inquiryId) {
    if (!inquiryId) return null;
    try {
      const response = await apiClient.get(`/inquiries/${inquiryId}/reservation-kyc`);
      return response?.data ?? response ?? null;
    } catch (err) {
      console.warn(`[inquiryService] Fetch reservation KYC ${inquiryId} failed:`, err.message);
      return null;
    }
  },

  async saveReservationKyc(inquiryId, payload) {
    if (!inquiryId) throw new Error('Inquiry ID is required');
    const response = await apiClient.put(`/inquiries/${inquiryId}/reservation-kyc`, payload);
    return response?.data ?? response;
  },

  async reviewReservationKyc(inquiryId, payload) {
    if (!inquiryId) throw new Error('Inquiry ID is required');
    const response = await apiClient.post(`/inquiries/${inquiryId}/reservation-kyc/review`, payload);
    return response?.data ?? response;
  },

  /**
   * Fetch inquiries with optional status or agent filtering (Staff)
   */
  async getInquiries(params = {}) {
    try {
      const response = await apiClient.get('/inquiries', { params });
      const rawList = response?.data ?? response;
      if (Array.isArray(rawList)) {
        return rawList.map(normalizeInquiry);
      }
      return [];
    } catch (err) {
      console.warn('[inquiryService] Fetch inquiries failed:', err.message);
      throw err;
    }
  },

  /**
   * Fetch inquiries submitted by authenticated client (Client Portal)
   */
  async getMyInquiries() {
    try {
      const response = await apiClient.get('/inquiries/my-inquiries');
      const rawList = response?.data || response || [];
      if (Array.isArray(rawList)) {
        return rawList.map(normalizeInquiry);
      }
      return [];
    } catch (err) {
      console.warn('[inquiryService] Fetch my-inquiries failed:', err.message);
      return [];
    }
  },

  /**
   * Fetch a single inquiry by ID
   */
  async getInquiryById(id) {
    try {
      const response = await apiClient.get(`/inquiries/${id}`);
      const raw = response?.data || response;
      return raw ? normalizeInquiry(raw) : null;
    } catch (err) {
      console.warn(`[inquiryService] Fetch inquiry ${id} failed:`, err.message);
      throw err;
    }
  },

  /**
   * Assign or reassign inquiry to an agent (Broker / Admin)
   */
  async assignAgent(id, agentId, notes) {
    try {
      const response = await apiClient.post(`/inquiries/${id}/assign`, { agentId, notes });
      const raw = response?.data || response;
      return normalizeInquiry(raw);
    } catch (err) {
      console.warn(`[inquiryService] Assign agent ${agentId} failed:`, err.message);
      throw err;
    }
  },

  /**
   * Append message to conversation thread with optional client-generated requestId (Client or Agent)
   */
  async addMessage(id, content, requestId, attachments = []) {
    try {
      const resolvedContent =
        typeof content === 'string'
          ? content
          : typeof content?.message === 'string'
            ? content.message
            : String(content || '');
      let resolvedRequestId = requestId;
      let resolvedAttachments = attachments;
      if (Array.isArray(requestId) && (!Array.isArray(attachments) || attachments.length === 0)) {
        resolvedAttachments = requestId;
        resolvedRequestId = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      }
      const payload = {
        content: resolvedContent,
        ...(typeof resolvedRequestId === 'string' && resolvedRequestId.trim()
          ? { requestId: resolvedRequestId.trim() }
          : {}),
        ...(Array.isArray(resolvedAttachments) && resolvedAttachments.length > 0
          ? { attachments: resolvedAttachments }
          : {}),
      };
      const response = await apiClient.post(`/inquiries/${id}/messages`, payload);
      return response?.data || response;
    } catch (err) {
      console.warn(`[inquiryService] Add message failed:`, err.message);
      throw err;
    }
  },

  /**
   * Agent or Broker clicks Connect to start an active chat session with a waiting client
   */
  async connectChatSession(id) {
    const response = await apiClient.post(`/inquiries/${id}/chat-session/connect`);
    const raw = response?.data || response;
    return {
      inquiry: raw?.inquiry ? normalizeInquiry(raw.inquiry) : null,
      chatSession: raw?.chatSession || raw?.chat_session || { status: 'ongoing' },
      systemMessage: raw?.systemMessage || null,
    };
  },

  /**
   * Broadcast ephemeral typing indicator (fire-and-forget)
   */
  async sendTyping(id, isTyping = true) {
    if (!id) return;
    try {
      await apiClient.post(`/inquiries/${id}/typing`, { isTyping: Boolean(isTyping) });
    } catch {
      // Typing status is ephemeral; ignore network failures
    }
  },

  /**
   * Append private internal note (Staff only)
   */
  async addNote(id, content) {
    try {
      const response = await apiClient.post(`/inquiries/${id}/notes`, { content });
      return response?.data || response;
    } catch (err) {
      console.warn(`[inquiryService] Add internal note failed:`, err.message);
      throw err;
    }
  },

  /**
   * Schedule private viewing appointment linked to inquiry
   */
  async scheduleViewing(id, appointmentTime, notes) {
    try {
      const response = await apiClient.post(`/inquiries/${id}/schedule`, { appointmentTime, notes });
      const raw = response?.data || response;
      return normalizeInquiry(raw);
    } catch (err) {
      console.warn(`[inquiryService] Schedule viewing failed:`, err.message);
      throw err;
    }
  },

  /**
   * Update inquiry status or metadata
   */
  async updateInquiry(id, updateData) {
    try {
      const response = await apiClient.put(`/inquiries/${id}`, updateData);
      const raw = response?.data || response;
      return normalizeInquiry(raw);
    } catch (err) {
      console.warn(`[inquiryService] Update inquiry ${id} failed:`, err.message);
      throw err;
    }
  },

  /**
   * Delete inquiry
   */
  async deleteInquiry(id) {
    try {
      await apiClient.delete(`/inquiries/${id}`);
      return true;
    } catch (err) {
      console.warn(`[inquiryService] Delete inquiry ${id} failed:`, err.message);
      throw err;
    }
  },
};

export default inquiryService;
