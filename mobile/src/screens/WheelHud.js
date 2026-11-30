import { createTelemetryHaptics, triggerHaptic, triggerSelectionHaptic } from '../services/haptics.js';
import { motionSteer } from '../services/motion.js';
import { createPedalAnimator } from '../services/pedalAnimator.js';
import { getSettings, saveSettings } from '../services/storage.js';
import { wsClient } from '../services/wsClient.js';

const TEAM_CONFIG = {
  w11: {
    bodyClass: 'cockpit-ambient',
    gearColor: 'text-petronas-teal',
    gearBorder: 'border-dark-outline-variant',
    badgeClass: 'bg-dark-primary-container text-dark-on-primary-container',
    mfdTabActive: 'bg-dark-primary text-dark-on-primary',
    mfdTitleColor: 'text-dark-primary',
    mfdTitlePrefix: 'W11',
    ersLabel: 'ERS',
    ersColor: 'text-dark-tertiary',
    ersBarColor: 'bg-petronas-teal',
    gasColor: 'text-petronas-teal',
    ovtId: 'ovt',
    ovtLabel: 'OVT',
    pitLabel: 'PIT',
    radLabel: 'RAD',
    ackLabel: 'ACK',
    bbalLabel: 'BBAL',
    mixLabel: 'STRAT',
    ersDialLabel: 'ERS MODE'
  },
  sf1000: {
    bodyClass: 'cockpit-ambient-ferrari theme-ferrari',
    gearColor: 'text-dark-secondary',
    gearBorder: 'border-dark-secondary-container',
    badgeClass: 'bg-dark-secondary-container text-dark-on-secondary-container',
    mfdTabActive: 'bg-dark-secondary-container text-dark-on-secondary-container',
    mfdTitleColor: 'text-dark-secondary',
    mfdTitlePrefix: 'SF1000',
    ersLabel: 'SOC',
    ersColor: 'text-dark-tertiary',
    ersBarColor: 'bg-dark-secondary',
    gasColor: 'text-dark-secondary',
    ovtId: 'k1',
    ovtLabel: 'K1',
    pitLabel: 'PIT',
    radLabel: 'RAD',
    ackLabel: 'ACK',
    bbalLabel: 'BMIG',
    mixLabel: 'CHARGE',
    ersDialLabel: 'SOC / ERS'
  },
  mcl35: {
    bodyClass: 'cockpit-ambient-mclaren theme-mclaren',
    gearColor: 'text-dark-tertiary',
    gearBorder: 'border-dark-tertiary',
    badgeClass: 'bg-dark-tertiary text-dark-on-tertiary',
    mfdTabActive: 'bg-dark-tertiary text-dark-on-tertiary',
    mfdTitleColor: 'text-dark-tertiary',
    mfdTitlePrefix: 'MCL35',
    ersLabel: 'ERS',
    ersColor: 'text-petronas-teal',
    ersBarColor: 'bg-dark-tertiary',
    gasColor: 'text-dark-tertiary',
    ovtId: 'ot',
    ovtLabel: 'OT',
    pitLabel: 'PLIM',
    radLabel: 'TALK',
    ackLabel: 'OK',
    bbalLabel: 'BBAL',
    mixLabel: 'FUEL MIX',
    ersDialLabel: 'ERS MODE'
  }
};

const MIX_MODES = ['LEAN', 'STD', 'RICH', 'MAX'];
const ERS_MODES = ['NONE', 'MED', 'HOTLAP', 'OVT'];
const TYRE_MODES = ['SOFT', 'MED', 'HARD', 'INTER', 'WET'];

export function renderWheelHud(container, navigate, team = 'w11') {
  const cfg = TEAM_CONFIG[team] || TEAM_CONFIG.w11;
  const settings = getSettings();
  const speedUnit = settings.speedUnit === 'mph' ? 'mph' : 'kmh';

  document.body.className = `${cfg.bodyClass} text-dark-on-background w-screen h-screen overflow-hidden select-none`;

  const state = {
    hudMode: settings.hudMode === 'pro' ? 'pro' : 'casual',
    gear: 0,
    rpm: 0,
    speed: 0,
    throttle: 0,
    brake: 0,
    steering: 0,
    position: 0,
    lap: 0,
    totalLaps: 0,
    track: '',
    weather: 'DRY',
    safetyCar: 'NONE',
    fiaFlag: 'NONE',
    pitLimiter: false,
    pitLimit: 60,
    delta: '+0.000',
    ersPct: 100,
    ersMode: 'MED',
    ersHarvest: 0,
    fuel: '0.00 LP',
    mixLabel: 'STD',
    lastLap: '--:--.---',
    tyreTemps: [90, 90, 90, 90],
    tyreCompound: '',
    tyreAge: 0,
    bbal: 56,
    diff: 60,
    mfdPage: 0,
    ackTimer: 0,
    drsAllowed: false,
    mixIdx: 1,
    ersIdx: 1,
    tyreIdx: 0,
    flags: { drs: false, ovt: false, k1: false, ot: false, pit: false, radio: false }
  };

  container.innerHTML = `
    <main class="w-full h-full flex items-stretch gap-gutter-xs sm:gap-gutter-sm p-gutter-xs">
      <!-- LEFT SIDE: GEAR DOWN + WIDE VERTICAL BRAKE BAR (0-100%) -->
      <aside aria-label="Brake Strength Control" class="w-24 sm:w-28 shrink-0 rounded-lg liquid-glass p-gutter-xs flex flex-col items-center justify-between gap-gutter-xs">
        <button id="btn-gear-down" type="button" aria-label="Gear down" class="w-full py-gutter-md px-gutter-xs rounded-md liquid-glass-sub border border-dark-outline-variant text-dark-on-surface font-mono text-mono-md uppercase active:scale-95 transition-transform duration-state-change flex items-center justify-center">
          <span>◀ DN</span>
        </button>

        <span class="font-label text-label-sm text-dark-secondary uppercase tracking-wider">BRK</span>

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
      </aside>

      <!-- STEERING WHEEL CHASSIS -->
      <section class="relative flex-1 min-w-0 rounded-lg liquid-glass carbon-weave p-gutter-xs sm:p-gutter-sm flex flex-col justify-between gap-gutter-xs">
        <!-- Top Bar: Menu | 15-LED Shift Bar | Casual/Pro + Zero + Link -->
        <div class="flex items-center justify-between gap-gutter-xs">
          <button id="btn-exit-menu" type="button" class="px-gutter-sm py-gutter-xs rounded-sm liquid-glass-sub text-dark-on-surface-variant font-label text-label-sm uppercase flex items-center gap-gutter-xs active:scale-95">
            <span class="material-symbols-outlined text-label-lg" aria-hidden="true">arrow_back</span>
            <span>MENU</span>
          </button>

          <div id="rpm-leds" class="flex items-center justify-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full liquid-glass-lcd" aria-label="RPM Shift Lights"></div>

          <div class="flex items-center gap-gutter-xs">
            <button id="btn-toggle-hud-mode" type="button" title="Switch Casual / Pro HUD" class="px-gutter-xs py-gutter-xs rounded-sm liquid-glass-sub font-label text-label-sm uppercase active:scale-95"></button>
            <button id="btn-hud-zero" type="button" title="Re-center tilt steering" class="px-gutter-xs py-gutter-xs rounded-sm liquid-glass-sub text-petronas-teal font-label text-label-sm uppercase active:scale-95">ZERO</button>
            <div class="flex items-center gap-gutter-xs px-gutter-xs py-gutter-xs rounded-sm liquid-glass-sub">
              <span id="ws-dot" class="inline-block w-2 h-2 rounded-full bg-dark-tertiary"></span>
              <span id="steer-readout" class="font-mono text-mono-sm text-dark-on-surface tabular-nums">0.00</span>
            </div>
          </div>
        </div>

        <!-- Main Wheel Body: Left Thumb Zone + Central LCD + Right Thumb Zone -->
        <div class="grid grid-cols-12 gap-gutter-xs sm:gap-gutter-sm items-stretch flex-1 min-h-0">
          <!-- LEFT UPPER THUMB ZONE (DRS + Pro BBAL) -->
          <div id="left-thumb-col" class="col-span-2 flex flex-col gap-gutter-xs">
            <button id="btn-flag-drs" data-flag="drs" type="button" class="flex-1 min-h-[56px] rounded-md bg-dark-surface-container-high text-petronas-teal border-2 border-petronas-teal font-headline text-title-md uppercase tracking-wider flex items-center justify-center active:scale-95 transition-transform duration-state-change">
              <span>DRS</span>
            </button>

            <!-- Pro Mode: Ergonomic Split BBAL Card (Left half = -, Right half = +) -->
            <div id="pro-bbal-card" class="hidden flex-1 rounded-md liquid-glass-sub border border-dark-outline-variant overflow-hidden flex flex-col">
              <div class="flex items-center justify-between px-gutter-xs pt-gutter-xs">
                <span class="font-label text-label-sm text-dark-on-surface-variant uppercase">${cfg.bbalLabel}</span>
                <span id="val-bbal" class="font-mono text-mono-sm text-dark-tertiary tabular-nums">56%</span>
              </div>
              <div class="grid grid-cols-2 flex-1 gap-gutter-xs p-gutter-xs">
                <button id="btn-bbal-minus" type="button" aria-label="Decrease brake bias" class="rounded bg-dark-surface-container-high border border-dark-outline-variant text-dark-on-surface font-headline text-title-md active:scale-95">-</button>
                <button id="btn-bbal-plus" type="button" aria-label="Increase brake bias" class="rounded bg-dark-surface-container-high border border-dark-outline-variant text-dark-on-surface font-headline text-title-md active:scale-95">+</button>
              </div>
            </div>
          </div>

          <!-- CENTRAL HIGH-CONTRAST LCD DISPLAY -->
          <div id="center-lcd-col" class="col-span-8 liquid-glass-lcd rounded-md p-gutter-sm flex flex-col justify-between gap-gutter-xs">
            <div class="flex items-center justify-between border-b border-dark-outline-variant pb-gutter-xs gap-gutter-xs">
              <div class="flex items-center gap-gutter-xs shrink-0">
                <span id="lcd-pos" class="inline-flex items-center justify-center px-gutter-sm py-gutter-xs rounded-sm ${cfg.badgeClass} font-mono text-mono-sm tabular-nums">P--</span>
                <span id="lcd-lap" class="font-mono text-mono-sm text-dark-on-surface-variant tabular-nums">L--/--</span>
              </div>
              <span id="lcd-status-banner" class="font-label text-label-sm text-petronas-teal uppercase tracking-wider truncate">WAITING FOR F1 2020...</span>
              <span id="lcd-delta" class="font-mono text-mono-sm text-shift-green tabular-nums shrink-0">+0.000</span>
            </div>

            <!-- Hero Telemetry Row -->
            <div class="grid grid-cols-12 gap-gutter-xs items-center flex-1">
              <div class="col-span-1 flex flex-col items-center gap-gutter-xs h-20 justify-end">
                <div class="w-2.5 h-16 rounded-sm bg-dark-surface-container border border-dark-outline-variant flex flex-col justify-end overflow-hidden">
                  <div id="bar-brake" class="w-full bg-shift-red" style="height: 0%"></div>
                </div>
                <span class="font-label text-label-sm text-dark-on-surface-variant">B</span>
              </div>

              <div class="col-span-3 flex flex-col items-start">
                <span class="font-label text-label-sm text-dark-on-surface-variant uppercase">SPEED</span>
                <span id="lcd-speed" class="font-headline text-headline-lg text-dark-on-surface tabular-nums">0</span>
                <span id="lcd-speed-unit" class="font-label text-label-sm text-dark-on-surface-variant">${speedUnit === 'mph' ? 'MPH' : 'KM/H'}</span>
              </div>

              <div class="col-span-4 flex flex-col items-center justify-center rounded bg-dark-surface-container border ${cfg.gearBorder} py-gutter-xs">
                <span id="lcd-gear" class="font-display text-display-lg ${cfg.gearColor} tabular-nums leading-none">N</span>
              </div>

              <div class="col-span-3 flex flex-col items-end">
                <span class="font-label text-label-sm text-dark-on-surface-variant uppercase">RPM</span>
                <span id="lcd-rpm" class="font-mono text-mono-md sm:text-mono-lg text-dark-on-surface tabular-nums">0</span>
                <span id="lcd-ers-pct" class="font-label text-label-sm ${cfg.ersColor} tabular-nums">${cfg.ersLabel} 100%</span>
              </div>

              <div class="col-span-1 flex flex-col items-center gap-gutter-xs h-20 justify-end">
                <div class="w-2.5 h-16 rounded-sm bg-dark-surface-container border border-dark-outline-variant flex flex-col justify-end overflow-hidden">
                  <div id="bar-throttle" class="w-full bg-shift-green" style="height: 0%"></div>
                </div>
                <span class="font-label text-label-sm text-dark-on-surface-variant">T</span>
              </div>
            </div>

            <!-- Live ERS Charge Bar -->
            <div class="w-full h-1.5 rounded-full bg-dark-surface-container overflow-hidden">
              <div id="ers-bar-fill" class="h-full ${cfg.ersBarColor} transition-all duration-state-change" style="width: 100%"></div>
            </div>

            <!-- LCD Bottom MFD Panel (RACE | TYRE | ERS | PIT) -->
            <div class="border-t border-dark-outline-variant pt-gutter-xs flex flex-col gap-gutter-xs">
              <div class="flex items-center justify-between gap-gutter-xs">
                <span id="mfd-page-title" class="font-label text-label-sm ${cfg.mfdTitleColor} uppercase">${cfg.mfdTitlePrefix} • RACE</span>
                <div class="flex items-center gap-gutter-xs">
                  <button id="tab-mfd-0" type="button" class="px-gutter-xs py-gutter-xs rounded-sm ${cfg.mfdTabActive} font-label text-label-sm">RACE</button>
                  <button id="tab-mfd-1" type="button" class="px-gutter-xs py-gutter-xs rounded-sm bg-dark-surface-container text-dark-on-surface-variant font-label text-label-sm">TYRE</button>
                  <button id="tab-mfd-2" type="button" class="px-gutter-xs py-gutter-xs rounded-sm bg-dark-surface-container text-dark-on-surface-variant font-label text-label-sm">ERS</button>
                  <button id="tab-mfd-3" type="button" class="px-gutter-xs py-gutter-xs rounded-sm bg-dark-surface-container text-dark-secondary font-label text-label-sm">PIT</button>
                </div>
              </div>

              <!-- MFD 0: RACE -->
              <div id="mfd-page-0" class="grid grid-cols-3 gap-gutter-xs">
                <div class="bg-dark-surface-container rounded-sm p-gutter-xs flex flex-col">
                  <span class="font-label text-label-sm text-dark-on-surface-variant">FUEL</span>
                  <span id="lcd-fuel" class="font-mono text-mono-sm text-shift-green tabular-nums">0.00 LP</span>
                </div>
                <div class="bg-dark-surface-container rounded-sm p-gutter-xs flex flex-col">
                  <span class="font-label text-label-sm text-dark-on-surface-variant">MIX</span>
                  <span id="lcd-mix" class="font-mono text-mono-sm text-dark-tertiary tabular-nums">STD</span>
                </div>
                <div class="bg-dark-surface-container rounded-sm p-gutter-xs flex flex-col">
                  <span class="font-label text-label-sm text-dark-on-surface-variant">LAST LAP</span>
                  <span id="lcd-lastlap" class="font-mono text-mono-sm text-dark-on-surface tabular-nums">--:--.---</span>
                </div>
              </div>

              <!-- MFD 1: TYRE -->
              <div id="mfd-page-1" class="hidden grid grid-cols-4 gap-gutter-xs">
                <div class="bg-dark-surface-container rounded-sm p-gutter-xs flex flex-col items-center">
                  <span class="font-label text-label-sm text-dark-on-surface-variant">FL</span>
                  <span id="tyre-fl" class="font-mono text-mono-sm text-shift-green tabular-nums">90°C</span>
                </div>
                <div class="bg-dark-surface-container rounded-sm p-gutter-xs flex flex-col items-center">
                  <span class="font-label text-label-sm text-dark-on-surface-variant">FR</span>
                  <span id="tyre-fr" class="font-mono text-mono-sm text-shift-green tabular-nums">90°C</span>
                </div>
                <div class="bg-dark-surface-container rounded-sm p-gutter-xs flex flex-col items-center">
                  <span class="font-label text-label-sm text-dark-on-surface-variant">RL</span>
                  <span id="tyre-rl" class="font-mono text-mono-sm text-shift-green tabular-nums">90°C</span>
                </div>
                <div class="bg-dark-surface-container rounded-sm p-gutter-xs flex flex-col items-center">
                  <span class="font-label text-label-sm text-dark-on-surface-variant">RR</span>
                  <span id="tyre-rr" class="font-mono text-mono-sm text-shift-green tabular-nums">90°C</span>
                </div>
              </div>

              <!-- MFD 2: ERS -->
              <div id="mfd-page-2" class="hidden grid grid-cols-3 gap-gutter-xs">
                <div class="bg-dark-surface-container rounded-sm p-gutter-xs flex flex-col">
                  <span class="font-label text-label-sm text-dark-on-surface-variant">ERS %</span>
                  <span id="lcd-ers-deploy" class="font-mono text-mono-sm text-petronas-teal tabular-nums">100%</span>
                </div>
                <div class="bg-dark-surface-container rounded-sm p-gutter-xs flex flex-col">
                  <span class="font-label text-label-sm text-dark-on-surface-variant">HARVEST</span>
                  <span id="lcd-ers-harvest" class="font-mono text-mono-sm text-shift-green tabular-nums">0%</span>
                </div>
                <div class="bg-dark-surface-container rounded-sm p-gutter-xs flex flex-col">
                  <span class="font-label text-label-sm text-dark-on-surface-variant">DRS</span>
                  <span id="lcd-drs-state" class="font-mono text-mono-sm text-dark-on-surface tabular-nums">OFF</span>
                </div>
              </div>

              <!-- MFD 3: PIT / COMMS (Low-Frequency Race Management) -->
              <div id="mfd-page-3" class="hidden grid grid-cols-4 gap-gutter-xs">
                <button id="btn-flag-pit" data-flag="pit" type="button" class="py-gutter-xs px-gutter-xs rounded-sm bg-dark-surface-container-high text-dark-secondary border border-dark-secondary-container font-label text-label-sm uppercase active:scale-95">${cfg.pitLabel}</button>
                <button id="btn-pit-tyre" type="button" class="py-gutter-xs px-gutter-xs rounded-sm bg-dark-surface-container-high text-dark-on-surface border border-dark-outline-variant font-mono text-mono-sm uppercase active:scale-95">TYRE: SOFT</button>
                <button id="btn-flag-radio" data-flag="radio" type="button" class="py-gutter-xs px-gutter-xs rounded-sm bg-dark-surface-container-high text-dark-on-surface border border-dark-outline-variant font-label text-label-sm uppercase active:scale-95">${cfg.radLabel}</button>
                <button id="btn-ack" type="button" class="py-gutter-xs px-gutter-xs rounded-sm bg-dark-surface-container-high text-petronas-teal border border-petronas-teal font-label text-label-sm uppercase active:scale-95">${cfg.ackLabel}</button>
              </div>
            </div>
          </div>

          <!-- RIGHT UPPER THUMB ZONE (OVT/K1/OT + Pro DIFF) -->
          <div id="right-thumb-col" class="col-span-2 flex flex-col gap-gutter-xs">
            <button id="btn-flag-${cfg.ovtId}" data-flag="${cfg.ovtId}" type="button" class="flex-1 min-h-[56px] rounded-md bg-dark-surface-container-high text-dark-tertiary border-2 border-dark-tertiary font-headline text-title-md uppercase tracking-wider flex items-center justify-center active:scale-95 transition-transform duration-state-change">
              <span>${cfg.ovtLabel}</span>
            </button>

            <!-- Pro Mode: Ergonomic Split DIFF Card (Left half = -, Right half = +) -->
            <div id="pro-diff-card" class="hidden flex-1 rounded-md liquid-glass-sub border border-dark-outline-variant overflow-hidden flex flex-col">
              <div class="flex items-center justify-between px-gutter-xs pt-gutter-xs">
                <span class="font-label text-label-sm text-dark-on-surface-variant uppercase">DIFF</span>
                <span id="val-diff" class="font-mono text-mono-sm text-petronas-teal tabular-nums">60%</span>
              </div>
              <div class="grid grid-cols-2 flex-1 gap-gutter-xs p-gutter-xs">
                <button id="btn-diff-minus" type="button" aria-label="Decrease differential" class="rounded bg-dark-surface-container-high border border-dark-outline-variant text-dark-on-surface font-headline text-title-md active:scale-95">-</button>
                <button id="btn-diff-plus" type="button" aria-label="Increase differential" class="rounded bg-dark-surface-container-high border border-dark-outline-variant text-dark-on-surface font-headline text-title-md active:scale-95">+</button>
              </div>
            </div>
          </div>
        </div>

        <!-- Pro Mode Only: Unified Fuel Mix & ERS Mode Strip -->
        <div id="pro-bottom-strip" class="hidden grid grid-cols-2 gap-gutter-sm pt-gutter-xs border-t border-dark-outline-variant">
          <button id="btn-pro-mix" type="button" class="flex items-center justify-between px-gutter-md py-gutter-xs rounded liquid-glass-sub active:scale-95">
            <span class="font-label text-label-sm text-dark-on-surface-variant uppercase">${cfg.mixLabel}</span>
            <span id="val-pro-mix" class="font-mono text-mono-md text-dark-tertiary tabular-nums">STD</span>
          </button>
          <button id="btn-pro-ers" type="button" class="flex items-center justify-between px-gutter-md py-gutter-xs rounded liquid-glass-sub active:scale-95">
            <span class="font-label text-label-sm text-dark-on-surface-variant uppercase">${cfg.ersDialLabel}</span>
            <span id="val-pro-ers" class="font-mono text-mono-md text-petronas-teal tabular-nums">MED</span>
          </button>
        </div>
      </section>

      <!-- RIGHT SIDE: GEAR UP + WIDE VERTICAL ACCELERATION BAR (0-100%) -->
      <aside aria-label="Acceleration Control" class="w-24 sm:w-28 shrink-0 rounded-lg liquid-glass p-gutter-xs flex flex-col items-center justify-between gap-gutter-xs">
        <button id="btn-gear-up" type="button" aria-label="Gear up" class="w-full py-gutter-md px-gutter-xs rounded-md liquid-glass-sub border border-dark-outline-variant text-dark-on-surface font-mono text-mono-md uppercase active:scale-95 transition-transform duration-state-change flex items-center justify-center">
          <span>UP ▶</span>
        </button>

        <span class="font-label text-label-sm ${cfg.gasColor} uppercase tracking-wider">GAS</span>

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

    const leftCol = document.getElementById('left-thumb-col');
    const centerCol = document.getElementById('center-lcd-col');
    const rightCol = document.getElementById('right-thumb-col');
    const bbalCard = document.getElementById('pro-bbal-card');
    const diffCard = document.getElementById('pro-diff-card');
    const proStrip = document.getElementById('pro-bottom-strip');

    if (isPro) {
      leftCol.className = 'col-span-3 flex flex-col gap-gutter-xs';
      centerCol.className = 'col-span-6 liquid-glass-lcd rounded-md p-gutter-sm flex flex-col justify-between gap-gutter-xs';
      rightCol.className = 'col-span-3 flex flex-col gap-gutter-xs';
      bbalCard.classList.remove('hidden');
      diffCard.classList.remove('hidden');
      proStrip.classList.remove('hidden');
    } else {
      leftCol.className = 'col-span-2 flex flex-col gap-gutter-xs';
      centerCol.className = 'col-span-8 liquid-glass-lcd rounded-md p-gutter-sm flex flex-col justify-between gap-gutter-xs';
      rightCol.className = 'col-span-2 flex flex-col gap-gutter-xs';
      bbalCard.classList.add('hidden');
      diffCard.classList.add('hidden');
      proStrip.classList.add('hidden');
    }
  }

  // Pre-build 15 shift LEDs once so 60Hz updates only mutate classes when needed
  const rpmLedsEl = document.getElementById('rpm-leds');
  const ledNodes = [];
  if (rpmLedsEl) {
    for (let i = 0; i < 15; i++) {
      const span = document.createElement('span');
      span.className = 'inline-block w-2.5 h-2.5 rounded-full bg-dark-surface-container-high border border-dark-outline-variant';
      rpmLedsEl.appendChild(span);
      ledNodes.push(span);
    }
  }
  let lastLedCount = -1;

  function renderShiftLeds() {
    const activeCount = Math.min(15, Math.max(0, Math.round(((state.rpm - 7500) / 5000) * 15)));
    if (activeCount === lastLedCount) return;
    lastLedCount = activeCount;
    for (let i = 0; i < ledNodes.length; i++) {
      let colorClass = 'bg-dark-surface-container-high';
      if (i < activeCount) {
        if (i < 5) colorClass = 'bg-shift-green';
        else if (i < 10) colorClass = 'bg-shift-red';
        else colorClass = 'bg-shift-blue';
      }
      ledNodes[i].className = `inline-block w-2.5 h-2.5 rounded-full ${colorClass} border border-dark-outline-variant`;
    }
  }

  function updateBanner() {
    if (Date.now() < state.ackTimer) return;
    const banner = document.getElementById('lcd-status-banner');
    if (!banner) return;

    if (state.safetyCar === 'SC') {
      banner.textContent = 'SAFETY CAR DEPLOYED';
      banner.className = 'font-label text-label-sm text-dark-tertiary uppercase tracking-wider truncate';
    } else if (state.safetyCar === 'VSC') {
      banner.textContent = 'VIRTUAL SAFETY CAR';
      banner.className = 'font-label text-label-sm text-dark-tertiary uppercase tracking-wider truncate';
    } else if (state.fiaFlag && state.fiaFlag !== 'NONE' && state.fiaFlag !== 'GREEN') {
      banner.textContent = `${state.fiaFlag} FLAG`;
      banner.className = `font-label text-label-sm ${state.fiaFlag === 'RED' ? 'text-shift-red' : 'text-dark-tertiary'} uppercase tracking-wider truncate`;
    } else if (state.pitLimiter) {
      banner.textContent = `PIT LIMITER • ${state.pitLimit} KM/H`;
      banner.className = 'font-label text-label-sm text-dark-secondary uppercase tracking-wider truncate';
    } else if (state.track) {
      banner.textContent = `${state.track} • ${state.weather}`;
      banner.className = 'font-label text-label-sm text-petronas-teal uppercase tracking-wider truncate';
    } else {
      banner.textContent = 'WAITING FOR F1 2020...';
      banner.className = 'font-label text-label-sm text-dark-on-surface-variant uppercase tracking-wider truncate';
    }
  }

  function syncFlagHighlights() {
    const drsBtn = document.getElementById('btn-flag-drs');
    if (drsBtn) {
      drsBtn.classList.toggle('ring-2', state.flags.drs);
      drsBtn.classList.toggle('ring-white', state.flags.drs);
      drsBtn.classList.toggle('bg-shift-green/25', state.drsAllowed && !state.flags.drs);
    }
    const pitBtn = document.getElementById('btn-flag-pit');
    if (pitBtn) {
      pitBtn.classList.toggle('ring-2', state.pitLimiter || state.flags.pit);
      pitBtn.classList.toggle('ring-white', state.pitLimiter || state.flags.pit);
    }
    const ovtBtn = document.getElementById(`btn-flag-${cfg.ovtId}`);
    if (ovtBtn) {
      const ovtOn = state.ersMode === 'OVT' || state.flags[cfg.ovtId];
      ovtBtn.classList.toggle('ring-2', ovtOn);
      ovtBtn.classList.toggle('ring-white', ovtOn);
    }
  }

  function updateLcd() {
    const gearText = state.gear === 0 ? 'N' : state.gear === -1 ? 'R' : String(state.gear);
    const displaySpeed = speedUnit === 'mph' ? Math.round(state.speed * 0.621371) : Math.round(state.speed);
    document.getElementById('lcd-gear').textContent = gearText;
    document.getElementById('lcd-speed').textContent = String(displaySpeed);
    document.getElementById('lcd-rpm').textContent = Math.round(state.rpm).toLocaleString('en-US');
    document.getElementById('lcd-pos').textContent = state.position > 0 ? `P${state.position}` : 'P--';
    document.getElementById('lcd-lap').textContent =
      state.lap > 0 ? `L${state.lap}/${state.totalLaps > 0 ? state.totalLaps : '--'}` : 'L--/--';

    const deltaEl = document.getElementById('lcd-delta');
    deltaEl.textContent = state.delta;
    deltaEl.className = `font-mono text-mono-sm ${state.delta.startsWith('-') ? 'text-shift-green' : 'text-dark-on-surface-variant'} tabular-nums shrink-0`;

    const ersRounded = Math.round(state.ersPct);
    document.getElementById('lcd-ers-pct').textContent = `${cfg.ersLabel} ${ersRounded}%`;
    document.getElementById('ers-bar-fill').style.width = `${ersRounded}%`;
    document.getElementById('lcd-ers-deploy').textContent = `${ersRounded}%`;
    document.getElementById('lcd-ers-harvest').textContent = `${Math.round(state.ersHarvest)}%`;
    document.getElementById('lcd-fuel').textContent = state.fuel;
    document.getElementById('lcd-mix').textContent = state.mixLabel;
    document.getElementById('lcd-lastlap').textContent = state.lastLap;
    document.getElementById('lcd-drs-state').textContent = state.flags.drs ? 'OPEN' : state.drsAllowed ? 'READY' : 'OFF';
    document.getElementById('val-bbal').textContent = `${Math.round(state.bbal)}%`;

    const [fl, fr, rl, rr] = state.tyreTemps;
    document.getElementById('tyre-fl').textContent = `${Math.round(fl)}°C`;
    document.getElementById('tyre-fr').textContent = `${Math.round(fr)}°C`;
    document.getElementById('tyre-rl').textContent = `${Math.round(rl)}°C`;
    document.getElementById('tyre-rr').textContent = `${Math.round(rr)}°C`;

    document.getElementById('throttle-track').setAttribute('aria-valuenow', String(state.throttle));
    document.getElementById('brake-track').setAttribute('aria-valuenow', String(state.brake));
    pedalAnimator.kick();

    updateBanner();
    syncFlagHighlights();
    renderShiftLeds();
  }

  function setMfdPage(idx) {
    state.mfdPage = idx;
    const titles = [`${cfg.mfdTitlePrefix} • RACE`, `${cfg.mfdTitlePrefix} • TYRE`, `${cfg.mfdTitlePrefix} • ERS`, `${cfg.mfdTitlePrefix} • PIT / COMMS`];
    document.getElementById('mfd-page-title').textContent = titles[idx];
    for (let i = 0; i < 4; i++) {
      const page = document.getElementById(`mfd-page-${i}`);
      const tab = document.getElementById(`tab-mfd-${i}`);
      if (i === idx) {
        page.classList.remove('hidden');
        tab.className = `px-gutter-xs py-gutter-xs rounded-sm ${cfg.mfdTabActive} font-label text-label-sm`;
      } else {
        page.classList.add('hidden');
        tab.className = `px-gutter-xs py-gutter-xs rounded-sm bg-dark-surface-container ${i === 3 ? 'text-dark-secondary' : 'text-dark-on-surface-variant'} font-label text-label-sm`;
      }
    }
    wsClient.sendEvent('mfd', idx);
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

  onFastTap('btn-hud-zero', async () => {
    triggerHaptic('medium');
    await motionSteer.calibrateZero();
    const btn = document.getElementById('btn-hud-zero');
    if (btn) {
      btn.textContent = 'OK';
      setTimeout(() => {
        if (btn.isConnected) btn.textContent = 'ZERO';
      }, 900);
    }
  });

  onFastTap('btn-gear-down', () => {
    triggerHaptic('medium');
    wsClient.sendEvent('gear_down', true);
  });

  onFastTap('btn-gear-up', () => {
    triggerHaptic('medium');
    wsClient.sendEvent('gear_up', true);
  });

  [0, 1, 2, 3].forEach((i) => {
    onFastTap(`tab-mfd-${i}`, () => {
      triggerHaptic('light');
      setMfdPage(i);
    });
  });

  onFastTap('btn-pit-tyre', () => {
    triggerSelectionHaptic();
    state.tyreIdx = (state.tyreIdx + 1) % TYRE_MODES.length;
    const val = TYRE_MODES[state.tyreIdx];
    document.getElementById('btn-pit-tyre').textContent = `TYRE: ${val}`;
    wsClient.sendEvent('rotary', { dial: 'tyre', value: val });
  });

  onFastTap('btn-pro-mix', () => {
    triggerSelectionHaptic();
    state.mixIdx = (state.mixIdx + 1) % MIX_MODES.length;
    const val = MIX_MODES[state.mixIdx];
    document.getElementById('val-pro-mix').textContent = val;
    wsClient.sendEvent('rotary', { dial: 'mix', value: val });
  });

  onFastTap('btn-pro-ers', () => {
    triggerSelectionHaptic();
    state.ersIdx = (state.ersIdx + 1) % ERS_MODES.length;
    const val = ERS_MODES[state.ersIdx];
    document.getElementById('val-pro-ers').textContent = val;
    wsClient.sendEvent('rotary', { dial: 'hpp', value: val });
  });

  onFastTap('btn-ack', () => {
    triggerHaptic('light');
    wsClient.sendEvent('ack', true);
    state.ackTimer = Date.now() + 1800;
    const banner = document.getElementById('lcd-status-banner');
    banner.textContent = 'BOX THIS LAP • CONFIRMED';
    setTimeout(() => {
      if (banner.isConnected) updateBanner();
    }, 1850);
  });

  onFastTap('btn-bbal-minus', () => {
    triggerSelectionHaptic();
    state.bbal = Math.max(50, state.bbal - 1);
    document.getElementById('val-bbal').textContent = `${state.bbal}%`;
    wsClient.sendEvent('bbal', { dir: '-', value: state.bbal });
  });

  onFastTap('btn-bbal-plus', () => {
    triggerSelectionHaptic();
    state.bbal = Math.min(70, state.bbal + 1);
    document.getElementById('val-bbal').textContent = `${state.bbal}%`;
    wsClient.sendEvent('bbal', { dir: '+', value: state.bbal });
  });

  onFastTap('btn-diff-minus', () => {
    triggerSelectionHaptic();
    state.diff = Math.max(50, state.diff - 5);
    document.getElementById('val-diff').textContent = `${state.diff}%`;
    wsClient.sendEvent('diff', { dir: '-', value: state.diff });
  });

  onFastTap('btn-diff-plus', () => {
    triggerSelectionHaptic();
    state.diff = Math.min(100, state.diff + 5);
    document.getElementById('val-diff').textContent = `${state.diff}%`;
    wsClient.sendEvent('diff', { dir: '+', value: state.diff });
  });

  container.querySelectorAll('[data-flag]').forEach((btn) => {
    onFastTap(btn, () => {
      const flag = btn.getAttribute('data-flag');
      state.flags[flag] = !state.flags[flag];
      triggerHaptic('medium');
      wsClient.sendEvent(flag, state.flags[flag]);
      btn.classList.toggle('ring-2', state.flags[flag]);
      btn.classList.toggle('ring-white', state.flags[flag]);
    });
  });

  const processTelemetryHaptics = createTelemetryHaptics();
  const pedalAnimator = createPedalAnimator({ getThrottle: () => state.throttle, getBrake: () => state.brake });

  wsClient.connect({ autoReconnect: true });

  const unsubStatus = wsClient.onStatus((status) => {
    const dot = document.getElementById('ws-dot');
    const banner = document.getElementById('lcd-status-banner');
    if (status === 'auth_error' && banner) {
      banner.textContent = 'INVALID PIN • CHECK SETTINGS';
      banner.className = 'font-label text-label-sm text-shift-red uppercase tracking-wider truncate';
    }
    if (!dot) return;
    dot.className =
      status === 'connected'
        ? 'inline-block w-2 h-2 rounded-full bg-shift-green'
        : status === 'connecting'
        ? 'inline-block w-2 h-2 rounded-full bg-dark-tertiary'
        : 'inline-block w-2 h-2 rounded-full bg-shift-red';
  });

  const unsubTelemetry = wsClient.onTelemetry((data) => {
    if (typeof data.speed === 'number') state.speed = data.speed;
    if (typeof data.gear === 'number') state.gear = data.gear;
    if (typeof data.rpm === 'number') state.rpm = data.rpm;
    if (typeof data.ers === 'number') state.ersPct = data.ers;
    if (typeof data.ersHarvest === 'number') state.ersHarvest = data.ersHarvest;
    if (typeof data.ersMode === 'string') {
      state.ersMode = data.ersMode;
      const el = document.getElementById('val-pro-ers');
      if (el) el.textContent = data.ersMode;
    }
    if (typeof data.fuel === 'number') state.fuel = `${data.fuel >= 0 ? '+' : ''}${data.fuel.toFixed(2)} LP`;
    if (Array.isArray(data.tyreTemps) && data.tyreTemps.length === 4) state.tyreTemps = data.tyreTemps;
    if (typeof data.tyreCompound === 'string') {
      state.tyreCompound = data.tyreCompound;
      const el = document.getElementById('btn-pit-tyre');
      if (el) el.textContent = data.tyreAge > 0 ? `${data.tyreCompound} • ${data.tyreAge}L` : `TYRE: ${data.tyreCompound}`;
    }
    if (typeof data.tyreAge === 'number') state.tyreAge = data.tyreAge;
    if (typeof data.drs === 'boolean') state.flags.drs = data.drs;
    if (typeof data.drsAllowed === 'boolean') state.drsAllowed = data.drsAllowed;
    if (typeof data.pitLimiter === 'boolean') state.pitLimiter = data.pitLimiter;
    if (typeof data.pitLimit === 'number' && data.pitLimit > 0) state.pitLimit = data.pitLimit;
    if (typeof data.bbal === 'number' && data.bbal > 0) state.bbal = data.bbal;
    if (typeof data.position === 'number' && data.position > 0) state.position = data.position;
    if (typeof data.lap === 'number' && data.lap > 0) state.lap = data.lap;
    if (typeof data.totalLaps === 'number' && data.totalLaps > 0) state.totalLaps = data.totalLaps;
    if (typeof data.track === 'string') state.track = data.track;
    if (typeof data.weather === 'string') state.weather = data.weather;
    if (typeof data.safetyCar === 'string') state.safetyCar = data.safetyCar;
    if (typeof data.fiaFlag === 'string') state.fiaFlag = data.fiaFlag;
    if (typeof data.delta === 'string') state.delta = data.delta;
    if (typeof data.mix === 'string') {
      state.mixLabel = data.mix;
      const el = document.getElementById('val-pro-mix');
      if (el) el.textContent = data.mix;
    }
    if (typeof data.lastLap === 'string') state.lastLap = data.lastLap;
    processTelemetryHaptics({
      gear: state.gear,
      rpm: state.rpm,
      speed: state.speed,
      brake: typeof data.brake === 'number' ? data.brake : state.brake,
      kerb: Boolean(data.kerb)
    });
    updateLcd();
  });

  const onMotionSample = ({ normalized }) => {
    state.steering = normalized;
    const readout = document.getElementById('steer-readout');
    if (readout) readout.textContent = normalized.toFixed(2);
    wsClient.sendAxisState({
      steering: state.steering,
      throttle: state.throttle,
      brake: state.brake
    });
  };

  motionSteer.start(onMotionSample);
  applyHudMode();
  updateLcd();

  return () => {
    motionSteer.stop(onMotionSample);
    unsubStatus();
    unsubTelemetry();
    wsClient.disconnect();
  };
}
