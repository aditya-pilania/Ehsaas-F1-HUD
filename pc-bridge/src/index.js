import dgram from 'node:dgram';
import os from 'node:os';
import { WebSocketServer } from 'ws';
import { parseF12020Packet } from './f12020Parser.js';
import { createVirtualController } from './virtualController.js';

const WS_PORT = Number(process.env.WS_PORT || 8080);
const UDP_PORT = Number(process.env.UDP_PORT || 20777);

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
  rpm: 4100,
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
  position: 1,
  lap: 1,
  totalLaps: 52,
  track: 'SILVERSTONE',
  weather: 'DRY',
  safetyCar: 'NONE',
  fiaFlag: 'NONE',
  pitLimiter: false,
  pitLimit: 60,
  inPit: false,
  bbal: 56,
  mix: 'STD',
  delta: '+0.000',
  lastLap: '--:--.---'
};

async function main() {
  const vpad = await createVirtualController();

  // 1. WebSocket Server for Mobile App
  const wss = new WebSocketServer({ host: '0.0.0.0', port: WS_PORT });
  const clients = new Set();

  wss.on('connection', (ws, req) => {
    clients.add(ws);
    console.log(`[WS] Phone connected from ${req.socket.remoteAddress}`);

    // Send initial telemetry snapshot
    ws.send(JSON.stringify({ type: 'telemetry', data: telemetryState }));

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong', id: msg.id, t0: msg.t0 }));
        } else if (msg.type === 'input') {
          vpad.setAxes({
            steering: Number(msg.steering) || 0,
            throttle: Number(msg.throttle) || 0,
            brake: Number(msg.brake) || 0
          });
        } else if (msg.type === 'event') {
          vpad.triggerEvent(msg.action, msg.value);
        }
      } catch {
        // Ignore malformed frames
      }
    });

    ws.on('close', () => {
      clients.delete(ws);
      vpad.setAxes({ steering: 0, throttle: 0, brake: 0 });
      console.log('[WS] Phone disconnected');
    });
  });

  // 2. F1 2020 UDP Telemetry Listener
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
    console.log(`[UDP] F1 2020 Telemetry listening on ${addr.address}:${addr.port}`);
  });

  udp.bind(UDP_PORT, '0.0.0.0');

  const lanIp = getLocalLanIp();
  console.log('====================================================');
  console.log('  EHSAAS F1 2020 PC COMPANION BRIDGE');
  console.log(`  WebSocket Server : ws://${lanIp}:${WS_PORT}`);
  console.log(`  F1 2020 UDP Port : ${UDP_PORT}`);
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
