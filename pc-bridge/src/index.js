import dgram from 'node:dgram';
import os from 'node:os';
import { WebSocketServer } from 'ws';
import { parseF12020Packet } from './f12020Parser.js';
import { createVirtualController } from './virtualController.js';

const WS_PORT = Number(process.env.WS_PORT || 8080);
const UDP_PORT = Number(process.env.UDP_PORT || 20777);
const PAIRING_PIN = process.env.BRIDGE_PIN || String(Math.floor(1000 + Math.random() * 9000));
const ALLOWED_EVENTS = new Set([
  'gear_up',
  'gear_down',
  'drs',
  'pit',
  'ovt',
  'k1',
  'ot',
  'mfd',
  'ack',
  'neutral',
  'radio',
  'bbal',
  'diff',
  'rotary',
  'dpad_up',
  'dpad_down',
  'dpad_left',
  'dpad_right'
]);

function getLocalLanIp() {
  const ifaces = os.networkInterfaces();
  for (const name of Object.keys(ifaces)) {
    for (const iface of ifaces[name] || []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return '127.0.0.1';
}

const telemetryState = {
  speed: 0,
  gear: 0,
  rpm: 0,
  throttle: 0,
  brake: 0,
  drs: false,
  drsAllowed: false,
  ers: 100,
  ersMode: 'MED',
  ersHarvest: 0,
  fuel: 0,
  tyreTemps: [90, 90, 90, 90],
  tyreCompound: 'SOFT',
  tyreAge: 0,
  position: 0,
  lap: 0,
  totalLaps: 0,
  sessionType: '',
  track: '',
  weather: 'DRY',
  safetyCar: 'NONE',
  fiaFlag: 'NONE',
  pitLimiter: false,
  pitLimit: 60,
  inPit: false,
  bbal: 56,
  mix: 'STD',
  kerb: false,
  delta: '+0.000',
  lastLap: '--:--.---'
};

async function main() {
  const vpad = await createVirtualController();

  // 1. WebSocket Server for Mobile App (capped frame size + 4-digit PIN auth)
  const wss = new WebSocketServer({ host: '0.0.0.0', port: WS_PORT, maxPayload: 1024 });
  const clients = new Set();

  wss.on('connection', (ws, req) => {
    let authed = false;
    console.log(`[WS] Phone connected from ${req.socket.remoteAddress} (awaiting PIN)`);

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'ping') {
          const authOk = String(msg.pin || '') === PAIRING_PIN;
          ws.send(JSON.stringify({ type: 'pong', id: msg.id, t0: msg.t0, authOk }));
          return;
        }
        if (msg.type === 'auth') {
          if (String(msg.pin || '') === PAIRING_PIN) {
            authed = true;
            clients.add(ws);
            ws.send(JSON.stringify({ type: 'auth_ok' }));
            ws.send(JSON.stringify({ type: 'telemetry', data: telemetryState }));
            console.log(`[WS] Phone authenticated (${req.socket.remoteAddress})`);
          } else {
            ws.send(JSON.stringify({ type: 'auth_error', reason: 'INVALID_PIN' }));
          }
          return;
        }

        if (!authed) return;

        if (msg.type === 'input') {
          const steering = Math.max(-1, Math.min(1, Number(msg.steering) || 0));
          const throttle = Math.max(0, Math.min(100, Number(msg.throttle) || 0));
          const brake = Math.max(0, Math.min(100, Number(msg.brake) || 0));
          vpad.setAxes({ steering, throttle, brake });
        } else if (msg.type === 'event' && ALLOWED_EVENTS.has(msg.action)) {
          vpad.triggerEvent(msg.action, msg.value);
        }
      } catch {
        // Ignore malformed frames
      }
    });

    ws.on('close', () => {
      clients.delete(ws);
      if (authed) {
        vpad.setAxes({ steering: 0, throttle: 0, brake: 0 });
      }
      console.log('[WS] Phone disconnected');
    });
  });

  // 2. F1 2020 / 2022 UDP Telemetry Listener
  const udp = dgram.createSocket('udp4');
  let lastBroadcastMs = 0;

  udp.on('message', (buf) => {
    const updated = parseF12020Packet(buf, telemetryState);
    if (!updated) return;

    const now = Date.now();
    if (now - lastBroadcastMs < 16) return; // cap at ~60Hz
    lastBroadcastMs = now;

    if (clients.size === 0) return;
    const payload = JSON.stringify({ type: 'telemetry', data: telemetryState });
    for (const client of clients) {
      if (client.readyState === 1) {
        client.send(payload);
      }
    }
  });

  udp.on('listening', () => {
    const addr = udp.address();
    console.log(`[UDP] F1 2020 / 2022 Telemetry listening on ${addr.address}:${addr.port}`);
  });

  udp.bind(UDP_PORT, '0.0.0.0');

  const lanIp = getLocalLanIp();
  console.log('====================================================');
  console.log('  EHSAAS F1 2020 / 2022 PC COMPANION BRIDGE');
  console.log(`  WebSocket Server : ws://${lanIp}:${WS_PORT}`);
  console.log(`  Pairing PIN      : ${PAIRING_PIN}`);
  console.log(`  F1 UDP Port      : ${UDP_PORT}`);
  console.log(`  Virtual Gamepad  : ${vpad.active ? 'ACTIVE (ViGEmBus X360)' : 'STANDBY (Telemetry Only)'}`);
  console.log('====================================================');

  process.on('SIGINT', () => {
    vpad.disconnect();
    udp.close();
    wss.close();
    process.exit(0);
  });
}

main().catch((err) => {
  console.error('[Bridge] Fatal error:', err);
  process.exit(1);
});
