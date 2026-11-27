import test from 'node:test';
import assert from 'node:assert/strict';
import { parseF12020Packet } from '../src/f12020Parser.js';

function makeHeader(packetId, playerCarIndex = 0) {
  const buf = Buffer.alloc(24);
  buf.writeUInt16LE(2020, 0);
  buf.writeUInt8(packetId, 5);
  buf.writeUInt8(playerCarIndex, 22);
  return buf;
}

test('parses Car Telemetry Packet ID 6', () => {
  const header = makeHeader(6, 0);
  const body = Buffer.alloc(22 * 58);
  body.writeUInt16LE(298, 0); // speed
  body.writeFloatLE(0.95, 2); // throttle
  body.writeFloatLE(0.1, 10); // brake
  body.writeInt8(7, 15); // gear
  body.writeUInt16LE(11650, 16); // rpm
  body.writeUInt8(1, 18); // drs
  // tyre surface temps: RL=94, RR=95, FL=98, FR=101
  body.writeUInt8(94, 28);
  body.writeUInt8(95, 29);
  body.writeUInt8(98, 30);
  body.writeUInt8(101, 31);

  const state = {};
  const ok = parseF12020Packet(Buffer.concat([header, body]), state);
  assert.equal(ok, true);
  assert.equal(state.speed, 298);
  assert.equal(state.throttle, 95);
  assert.equal(state.brake, 10);
  assert.equal(state.gear, 7);
  assert.equal(state.rpm, 11650);
  assert.equal(state.drs, true);
  assert.deepEqual(state.tyreTemps, [98, 101, 94, 95]);
});

test('parses Car Status Packet ID 7', () => {
  const header = makeHeader(7, 1);
  const body = Buffer.alloc(22 * 60);
  const off = 1 * 60;
  body.writeUInt8(2, off + 2); // RICH
  body.writeFloatLE(1.45, off + 13); // fuelRemainingLaps
  body.writeFloatLE(3000000, off + 45); // 75% ERS

  const state = {};
  const ok = parseF12020Packet(Buffer.concat([header, body]), state);
  assert.equal(ok, true);
  assert.equal(state.mix, 'RICH');
  assert.equal(state.fuel, 1.45);
  assert.equal(state.ers, 75);
});

test('parses Lap Data Packet ID 2', () => {
  const header = makeHeader(2, 0);
  const body = Buffer.alloc(22 * 53);
  body.writeFloatLE(87.412, 0); // 1:27.412
  body.writeUInt8(2, 40); // P2
  body.writeUInt8(14, 41); // Lap 14

  const state = {};
  const ok = parseF12020Packet(Buffer.concat([header, body]), state);
  assert.equal(ok, true);
  assert.equal(state.position, 2);
  assert.equal(state.lap, 14);
  assert.equal(state.lastLap, '1:27.412');
});
