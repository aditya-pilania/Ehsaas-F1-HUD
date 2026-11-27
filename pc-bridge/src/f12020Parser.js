const FUEL_MIX_LABELS = ['LEAN', 'STD', 'RICH', 'MAX'];

export function formatLapTime(seconds) {
  if (!seconds || seconds <= 0 || !Number.isFinite(seconds)) return '--:--.---';
  const mins = Math.floor(seconds / 60);
  const secs = (seconds % 60).toFixed(3).padStart(6, '0');
  return `${mins}:${secs}`;
}

export function parseF12020Packet(buf, state) {
  if (!Buffer.isBuffer(buf) || buf.length < 24) return false;

  const packetFormat = buf.readUInt16LE(0);
  if (packetFormat !== 2020) return false;

  const packetId = buf.readUInt8(5);
  const playerCarIndex = buf.readUInt8(22);
  if (playerCarIndex >= 22) return false;

  // Packet ID 2: Lap Data (53 bytes per car)
  if (packetId === 2) {
    const offset = 24 + playerCarIndex * 53;
    if (buf.length < offset + 43) return false;
    const lastLapSec = buf.readFloatLE(offset + 0);
    const position = buf.readUInt8(offset + 40);
    const lap = buf.readUInt8(offset + 41);

    if (lastLapSec > 0) state.lastLap = formatLapTime(lastLapSec);
    if (position > 0) state.position = position;
    if (lap > 0) state.lap = lap;
    return true;
  }

  // Packet ID 6: Car Telemetry (58 bytes per car)
  if (packetId === 6) {
    const offset = 24 + playerCarIndex * 58;
    if (buf.length < offset + 32) return false;

    state.speed = buf.readUInt16LE(offset + 0);
    state.throttle = Math.round(buf.readFloatLE(offset + 2) * 100);
    state.brake = Math.round(buf.readFloatLE(offset + 10) * 100);
    state.gear = buf.readInt8(offset + 15);
    state.rpm = buf.readUInt16LE(offset + 16);
    state.drs = buf.readUInt8(offset + 18) === 1;

    // F1 2020 wheel order: 0=RL, 1=RR, 2=FL, 3=FR -> UI expects [FL, FR, RL, RR]
    const rl = buf.readUInt8(offset + 28);
    const rr = buf.readUInt8(offset + 29);
    const fl = buf.readUInt8(offset + 30);
    const fr = buf.readUInt8(offset + 31);
    state.tyreTemps = [fl, fr, rl, rr];
    return true;
  }

  // Packet ID 7: Car Status (60 bytes per car)
  if (packetId === 7) {
    const offset = 24 + playerCarIndex * 60;
    if (buf.length < offset + 50) return false;

    const fuelMixIdx = buf.readUInt8(offset + 2);
    const fuelRemainingLaps = buf.readFloatLE(offset + 13);
    const ersStoreEnergy = buf.readFloatLE(offset + 45);

    state.mix = FUEL_MIX_LABELS[fuelMixIdx] || 'STD';
    state.fuel = Number(fuelRemainingLaps.toFixed(2));
    state.ers = Math.max(0, Math.min(100, Math.round((ersStoreEnergy / 4000000) * 100)));
    return true;
  }

  return false;
}
