import { getSettings, saveSettings } from '../services/storage.js';
import { triggerHaptic } from '../services/haptics.js';
import { motionSteer } from '../services/motion.js';
import { wsClient } from '../services/wsClient.js';

const LOCK_ANGLES = [90, 120, 180, 270];

export function renderCalibrationSettings(container, navigate) {
  document.body.className = 'cockpit-ambient text-dark-on-background w-screen h-screen overflow-hidden select-none';
  let settings = getSettings();

  container.innerHTML = `
    <div class="w-full h-full flex items-center justify-center p-gutter-sm sm:p-gutter-md overflow-y-auto">
      <main class="w-full max-w-[820px] flex flex-col gap-gutter-sm sm:gap-gutter-md">
        <!-- Top Header -->
        <header class="flex items-center justify-between gap-gutter-md px-gutter-lg py-gutter-sm rounded-lg liquid-glass">
          <div class="flex items-center gap-gutter-sm">
            <button id="btn-back" type="button" aria-label="Back to Cockpit Menu" class="inline-flex items-center justify-center w-9 h-9 rounded-full liquid-glass-sub text-dark-on-surface active:scale-95 transition-transform duration-state-change">
              <span class="material-symbols-outlined text-title-md" aria-hidden="true">arrow_back</span>
            </button>
            <div class="flex flex-col">
              <h1 class="font-headline text-title-md text-dark-on-surface uppercase tracking-wider">CALIBRATION &amp; UDP SETTINGS</h1>
              <span class="font-label text-label-sm text-dark-on-surface-variant">GYRO TUNING • F1 2020 / 2022 BRIDGE</span>
            </div>
          </div>

          <button id="btn-test-link" type="button" class="px-gutter-md py-gutter-xs rounded-sm liquid-glass-sub text-petronas-teal font-label text-label-sm uppercase active:scale-95 transition-transform duration-state-change">
            <span id="test-link-label">TEST LINK</span>
          </button>
        </header>

        <!-- Main 2-Column Settings Grid -->
        <div class="grid grid-cols-12 gap-gutter-md items-stretch">
          <!-- Left: Steering & Gyro Calibration (6 cols) -->
          <section aria-label="Steering Calibration" class="col-span-6 rounded-lg liquid-glass p-gutter-md flex flex-col justify-between gap-gutter-sm">
            <div class="flex items-center justify-between">
              <h2 class="font-label text-label-lg text-dark-on-surface uppercase tracking-wider">STEERING &amp; GYRO</h2>
              <span id="zero-status" class="font-mono text-mono-sm text-petronas-teal tabular-nums">${Number(settings.zeroOffset).toFixed(1)}° ZERO</span>
            </div>

            <!-- Live Steering Preview Bar -->
            <div class="bg-dark-surface-container-lowest border border-dark-outline-variant rounded-sm p-gutter-xs flex flex-col gap-gutter-xs">
              <div class="flex items-center justify-between">
                <span class="font-label text-label-sm text-dark-on-surface-variant uppercase">LIVE TILT</span>
                <span id="calib-live-deg" class="font-mono text-mono-sm text-dark-on-surface tabular-nums">0.0° (0.00)</span>
              </div>
              <div class="relative w-full h-2.5 rounded-full bg-dark-surface-container overflow-hidden">
                <div class="absolute left-1/2 top-0 bottom-0 w-0.5 bg-dark-outline-variant"></div>
                <div id="calib-live-bar" class="absolute top-0 bottom-0 w-3 -ml-1.5 rounded-full bg-petronas-teal transition-none" style="left: 50%"></div>
              </div>
            </div>

            <!-- Max Lock Angle -->
            <div class="flex flex-col gap-gutter-xs">
              <span class="font-label text-label-sm text-dark-on-surface-variant uppercase">MAX LOCK ANGLE (FULL TURN)</span>
              <div class="grid grid-cols-4 gap-gutter-xs">
                ${LOCK_ANGLES.map((d) => `<button type="button" id="lock-${d}" class="py-gutter-xs rounded-sm font-mono text-mono-sm">${d}°</button>`).join('')}
              </div>
            </div>

            <!-- Deadzone Slider -->
            <div class="flex flex-col gap-gutter-xs">
              <div class="flex items-center justify-between">
                <label for="deadzone-slider" class="font-label text-label-sm text-dark-on-surface-variant uppercase">DEADZONE</label>
                <span id="deadzone-val" class="font-mono text-mono-sm text-dark-on-surface tabular-nums">${settings.deadzone}%</span>
              </div>
              <input id="deadzone-slider" type="range" min="0" max="15" value="${settings.deadzone}" class="w-full accent-petronas-teal cursor-pointer" />
            </div>

            <!-- Sensitivity Slider -->
            <div class="flex flex-col gap-gutter-xs">
              <div class="flex items-center justify-between">
                <label for="sens-slider" class="font-label text-label-sm text-dark-on-surface-variant uppercase">SENSITIVITY</label>
                <span id="sens-val" class="font-mono text-mono-sm text-dark-on-surface tabular-nums">${Number(settings.sensitivity).toFixed(1)}x</span>
              </div>
              <input id="sens-slider" type="range" min="5" max="25" value="${Math.round(settings.sensitivity * 10)}" class="w-full accent-petronas-teal cursor-pointer" />
            </div>

            <!-- Toggles + Calibrate Zero -->
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-gutter-xs pt-gutter-xs border-t border-dark-outline-variant">
              <button type="button" id="btn-hud-mode" class="py-gutter-sm px-gutter-xs rounded-sm liquid-glass-sub font-label text-label-sm uppercase"></button>
              <button type="button" id="btn-speed-unit" class="py-gutter-sm px-gutter-xs rounded-sm liquid-glass-sub font-label text-label-sm uppercase"></button>
              <button type="button" id="btn-haptics" class="py-gutter-sm px-gutter-xs rounded-sm liquid-glass-sub font-label text-label-sm uppercase"></button>
              <button type="button" id="btn-zero-gyro" class="py-gutter-sm px-gutter-xs rounded-sm liquid-glass-sub text-dark-on-surface font-label text-label-sm uppercase active:scale-95 transition-transform duration-state-change">
                <span>ZERO GYRO</span>
              </button>
            </div>
          </section>

          <!-- Right: F1 2020 UDP & Bridge Network (6 cols) -->
          <section aria-label="UDP Telemetry Bridge" class="col-span-6 rounded-lg liquid-glass p-gutter-md flex flex-col justify-between gap-gutter-sm">
            <div class="flex items-center justify-between">
              <h2 class="font-label text-label-lg text-dark-on-surface uppercase tracking-wider">UDP TELEMETRY BRIDGE</h2>
              <span class="font-mono text-mono-sm text-shift-green">2020 / 2022 FORMAT</span>
            </div>

            <div class="grid grid-cols-3 gap-gutter-sm">
              <div class="col-span-2 flex flex-col gap-gutter-xs">
                <label for="pc-ip" class="font-label text-label-sm text-dark-on-surface-variant uppercase">PC / CONSOLE IP ADDRESS</label>
                <input id="pc-ip" type="text" value="${settings.pcIp}" class="w-full rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant px-gutter-sm py-gutter-xs font-mono text-mono-sm text-dark-on-surface focus:border-petronas-teal focus:ring-0" />
              </div>

              <div class="col-span-1 flex flex-col gap-gutter-xs">
                <label for="pc-pin" class="font-label text-label-sm text-dark-on-surface-variant uppercase">BRIDGE PIN</label>
                <input id="pc-pin" type="text" inputmode="numeric" maxlength="4" placeholder="1234" value="${settings.pin || ''}" class="w-full rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant px-gutter-sm py-gutter-xs font-mono text-mono-sm text-dark-tertiary focus:border-petronas-teal focus:ring-0" />
              </div>
            </div>

            <div class="grid grid-cols-2 gap-gutter-sm">
              <div class="flex flex-col gap-gutter-xs">
                <label for="udp-port" class="font-label text-label-sm text-dark-on-surface-variant uppercase">F1 UDP PORT</label>
                <input id="udp-port" type="number" value="${settings.udpPort}" class="w-full rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant px-gutter-sm py-gutter-xs font-mono text-mono-sm text-petronas-teal focus:border-petronas-teal focus:ring-0" />
              </div>

              <div class="flex flex-col gap-gutter-xs">
                <label for="ws-port" class="font-label text-label-sm text-dark-on-surface-variant uppercase">BRIDGE WS PORT</label>
                <input id="ws-port" type="number" value="${settings.wsPort}" class="w-full rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant px-gutter-sm py-gutter-xs font-mono text-mono-sm text-dark-on-surface focus:border-petronas-teal focus:ring-0" />
              </div>
            </div>

            <!-- Telemetry Send Rate -->
            <div class="flex flex-col gap-gutter-xs">
              <span class="font-label text-label-sm text-dark-on-surface-variant uppercase">TELEMETRY RATE</span>
              <div class="grid grid-cols-3 gap-gutter-xs">
                <button type="button" id="hz-20" class="py-gutter-xs rounded-sm font-mono text-mono-sm">20 HZ</button>
                <button type="button" id="hz-30" class="py-gutter-xs rounded-sm font-mono text-mono-sm">30 HZ</button>
                <button type="button" id="hz-60" class="py-gutter-xs rounded-sm font-mono text-mono-sm">60 HZ</button>
              </div>
            </div>

            <!-- Save Settings CTA -->
            <button id="btn-save-settings" type="button" class="w-full py-gutter-sm px-gutter-lg rounded-md bg-dark-primary text-dark-on-primary border border-petronas-teal font-headline text-title-md uppercase tracking-wider flex items-center justify-center gap-gutter-sm active:scale-95 transition-transform duration-state-change">
              <span class="material-symbols-outlined text-title-md" aria-hidden="true">check</span>
              <span id="save-label">SAVE CONFIGURATION</span>
            </button>
          </section>
        </div>
      </main>
    </div>
  `;

  function syncUi() {
    settings = getSettings();
    LOCK_ANGLES.forEach((d) => {
      const el = document.getElementById(`lock-${d}`);
      el.className =
        d === settings.lockAngle
          ? 'py-gutter-xs rounded-sm bg-dark-primary text-dark-on-primary font-mono text-mono-sm'
          : 'py-gutter-xs rounded-sm liquid-glass-sub font-mono text-mono-sm text-dark-on-surface-variant';
    });

    [20, 30, 60].forEach((hz) => {
      const el = document.getElementById(`hz-${hz}`);
      el.className =
        hz === settings.telemetryRate
          ? 'py-gutter-xs rounded-sm bg-dark-primary text-dark-on-primary font-mono text-mono-sm'
          : 'py-gutter-xs rounded-sm liquid-glass-sub font-mono text-mono-sm text-dark-on-surface-variant';
    });

    const hudBtn = document.getElementById('btn-hud-mode');
    const isPro = settings.hudMode === 'pro';
    hudBtn.textContent = `HUD: ${isPro ? 'PRO' : 'CASUAL'}`;
    hudBtn.className = isPro
      ? 'py-gutter-sm px-gutter-xs rounded-sm liquid-glass-sub border border-dark-tertiary text-dark-tertiary font-label text-label-sm uppercase'
      : 'py-gutter-sm px-gutter-xs rounded-sm liquid-glass-sub border border-petronas-teal text-petronas-teal font-label text-label-sm uppercase';

    const unitBtn = document.getElementById('btn-speed-unit');
    const isMph = settings.speedUnit === 'mph';
    unitBtn.textContent = `UNIT: ${isMph ? 'MPH' : 'KM/H'}`;
    unitBtn.className = 'py-gutter-sm px-gutter-xs rounded-sm liquid-glass-sub border border-petronas-teal text-petronas-teal font-label text-label-sm uppercase';

    const hapticsBtn = document.getElementById('btn-haptics');
    hapticsBtn.textContent = `HAPTICS: ${settings.haptics ? 'ON' : 'OFF'}`;
    hapticsBtn.className = settings.haptics
      ? 'py-gutter-sm px-gutter-xs rounded-sm liquid-glass-sub border border-petronas-teal text-petronas-teal font-label text-label-sm uppercase'
      : 'py-gutter-sm px-gutter-xs rounded-sm liquid-glass-sub border border-dark-outline-variant text-dark-on-surface-variant font-label text-label-sm uppercase';
  }

  document.getElementById('btn-back').addEventListener('click', () => {
    triggerHaptic('light');
    navigate('menu');
  });

  LOCK_ANGLES.forEach((deg) => {
    document.getElementById(`lock-${deg}`).addEventListener('click', () => {
      triggerHaptic('light');
      saveSettings({ lockAngle: deg });
      syncUi();
    });
  });

  [20, 30, 60].forEach((hz) => {
    document.getElementById(`hz-${hz}`).addEventListener('click', () => {
      triggerHaptic('light');
      saveSettings({ telemetryRate: hz });
      syncUi();
    });
  });

  document.getElementById('deadzone-slider').addEventListener('input', (e) => {
    const val = Number(e.target.value);
    document.getElementById('deadzone-val').textContent = `${val}%`;
    saveSettings({ deadzone: val });
  });

  document.getElementById('sens-slider').addEventListener('input', (e) => {
    const val = Number((Number(e.target.value) / 10).toFixed(1));
    document.getElementById('sens-val').textContent = `${val.toFixed(1)}x`;
    saveSettings({ sensitivity: val });
  });

  document.getElementById('btn-hud-mode').addEventListener('click', () => {
    const next = getSettings().hudMode === 'pro' ? 'casual' : 'pro';
    saveSettings({ hudMode: next });
    triggerHaptic('light');
    syncUi();
  });

  document.getElementById('btn-speed-unit').addEventListener('click', () => {
    const next = getSettings().speedUnit === 'mph' ? 'kmh' : 'mph';
    saveSettings({ speedUnit: next });
    triggerHaptic('light');
    syncUi();
  });

  document.getElementById('btn-haptics').addEventListener('click', () => {
    const next = !getSettings().haptics;
    saveSettings({ haptics: next });
    if (next) triggerHaptic('light');
    syncUi();
  });

  document.getElementById('btn-zero-gyro').addEventListener('click', async () => {
    triggerHaptic('medium');
    const offset = await motionSteer.calibrateZero();
    document.getElementById('zero-status').textContent = `${offset.toFixed(1)}° LOCKED`;
  });

  const persistNetworkInputs = () => {
    const pcIp = document.getElementById('pc-ip').value.trim() || '192.168.1.42';
    const pin = document.getElementById('pc-pin').value.trim();
    const udpPort = Number(document.getElementById('udp-port').value) || 20777;
    const wsPort = Number(document.getElementById('ws-port').value) || 8080;
    saveSettings({ pcIp, pin, udpPort, wsPort });
  };

  document.getElementById('pc-ip').addEventListener('change', persistNetworkInputs);
  document.getElementById('pc-pin').addEventListener('input', persistNetworkInputs);
  document.getElementById('udp-port').addEventListener('change', persistNetworkInputs);
  document.getElementById('ws-port').addEventListener('change', persistNetworkInputs);

  document.getElementById('btn-test-link').addEventListener('click', async () => {
    persistNetworkInputs();
    triggerHaptic('light');
    const el = document.getElementById('test-link-label');
    el.textContent = 'PINGING...';
    try {
      const res = await wsClient.testLink(2000);
      const rtt = typeof res === 'object' ? res.rtt : res;
      const authOk = typeof res === 'object' ? res.authOk : true;
      el.textContent = authOk ? `PING ${rtt}MS • OK` : `PING ${rtt}MS • BAD PIN`;
    } catch {
      el.textContent = 'OFFLINE • CHECK IP';
    }
    setTimeout(() => {
      if (el.isConnected) el.textContent = 'TEST LINK';
    }, 2000);
  });

  document.getElementById('btn-save-settings').addEventListener('click', () => {
    persistNetworkInputs();
    triggerHaptic('medium');
    const el = document.getElementById('save-label');
    el.textContent = 'SAVED ✓';
    setTimeout(() => {
      if (el.isConnected) el.textContent = 'SAVE CONFIGURATION';
    }, 1600);
  });

  const onSample = ({ rawDeg, normalized }) => {
    const degEl = document.getElementById('calib-live-deg');
    const barEl = document.getElementById('calib-live-bar');
    if (degEl) degEl.textContent = `${rawDeg.toFixed(1)}° (${normalized.toFixed(2)})`;
    if (barEl) barEl.style.left = `${(normalized * 50 + 50).toFixed(1)}%`;
  };
  motionSteer.start(onSample);

  syncUi();
  return () => {
    motionSteer.stop(onSample);
  };
}
