import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { getSettings } from './storage.js';

export async function triggerHaptic(style = 'light') {
  if (!getSettings().haptics) return;
  try {
    const map = {
      light: ImpactStyle.Light,
      medium: ImpactStyle.Medium,
      heavy: ImpactStyle.Heavy
    };
    await Haptics.impact({ style: map[style] || ImpactStyle.Light });
  } catch {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(style === 'heavy' ? 25 : style === 'medium' ? 15 : 8);
    }
  }
}

export async function triggerSelectionHaptic() {
  if (!getSettings().haptics) return;
  try {
    await Haptics.selectionChanged();
  } catch {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(6);
    }
  }
}

export async function triggerDurationHaptic(duration = 25) {
  if (!getSettings().haptics) return;
  try {
    await Haptics.vibrate({ duration });
  } catch {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(duration);
    }
  }
}

export function createTelemetryHaptics() {
  let prevGear = null;
  let lastShiftAt = 0;
  let lastRpmAt = 0;
  let lastKerbAt = 0;
  let lastBrakeAt = 0;

  return function processTelemetryHaptics({ gear, rpm, speed, brake, kerb }) {
    if (!getSettings().haptics) return;
    const now = performance.now();

    // 1. Gear shift kick
    if (prevGear !== null && typeof gear === 'number' && gear !== prevGear && speed > 5) {
      if (now - lastShiftAt >= 60) {
        lastShiftAt = now;
        triggerHaptic('heavy');
      }
    }
    if (typeof gear === 'number') prevGear = gear;

    // 2. Kerb / rumble strip buzz
    if (kerb && speed > 25 && now - lastKerbAt >= 75) {
      lastKerbAt = now;
      triggerDurationHaptic(28);
      return;
    }

    // 3. Threshold braking / lockup pulse
    if (brake >= 85 && speed > 80 && now - lastBrakeAt >= 90) {
      lastBrakeAt = now;
      triggerDurationHaptic(16);
      return;
    }

    // 4. Redline shift-light pulse
    if (rpm >= 11500 && speed > 20 && now - lastRpmAt >= 160) {
      lastRpmAt = now;
      triggerDurationHaptic(18);
    }
  };
}
