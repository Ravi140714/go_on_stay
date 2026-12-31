import { useEffect, useRef } from 'react';
import { STORAGE_KEYS } from '../config/constants';

/**
 * Derive ws:// or wss:// base origin from VITE_API_BASE_URL (or current window origin).
 */
export function getWsBaseUrl() {
  const apiBase = import.meta.env.VITE_API_BASE_URL || '';
  if (apiBase) {
    try {
      const url = new URL(apiBase, window.location.origin);
      const wsProtocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
      return `${wsProtocol}//${url.host}`;
    } catch {
      // Fallback below
    }
  }
  const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${wsProtocol}//${window.location.host}`;
}

/**
 * Reusable authenticated WebSocket hook with:
 * - JWT access token query param (?token=...)
 * - 30s "ping" heartbeat
 * - Exponential backoff reconnect on disconnect
 */
export function useRealtimeSocket({
  path,
  enabled = true,
  onEvent,
  onStatusChange,
}) {
  const onEventRef = useRef(onEvent);
  const onStatusRef = useRef(onStatusChange);

  useEffect(() => {
    onEventRef.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    onStatusRef.current = onStatusChange;
  }, [onStatusChange]);

  useEffect(() => {
    if (!enabled || !path) return undefined;

    let ws = null;
    let pingTimer = null;
    let reconnectTimer = null;
    let attempt = 0;
    let disposed = false;

    const clearTimers = () => {
      if (pingTimer) {
        clearInterval(pingTimer);
        pingTimer = null;
      }
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
    };

    const connect = () => {
      if (disposed) return;
      const token = localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
      if (!token) {
        onStatusRef.current?.('disconnected');
        return;
      }

      const wsUrl = `${getWsBaseUrl()}${path}?token=${encodeURIComponent(token)}`;
      try {
        ws = new WebSocket(wsUrl);
      } catch {
        scheduleReconnect();
        return;
      }

      ws.onopen = () => {
        attempt = 0;
        onStatusRef.current?.('connected');
        pingTimer = setInterval(() => {
          if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send('ping');
          }
        }, 30000);
      };

      ws.onmessage = (evt) => {
        if (!evt.data || evt.data === 'pong') return;
        try {
          const payload = JSON.parse(evt.data);
          onEventRef.current?.(payload);
        } catch {
          // Ignore non-JSON frames
        }
      };

      ws.onerror = () => {
        // Close handler triggers reconnect
      };

      ws.onclose = () => {
        clearTimers();
        onStatusRef.current?.('disconnected');
        if (!disposed) {
          scheduleReconnect();
        }
      };
    };

    const scheduleReconnect = () => {
      const token = localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
      if (!token || disposed) return;
      const delay = Math.min(30000, 1000 * Math.pow(2, attempt));
      attempt += 1;
      reconnectTimer = setTimeout(connect, delay);
    };

    connect();

    return () => {
      disposed = true;
      clearTimers();
      if (ws) {
        try {
          ws.close();
        } catch {
          // ignore
        }
        ws = null;
      }
    };
  }, [path, enabled]);
}

export default useRealtimeSocket;
