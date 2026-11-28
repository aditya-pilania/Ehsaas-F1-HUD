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

function getOrientationSign() {
  const angle =
    (window.screen && window.screen.orientation && window.screen.orientation.angle) ||
    window.orientation ||
    90;
  return angle === 270 || angle === -90 ? -1 : 1;
}

/**
 * Computes normalized steering [-1.0, 1.0] from raw tilt angle (degrees)
 * using calibrated zeroOffset, lockAngle (90/120/180/270), deadzone (0..15%), and sensitivity (0.5..2.5).
 */
export function computeNormalizedSteering(rawDeg, settings = getSettings()) {
  const delta = wrapAngleDeg(rawDeg - (settings.zeroOffset || 0));
  const halfLock = (settings.lockAngle || 120) / 2;
  let norm = delta / halfLock;

  const dz = clamp((settings.deadzone ?? 1) / 100, 0, 0.45);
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
    this.accelHandle = null;
    this.orientHandle = null;
    this.webFallbackActive = false;
    this.intervalId = null;
    this.latestRawDeg = 0;
    this.filteredDeg = 0;
    this.hasAccelSample = false;
    this.latestNormalized = 0;
    this.sampleCallbacks = new Set();
    this.boundWebMotion = (ev) => this.handleDeviceMotion(ev);
    this.boundWebOrient = (ev) => this.handleOrientation(ev);
  }

  extractGravityRoll(accel) {
    if (!accel || typeof accel.y !== 'number') return null;
    const ax = Number(accel.x) || 0;
    const ay = Number(accel.y) || 0;
    const az = Number(accel.z) || 0;
    const planar = Math.hypot(ax, az);
    if (planar < 0.5 && Math.abs(ay) < 0.5) return null;
    const sign = getOrientationSign();
    // Roll along phone's screen plane: independent of pitch (holding upright vs flat) and yaw drift
    return Math.atan2(ay * sign, planar) * (180 / Math.PI);
  }

  handleDeviceMotion(event) {
    const accel = event && (event.accelerationIncludingGravity || event.acceleration);
    const deg = this.extractGravityRoll(accel);
    if (deg === null) return;
    if (!this.hasAccelSample) {
      this.filteredDeg = deg;
      this.hasAccelSample = true;
    } else {
      // Smooth micro-jitter while keeping sub-frame responsiveness
      this.filteredDeg = this.filteredDeg * 0.35 + deg * 0.65;
    }
    this.latestRawDeg = this.filteredDeg;
  }

  handleOrientation(event) {
    if (this.hasAccelSample) return;
    const beta = typeof event.beta === 'number' ? event.beta : 0;
    this.latestRawDeg = beta * getOrientationSign();
  }

  async requestPermissionIfNeeded() {
    if (
      typeof DeviceMotionEvent !== 'undefined' &&
      typeof DeviceMotionEvent.requestPermission === 'function'
    ) {
      try {
        const res = await DeviceMotionEvent.requestPermission();
        if (res !== 'granted') return false;
      } catch {
        return false;
      }
    }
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

  async attachListeners() {
    if (!this.accelHandle && !this.orientHandle && !this.webFallbackActive) {
      try {
        this.accelHandle = await Motion.addListener('accel', (event) => {
          this.handleDeviceMotion(event);
        });
        this.orientHandle = await Motion.addListener('orientation', (event) => {
          this.handleOrientation(event);
        });
      } catch {
        this.webFallbackActive = true;
        window.addEventListener('devicemotion', this.boundWebMotion, true);
        window.addEventListener('deviceorientation', this.boundWebOrient, true);
      }
    }
  }

  async start(onSample) {
    if (onSample) this.sampleCallbacks.add(onSample);
    await this.requestPermissionIfNeeded();
    await this.attachListeners();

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

    if (this.accelHandle) {
      try {
        await this.accelHandle.remove();
      } catch {}
      this.accelHandle = null;
    }

    if (this.orientHandle) {
      try {
        await this.orientHandle.remove();
      } catch {}
      this.orientHandle = null;
    }

    if (this.webFallbackActive) {
      window.removeEventListener('devicemotion', this.boundWebMotion, true);
      window.removeEventListener('deviceorientation', this.boundWebOrient, true);
      this.webFallbackActive = false;
    }
    this.hasAccelSample = false;
  }

  async calibrateZero() {
    await this.requestPermissionIfNeeded();
    const wasListening = Boolean(this.accelHandle || this.orientHandle || this.webFallbackActive);
    if (!wasListening) {
      await this.attachListeners();
      await new Promise((r) => setTimeout(r, 150));
    }
    const offset = Number(this.latestRawDeg.toFixed(1));
    saveSettings({ zeroOffset: offset });
    if (!wasListening && this.sampleCallbacks.size === 0) {
      await this.stop();
    }
    return offset;
  }
}

export const motionSteer = new MotionSteerService();
