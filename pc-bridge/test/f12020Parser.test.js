import test from 'node:test';
import assert from 'node:assert/strict';
import { parseF12020Packet } from '../src/f12020Parser.js';

function makeHeader(packetId, playerCarIndex = 0, packetFormat = 2020) {
  const buf = Buffer.alloc(24);
  buf.writeUInt16LE(packetFormat, 0);
  buf.writeUInt8(packetId, 5);
  buf.writeUInt8(playerCarIndex, 22);
  return buf;
}

test('parses Session Data Packet ID 1', () => {
  const header = makeHeader(1, 0);
  const body = Buffer.alloc(125);
  body.writeUInt8(3, 0); // L.RAIN
  body.writeUInt8(26, 3); // 26 total laps
  body.writeUInt8(10, 6); // RACE (offset 30)
  body.writeInt8(10, 7); // SPA (offset 31)
  body.writeUInt8(80, 13); // 80 km/h pit limit (offset 37)
  body.writeUInt8(2, 124); // VSC (offset 148)

  const state = {};
  const ok = parseF12020Packet(Buffer.concat([header, body]), state);
  assert.equal(ok, true);
  assert.equal(state.weather, 'L.RAIN');
  assert.equal(state.totalLaps, 26);
  assert.equal(state.sessionType, 'RACE');
  assert.equal(state.track, 'SPA');
  assert.equal(state.pitLimit, 80);
  assert.equal(state.safetyCar, 'VSC');
});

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
  body.writeUInt8(58, off + 3); // 58% brake bias
  body.writeUInt8(1, off + 4); // pit limiter on
  body.writeFloatLE(1.45, off + 13); // fuelRemainingLaps
  body.writeInt8(1, off + 22); // drsAllowed
  body.writeUInt8(18, off + 29); // MED C3
  body.writeUInt8(5, off + 31); // 5 laps old
  body.writeInt8(3, off + 42); // YELLOW flag
  body.writeFloatLE(3000000, off + 43); // 75% ERS
  body.writeUInt8(2, off + 47); // HOTLAP
  body.writeFloatLE(800000, off + 48); // harvest MGUK
  body.writeFloatLE(400000, off + 52); // harvest MGUH

  const state = {};
  const ok = parseF12020Packet(Buffer.concat([header, body]), state);
  assert.equal(ok, true);
  assert.equal(state.mix, 'RICH');
  assert.equal(state.bbal, 58);
  assert.equal(state.pitLimiter, true);
  assert.equal(state.fuel, 1.45);
  assert.equal(state.drsAllowed, true);
  assert.equal(state.tyreCompound, 'MED C3');
  assert.equal(state.tyreAge, 5);
  assert.equal(state.fiaFlag, 'YELLOW');
  assert.equal(state.ers, 75);
  assert.equal(state.ersMode, 'HOTLAP');
  assert.equal(state.ersHarvest, 30);
});

test('parses Lap Data Packet ID 2', () => {
  const header = makeHeader(2, 0);
  const body = Buffer.alloc(22 * 53);
  body.writeFloatLE(87.412, 0); // 1:27.412
  body.writeFloatLE(87.0, 12); // best lap 1:27.000
  body.writeUInt8(2, 44); // P2
  body.writeUInt8(14, 45); // Lap 14
  body.writeUInt8(1, 46); // pitting

  const state = {};
  const ok = parseF12020Packet(Buffer.concat([header, body]), state);
  assert.equal(ok, true);
  assert.equal(state.position, 2);
  assert.equal(state.lap, 14);
  assert.equal(state.lastLap, '1:27.412');
  assert.equal(state.delta, '+0.412');
  assert.equal(state.inPit, true);
});

test('parses F1 2022 Session Data Packet ID 1 (Miami + Sprint R3)', () => {
  const header = makeHeader(1, 0, 2022);
  const body = Buffer.alloc(125);
  body.writeUInt8(1, 0); // CLOUDY
  body.writeUInt8(19, 3); // 19 total laps
  body.writeUInt8(12, 6); // R3 -> RACE in F1 22
  body.writeInt8(30, 7); // MIAMI
  body.writeUInt8(80, 13); // 80 km/h pit limit
  body.writeUInt8(1, 124); // SC

  const state = {};
  const ok = parseF12020Packet(Buffer.concat([header, body]), state);
  assert.equal(ok, true);
  assert.equal(state.weather, 'CLOUDY');
  assert.equal(state.totalLaps, 19);
  assert.equal(state.sessionType, 'RACE');
  assert.equal(state.track, 'MIAMI');
  assert.equal(state.pitLimit, 80);
  assert.equal(state.safetyCar, 'SC');
});

test('parses F1 2022 Lap Data Packet ID 2 (ms + best-lap delta)', () => {
  const state = {};
  const header = makeHeader(2, 1, 2022);

  // First timed lap: 1:29.500 (89500 ms) -> sets best lap, delta +0.000
  const body1 = Buffer.alloc(22 * 43 + 2);
  const off = 1 * 43;
  body1.writeUInt32LE(89500, off + 0);
  body1.writeUInt8(4, off + 24);
  body1.writeUInt8(2, off + 25);
  body1.writeUInt8(0, off + 26);

  assert.equal(parseF12020Packet(Buffer.concat([header, body1]), state), true);
  assert.equal(state.lastLap, '1:29.500');
  assert.equal(state.delta, '+0.000');
  assert.equal(state.position, 4);
  assert.equal(state.lap, 2);
  assert.equal(state.inPit, false);

  // Second lap: 1:30.125 (90125 ms) -> +0.625 slower than 1:29.500
  const body2 = Buffer.alloc(22 * 43 + 2);
  body2.writeUInt32LE(90125, off + 0);
  body2.writeUInt8(3, off + 24);
  body2.writeUInt8(3, off + 25);
  body2.writeUInt8(2, off + 26);

  assert.equal(parseF12020Packet(Buffer.concat([header, body2]), state), true);
  assert.equal(state.lastLap, '1:30.125');
  assert.equal(state.delta, '+0.625');
  assert.equal(state.position, 3);
  assert.equal(state.lap, 3);
  assert.equal(state.inPit, true);
});

test('parses F1 2022 Car Telemetry Packet ID 6 (60-byte stride)', () => {
  const header = makeHeader(6, 1, 2022);
  const body = Buffer.alloc(22 * 60 + 3);
  const off = 1 * 60;
  body.writeUInt16LE(315, off + 0);
  body.writeFloatLE(1.0, off + 2);
  body.writeFloatLE(0.0, off + 10);
  body.writeInt8(8, off + 15);
  body.writeUInt16LE(12100, off + 16);
  body.writeUInt8(1, off + 18);
  // F1 2022 tyresSurfaceTemperature at +30..+33: RL=91, RR=92, FL=99, FR=102
  body.writeUInt8(91, off + 30);
  body.writeUInt8(92, off + 31);
  body.writeUInt8(99, off + 32);
  body.writeUInt8(102, off + 33);
  // F1 2022 surfaceType at +56..+59: kerb on FL (+58)
  body.writeUInt8(1, off + 58);

  const state = {};
  const ok = parseF12020Packet(Buffer.concat([header, body]), state);
  assert.equal(ok, true);
  assert.equal(state.speed, 315);
  assert.equal(state.throttle, 100);
  assert.equal(state.brake, 0);
  assert.equal(state.gear, 8);
  assert.equal(state.rpm, 12100);
  assert.equal(state.drs, true);
  assert.deepEqual(state.tyreTemps, [99, 102, 91, 92]);
  assert.equal(state.kerb, true);
});

test('parses F1 2022 Car Status Packet ID 7 (47-byte stride)', () => {
  const header = makeHeader(7, 2, 2022);
  const body = Buffer.alloc(22 * 47);
  const off = 2 * 47;
  body.writeUInt8(1, off + 2); // STD
  body.writeUInt8(55, off + 3); // 55% brake bias
  body.writeUInt8(0, off + 4); // pit limiter off
  body.writeFloatLE(3.25, off + 13); // fuelRemainingLaps
  body.writeInt8(1, off + 22); // drsAllowed
  body.writeUInt8(16, off + 25); // SOFT C5
  body.writeUInt8(3, off + 27); // 3 laps old
  body.writeInt8(2, off + 28); // BLUE flag
  body.writeFloatLE(2000000, off + 29); // 50% ERS
  body.writeUInt8(3, off + 33); // OVT
  body.writeFloatLE(600000, off + 34); // harvest MGUK
  body.writeFloatLE(200000, off + 38); // harvest MGUH

  const state = {};
  const ok = parseF12020Packet(Buffer.concat([header, body]), state);
  assert.equal(ok, true);
  assert.equal(state.mix, 'STD');
  assert.equal(state.bbal, 55);
  assert.equal(state.pitLimiter, false);
  assert.equal(state.fuel, 3.25);
  assert.equal(state.drsAllowed, true);
  assert.equal(state.tyreCompound, 'SOFT C5');
  assert.equal(state.tyreAge, 3);
  assert.equal(state.fiaFlag, 'BLUE');
  assert.equal(state.ers, 50);
  assert.equal(state.ersMode, 'OVT');
  assert.equal(state.ersHarvest, 20);
});
