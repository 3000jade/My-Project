function readStoredAuthToken() {
  try {
    return (
      (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('cp_auth_token')) ||
      (typeof localStorage !== 'undefined' && localStorage.getItem('cp_auth_token')) ||
      ''
    );
  } catch {
    return '';
  }
}

export function buildInquiriesWsUrl({ inquiryId, liveChatToken, authToken } = {}) {
  if (typeof window === 'undefined') return '';
  const apiUrl = import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL;
  let baseOrigin = window.location.origin;

  if (typeof apiUrl === 'string' && /^https?:\/\//i.test(apiUrl.trim())) {
    try {
      baseOrigin = new URL(apiUrl.trim()).origin;
    } catch {
      baseOrigin = window.location.origin;
    }
  }

  const wsOrigin = baseOrigin.replace(/^http/i, 'ws');
  const qs = new URLSearchParams();
  if (inquiryId) qs.set('inquiryId', String(inquiryId));
  if (liveChatToken) qs.set('token', String(liveChatToken));
  if (authToken) qs.set('authToken', String(authToken));
  const query = qs.toString();
  return `${wsOrigin}/ws/inquiries${query ? `?${query}` : ''}`;
}

/**
 * Connects to /ws/inquiries with automatic reconnect and dispatches { event, data } frames.
 * Returns a cleanup function.
 */
export function connectInquiriesSocket({
  inquiryId,
  liveChatToken,
  requireAuth = true,
  onEvent,
  onOpen,
  onError,
} = {}) {
  if (typeof window === 'undefined' || typeof window.WebSocket !== 'function') {
    return () => {};
  }

  let disposed = false;
  let socket = null;
  let reconnectTimer = null;
  let attempt = 0;

  const scheduleReconnect = () => {
    if (disposed) return;
    if (reconnectTimer) window.clearTimeout(reconnectTimer);
    const delayMs = Math.min(15000, 1000 * 2 ** Math.min(attempt, 4));
    attempt += 1;
    reconnectTimer = window.setTimeout(connect, delayMs);
  };

  const connect = () => {
    if (disposed) return;
    const authToken = readStoredAuthToken();
    if (requireAuth && !inquiryId && !authToken) {
      scheduleReconnect();
      return;
    }

    const url = buildInquiriesWsUrl({ inquiryId, liveChatToken, authToken });
    if (!url) return;

    try {
      socket = new window.WebSocket(url);
    } catch {
      onError?.();
      scheduleReconnect();
      return;
    }

    socket.onopen = () => {
      if (disposed) return;
      attempt = 0;
      onOpen?.();
    };

    socket.onmessage = (evt) => {
      if (disposed) return;
      try {
        const parsed = JSON.parse(evt.data);
        if (parsed && typeof parsed.event === 'string') {
          onEvent?.(parsed.event, parsed.data);
        }
      } catch {
        // Ignore non-JSON frames
      }
    };

    socket.onerror = () => {
      if (disposed) return;
      onError?.();
    };

    socket.onclose = () => {
      if (disposed) return;
      scheduleReconnect();
    };
  };

  connect();

  return () => {
    disposed = true;
    if (reconnectTimer) window.clearTimeout(reconnectTimer);
    if (
      socket &&
      (socket.readyState === window.WebSocket.OPEN ||
        socket.readyState === window.WebSocket.CONNECTING)
    ) {
      socket.close();
    }
  };
}
