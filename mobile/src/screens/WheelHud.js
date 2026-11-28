import { triggerHaptic, triggerSelectionHaptic } from '../services/haptics.js';
import { motionSteer } from '../services/motion.js';
import { getSettings } from '../services/storage.js';
import { wsClient } from '../services/wsClient.js';

const TEAM_CONFIG = {
  w11: {
    bodyClass: 'cockpit-ambient',
    trackBanner: 'SILVERSTONE • DRY',
    gearColor: 'text-petronas-teal',
    gearBorder: 'border-dark-outline-variant',
    badgeClass: 'bg-dark-primary-container text-dark-on-primary-container',
    mfdTabActive: 'bg-dark-primary text-dark-on-primary',
    mfdTitleColor: 'text-dark-primary',
    mfdTitlePrefix: 'MFD',
    ersLabel: 'ERS',
    ersColor: 'text-dark-tertiary',
    gasColor: 'text-petronas-teal',
    leftTop: [
      { id: 'drs', label: 'DRS', cls: 'text-petronas-teal border-2 border-petronas-teal' },
      { id: 'ovt', label: 'OVT', cls: 'text-dark-tertiary border-2 border-dark-tertiary' }
    ],
    leftMid: [
      { id: 'neutral', label: 'N', action: 'neutral' },
      { id: 'radio', label: 'RAD', icon: 'mic' }
    ],
    bbalLabel: 'BBAL',
    rightTop: [
      { id: 'pit', label: 'PIT', cls: 'text-dark-secondary border-2 border-dark-secondary-container' },
      { id: 'mfd', label: 'MFD', action: 'mfd' }
    ],
    rightMid: [
      { id: 'das', label: 'DAS', cls: 'text-petronas-teal border border-petronas-teal' },
      { id: 'ack', label: 'ACK', action: 'ack' }
    ],
    rotaries: [
      { key: 'strat', label: 'STRAT', modes: ['LEAN', 'STD', 'RICH', 'MAX'], idx: 1, color: 'text-dark-tertiary', border: 'border-dark-tertiary', needle: 'bg-dark-tertiary' },
      { key: 'hpp', label: 'HPP / ERS', modes: ['NONE', 'MED', 'HOTLAP', 'OVT'], idx: 1, color: 'text-petronas-teal', border: 'border-petronas-teal', needle: 'bg-petronas-teal' },
      { key: 'tyre', label: 'TYRE', modes: ['SOFT C3', 'MED C2', 'HARD C1', 'INTER', 'WET'], idx: 0, color: 'text-dark-secondary', border: 'border-dark-secondary', needle: 'bg-shift-red' }
    ]
  },
  sf1000: {
    bodyClass: 'cockpit-ambient-ferrari theme-ferrari',
    trackBanner: 'MONZA • DRY',
    gearColor: 'text-dark-secondary',
    gearBorder: 'border-dark-secondary-container',
    badgeClass: 'bg-dark-secondary-container text-dark-on-secondary-container',
    mfdTabActive: 'bg-dark-secondary-container text-dark-on-secondary-container',
    mfdTitleColor: 'text-dark-secondary',
    mfdTitlePrefix: 'SF1000',
    ersLabel: 'SOC',
    ersColor: 'text-dark-tertiary',
    gasColor: 'text-dark-secondary',
    leftTop: [
      { id: 'k1', label: 'K1', cls: 'text-dark-tertiary border-2 border-dark-tertiary' },
      { id: 'drs', label: 'DRS', cls: 'text-petronas-teal border-2 border-petronas-teal' }
    ],
    leftMid: [
      { id: 'neutral', label: 'N', action: 'neutral' },
      { id: 'radio', label: 'RAD', icon: 'mic' }
    ],
    bbalLabel: 'BMIG',
    rightTop: [
      { id: 'pit', label: 'PIT', cls: 'text-dark-secondary border-2 border-dark-secondary-container' },
      { id: 'mfd', label: 'MFD', action: 'mfd' }
    ],
    rightMid: [
      { id: 'slow', label: 'SLOW', cls: 'text-dark-tertiary border border-dark-tertiary' },
      { id: 'ack', label: 'ACK', action: 'ack' }
    ],
    rotaries: [
      { key: 'charge', label: 'CHARGE', modes: ['LEAN', 'STD', 'RICH', 'MAX'], idx: 1, color: 'text-dark-tertiary', border: 'border-dark-tertiary', needle: 'bg-dark-tertiary' },
      { key: 'soc', label: 'SOC / ERS', modes: ['NONE', 'MED', 'HOTLAP', 'OVT'], idx: 1, color: 'text-dark-secondary', border: 'border-dark-secondary', needle: 'bg-shift-red' },
      { key: 'grip', label: 'TYRE', modes: ['SOFT', 'MED', 'HARD', 'INTER', 'WET'], idx: 0, color: 'text-petronas-teal', border: 'border-petronas-teal', needle: 'bg-petronas-teal' }
    ]
  },
  mcl35: {
    bodyClass: 'cockpit-ambient-mclaren theme-mclaren',
    trackBanner: 'SPA • DRY',
    gearColor: 'text-dark-tertiary',
    gearBorder: 'border-dark-tertiary',
    badgeClass: 'bg-dark-tertiary text-dark-on-tertiary',
    mfdTabActive: 'bg-dark-tertiary text-dark-on-tertiary',
    mfdTitleColor: 'text-dark-tertiary',
    mfdTitlePrefix: 'MCL35',
    ersLabel: 'ERS',
    ersColor: 'text-petronas-teal',
    gasColor: 'text-dark-tertiary',
    leftTop: [
      { id: 'drs', label: 'DRS', cls: 'text-petronas-teal border-2 border-petronas-teal' },
      { id: 'ot', label: 'OT', cls: 'text-dark-tertiary border-2 border-dark-tertiary' }
    ],
    leftMid: [
      { id: 'neutral', label: 'N', action: 'neutral' },
      { id: 'radio', label: 'TALK', icon: 'mic' }
    ],
    bbalLabel: 'BBAL',
    rightTop: [
      { id: 'pit', label: 'PLIM', cls: 'text-dark-secondary border-2 border-dark-secondary-container' },
      { id: 'mfd', label: 'PAGE', action: 'mfd' }
    ],
    rightMid: [
      { id: 'mixplus', label: 'MIX+', action: 'rotary-0', cls: 'text-dark-tertiary border border-dark-tertiary' },
      { id: 'ack', label: 'OK', action: 'ack' }
    ],
    rotaries: [
      { key: 'mix', label: 'FUEL MIX', modes: ['LEAN', 'STD', 'RICH', 'MAX'], idx: 1, color: 'text-dark-tertiary', border: 'border-dark-tertiary', needle: 'bg-dark-tertiary' },
      { key: 'hpp', label: 'ERS MODE', modes: ['NONE', 'MED', 'HOTLAP', 'OVT'], idx: 1, color: 'text-petronas-teal', border: 'border-petronas-teal', needle: 'bg-petronas-teal' },
      { key: 'tyre', label: 'TYRE', modes: ['SOFT C4', 'MED C3', 'HARD C2', 'INTER', 'WET'], idx: 0, color: 'text-dark-secondary', border: 'border-dark-secondary', needle: 'bg-shift-red' }
    ]
  }
};

export function renderWheelHud(container, navigate, team = 'w11') {
  const cfg = TEAM_CONFIG[team] || TEAM_CONFIG.w11;
  const speedUnit = getSettings().speedUnit === 'mph' ? 'mph' : 'kmh';
  document.body.className = `${cfg.bodyClass} text-dark-on-background w-screen h-screen overflow-hidden select-none`;

  const state = {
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
    flags: { drs: false, ovt: false, k1: false, ot: false, pit: false, das: false, slow: false, radio: false },
    rotaryIdx: cfg.rotaries.map((r) => r.idx)
  };

  container.innerHTML = `
    <main class="w-full h-full flex items-stretch gap-gutter-xs sm:gap-gutter-sm p-gutter-xs">
      <!-- LEFT SIDE: GEAR DOWN + WIDE VERTICAL BRAKE BAR (0-100%) -->
      <aside aria-label="Brake Strength Control" class="w-24 sm:w-28 shrink-0 rounded-lg liquid-glass p-gutter-xs flex flex-col items-center justify-between gap-gutter-xs">
        <button id="btn-gear-down" type="button" aria-label="Gear down" class="w-full py-gutter-sm px-gutter-xs rounded liquid-glass-sub text-dark-on-surface font-mono text-mono-sm uppercase active:scale-95 transition-transform duration-state-change flex items-center justify-center">
          <span>◀ DN</span>
        </button>

        <span class="font-label text-label-sm text-dark-secondary uppercase tracking-wider">BRK</span>

        <div id="brake-track" role="slider" tabindex="0" aria-label="Brake strength percentage" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" class="relative flex-1 w-full rounded-md bg-dark-surface-container-lowest border border-dark-outline-variant overflow-hidden flex flex-col justify-end cursor-ns-resize touch-none">
          <div id="brake-fill" class="w-full bg-shift-red pointer-events-none" style="height: 0%"></div>
          <div class="absolute inset-0 flex flex-col justify-between py-gutter-xs pointer-events-none opacity-40">
            <span class="w-full border-t border-dark-outline-variant"></span>
            <span class="w-full border-t border-dark-outline-variant"></span>
            <span class="w-full border-t border-dark-outline-variant"></span>
            <span class="w-full border-t border-dark-outline-variant"></span>
          </div>
        </div>
        <span id="brake-pct" class="font-mono text-mono-sm text-dark-secondary tabular-nums">0%</span>
      </aside>

      <!-- STEERING WHEEL CHASSIS -->
      <section class="relative flex-1 min-w-0 rounded-lg liquid-glass carbon-weave p-gutter-xs sm:p-gutter-sm flex flex-col justify-between gap-gutter-xs">
        <!-- Top Shift Light LED Bridge + Menu / Zero / Link -->
        <div class="flex items-center justify-between gap-gutter-xs">
          <button id="btn-exit-menu" type="button" class="px-gutter-sm py-gutter-xs rounded-sm liquid-glass-sub text-dark-on-surface-variant font-label text-label-sm uppercase flex items-center gap-gutter-xs active:scale-95">
            <span class="material-symbols-outlined text-label-lg" aria-hidden="true">arrow_back</span>
            <span>MENU</span>
          </button>

          <div id="rpm-leds" class="flex items-center justify-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full liquid-glass-lcd" aria-label="RPM Shift Lights"></div>

          <div class="flex items-center gap-gutter-xs">
            <button id="btn-hud-zero" type="button" title="Re-center tilt steering" class="px-gutter-xs py-gutter-xs rounded-sm liquid-glass-sub text-petronas-teal font-label text-label-sm uppercase active:scale-95">ZERO</button>
            <div class="flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm liquid-glass-sub">
              <span id="ws-dot" class="inline-block w-2 h-2 rounded-full bg-dark-tertiary"></span>
              <span id="steer-readout" class="font-mono text-mono-sm text-dark-on-surface tabular-nums">0.00</span>
            </div>
          </div>
        </div>

        <!-- Main 3-Column Wheel Body -->
        <div class="grid grid-cols-12 gap-gutter-xs sm:gap-gutter-sm items-stretch flex-1 min-h-0">
          <!-- LEFT GRIP & THUMB BUTTONS -->
          <div class="col-span-3 flex flex-col justify-between gap-gutter-xs liquid-glass-sub grip-texture rounded-md p-gutter-xs sm:p-gutter-sm">
            <div class="grid grid-cols-2 gap-gutter-xs">
              ${cfg.leftTop
                .map(
                  (b) => `
                <button id="btn-flag-${b.id}" data-flag="${b.id}" type="button" class="flex items-center justify-center py-gutter-sm px-gutter-xs rounded bg-dark-surface-container-high ${b.cls} font-label text-label-sm uppercase transition-transform duration-state-change active:scale-95">
                  <span>${b.label}</span>
                </button>`
                )
                .join('')}
            </div>

            <div class="grid grid-cols-2 gap-gutter-xs">
              ${cfg.leftMid
                .map((b) =>
                  b.action === 'neutral'
                    ? `<button id="btn-neutral" type="button" class="flex items-center justify-center py-gutter-sm rounded bg-dark-surface-container-high text-dark-on-surface border border-dark-outline-variant font-label text-label-sm uppercase active:scale-95 transition-transform duration-state-change"><span>${b.label}</span></button>`
                    : `<button id="btn-flag-${b.id}" data-flag="${b.id}" type="button" class="flex items-center justify-center gap-gutter-xs py-gutter-sm rounded bg-dark-surface-container-high text-dark-on-surface border border-dark-outline-variant font-label text-label-sm uppercase active:scale-95 transition-transform duration-state-change"><span class="material-symbols-outlined text-label-lg" aria-hidden="true">${b.icon}</span><span>${b.label}</span></button>`
                )
                .join('')}
            </div>

            <article class="bg-dark-surface-container border border-dark-outline-variant rounded p-gutter-xs flex flex-col gap-gutter-xs">
              <header class="flex items-center justify-between px-gutter-xs">
                <h3 class="font-label text-label-sm text-dark-on-surface-variant uppercase">${cfg.bbalLabel}</h3>
                <span id="val-bbal" class="font-mono text-mono-sm text-dark-tertiary tabular-nums">56%</span>
              </header>
              <footer class="flex items-center gap-gutter-xs">
                <button id="btn-bbal-minus" type="button" class="flex-1 py-gutter-xs rounded-sm bg-dark-surface-container-high text-dark-on-surface border border-dark-outline-variant font-mono text-mono-sm active:scale-95">-</button>
                <button id="btn-bbal-plus" type="button" class="flex-1 py-gutter-xs rounded-sm bg-dark-surface-container-high text-dark-on-surface border border-dark-outline-variant font-mono text-mono-sm active:scale-95">+</button>
              </footer>
            </article>
          </div>

          <!-- CENTRAL HIGH-CONTRAST LCD DISPLAY -->
          <div class="col-span-6 liquid-glass-lcd rounded-md p-gutter-sm flex flex-col justify-between gap-gutter-xs">
            <div class="flex items-center justify-between border-b border-dark-outline-variant pb-gutter-xs gap-gutter-xs">
              <div class="flex items-center gap-gutter-xs shrink-0">
                <span id="lcd-pos" class="inline-flex items-center justify-center px-gutter-sm py-gutter-xs rounded-sm ${cfg.badgeClass} font-mono text-mono-sm tabular-nums">P--</span>
                <span id="lcd-lap" class="font-mono text-mono-sm text-dark-on-surface-variant tabular-nums">L--/--</span>
              </div>
              <span id="lcd-status-banner" class="font-label text-label-sm text-petronas-teal uppercase tracking-wider truncate">WAITING FOR F1 2020...</span>
              <span id="lcd-delta" class="font-mono text-mono-sm text-shift-green tabular-nums shrink-0">+0.000</span>
            </div>

            <div class="grid grid-cols-12 gap-gutter-xs items-center">
              <div class="col-span-1 flex flex-col items-center gap-gutter-xs h-20 justify-end">
                <div class="w-2.5 h-16 rounded-sm bg-dark-surface-container border border-dark-outline-variant flex flex-col justify-end overflow-hidden">
                  <div id="bar-brake" class="w-full bg-shift-red" style="height: 0%"></div>
                </div>
                <span class="font-label text-label-sm text-dark-on-surface-variant">B</span>
              </div>

              <div class="col-span-4 flex flex-col items-start">
                <span class="font-label text-label-sm text-dark-on-surface-variant uppercase">SPEED</span>
                <span id="lcd-speed" class="font-headline text-headline-lg text-dark-on-surface tabular-nums">0</span>
                <span id="lcd-speed-unit" class="font-label text-label-sm text-dark-on-surface-variant">${speedUnit === 'mph' ? 'MPH' : 'KM/H'}</span>
              </div>

              <div class="col-span-2 flex flex-col items-center justify-center rounded bg-dark-surface-container border ${cfg.gearBorder} py-gutter-xs">
                <span id="lcd-gear" class="font-display text-display-lg-mobile sm:text-display-lg ${cfg.gearColor} tabular-nums leading-none">N</span>
              </div>

              <div class="col-span-4 flex flex-col items-end">
                <span class="font-label text-label-sm text-dark-on-surface-variant uppercase">RPM</span>
                <span id="lcd-rpm" class="font-mono text-mono-md sm:text-mono-lg text-dark-on-surface tabular-nums">4,100</span>
                <span id="lcd-ers-pct" class="font-label text-label-sm ${cfg.ersColor} tabular-nums">${cfg.ersLabel} 100%</span>
              </div>

              <div class="col-span-1 flex flex-col items-center gap-gutter-xs h-20 justify-end">
                <div class="w-2.5 h-16 rounded-sm bg-dark-surface-container border border-dark-outline-variant flex flex-col justify-end overflow-hidden">
                  <div id="bar-throttle" class="w-full bg-shift-green" style="height: 0%"></div>
                </div>
                <span class="font-label text-label-sm text-dark-on-surface-variant">T</span>
              </div>
            </div>

            <!-- LCD Bottom MFD Panel -->
            <div class="border-t border-dark-outline-variant pt-gutter-xs flex flex-col gap-gutter-xs">
              <div class="flex items-center justify-between gap-gutter-xs">
                <span id="mfd-page-title" class="font-label text-label-sm ${cfg.mfdTitleColor} uppercase">${cfg.mfdTitlePrefix} • RACE</span>
                <div class="flex items-center gap-gutter-xs">
                  <button id="tab-mfd-0" type="button" class="px-gutter-xs py-gutter-xs rounded-sm ${cfg.mfdTabActive} font-label text-label-sm">RACE</button>
                  <button id="tab-mfd-1" type="button" class="px-gutter-xs py-gutter-xs rounded-sm bg-dark-surface-container text-dark-on-surface-variant font-label text-label-sm">TYRE</button>
                  <button id="tab-mfd-2" type="button" class="px-gutter-xs py-gutter-xs rounded-sm bg-dark-surface-container text-dark-on-surface-variant font-label text-label-sm">ERS</button>
                </div>
              </div>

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
            </div>
          </div>

          <!-- RIGHT GRIP & THUMB BUTTONS -->
          <div class="col-span-3 flex flex-col justify-between gap-gutter-xs liquid-glass-sub grip-texture rounded-md p-gutter-xs sm:p-gutter-sm">
            <div class="grid grid-cols-2 gap-gutter-xs">
              ${cfg.rightTop
                .map((b) =>
                  b.action === 'mfd'
                    ? `<button id="btn-mfd" type="button" class="flex items-center justify-center py-gutter-sm px-gutter-xs rounded bg-dark-surface-container-high text-dark-on-surface border border-dark-outline-variant font-label text-label-sm uppercase transition-transform duration-state-change active:scale-95"><span>${b.label}</span></button>`
                    : `<button id="btn-flag-${b.id}" data-flag="${b.id}" type="button" class="flex items-center justify-center py-gutter-sm px-gutter-xs rounded bg-dark-surface-container-high ${b.cls} font-label text-label-sm uppercase transition-transform duration-state-change active:scale-95"><span>${b.label}</span></button>`
                )
                .join('')}
            </div>

            <div class="grid grid-cols-2 gap-gutter-xs">
              ${cfg.rightMid
                .map((b) =>
                  b.action === 'ack'
                    ? `<button id="btn-ack" type="button" class="flex items-center justify-center py-gutter-sm rounded bg-dark-surface-container-high text-dark-on-surface border border-dark-outline-variant font-label text-label-sm uppercase active:scale-95 transition-transform duration-state-change"><span>${b.label}</span></button>`
                    : b.action === 'rotary-0'
                    ? `<button id="btn-mixplus" type="button" class="flex items-center justify-center py-gutter-sm rounded bg-dark-surface-container-high ${b.cls} font-label text-label-sm uppercase active:scale-95 transition-transform duration-state-change"><span>${b.label}</span></button>`
                    : `<button id="btn-flag-${b.id}" data-flag="${b.id}" type="button" class="flex items-center justify-center py-gutter-sm rounded bg-dark-surface-container-high ${b.cls} font-label text-label-sm uppercase active:scale-95 transition-transform duration-state-change"><span>${b.label}</span></button>`
                )
                .join('')}
            </div>

            <article class="bg-dark-surface-container border border-dark-outline-variant rounded p-gutter-xs flex flex-col gap-gutter-xs">
              <header class="flex items-center justify-between px-gutter-xs">
                <h3 class="font-label text-label-sm text-dark-on-surface-variant uppercase">DIFF</h3>
                <span id="val-diff" class="font-mono text-mono-sm text-petronas-teal tabular-nums">60%</span>
              </header>
              <footer class="flex items-center gap-gutter-xs">
                <button id="btn-diff-minus" type="button" class="flex-1 py-gutter-xs rounded-sm bg-dark-surface-container-high text-dark-on-surface border border-dark-outline-variant font-mono text-mono-sm active:scale-95">-</button>
                <button id="btn-diff-plus" type="button" class="flex-1 py-gutter-xs rounded-sm bg-dark-surface-container-high text-dark-on-surface border border-dark-outline-variant font-mono text-mono-sm active:scale-95">+</button>
              </footer>
            </article>
          </div>
        </div>

        <!-- Lower Rotary Dial Cluster -->
        <div class="grid grid-cols-3 gap-gutter-xs sm:gap-gutter-sm pt-gutter-xs border-t border-dark-outline-variant">
          ${cfg.rotaries
            .map(
              (r, idx) => `
            <button id="rotary-btn-${idx}" type="button" class="flex items-center justify-between gap-gutter-xs px-gutter-sm py-gutter-xs rounded liquid-glass-sub transition-colors duration-rotary-click active:scale-95">
              <div class="flex flex-col items-start min-w-0">
                <span class="font-label text-label-sm text-dark-on-surface-variant uppercase">${r.label}</span>
                <span id="val-rotary-${idx}" class="font-mono text-mono-sm sm:text-mono-md ${r.color} tabular-nums truncate">${r.modes[r.idx]}</span>
              </div>
              <div id="dial-rotary-${idx}" class="w-8 h-8 sm:w-9 sm:h-9 shrink-0 rounded-full bg-dark-surface-container-highest rotary-knurl border-2 ${r.border} flex items-center justify-center transition-transform duration-rotary-click ease-rotary-click">
                <span class="w-1 h-3.5 ${r.needle} rounded-full"></span>
              </div>
            </button>`
            )
            .join('')}
        </div>
      </section>

      <!-- RIGHT SIDE: GEAR UP + WIDE VERTICAL ACCELERATION BAR (0-100%) -->
      <aside aria-label="Acceleration Control" class="w-24 sm:w-28 shrink-0 rounded-lg liquid-glass p-gutter-xs flex flex-col items-center justify-between gap-gutter-xs">
        <button id="btn-gear-up" type="button" aria-label="Gear up" class="w-full py-gutter-sm px-gutter-xs rounded liquid-glass-sub text-dark-on-surface font-mono text-mono-sm uppercase active:scale-95 transition-transform duration-state-change flex items-center justify-center">
          <span>UP ▶</span>
        </button>

        <span class="font-label text-label-sm ${cfg.gasColor} uppercase tracking-wider">GAS</span>

        <div id="throttle-track" role="slider" tabindex="0" aria-label="Acceleration percentage" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" class="relative flex-1 w-full rounded-md bg-dark-surface-container-lowest border border-dark-outline-variant overflow-hidden flex flex-col justify-end cursor-ns-resize touch-none">
          <div id="throttle-fill" class="w-full bg-shift-green pointer-events-none" style="height: 0%"></div>
          <div class="absolute inset-0 flex flex-col justify-between py-gutter-xs pointer-events-none opacity-40">
            <span class="w-full border-t border-dark-outline-variant"></span>
            <span class="w-full border-t border-dark-outline-variant"></span>
            <span class="w-full border-t border-dark-outline-variant"></span>
            <span class="w-full border-t border-dark-outline-variant"></span>
          </div>
        </div>
        <span id="throttle-pct" class="font-mono text-mono-sm ${cfg.gasColor} tabular-nums">0%</span>
      </aside>
    </main>
  `;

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
    const ovtBtn = document.getElementById('btn-flag-ovt') || document.getElementById('btn-flag-ot') || document.getElementById('btn-flag-k1');
    if (ovtBtn) {
      const ovtOn = state.ersMode === 'OVT' || state.flags.ovt || state.flags.ot || state.flags.k1;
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

    document.getElementById('lcd-ers-pct').textContent = `${cfg.ersLabel} ${Math.round(state.ersPct)}%`;
    document.getElementById('lcd-ers-deploy').textContent = `${Math.round(state.ersPct)}%`;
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

    document.getElementById('bar-throttle').style.height = `${state.throttle}%`;
    document.getElementById('bar-brake').style.height = `${state.brake}%`;
    document.getElementById('throttle-fill').style.height = `${state.throttle}%`;
    document.getElementById('throttle-pct').textContent = `${state.throttle}%`;
    document.getElementById('throttle-track').setAttribute('aria-valuenow', String(state.throttle));
    document.getElementById('brake-fill').style.height = `${state.brake}%`;
    document.getElementById('brake-pct').textContent = `${state.brake}%`;
    document.getElementById('brake-track').setAttribute('aria-valuenow', String(state.brake));

    updateBanner();
    syncFlagHighlights();
    renderShiftLeds();
  }

  function setMfdPage(idx) {
    state.mfdPage = idx;
    const titles = [`${cfg.mfdTitlePrefix} • RACE`, `${cfg.mfdTitlePrefix} • TYRE`, `${cfg.mfdTitlePrefix} • ERS`];
    document.getElementById('mfd-page-title').textContent = titles[idx];
    for (let i = 0; i < 3; i++) {
      const page = document.getElementById(`mfd-page-${i}`);
      const tab = document.getElementById(`tab-mfd-${i}`);
      if (i === idx) {
        page.classList.remove('hidden');
        tab.className = `px-gutter-xs py-gutter-xs rounded-sm ${cfg.mfdTabActive} font-label text-label-sm`;
      } else {
        page.classList.add('hidden');
        tab.className = 'px-gutter-xs py-gutter-xs rounded-sm bg-dark-surface-container text-dark-on-surface-variant font-label text-label-sm';
      }
    }
    wsClient.sendEvent('mfd', idx);
  }

  function cycleRotary(idx) {
    triggerSelectionHaptic();
    const r = cfg.rotaries[idx];
    state.rotaryIdx[idx] = (state.rotaryIdx[idx] + 1) % r.modes.length;
    const val = r.modes[state.rotaryIdx[idx]];
    document.getElementById(`val-rotary-${idx}`).textContent = val;
    document.getElementById(`dial-rotary-${idx}`).style.transform = `rotate(${state.rotaryIdx[idx] * 45}deg)`;
    if (idx === 2) {
      setMfdPage(state.mfdPage === 1 ? 0 : 1);
    }
    wsClient.sendEvent('rotary', { dial: r.key, value: val });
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

  document.getElementById('btn-exit-menu').addEventListener('click', () => {
    triggerHaptic('light');
    navigate('menu');
  });

  document.getElementById('btn-hud-zero').addEventListener('click', async () => {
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

  document.getElementById('btn-gear-down').addEventListener('click', () => {
    triggerHaptic('medium');
    wsClient.sendEvent('gear_down', true);
  });

  document.getElementById('btn-gear-up').addEventListener('click', () => {
    triggerHaptic('medium');
    wsClient.sendEvent('gear_up', true);
  });

  document.getElementById('btn-neutral').addEventListener('click', () => {
    triggerHaptic('light');
    wsClient.sendEvent('neutral', true);
  });

  document.getElementById('btn-mfd').addEventListener('click', () => {
    triggerHaptic('light');
    setMfdPage((state.mfdPage + 1) % 3);
  });

  [0, 1, 2].forEach((i) => {
    document.getElementById(`tab-mfd-${i}`).addEventListener('click', () => {
      triggerHaptic('light');
      setMfdPage(i);
    });
    document.getElementById(`rotary-btn-${i}`).addEventListener('click', () => cycleRotary(i));
  });

  const mixPlusBtn = document.getElementById('btn-mixplus');
  if (mixPlusBtn) mixPlusBtn.addEventListener('click', () => cycleRotary(0));

  document.getElementById('btn-ack').addEventListener('click', () => {
    triggerHaptic('light');
    wsClient.sendEvent('ack', true);
    state.ackTimer = Date.now() + 1800;
    const banner = document.getElementById('lcd-status-banner');
    banner.textContent = 'BOX THIS LAP • CONFIRMED';
    setTimeout(() => {
      if (banner.isConnected) updateBanner();
    }, 1850);
  });

  document.getElementById('btn-bbal-minus').addEventListener('click', () => {
    triggerSelectionHaptic();
    state.bbal = Math.max(50, state.bbal - 1);
    document.getElementById('val-bbal').textContent = `${state.bbal}%`;
    wsClient.sendEvent('bbal', { dir: '-', value: state.bbal });
  });

  document.getElementById('btn-bbal-plus').addEventListener('click', () => {
    triggerSelectionHaptic();
    state.bbal = Math.min(70, state.bbal + 1);
    document.getElementById('val-bbal').textContent = `${state.bbal}%`;
    wsClient.sendEvent('bbal', { dir: '+', value: state.bbal });
  });

  document.getElementById('btn-diff-minus').addEventListener('click', () => {
    triggerSelectionHaptic();
    state.diff = Math.max(50, state.diff - 5);
    document.getElementById('val-diff').textContent = `${state.diff}%`;
    wsClient.sendEvent('diff', { dir: '-', value: state.diff });
  });

  document.getElementById('btn-diff-plus').addEventListener('click', () => {
    triggerSelectionHaptic();
    state.diff = Math.min(100, state.diff + 5);
    document.getElementById('val-diff').textContent = `${state.diff}%`;
    wsClient.sendEvent('diff', { dir: '+', value: state.diff });
  });

  container.querySelectorAll('[data-flag]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const flag = btn.getAttribute('data-flag');
      state.flags[flag] = !state.flags[flag];
      triggerHaptic('medium');
      wsClient.sendEvent(flag, state.flags[flag]);
      btn.classList.toggle('ring-2', state.flags[flag]);
      btn.classList.toggle('ring-white', state.flags[flag]);
    });
  });

  // Connect WebSocket & stream 60Hz gyro steering + pedals
  wsClient.connect({ autoReconnect: true });

  const unsubStatus = wsClient.onStatus((status) => {
    const dot = document.getElementById('ws-dot');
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
      const el = document.getElementById('val-rotary-1');
      if (el) el.textContent = data.ersMode;
    }
    if (typeof data.fuel === 'number') state.fuel = `${data.fuel >= 0 ? '+' : ''}${data.fuel.toFixed(2)} LP`;
    if (Array.isArray(data.tyreTemps) && data.tyreTemps.length === 4) state.tyreTemps = data.tyreTemps;
    if (typeof data.tyreCompound === 'string') {
      state.tyreCompound = data.tyreCompound;
      const el = document.getElementById('val-rotary-2');
      if (el) el.textContent = data.tyreAge > 0 ? `${data.tyreCompound} • ${data.tyreAge}L` : data.tyreCompound;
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
      const el = document.getElementById('val-rotary-0');
      if (el) el.textContent = data.mix;
    }
    if (typeof data.lastLap === 'string') state.lastLap = data.lastLap;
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
  updateLcd();

  return () => {
    motionSteer.stop(onMotionSample);
    unsubStatus();
    unsubTelemetry();
    wsClient.disconnect();
  };
}
