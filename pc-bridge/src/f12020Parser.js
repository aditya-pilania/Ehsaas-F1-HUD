const FUEL_MIX_LABELS = ['LEAN', 'STD', 'RICH', 'MAX'];
const ERS_MODE_LABELS = ['NONE', 'MED', 'HOTLAP', 'OVT'];
const WEATHER_LABELS = ['DRY', 'CLOUDY', 'OVERCAST', 'L.RAIN', 'H.RAIN', 'STORM'];
const FIA_FLAG_LABELS = ['NONE', 'GREEN', 'BLUE', 'YELLOW', 'RED'];
const SESSION_TYPE_LABELS = {
  1: 'PRACTICE',
  2: 'PRACTICE',
  3: 'PRACTICE',
  4: 'PRACTICE',
  5: 'QUALIFYING',
  6: 'QUALIFYING',
  7: 'QUALIFYING',
  8: 'QUALIFYING',
  9: 'QUALIFYING',
  10: 'RACE',
  11: 'RACE',
  12: 'PRACTICE'
};

const TRACK_NAMES = {
  0: 'MELBOURNE',
  1: 'PAUL RICARD',
  2: 'SHANGHAI',
  3: 'SAKHIR',
  4: 'CATALUNYA',
  5: 'MONACO',
  6: 'MONTREAL',
  7: 'SILVERSTONE',
  8: 'HOCKENHEIM',
  9: 'HUNGARORING',
  10: 'SPA',
  11: 'MONZA',
  12: 'SINGAPORE',
  13: 'SUZUKA',
  14: 'ABU DHABI',
  15: 'AUSTIN',
  16: 'INTERLAGOS',
  17: 'RED BULL RING',
  18: 'SOCHI',
  19: 'MEXICO',
  20: 'BAKU',
  21: 'SAKHIR SHORT',
  22: 'SILVERSTONE SHORT',
  23: 'AUSTIN SHORT',
  24: 'SUZUKA SHORT',
  25: 'HANOI',
  26: 'ZANDVOORT'
};

const TYRE_COMPOUND_LABELS = {
  7: 'INTER',
  8: 'WET',
  9: 'DRY',
  10: 'WET',
  11: 'SUPER',
  12: 'SOFT',
  13: 'MED',
  14: 'HARD',
  15: 'WET',
  16: 'SOFT C5',
  17: 'SOFT C4',
  18: 'MED C3',
  19: 'HARD C2',
  20: 'HARD C1'
};

export function formatLapTime(seconds) {
  if (!seconds || seconds <= 0 || !Number.isFinite(seconds)) return '--:--.---';
  const mins = Math.floor(seconds / 60);
  const secs = (seconds % 60).toFixed(3).padStart(6, '0');
  return `${mins}:${secs}`;
}

export function formatDelta(deltaSec) {
  if (!Number.isFinite(deltaSec)) return '+0.000';
  const sign = deltaSec >= 0 ? '+' : '-';
  return `${sign}${Math.abs(deltaSec).toFixed(3)}`;
}

export function parseF12020Packet(buf, state) {
  if (!Buffer.isBuffer(buf) || buf.length < 24) return false;

  const packetFormat = buf.readUInt16LE(0);
  if (packetFormat !== 2020) return false;

  const packetId = buf.readUInt8(5);
  const playerCarIndex = buf.readUInt8(22);
  if (playerCarIndex >= 22) return false;

  // Packet ID 1: Session Data (track, weather, totalLaps, pitSpeedLimit, safetyCar)
  if (packetId === 1) {
    if (buf.length < 38) return false;
    const weatherIdx = buf.readUInt8(24);
    const totalLaps = buf.readUInt8(27);
    const sessionTypeIdx = buf.readUInt8(30);
    const trackId = buf.readInt8(31);
    const pitSpeedLimit = buf.readUInt8(37);

    const newSession = SESSION_TYPE_LABELS[sessionTypeIdx] || '';
    const newTrack = trackId >= 0 && TRACK_NAMES[trackId] ? TRACK_NAMES[trackId] : '';
    if ((newTrack && newTrack !== state.track) || (newSession && newSession !== state.sessionType)) {
      state.lastLap = '--:--.---';
      state.delta = '+0.000';
      state.lap = 0;
      state.position = 0;
    }
    state.weather = WEATHER_LABELS[weatherIdx] || 'DRY';
    if (totalLaps > 0) state.totalLaps = totalLaps;
    state.sessionType = newSession;
    if (newTrack) state.track = newTrack;
    if (pitSpeedLimit > 0) state.pitLimit = pitSpeedLimit;

    if (buf.length >= 149) {
      const sc = buf.readUInt8(148);
      state.safetyCar = sc === 1 ? 'SC' : sc === 2 ? 'VSC' : 'NONE';
    }
    return true;
  }

  // Packet ID 2: Lap Data (53 bytes per car)
  if (packetId === 2) {
    const offset = 24 + playerCarIndex * 53;
    if (buf.length < offset + 43) return false;
    const lastLapSec = buf.readFloatLE(offset + 0);
    const bestLapSec = buf.readFloatLE(offset + 12);
    const position = buf.readUInt8(offset + 40);
    const lap = buf.readUInt8(offset + 41);
    const pitStatus = buf.readUInt8(offset + 42);

    if (lastLapSec > 0) {
      state.lastLap = formatLapTime(lastLapSec);
      state.delta = bestLapSec > 0 ? formatDelta(lastLapSec - bestLapSec) : '+0.000';
    } else {
      state.lastLap = '--:--.---';
      state.delta = '+0.000';
    }
    state.position = position > 0 ? position : 0;
    state.lap = lap > 0 ? lap : 0;
    state.inPit = pitStatus > 0;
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

    // m_surfaceType[4] at offset +54..+57 (1 = rumble strip / kerb)
    if (buf.length >= offset + 58) {
      state.kerb =
        buf.readUInt8(offset + 54) === 1 ||
        buf.readUInt8(offset + 55) === 1 ||
        buf.readUInt8(offset + 56) === 1 ||
        buf.readUInt8(offset + 57) === 1;
    }
    return true;
  }

  // Packet ID 7: Car Status (60 bytes per car)
  if (packetId === 7) {
    const offset = 24 + playerCarIndex * 60;
    if (buf.length < offset + 50) return false;

    const fuelMixIdx = buf.readUInt8(offset + 2);
    const frontBrakeBias = buf.readUInt8(offset + 3);
    const pitLimiter = buf.readUInt8(offset + 4) === 1;
    const fuelRemainingLaps = buf.readFloatLE(offset + 13);
    const drsAllowed = buf.readInt8(offset + 22) === 1;
    const actualTyre = buf.readUInt8(offset + 29);
    const tyreAgeLaps = buf.readUInt8(offset + 31);
    const fiaFlag = buf.readInt8(offset + 42);
    const ersStoreEnergy = buf.readFloatLE(offset + 43);
    const ersDeployIdx = buf.readUInt8(offset + 47);

    state.mix = FUEL_MIX_LABELS[fuelMixIdx] || 'STD';
    if (frontBrakeBias >= 40 && frontBrakeBias <= 80) state.bbal = frontBrakeBias;
    state.pitLimiter = pitLimiter;
    state.fuel = Number(fuelRemainingLaps.toFixed(2));
    state.drsAllowed = drsAllowed;
    if (TYRE_COMPOUND_LABELS[actualTyre]) state.tyreCompound = TYRE_COMPOUND_LABELS[actualTyre];
    state.tyreAge = tyreAgeLaps;
    state.fiaFlag = fiaFlag >= 0 && fiaFlag < FIA_FLAG_LABELS.length ? FIA_FLAG_LABELS[fiaFlag] : 'NONE';
    state.ers = Math.max(0, Math.min(100, Math.round((ersStoreEnergy / 4000000) * 100)));
    state.ersMode = ERS_MODE_LABELS[ersDeployIdx] || 'MED';

    if (buf.length >= offset + 56) {
      const harvestMguk = buf.readFloatLE(offset + 48);
      const harvestMguh = buf.readFloatLE(offset + 52);
      state.ersHarvest = Math.max(0, Math.min(100, Math.round(((harvestMguk + harvestMguh) / 4000000) * 100)));
    }
    return true;
  }

  return false;
}
