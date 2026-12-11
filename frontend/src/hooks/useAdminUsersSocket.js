import { useEffect, useRef, useState } from 'react';

function readStoredAuthToken() {
  try {
    return (
      window.sessionStorage.getItem('cp_auth_token') ||
      window.localStorage.getItem('cp_auth_token') ||
      ''
    );
  } catch {
    return '';
  }
}

function buildAdminUsersWsUrl(token) {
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
  const query = token ? `?token=${encodeURIComponent(token)}` : '';
  return `${wsOrigin}/ws/admin-users${query}`;
}

export function useAdminUsersSocket({ onUsersChanged, enabled = true } = {}) {
  const [status, setStatus] = useState('connecting'); // 'live' | 'connecting' | 'offline'
  const callbackRef = useRef(onUsersChanged);

  useEffect(() => {
    callbackRef.current = onUsersChanged;
  }, [onUsersChanged]);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || typeof window.WebSocket !== 'function') {
      setStatus('offline');
      return undefined;
    }

    let disposed = false;
    let socket = null;
    let reconnectTimer = null;
    let attempt = 0;

    const connect = () => {
      if (disposed) return;
      const token = readStoredAuthToken();
      if (!token) {
        setStatus('offline');
        return;
      }

      const url = buildAdminUsersWsUrl(token);
      if (!url) {
        setStatus('offline');
        return;
      }

      setStatus('connecting');
      try {
        socket = new window.WebSocket(url);
      } catch {
        setStatus('offline');
        return;
      }

      socket.onopen = () => {
        if (disposed) return;
        attempt = 0;
        setStatus('live');
      };

      socket.onmessage = (event) => {
        if (disposed) return;
        try {
          const parsed = JSON.parse(event.data);
          if (parsed?.type === 'users:changed') {
            callbackRef.current?.(parsed);
          }
        } catch {
          // Ignore non-JSON messages
        }
      };

      socket.onerror = () => {
        if (disposed) return;
        setStatus('offline');
      };

      socket.onclose = () => {
        if (disposed) return;
        setStatus('connecting');
        const delayMs = Math.min(15000, 1000 * 2 ** Math.min(attempt, 4));
        attempt += 1;
        reconnectTimer = window.setTimeout(connect, delayMs);
      };
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectTimer) {
        window.clearTimeout(reconnectTimer);
      }
      if (socket && (socket.readyState === window.WebSocket.OPEN || socket.readyState === window.WebSocket.CONNECTING)) {
        socket.close();
      }
    };
  }, [enabled]);

  return { status };
}

export default useAdminUsersSocket;
