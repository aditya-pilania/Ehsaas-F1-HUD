import { Motion } from '@capacitor/motion';
import { getSettings, saveSettings } from './storage.js';

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function wrapAngleDeg(deg) {
  let d = deg;
  while (d > 180) d -= 360;
  while (d < -180) d += 360;
  return d;
}

/**
 * Computes normalized steering [-1.0, 1.0] from raw tilt angle (degrees)
 * using calibrated zeroOffset, lockAngle (180/270/360), deadzone (0..15%), and sensitivity (0.5..2.0).
 */
export function computeNormalizedSteering(rawDeg, settings = getSettings()) {
  const delta = wrapAngleDeg(rawDeg - (settings.zeroOffset || 0));
  const halfLock = (settings.lockAngle || 270) / 2;
  let norm = delta / halfLock;

  const dz = clamp((settings.deadzone ?? 3) / 100, 0, 0.45);
  const absNorm = Math.abs(norm);
  if (absNorm <= dz) {
    norm = 0;
  } else {
    norm = Math.sign(norm) * ((absNorm - dz) / (1 - dz));
  }

  return clamp(norm * (settings.sensitivity || 1.2), -1.0, 1.0);
}

class MotionSteerService {
  constructor() {
    this.listenerHandle = null;
    this.webFallbackActive = false;
    this.intervalId = null;
    this.latestRawDeg = 0;
    this.latestNormalized = 0;
    this.sampleCallbacks = new Set();
    this.boundWebHandler = (ev) => this.handleOrientation(ev);
  }

  extractLandscapeTilt(event) {
    // In landscape orientation on mobile, beta represents tilt left/right along the phone's long axis.
    // Invert sign when rotated to landscape-right (270 / -90 deg).
    const beta = typeof event.beta === 'number' ? event.beta : 0;
    const angle =
      (window.screen && window.screen.orientation && window.screen.orientation.angle) ||
      window.orientation ||
      90;
    const sign = angle === 270 || angle === -90 ? -1 : 1;
    return beta * sign;
  }

  handleOrientation(event) {
    this.latestRawDeg = this.extractLandscapeTilt(event);
  }

  async requestPermissionIfNeeded() {
    if (
      typeof DeviceOrientationEvent !== 'undefined' &&
      typeof DeviceOrientationEvent.requestPermission === 'function'
    ) {
      try {
        const res = await DeviceOrientationEvent.requestPermission();
        return res === 'granted';
      } catch {
        return false;
      }
    }
    return true;
  }

  async start(onSample) {
    if (onSample) this.sampleCallbacks.add(onSample);
    await this.requestPermissionIfNeeded();

    if (!this.listenerHandle && !this.webFallbackActive) {
      try {
        this.listenerHandle = await Motion.addListener('orientation', (event) => {
          this.handleOrientation(event);
        });
      } catch {
        this.webFallbackActive = true;
        window.addEventListener('deviceorientation', this.boundWebHandler, true);
      }
    }

    if (!this.intervalId) {
      // 60Hz sampling loop
      this.intervalId = setInterval(() => {
        const settings = getSettings();
        this.latestNormalized = computeNormalizedSteering(this.latestRawDeg, settings);
        this.sampleCallbacks.forEach((fn) =>
          fn({
            rawDeg: this.latestRawDeg,
            normalized: this.latestNormalized
          })
        );
      }, 1000 / 60);
    }
  }

  async stop(onSample) {
    if (onSample) this.sampleCallbacks.delete(onSample);
    if (this.sampleCallbacks.size > 0) return;

    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }

    if (this.listenerHandle) {
      try {
        await this.listenerHandle.remove();
      } catch {}
      this.listenerHandle = null;
    }

    if (this.webFallbackActive) {
      window.removeEventListener('deviceorientation', this.boundWebHandler, true);
      this.webFallbackActive = false;
    }
  }

  async calibrateZero() {
    await this.requestPermissionIfNeeded();
    // Ensure we have a live reading if not already listening
    if (!this.listenerHandle && !this.webFallbackActive) {
      try {
        const temp = await Motion.addListener('orientation', (ev) => {
          this.handleOrientation(ev);
        });
        await new Promise((r) => setTimeout(r, 120));
        await temp.remove();
      } catch {
        // Fallback if no motion sensor in browser
      }
    }
    const offset = Number(this.latestRawDeg.toFixed(1));
    saveSettings({ zeroOffset: offset });
    return offset;
  }
}

export const motionSteer = new MotionSteerService();
