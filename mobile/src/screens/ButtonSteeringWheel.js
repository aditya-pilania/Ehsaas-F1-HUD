import { createTelemetryHaptics, triggerHaptic, triggerSelectionHaptic } from '../services/haptics.js';
import { ButtonSteerController } from '../services/buttonSteer.js';
import { createPedalAnimator } from '../services/pedalAnimator.js';
import { getSettings, saveSettings } from '../services/storage.js';
import { wsClient } from '../services/wsClient.js';

export function renderButtonSteeringWheel(container, navigate) {
  const settings = getSettings();
  const speedUnit = settings.speedUnit === 'mph' ? 'mph' : 'kmh';
  const pedalAnimator = createPedalAnimator({ getThrottle: () => state.throttle, getBrake: () => state.brake });
  document.body.className = 'cockpit-ambient text-dark-on-background w-screen h-screen overflow-hidden select-none';

  const state = {
    hudMode: settings.hudMode === 'pro' ? 'pro' : 'casual',
    gear: 0,
    rpm: 0,
    speed: 0,
    throttle: 0,
    brake: 0,
    steering: 0,
    position: 0,
    ersPct: 100,
    drs: false,
    ovt: false,
    pit: false,
    stratIdx: 1,
    hppIdx: 1
  };

  const stratModes = ['LEAN', 'STD', 'RICH', 'MAX'];
  const hppModes = ['NONE', 'MED', 'HOTLAP', 'OVT'];

  container.innerHTML = `
    <main class="w-full h-full flex items-stretch gap-gutter-sm p-gutter-xs sm:p-gutter-sm">
      <!-- LEFT THUMB ZONE: STEER LEFT / RIGHT BUTTONS + GEAR DOWN + DRS -->
      <aside aria-label="Button Steering Controls" class="w-40 sm:w-44 shrink-0 rounded-lg liquid-glass p-gutter-sm flex flex-col justify-between gap-gutter-sm">
        <div class="flex items-center justify-between">
          <span class="font-label text-label-sm text-petronas-teal uppercase">STEER</span>
          <span id="steer-dir-label" class="font-mono text-mono-sm text-dark-on-surface tabular-nums">CENTER</span>
        </div>

        <!-- Large Left / Right Steering Pads -->
        <div class="grid grid-cols-2 gap-gutter-sm flex-1">
          <button id="btn-steer-left" type="button" aria-label="Steer left" class="h-full rounded-md liquid-glass-sub border border-petronas-teal text-petronas-teal flex flex-col items-center justify-center gap-gutter-xs active:scale-95 transition-transform duration-state-change touch-none">
            <span class="material-symbols-outlined text-headline-lg" aria-hidden="true">chevron_left</span>
            <span class="font-label text-label-sm uppercase">LEFT</span>
          </button>

          <button id="btn-steer-right" type="button" aria-label="Steer right" class="h-full rounded-md liquid-glass-sub border border-petronas-teal text-petronas-teal flex flex-col items-center justify-center gap-gutter-xs active:scale-95 transition-transform duration-state-change touch-none">
            <span class="material-symbols-outlined text-headline-lg" aria-hidden="true">chevron_right</span>
            <span class="font-label text-label-sm uppercase">RIGHT</span>
          </button>
        </div>

        <!-- Gear Down & DRS -->
        <div class="grid grid-cols-2 gap-gutter-sm">
          <button id="btn-gear-down" type="button" class="py-gutter-sm rounded liquid-glass-sub text-dark-on-surface font-mono text-mono-sm uppercase active:scale-95 transition-transform duration-state-change">
            <span>◀ DN</span>
          </button>
          <button id="btn-drs" type="button" class="py-gutter-sm rounded bg-dark-surface-container-high text-petronas-teal border-2 border-petronas-teal font-label text-label-sm uppercase active:scale-95 transition-transform duration-state-change">
            <span>DRS</span>
          </button>
        </div>
      </aside>

      <!-- CENTER: COMPACT LIQUID GLASS W11 TELEMETRY -->
      <section aria-label="Central Telemetry LCD" class="flex-1 min-w-0 rounded-lg liquid-glass carbon-weave p-gutter-sm sm:p-gutter-md flex flex-col justify-between gap-gutter-sm">
        <!-- 15-LED RPM Shift Light Bar + Menu + Casual/Pro -->
        <div class="flex items-center justify-between gap-gutter-sm">
          <button id="btn-exit-menu" type="button" class="px-gutter-sm py-gutter-xs rounded-sm liquid-glass-sub text-dark-on-surface-variant font-label text-label-sm uppercase flex items-center gap-gutter-xs active:scale-95">
            <span class="material-symbols-outlined text-label-lg" aria-hidden="true">arrow_back</span>
            <span>MENU</span>
          </button>

          <div id="rpm-leds" class="flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full liquid-glass-lcd" aria-label="RPM Shift Lights"></div>

          <div class="flex items-center gap-gutter-xs">
            <button id="btn-toggle-hud-mode" type="button" class="px-gutter-xs py-gutter-xs rounded-sm liquid-glass-sub font-label text-label-sm uppercase active:scale-95"></button>
            <span id="ws-dot" class="inline-block w-2.5 h-2.5 rounded-full bg-dark-tertiary"></span>
          </div>
        </div>

        <!-- Central LCD -->
        <div class="liquid-glass-lcd rounded-md p-gutter-sm sm:p-gutter-md flex flex-col justify-between gap-gutter-sm flex-1">
          <div class="flex items-center justify-between border-b border-dark-outline-variant pb-gutter-xs">
            <span id="lcd-pos" class="inline-flex items-center justify-center px-gutter-sm py-gutter-xs rounded-sm bg-dark-primary-container text-dark-on-primary-container font-mono text-mono-sm tabular-nums">P--</span>
            <span id="lcd-status-banner" class="font-label text-label-sm text-petronas-teal uppercase tracking-wider">WAITING FOR F1 2020...</span>
            <span id="lcd-steer-val" class="font-mono text-mono-sm text-shift-green tabular-nums">0.00</span>
          </div>

          <div class="grid grid-cols-12 gap-gutter-sm items-center flex-1">
            <div class="col-span-4 flex flex-col items-start gap-gutter-xs">
              <span class="font-label text-label-sm text-dark-on-surface-variant uppercase">SPEED</span>
              <span id="lcd-speed" class="font-headline text-headline-lg text-dark-on-surface tabular-nums">0</span>
              <span class="font-label text-label-sm text-dark-on-surface-variant">${speedUnit === 'mph' ? 'MPH' : 'KM/H'}</span>
            </div>

            <div class="col-span-4 flex flex-col items-center justify-center rounded bg-dark-surface-container border border-dark-outline-variant py-gutter-sm">
              <span id="lcd-gear" class="font-display text-display-lg text-petronas-teal tabular-nums leading-none">N</span>
            </div>

            <div class="col-span-4 flex flex-col items-end gap-gutter-xs">
              <span class="font-label text-label-sm text-dark-on-surface-variant uppercase">RPM</span>
              <span id="lcd-rpm" class="font-mono text-mono-md sm:text-mono-lg text-dark-on-surface tabular-nums">0</span>
              <span id="lcd-ers" class="font-label text-label-sm text-dark-tertiary tabular-nums">ERS 100%</span>
            </div>
          </div>

          <!-- Quick Cockpit Controls Row (OVT | PIT | MFD) -->
          <div class="grid grid-cols-3 gap-gutter-xs pt-gutter-xs border-t border-dark-outline-variant">
            <button id="btn-ovt" type="button" class="py-gutter-sm rounded-sm bg-dark-surface-container-high text-dark-tertiary border border-dark-tertiary font-label text-label-sm uppercase active:scale-95">OVT</button>
            <button id="btn-pit" type="button" class="py-gutter-sm rounded-sm bg-dark-surface-container-high text-dark-secondary border border-dark-secondary-container font-label text-label-sm uppercase active:scale-95">PIT</button>
            <button id="btn-mfd" type="button" class="py-gutter-sm rounded-sm bg-dark-surface-container-high text-dark-on-surface border border-dark-outline-variant font-label text-label-sm uppercase active:scale-95">MFD</button>
          </div>
        </div>

        <!-- Pro Mode Only: Compact Fuel Mix / ERS Strip -->
        <div id="pro-bottom-strip" class="hidden grid grid-cols-2 gap-gutter-sm">
          <button id="btn-rotary-strat" type="button" class="flex items-center justify-between px-gutter-sm py-gutter-xs rounded liquid-glass-sub active:scale-95">
            <span class="font-label text-label-sm text-dark-on-surface-variant">FUEL MIX</span>
            <span id="val-strat" class="font-mono text-mono-sm text-dark-tertiary tabular-nums">STD</span>
          </button>
          <button id="btn-rotary-hpp" type="button" class="flex items-center justify-between px-gutter-sm py-gutter-xs rounded liquid-glass-sub active:scale-95">
            <span class="font-label text-label-sm text-dark-on-surface-variant">ERS MODE</span>
            <span id="val-hpp" class="font-mono text-mono-sm text-petronas-teal tabular-nums">MED</span>
          </button>
        </div>
      </section>

      <!-- RIGHT THUMB ZONE: VERTICAL BRK & GAS BARS + GEAR UP -->
      <aside aria-label="Brake and Acceleration Controls" class="w-44 sm:w-52 shrink-0 rounded-lg liquid-glass p-gutter-sm flex flex-col justify-between gap-gutter-sm">
        <button id="btn-gear-up" type="button" aria-label="Gear up" class="w-full py-gutter-sm rounded liquid-glass-sub text-dark-on-surface font-mono text-mono-sm uppercase active:scale-95 transition-transform duration-state-change">
          <span>UP ▶</span>
        </button>

        <div class="grid grid-cols-2 gap-gutter-sm flex-1">
          <div class="flex flex-col items-center justify-between gap-gutter-xs">
            <span class="font-label text-label-sm text-dark-secondary uppercase">BRK</span>
            <div id="brake-track" role="slider" tabindex="0" aria-label="Brake strength percentage" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" class="relative flex-1 w-full rounded-md pedal-track-bg border border-dark-outline-variant/70 overflow-hidden cursor-ns-resize touch-none">
              <div class="absolute inset-0 flex flex-col justify-between py-4 pointer-events-none opacity-25 z-0">
                <span class="w-full border-t border-white/20"></span>
                <span class="w-full border-t border-white/20"></span>
                <span class="w-full border-t border-white/20"></span>
                <span class="w-full border-t border-white/20"></span>
              </div>
              <div id="brake-fill" class="pedal-fluid-container brake-fluid z-10 text-shift-red">
                <div class="fluid-meniscus"></div>
                <div class="fluid-sheen-sweep"></div>
              </div>
              <div class="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
                <div class="telemetry-badge px-2 py-0.5 rounded flex items-baseline justify-center min-w-[38px]">
                  <span id="brake-pct" class="font-display font-bold text-sm text-white tabular-nums tracking-tight leading-none">0</span>
                  <span class="text-[8px] font-sans font-medium text-white/50 ml-0.5 leading-none">%</span>
                </div>
              </div>
            </div>
          </div>

          <div class="flex flex-col items-center justify-between gap-gutter-xs">
            <span class="font-label text-label-sm text-petronas-teal uppercase">GAS</span>
            <div id="throttle-track" role="slider" tabindex="0" aria-label="Acceleration percentage" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" class="relative flex-1 w-full rounded-md pedal-track-bg border border-dark-outline-variant/70 overflow-hidden cursor-ns-resize touch-none">
              <div class="absolute inset-0 flex flex-col justify-between py-4 pointer-events-none opacity-25 z-0">
                <span class="w-full border-t border-white/20"></span>
                <span class="w-full border-t border-white/20"></span>
                <span class="w-full border-t border-white/20"></span>
                <span class="w-full border-t border-white/20"></span>
              </div>
              <div id="throttle-fill" class="pedal-fluid-container gas-fluid z-10 text-shift-green">
                <div class="fluid-meniscus"></div>
                <div class="fluid-sheen-sweep"></div>
              </div>
              <div class="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
                <div class="telemetry-badge px-2 py-0.5 rounded flex items-baseline justify-center min-w-[38px]">
                  <span id="throttle-pct" class="font-display font-bold text-sm text-white tabular-nums tracking-tight leading-none">0</span>
                  <span class="text-[8px] font-sans font-medium text-white/50 ml-0.5 leading-none">%</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </main>
  `;

  function applyHudMode() {
    const isPro = state.hudMode === 'pro';
    const modeBtn = document.getElementById('btn-toggle-hud-mode');
    if (modeBtn) {
      modeBtn.textContent = isPro ? 'PRO' : 'CASUAL';
      modeBtn.className = isPro
        ? 'px-gutter-xs py-gutter-xs rounded-sm liquid-glass-sub border border-dark-tertiary text-dark-tertiary font-label text-label-sm uppercase active:scale-95'
        : 'px-gutter-xs py-gutter-xs rounded-sm liquid-glass-sub border border-petronas-teal text-petronas-teal font-label text-label-sm uppercase active:scale-95';
    }
    const proStrip = document.getElementById('pro-bottom-strip');
    if (proStrip) proStrip.classList.toggle('hidden', !isPro);
  }

  function renderShiftLeds() {
    const el = document.getElementById('rpm-leds');
    if (!el) return;
    const activeCount = Math.min(15, Math.max(0, Math.round(((state.rpm - 7500) / 5000) * 15)));
    let html = '';
    for (let i = 0; i < 15; i++) {
      let colorClass = 'bg-dark-surface-container-high';
      if (i < activeCount) {
        if (i < 5) colorClass = 'bg-shift-green';
        else if (i < 10) colorClass = 'bg-shift-red';
        else colorClass = 'bg-shift-blue';
      }
      html += `<span class="inline-block w-2.5 h-2.5 rounded-full ${colorClass} border border-dark-outline-variant"></span>`;
    }
    el.innerHTML = html;
  }

  function updateLcd() {
    const gearText = state.gear === 0 ? 'N' : state.gear === -1 ? 'R' : String(state.gear);
    const displaySpeed = speedUnit === 'mph' ? Math.round(state.speed * 0.621371) : Math.round(state.speed);
    document.getElementById('lcd-gear').textContent = gearText;
    document.getElementById('lcd-speed').textContent = String(displaySpeed);
    document.getElementById('lcd-rpm').textContent = Math.round(state.rpm).toLocaleString('en-US');
    document.getElementById('lcd-pos').textContent = state.position > 0 ? `P${state.position}` : 'P--';
    document.getElementById('lcd-ers').textContent = `ERS ${Math.round(state.ersPct)}%`;
    pedalAnimator.kick();
    renderShiftLeds();
  }

  function initVerticalPedal(trackId, pedal) {
    const track = document.getElementById(trackId);
    let activePointerId = null;
    const updateFromY = (clientY) => {
      const rect = track.getBoundingClientRect();
      const pct = Math.max(0, Math.min(100, Math.round(((rect.bottom - clientY) / rect.height) * 100)));
      state[pedal] = pct;
      updateLcd();
    };
    track.addEventListener('pointerdown', (e) => {
      activePointerId = e.pointerId;
      track.setPointerCapture(e.pointerId);
      triggerHaptic('light');
      updateFromY(e.clientY);
    });
    track.addEventListener('pointermove', (e) => {
      if (activePointerId === e.pointerId) updateFromY(e.clientY);
    });
    const release = (e) => {
      if (activePointerId === e.pointerId) {
        activePointerId = null;
        state[pedal] = 0;
        updateLcd();
      }
    };
    track.addEventListener('pointerup', release);
    track.addEventListener('pointercancel', release);
  }

  initVerticalPedal('brake-track', 'brake');
  initVerticalPedal('throttle-track', 'throttle');

  const steerCtrl = new ButtonSteerController((val) => {
    state.steering = val;
    const label = document.getElementById('lcd-steer-val');
    if (label) label.textContent = val.toFixed(2);
    wsClient.sendAxisState({
      steering: state.steering,
      throttle: state.throttle,
      brake: state.brake
    });
  });

  const bindSteerPad = (id, dir) => {
    const btn = document.getElementById(id);
    const startPad = (e) => {
      e.preventDefault();
      btn.setPointerCapture(e.pointerId);
      triggerHaptic('light');
      document.getElementById('steer-dir-label').textContent = dir;
      steerCtrl.setDirection(dir);
    };
    const endPad = (e) => {
      e.preventDefault();
      document.getElementById('steer-dir-label').textContent = 'CENTER';
      steerCtrl.setDirection('CENTER');
    };
    btn.addEventListener('pointerdown', startPad);
    btn.addEventListener('pointerup', endPad);
    btn.addEventListener('pointercancel', endPad);
  };

  bindSteerPad('btn-steer-left', 'LEFT');
  bindSteerPad('btn-steer-right', 'RIGHT');

  function onFastTap(idOrEl, handler) {
    const el = typeof idOrEl === 'string' ? document.getElementById(idOrEl) : idOrEl;
    if (!el) return;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      handler(e);
    });
  }

  onFastTap('btn-exit-menu', () => {
    triggerHaptic('light');
    navigate('menu');
  });

  onFastTap('btn-toggle-hud-mode', () => {
    triggerHaptic('light');
    state.hudMode = state.hudMode === 'pro' ? 'casual' : 'pro';
    saveSettings({ hudMode: state.hudMode });
    applyHudMode();
  });

  onFastTap('btn-gear-down', () => {
    triggerHaptic('medium');
    wsClient.sendEvent('gear_down', true);
  });

  onFastTap('btn-gear-up', () => {
    triggerHaptic('medium');
    wsClient.sendEvent('gear_up', true);
  });

  onFastTap('btn-mfd', () => {
    triggerHaptic('light');
    wsClient.sendEvent('mfd', 'cycle');
  });

  [
    ['btn-drs', 'drs'],
    ['btn-ovt', 'ovt'],
    ['btn-pit', 'pit']
  ].forEach(([id, flag]) => {
    onFastTap(id, () => {
      const btn = document.getElementById(id);
      state[flag] = !state[flag];
      triggerHaptic('medium');
      wsClient.sendEvent(flag, state[flag]);
      btn.classList.toggle('ring-2', state[flag]);
      btn.classList.toggle('ring-white', state[flag]);
    });
  });

  onFastTap('btn-rotary-strat', () => {
    triggerSelectionHaptic();
    state.stratIdx = (state.stratIdx + 1) % stratModes.length;
    document.getElementById('val-strat').textContent = stratModes[state.stratIdx];
    wsClient.sendEvent('rotary', { dial: 'mix', value: stratModes[state.stratIdx] });
  });

  onFastTap('btn-rotary-hpp', () => {
    triggerSelectionHaptic();
    state.hppIdx = (state.hppIdx + 1) % hppModes.length;
    document.getElementById('val-hpp').textContent = hppModes[state.hppIdx];
    wsClient.sendEvent('rotary', { dial: 'hpp', value: hppModes[state.hppIdx] });
  });

  const processTelemetryHaptics = createTelemetryHaptics();

  wsClient.connect({ autoReconnect: true });
  const unsubStatus = wsClient.onStatus((status) => {
    const dot = document.getElementById('ws-dot');
    const banner = document.getElementById('lcd-status-banner');
    if (status === 'auth_error' && banner) {
      banner.textContent = 'INVALID PIN • CHECK SETTINGS';
      banner.className = 'font-label text-label-sm text-shift-red uppercase tracking-wider';
    }
    if (!dot) return;
    dot.className =
      status === 'connected'
        ? 'inline-block w-2.5 h-2.5 rounded-full bg-shift-green'
        : status === 'connecting'
        ? 'inline-block w-2.5 h-2.5 rounded-full bg-dark-tertiary'
        : 'inline-block w-2.5 h-2.5 rounded-full bg-shift-red';
  });

  const unsubTelemetry = wsClient.onTelemetry((data) => {
    if (typeof data.speed === 'number') state.speed = data.speed;
    if (typeof data.gear === 'number') state.gear = data.gear;
    if (typeof data.rpm === 'number') state.rpm = data.rpm;
    if (typeof data.ers === 'number') state.ersPct = data.ers;
    if (typeof data.position === 'number' && data.position > 0) state.position = data.position;
    if (typeof data.track === 'string' && data.track) {
      document.getElementById('lcd-status-banner').textContent = `${data.track} • ${data.weather || 'DRY'}`;
    }
    processTelemetryHaptics({
      gear: state.gear,
      rpm: state.rpm,
      speed: state.speed,
      brake: typeof data.brake === 'number' ? data.brake : state.brake,
      kerb: Boolean(data.kerb)
    });
    updateLcd();
  });

  steerCtrl.start();
  applyHudMode();
  updateLcd();

  return () => {
    steerCtrl.stop();
    unsubStatus();
    unsubTelemetry();
    wsClient.disconnect();
  };
}
