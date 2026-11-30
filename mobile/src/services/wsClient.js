import { getSettings } from './storage.js';

class WsClient {
  constructor() {
    this.ws = null;
    this.status = 'disconnected';
    this.shouldReconnect = false;
    this.reconnectTimer = null;
    this.telemetryListeners = new Set();
    this.statusListeners = new Set();
    this.pingResolvers = new Map();
    this.pingSeq = 0;
  }

  getUrl() {
    const { pcIp, wsPort } = getSettings();
    return `ws://${pcIp.trim() || '127.0.0.1'}:${Number(wsPort) || 8080}`;
  }

  connect({ autoReconnect = true } = {}) {
    this.shouldReconnect = autoReconnect;
    this.clearReconnect();

    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      if (this.ws.url === this.getUrl()) return;
      this.ws.close();
    }

    const url = this.getUrl();
    this.setStatus('connecting');

    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        if (this.ws !== ws) return;
        const { pin } = getSettings();
        this.send({ type: 'auth', pin: String(pin || '').trim() });
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'auth_ok') {
            this.setStatus('connected');
            const { udpPort, telemetryRate } = getSettings();
            this.send({ type: 'hello', udpPort: Number(udpPort) || 20777, rate: Number(telemetryRate) || 60 });
          } else if (msg.type === 'auth_error') {
            this.shouldReconnect = false;
            this.setStatus('auth_error');
          } else if (msg.type === 'pong' && msg.id != null) {
            const resolver = this.pingResolvers.get(msg.id);
            if (resolver) {
              this.pingResolvers.delete(msg.id);
              resolver({
                rtt: Math.max(1, Math.round(performance.now() - msg.t0)),
                authOk: msg.authOk !== false
              });
            }
          } else if (msg.type === 'telemetry' && msg.data) {
            this.telemetryListeners.forEach((fn) => fn(msg.data));
          }
        } catch {
          // Ignore malformed JSON frames
        }
      };

      ws.onerror = () => {
        if (this.ws !== ws) return;
        this.setStatus('disconnected');
      };

      ws.onclose = () => {
        if (this.ws !== ws) return;
        this.setStatus('disconnected');
        if (this.shouldReconnect) {
          this.reconnectTimer = setTimeout(() => this.connect({ autoReconnect: true }), 1500);
        }
      };
    } catch {
      this.setStatus('disconnected');
    }
  }

  disconnect() {
    this.shouldReconnect = false;
    this.clearReconnect();
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.setStatus('disconnected');
  }

  clearReconnect() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  setStatus(next) {
    this.status = next;
    this.statusListeners.forEach((fn) => fn(next));
  }

  send(payload) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }

  sendAxisState({ steering, throttle, brake }) {
    return this.send({
      type: 'input',
      steering: Number(steering.toFixed(4)),
      throttle: Math.max(0, Math.min(100, Math.round(throttle))),
      brake: Math.max(0, Math.min(100, Math.round(brake))),
      ts: Date.now()
    });
  }

  sendEvent(action, value = true) {
    return this.send({
      type: 'event',
      action,
      value,
      ts: Date.now()
    });
  }

  testLink(timeoutMs = 2000) {
    return new Promise((resolve, reject) => {
      const url = this.getUrl();
      let tempWs = null;
      const done = (err, rtt) => {
        clearTimeout(timer);
        if (tempWs && tempWs !== this.ws) {
          try { tempWs.close(); } catch {}
        }
        if (err) reject(err);
        else resolve(rtt);
      };

      const timer = setTimeout(() => done(new Error('TIMEOUT')), timeoutMs);

      if (this.ws && this.ws.readyState === WebSocket.OPEN && this.ws.url === url) {
        const id = ++this.pingSeq;
        const t0 = performance.now();
        this.pingResolvers.set(id, (res) => done(null, res));
        this.send({ type: 'ping', id, t0, pin: String(getSettings().pin || '').trim() });
        return;
      }

      try {
        tempWs = new WebSocket(url);
        tempWs.onopen = () => {
          const id = ++this.pingSeq;
          const t0 = performance.now();
          tempWs.onmessage = (ev) => {
            try {
              const msg = JSON.parse(ev.data);
              if (msg.type === 'pong' && msg.id === id) {
                done(null, {
                  rtt: Math.max(1, Math.round(performance.now() - t0)),
                  authOk: msg.authOk !== false
                });
              }
            } catch {}
          };
          tempWs.send(JSON.stringify({ type: 'ping', id, t0, pin: String(getSettings().pin || '').trim() }));
        };
        tempWs.onerror = () => done(new Error('UNREACHABLE'));
      } catch (err) {
        done(err);
      }
    });
  }

  onTelemetry(fn) {
    this.telemetryListeners.add(fn);
    return () => this.telemetryListeners.delete(fn);
  }

  onStatus(fn) {
    this.statusListeners.add(fn);
    fn(this.status);
    return () => this.statusListeners.delete(fn);
  }
}

export const wsClient = new WsClient();
