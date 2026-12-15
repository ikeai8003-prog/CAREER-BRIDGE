export interface StompFrameEvent {
  type?: string;
  communityId?: string;
  requestId?: string;
  payload?: any;
  timestamp?: string;
}

/**
 * Lightweight native-WebSocket STOMP 1.2 subscriber with automatic exponential-backoff reconnection.
 * Works directly through Vite /ws proxy without external browser shims.
 */
export function connectStompTopic(
  topicDestination: string,
  token: string,
  onEvent: (event: StompFrameEvent) => void,
  onConnectionChange?: (connected: boolean) => void
): () => void {
  if (typeof WebSocket === 'undefined' || !token) {
    return () => {};
  }

  let closedByCaller = false;
  let ws: WebSocket | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let retryDelayMs = 1500;
  let buffer = '';

  const buildWsUrl = () => {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws`;
  };

  const sendFrame = (command: string, headers: Record<string, string>, body = '') => {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    let frame = `${command}\n`;
    for (const [k, v] of Object.entries(headers)) {
      frame += `${k}:${v}\n`;
    }
    frame += `\n${body}\0`;
    ws.send(frame);
  };

  const processBuffer = () => {
    while (true) {
      const nulIdx = buffer.indexOf('\0');
      if (nulIdx < 0) break;
      const rawFrame = buffer.slice(0, nulIdx);
      buffer = buffer.slice(nulIdx + 1);
      const trimmed = rawFrame.replace(/^\r?\n+/, '');
      if (!trimmed) continue;

      const headerEnd = trimmed.indexOf('\n\n');
      const headerBlock = headerEnd >= 0 ? trimmed.slice(0, headerEnd) : trimmed;
      const bodyBlock = headerEnd >= 0 ? trimmed.slice(headerEnd + 2) : '';
      const lines = headerBlock.split(/\r?\n/);
      const command = lines[0]?.trim();

      if (command === 'CONNECTED') {
        retryDelayMs = 1500;
        onConnectionChange?.(true);
        sendFrame('SUBSCRIBE', {
          id: `sub-${Date.now()}`,
          destination: topicDestination,
          ack: 'auto',
        });
      } else if (command === 'MESSAGE' && bodyBlock) {
        try {
          const parsed = JSON.parse(bodyBlock);
          onEvent(parsed);
        } catch {
          // ignore malformed frame body
        }
      }
    }
  };

  const connect = () => {
    if (closedByCaller) return;
    try {
      ws = new WebSocket(buildWsUrl());
    } catch {
      scheduleReconnect();
      return;
    }

    ws.onopen = () => {
      sendFrame('CONNECT', {
        'accept-version': '1.2',
        host: window.location.host || 'localhost',
        Authorization: `Bearer ${token}`,
      });
    };

    ws.onmessage = (evt) => {
      if (typeof evt.data === 'string') {
        buffer += evt.data;
        processBuffer();
      }
    };

    ws.onclose = () => {
      onConnectionChange?.(false);
      if (!closedByCaller) scheduleReconnect();
    };

    ws.onerror = () => {
      onConnectionChange?.(false);
    };
  };

  const scheduleReconnect = () => {
    if (closedByCaller || retryTimer) return;
    retryTimer = setTimeout(() => {
      retryTimer = null;
      retryDelayMs = Math.min(retryDelayMs * 2, 15000);
      connect();
    }, retryDelayMs);
  };

  connect();

  return () => {
    closedByCaller = true;
    if (retryTimer) clearTimeout(retryTimer);
    try {
      if (ws && ws.readyState === WebSocket.OPEN) {
        sendFrame('DISCONNECT', {});
      }
      ws?.close();
    } catch {
      // ignore close errors
    }
  };
}
