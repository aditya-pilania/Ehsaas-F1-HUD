import test from 'node:test';
import assert from 'node:assert/strict';
import dgram from 'node:dgram';
import { WebSocketServer, WebSocket } from 'ws';
import { parseF12020Packet } from '../src/f12020Parser.js';

function makePacket6({ speed, throttle, brake, gear, rpm, drs }) {
  const header = Buffer.alloc(24);
  header.writeUInt16LE(2020, 0);
  header.writeUInt8(6, 5);
  header.writeUInt8(0, 22);

  const body = Buffer.alloc(22 * 58);
  body.writeUInt16LE(speed, 0);
  body.writeFloatLE(throttle, 2);
  body.writeFloatLE(brake, 10);
  body.writeInt8(gear, 15);
  body.writeUInt16LE(rpm, 16);
  body.writeUInt8(drs ? 1 : 0, 18);
  body.writeUInt8(92, 28);
  body.writeUInt8(93, 29);
  body.writeUInt8(96, 30);
  body.writeUInt8(97, 31);
  return Buffer.concat([header, body]);
}

test('streams simultaneous throttle + gear_up events and broadcasts F1 2020 UDP telemetry', async () => {
  const receivedAxes = [];
  const receivedEvents = [];
  const telemetryState = { speed: 0, gear: 0, rpm: 4100, throttle: 0, brake: 0, drs: false, ers: 100, fuel: 0, tyreTemps: [90, 90, 90, 90] };

  let wss;
  let udp;
  let phone;
  let sender;

  try {
    wss = new WebSocketServer({ host: '127.0.0.1', port: 0 });
    await new Promise((resolve, reject) => {
      wss.once('listening', resolve);
      wss.once('error', reject);
    });
    const wsPort = wss.address().port;

    const clients = new Set();
    wss.on('connection', (ws) => {
      clients.add(ws);
      ws.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'input') receivedAxes.push(msg);
        if (msg.type === 'event') receivedEvents.push(msg);
      });
    });

    udp = dgram.createSocket('udp4');
    await new Promise((resolve) => udp.bind(0, '127.0.0.1', resolve));
    const udpPort = udp.address().port;

    udp.on('message', (buf) => {
      if (parseF12020Packet(buf, telemetryState)) {
        const payload = JSON.stringify({ type: 'telemetry', data: telemetryState });
        for (const c of clients) c.send(payload);
      }
    });

    phone = new WebSocket(`ws://127.0.0.1:${wsPort}`);
    await new Promise((resolve, reject) => {
      phone.once('open', resolve);
      phone.once('error', reject);
    });

    const telemetryPromise = new Promise((resolve) => {
      phone.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'telemetry') resolve(msg.data);
      });
    });

    // Simulate holding 100% GAS while tapping UP ▶ (gear_up) and DRS
    phone.send(JSON.stringify({ type: 'input', steering: -0.25, throttle: 100, brake: 0 }));
    phone.send(JSON.stringify({ type: 'event', action: 'gear_up', value: true }));
    phone.send(JSON.stringify({ type: 'event', action: 'drs', value: true }));

    // Simulate F1 2020 sending UDP Packet 6 after upshift
    sender = dgram.createSocket('udp4');
    const pkt = makePacket6({ speed: 302, throttle: 1.0, brake: 0.0, gear: 8, rpm: 11900, drs: true });
    await new Promise((resolve) => sender.send(pkt, udpPort, '127.0.0.1', resolve));

    const telemetry = await telemetryPromise;
    await new Promise((r) => setTimeout(r, 30));

    assert.equal(receivedAxes.length, 1);
    assert.equal(receivedAxes[0].throttle, 100);
    assert.equal(receivedAxes[0].steering, -0.25);

    assert.deepEqual(
      receivedEvents.map((e) => e.action),
      ['gear_up', 'drs']
    );

    assert.equal(telemetry.speed, 302);
    assert.equal(telemetry.gear, 8);
    assert.equal(telemetry.rpm, 11900);
    assert.equal(telemetry.drs, true);
  } finally {
    try { phone?.close(); } catch {}
    try { sender?.close(); } catch {}
    try { udp?.close(); } catch {}
    try { wss?.close(); } catch {}
  }
});
