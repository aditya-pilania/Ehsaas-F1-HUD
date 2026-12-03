import { createTelemetryHaptics, triggerHaptic, triggerSelectionHaptic } from '../services/haptics.js';
import { motionSteer } from '../services/motion.js';
import { createPedalAnimator } from '../services/pedalAnimator.js';
import { getSettings, saveSettings } from '../services/storage.js';
import { wsClient } from '../services/wsClient.js';

const TEAM_CONFIG = {
  w11: {
    ovtId: 'ovt',
    bbalLabel: 'BBAL',
    mixLabel: 'STRAT',
    ambientClass: 'apple-ambient-w11',
    heroGlowClass: 'hero-silk-glow-w11',
    gearBoxClass: 'apple-gear-box apple-gear-box-w11',
    waveColorA: '#00D2BE',
    waveColorB: '#38BDF8',
    waveStroke: 'rgba(0, 210, 190, 0.52)',
    teamTag: 'W11',
    teamTagClass: 'text-petronas-teal'
  },
  sf1000: {
    ovtId: 'k1',
    bbalLabel: 'BMIG',
    mixLabel: 'CHARGE',
    ambientClass: 'apple-ambient',
    heroGlowClass: 'hero-silk-glow',
    gearBoxClass: 'apple-gear-box',
    waveColorA: '#FF1744',
    waveColorB: '#FF5252',
    waveStroke: 'rgba(255, 82, 110, 0.58)',
    teamTag: 'SF1000',
    teamTagClass: 'text-shift-red'
  },
  mcl35: {
    ovtId: 'ot',
    bbalLabel: 'BBAL',
    mixLabel: 'MIX',
    ambientClass: 'apple-ambient-mcl35',
    heroGlowClass: 'hero-silk-glow-mcl35',
    gearBoxClass: 'apple-gear-box apple-gear-box-mcl35',
    waveColorA: '#FF8000',
    waveColorB: '#FFBA20',
    waveStroke: 'rgba(255, 160, 40, 0.55)',
    teamTag: 'MCL35',
    teamTagClass: 'text-dark-tertiary'
  }
};

const MIX_MODES = ['LEAN', 'STD', 'RICH', 'MAX'];
const ERS_MODES = ['NONE', 'MED', 'HOTLAP', 'OVT'];

const SESSION_PILL_CLASSES = {
  RACE: 'apple-race-pill text-dark-on-surface',
  QUALIFYING: 'apple-quali-pill text-dark-on-surface',
  PRACTICE: 'apple-practice-pill text-dark-on-surface',
  STANDBY: 'apple-standby-pill text-dark-on-surface-variant'
};

const TRACK_COUNTRIES = {
  MELBOURNE: 'AUSTRALIA',
  'PAUL RICARD': 'FRANCE',
  SHANGHAI: 'CHINA',
  SAKHIR: 'BAHRAIN',
  'SAKHIR SHORT': 'BAHRAIN',
  CATALUNYA: 'SPAIN',
  MONACO: 'MONACO',
  MONTREAL: 'CANADA',
  SILVERSTONE: 'UK',
  'SILVERSTONE SHORT': 'UK',
  HOCKENHEIM: 'GERMANY',
  HUNGARORING: 'HUNGARY',
  SPA: 'BELGIUM',
  MONZA: 'ITALY',
  SINGAPORE: 'SINGAPORE',
  SUZUKA: 'JAPAN',
  'SUZUKA SHORT': 'JAPAN',
  'ABU DHABI': 'UAE',
  AUSTIN: 'USA',
  'AUSTIN SHORT': 'USA',
  INTERLAGOS: 'BRAZIL',
  'RED BULL RING': 'AUSTRIA',
  SOCHI: 'RUSSIA',
  MEXICO: 'MEXICO',
  BAKU: 'AZERBAIJAN',
  HANOI: 'VIETNAM',
  ZANDVOORT: 'NETHERLANDS'
};

function formatTopVenue(track, position) {
  const posStr = position > 0 ? `P${position}` : 'P--';
  if (!track) return `TRACK UNKNOWN | ${posStr}`;
  const upper = track.toUpperCase();
  const country = TRACK_COUNTRIES[upper] || 'F1';
  return `${country} | ${upper} | ${posStr}`;
}

function formatTyreDisplay(compound) {
  if (!compound) return { code: '-', name: '--', badgeClass: 'border-white/30 text-white/60', textClass: 'text-white/60' };
  const upper = compound.toUpperCase();
  if (upper.includes('SOFT') || upper.includes('SUPER')) {
    return { code: 'S', name: 'Soft', badgeClass: 'border-shift-red text-shift-red', textClass: 'text-shift-red' };
  }
  if (upper.includes('MED')) {
    return { code: 'M', name: 'Medium', badgeClass: 'border-dark-tertiary text-dark-tertiary', textClass: 'text-dark-tertiary' };
  }
  if (upper.includes('HARD') || upper.includes('DRY')) {
    return { code: 'H', name: 'Hard', badgeClass: 'border-slate-200 text-slate-100', textClass: 'text-slate-100' };
  }
  if (upper.includes('INTER')) {
    return { code: 'I', name: 'Inter', badgeClass: 'border-shift-green text-shift-green', textClass: 'text-shift-green' };
  }
  if (upper.includes('WET')) {
    return { code: 'W', name: 'Wet', badgeClass: 'border-sky-400 text-sky-300', textClass: 'text-sky-300' };
  }
  return { code: upper[0] || '-', name: compound, badgeClass: 'border-white/40 text-white/80', textClass: 'text-white/85' };
}

function renderTickMarks() {
  return Array.from({ length: 10 }, () => '<span class="w-4 border-t border-dark-on-surface-variant"></span>').join('');
}

export function renderWheelHud(container, navigate, team = 'w11') {
  const cfg = TEAM_CONFIG[team] || TEAM_CONFIG.w11;
  const settings = getSettings();
  const speedUnit = settings.speedUnit === 'mph' ? 'mph' : 'kmh';

  document.body.className = `${cfg.ambientClass} font-sf text-dark-on-background w-screen h-screen overflow-hidden select-none`;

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
    sessionType: '',
    track: '',
    weather: 'DRY',
    safetyCar: 'NONE',
    fiaFlag: 'NONE',
    pitLimiter: false,
    pitLimit: 60,
    delta: '+0.000',
    ersPct: 0,
    ersMode: 'MED',
    ersHarvest: 0,
    fuelNum: null,
    mixLabel: 'STD',
    lastLap: '--:--.---',
    tyreTemps: [0, 0, 0, 0],
    tyreCompound: '',
    tyreAge: 0,
    bbal: 56,
    diff: 60,
    ackTimer: 0,
    drsAllowed: false,
    connected: false,
    mixIdx: 1,
    ersIdx: 1,
    flags: { drs: false, ovt: false, k1: false, ot: false, pit: false, radio: false }
  };

  container.innerHTML = `
    <main class="w-full h-full max-w-[1280px] mx-auto flex flex-col gap-gutter-sm p-gutter-sm">
      <!-- TOP APPLE LIQUID GLASS HEADER BAR -->
      <header class="w-full apple-liquid-glass rounded-lg px-gutter-md py-gutter-xs flex items-center justify-between gap-gutter-sm shrink-0">
        <div class="flex items-center gap-gutter-sm min-w-0">
          <button id="btn-exit-menu" type="button" title="Back to Cockpit Menu" class="flex items-center gap-1.5 text-dark-on-surface active:scale-95 transition-transform">
            <span class="material-symbols-outlined text-[15px] text-white/45" aria-hidden="true">arrow_back_ios_new</span>
            <span class="brand-italic text-title-md text-dark-on-surface">Ehsaas<sup class="text-[9px] font-normal not-italic text-white/60 ml-0.5">®</sup></span>
          </button>
          <span class="hidden sm:inline-block h-4 w-px bg-dark-outline-variant"></span>
          <span class="hidden sm:inline-block font-sf text-body-md text-dark-on-surface-variant">F1 Controller</span>
          <span class="hidden md:inline-block text-[11px] font-semibold tracking-wider uppercase ${cfg.teamTagClass}">${cfg.teamTag}</span>
        </div>

        <!-- Center Session Segmented Pill (Dynamic RACE / QUALIFYING / PRACTICE | Circuit) -->
        <div class="inline-flex items-center rounded-full apple-glass-pill p-gutter-xs gap-gutter-xs shrink-0">
          <div id="session-pill" class="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full ${SESSION_PILL_CLASSES.STANDBY} font-sf text-label-sm uppercase">
            <span class="material-symbols-outlined text-label-sm" aria-hidden="true">sports_score</span>
            <span id="session-label">STANDBY</span>
          </div>
          <span class="h-4 w-px bg-dark-outline-variant"></span>
          <span class="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs font-sf text-label-lg text-dark-on-surface">
            <span class="material-symbols-outlined text-label-lg text-dark-on-surface-variant" aria-hidden="true">route</span>
            <span id="top-circuit-readout">TRACK UNKNOWN | P--</span>
          </span>
        </div>

        <!-- Right Status + Compact Controls + Settings -->
        <div class="flex items-center gap-gutter-xs sm:gap-gutter-sm shrink-0">
          <button id="btn-toggle-hud-mode" type="button" title="Toggle Casual / Pro Controls" class="hidden md:inline-flex items-center px-2 h-7 rounded-full apple-glass-pill font-sf text-[11px] uppercase text-dark-on-surface-variant active:scale-95"></button>
          <button id="btn-hud-zero" type="button" title="Re-center tilt steering" class="px-2.5 h-7 rounded-full apple-glass-pill font-sf text-[11px] uppercase text-petronas-teal active:scale-95">ZERO</button>

          <span class="inline-flex items-center gap-gutter-xs px-gutter-xs sm:px-gutter-sm py-gutter-xs font-sf text-body-md text-dark-on-surface">
            <span id="ws-dot" class="inline-block w-2.5 h-2.5 rounded-full bg-dark-tertiary"></span>
            <span id="ws-label" class="hidden sm:inline">Connecting</span>
            <span id="steer-readout" class="hidden xl:inline text-[11px] text-white/40 tabular-nums ml-1">0.00</span>
          </span>

          <button id="btn-hud-settings" type="button" aria-label="Calibration and UDP Settings" class="w-9 h-9 rounded-full apple-glass-pill flex items-center justify-center text-dark-on-surface active:scale-95 transition-transform">
            <span class="material-symbols-outlined text-title-md" aria-hidden="true">settings</span>
          </button>
        </div>
      </header>

      <!-- MAIN COCKPIT ROW: BRAKE | CENTER TELEMETRY | THROTTLE -->
      <div class="flex-1 min-h-0 w-full flex items-stretch gap-gutter-sm sm:gap-gutter-md">
        <!-- LEFT SIDEBAR: BRAKE (0-100) -->
        <aside aria-label="Brake Control" class="w-24 sm:w-32 md:w-36 shrink-0 apple-liquid-glass rounded-lg p-gutter-sm sm:p-gutter-md flex flex-col items-center justify-between gap-gutter-xs sm:gap-gutter-sm">
          <span class="font-sf text-label-lg text-dark-on-surface">Brake</span>
          <div id="brake-track" role="slider" tabindex="0" aria-label="Brake level" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" class="relative flex-1 w-full max-w-[96px] rounded-lg pedal-track-glass overflow-hidden flex flex-col justify-end cursor-ns-resize touch-none">
            <div id="brake-fill" class="w-full h-full brake-apple-fill pedal-fill-gpu rounded-t-md pointer-events-none" style="transform: scaleY(0);"></div>
            <div class="absolute inset-0 pedal-edge-sheen pointer-events-none z-10"></div>
            <div class="absolute inset-0 flex flex-col justify-between py-gutter-md items-center pointer-events-none opacity-40 z-10">
              ${renderTickMarks()}
            </div>
            <div class="absolute inset-x-0 bottom-gutter-sm flex items-center justify-center pointer-events-none z-20">
              <span id="brake-pct" class="font-sf-italic text-headline-lg text-dark-on-surface tabular-nums">0</span>
            </div>
          </div>
        </aside>

        <!-- CENTER TELEMETRY COLUMN -->
        <div class="flex-1 min-w-0 flex flex-col gap-gutter-sm">
          <!-- HERO TELEMETRY GLASS CARD -->
          <section aria-label="Primary Telemetry" class="relative flex-1 min-h-0 apple-liquid-glass ${cfg.heroGlowClass} rounded-lg p-2 sm:p-gutter-md flex flex-col justify-between gap-1 sm:gap-gutter-sm overflow-hidden">
            <!-- Layered Team Silk Waves Behind Gear -->
            <svg id="crimson-wave-svg" class="absolute inset-x-0 bottom-8 w-full h-40 pointer-events-none transition-opacity duration-300" viewBox="0 0 600 140" preserveAspectRatio="none" aria-hidden="true">
              <defs>
                <linearGradient id="waveRedA" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stop-color="${cfg.waveColorA}" stop-opacity="0"></stop>
                  <stop offset="35%" stop-color="${cfg.waveColorA}" stop-opacity="0.34"></stop>
                  <stop offset="68%" stop-color="${cfg.waveColorB}" stop-opacity="0.48"></stop>
                  <stop offset="100%" stop-color="${cfg.waveColorA}" stop-opacity="0"></stop>
                </linearGradient>
                <linearGradient id="waveRedB" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stop-color="${cfg.waveColorA}" stop-opacity="0"></stop>
                  <stop offset="45%" stop-color="${cfg.waveColorA}" stop-opacity="0.26"></stop>
                  <stop offset="80%" stop-color="${cfg.waveColorB}" stop-opacity="0.36"></stop>
                  <stop offset="100%" stop-color="${cfg.waveColorA}" stop-opacity="0"></stop>
                </linearGradient>
              </defs>
              <path d="M0,95 C140,125 220,40 340,75 C450,108 520,50 600,68 L600,140 L0,140 Z" fill="url(#waveRedA)"></path>
              <path d="M0,112 C160,72 260,128 390,82 C490,48 545,86 600,78 L600,140 L0,140 Z" fill="url(#waveRedB)"></path>
              <path d="M0,95 C140,125 220,40 340,75 C450,108 520,50 600,68" fill="none" stroke="${cfg.waveStroke}" stroke-width="1.5"></path>
            </svg>

            <!-- Top Gear Controls: GEAR - (left) | space | GEAR + (right) -->
            <div class="relative z-10 w-full flex items-center justify-between shrink-0">
              <button id="btn-gear-down" type="button" aria-label="Gear down" class="rounded-xl apple-glass-pill px-3.5 py-1.5 sm:px-4 sm:py-1.5 flex items-center justify-center font-sf-italic text-label-lg sm:text-title-sm text-dark-on-surface uppercase tracking-wide active:scale-95 transition-transform duration-state-change">
                GEAR -
              </button>
              <button id="btn-gear-up" type="button" aria-label="Gear up" class="rounded-xl apple-glass-pill px-3.5 py-1.5 sm:px-4 sm:py-1.5 flex items-center justify-center font-sf-italic text-label-lg sm:text-title-sm text-dark-on-surface uppercase tracking-wide active:scale-95 transition-transform duration-state-change">
                GEAR +
              </button>
            </div>

            <!-- Wider Semicircular Segmented RPM Arc -->
            <div class="relative z-10 w-full flex flex-col items-center justify-center shrink-0">
              <svg id="rpm-arc-svg" class="w-full max-w-[640px] h-11 sm:h-16 md:h-20" viewBox="0 0 640 96" aria-label="RPM Arc"></svg>
              <span id="lcd-status-banner" class="hidden text-[10px] sm:text-[11px] font-medium tracking-[0.12em] uppercase -mt-2 truncate max-w-full"></span>
            </div>

            <!-- Center 3-Column Readout: SPEED | GEAR | RPM -->
            <div class="relative z-10 flex-1 min-h-0 grid grid-cols-12 gap-gutter-sm items-center px-gutter-sm sm:px-gutter-md">
              <div class="col-span-4 flex flex-col items-center">
                <span class="font-sf italic text-label-sm text-dark-on-surface-variant uppercase tracking-wider mb-0.5">SPEED</span>
                <span id="lcd-speed" class="font-sf-italic text-[34px] sm:text-[44px] md:text-[50px] text-white leading-none tracking-tight tabular-nums">0</span>
                <span id="lcd-speed-unit" class="font-sf italic text-[11px] sm:text-label-sm text-dark-on-surface-variant uppercase mt-0.5">${speedUnit === 'mph' ? 'MPH' : 'KM/H'}</span>
              </div>

              <div class="col-span-4 flex items-center justify-center">
                <div id="gear-box-card" class="w-20 h-20 sm:w-24 sm:h-24 md:w-28 md:h-28 rounded-2xl ${cfg.gearBoxClass} flex flex-col items-center justify-center gap-0.5">
                  <span class="font-sf text-[10px] sm:text-label-sm text-dark-on-surface-variant uppercase tracking-wider">GEAR</span>
                  <span id="lcd-gear" class="font-sf-italic text-[42px] sm:text-[52px] md:text-[60px] font-semibold text-white tabular-nums leading-none">N</span>
                </div>
              </div>

              <div class="col-span-4 flex flex-col items-center">
                <span class="font-sf italic text-label-sm text-dark-on-surface-variant uppercase tracking-wider mb-0.5">RPM</span>
                <span id="lcd-rpm" class="font-sf-italic text-[32px] sm:text-[42px] md:text-[48px] text-white leading-none tracking-tight tabular-nums">0</span>
              </div>
            </div>

            <!-- 4 Liquid Glass Action Pills: DRS | OVERTAKE | ERS | PIT -->
            <div class="relative z-10 grid grid-cols-4 gap-1.5 sm:gap-gutter-sm shrink-0">
              <button id="btn-flag-drs" data-flag="drs" type="button" class="rounded-xl apple-glass-pill px-2 sm:px-gutter-sm py-1.5 flex items-center gap-1.5 sm:gap-gutter-sm text-left active:scale-95 transition-transform duration-state-change">
                <span id="drs-dot" class="inline-block w-2.5 h-2.5 rounded-full bg-white/30 shrink-0"></span>
                <div class="flex flex-col min-w-0">
                  <span class="font-sf text-[11px] sm:text-label-lg text-dark-on-surface uppercase truncate leading-tight">DRS</span>
                  <span id="drs-sub" class="font-sf text-[10px] sm:text-label-sm text-dark-on-surface-variant truncate leading-tight">Off</span>
                </div>
              </button>

              <button id="btn-flag-${cfg.ovtId}" data-flag="${cfg.ovtId}" type="button" class="rounded-xl apple-glass-pill px-2 sm:px-gutter-sm py-1.5 flex items-center gap-1.5 sm:gap-gutter-sm text-left active:scale-95 transition-transform duration-state-change">
                <span id="ovt-dot" class="inline-block w-2.5 h-2.5 rounded-full bg-dark-on-surface shrink-0"></span>
                <div class="flex flex-col min-w-0">
                  <span class="font-sf text-[11px] sm:text-label-lg text-dark-on-surface uppercase truncate leading-tight">OVERTAKE</span>
                  <span id="ovt-sub" class="font-sf text-[10px] sm:text-label-sm text-dark-on-surface-variant truncate leading-tight">Ready</span>
                </div>
              </button>

              <button id="btn-pro-ers" type="button" class="rounded-xl apple-glass-pill px-2 sm:px-gutter-sm py-1.5 flex items-center gap-1.5 sm:gap-gutter-sm text-left active:scale-95 transition-transform duration-state-change">
                <span class="material-symbols-outlined text-title-md text-dark-on-surface shrink-0" aria-hidden="true">bolt</span>
                <div class="flex flex-col min-w-0">
                  <span class="font-sf text-[11px] sm:text-label-lg text-dark-on-surface uppercase truncate leading-tight">ERS</span>
                  <span id="val-pro-ers" class="font-sf text-[10px] sm:text-label-sm text-dark-tertiary truncate leading-tight">MED</span>
                </div>
              </button>

              <button id="btn-flag-pit" data-flag="pit" type="button" class="rounded-xl apple-glass-pill px-2 sm:px-gutter-sm py-1.5 flex items-center gap-1.5 sm:gap-gutter-sm text-left active:scale-95 transition-transform duration-state-change">
                <span class="material-symbols-outlined text-title-md text-dark-on-surface shrink-0" aria-hidden="true">garage</span>
                <div class="flex flex-col min-w-0">
                  <span class="font-sf text-[11px] sm:text-label-lg text-dark-on-surface uppercase truncate leading-tight">PIT</span>
                  <span id="pit-sub" class="font-sf text-[10px] sm:text-label-sm text-dark-on-surface-variant truncate leading-tight">Request</span>
                </div>
              </button>
            </div>

            <!-- Optional Pro Mode Controls Strip (Hidden in Casual mode) -->
            <div id="pro-controls-strip" class="hidden relative z-10 pt-gutter-xs border-t border-white/10 grid grid-cols-6 gap-1.5 shrink-0">
              <div class="apple-glass-pill rounded-md px-2 py-1 flex items-center justify-between gap-1 col-span-2">
                <span class="text-[10px] font-semibold text-white/60 uppercase">${cfg.bbalLabel}</span>
                <div class="flex items-center gap-1">
                  <button id="btn-bbal-minus" type="button" class="w-5 h-5 rounded bg-white/10 text-white text-xs font-bold active:scale-95">-</button>
                  <span id="val-bbal" class="text-[11px] font-semibold text-dark-tertiary tabular-nums w-8 text-center">56%</span>
                  <button id="btn-bbal-plus" type="button" class="w-5 h-5 rounded bg-white/10 text-white text-xs font-bold active:scale-95">+</button>
                </div>
              </div>
              <div class="apple-glass-pill rounded-md px-2 py-1 flex items-center justify-between gap-1 col-span-2">
                <span class="text-[10px] font-semibold text-white/60 uppercase">DIFF</span>
                <div class="flex items-center gap-1">
                  <button id="btn-diff-minus" type="button" class="w-5 h-5 rounded bg-white/10 text-white text-xs font-bold active:scale-95">-</button>
                  <span id="val-diff" class="text-[11px] font-semibold text-petronas-teal tabular-nums w-8 text-center">60%</span>
                  <button id="btn-diff-plus" type="button" class="w-5 h-5 rounded bg-white/10 text-white text-xs font-bold active:scale-95">+</button>
                </div>
              </div>
              <button id="btn-pro-mix" type="button" class="apple-glass-pill rounded-md px-2 py-1 flex items-center justify-between active:scale-95">
                <span class="text-[10px] font-semibold text-white/60 uppercase">${cfg.mixLabel}</span>
                <span id="val-pro-mix" class="text-[11px] font-semibold text-white tabular-nums">STD</span>
              </button>
              <button id="btn-ack" type="button" class="apple-glass-pill rounded-md px-2 py-1 text-[10px] font-semibold text-shift-green uppercase active:scale-95">ACK</button>
            </div>
          </section>

          <!-- LOWER TELEMETRY STRIP: LAP | LAST LAP | DELTA | FUEL | TYRE | ERS -->
          <section aria-label="Race Telemetry Strip" class="apple-liquid-glass rounded-lg px-gutter-sm sm:px-gutter-md py-gutter-xs sm:py-gutter-sm grid grid-cols-6 gap-gutter-xs sm:gap-gutter-sm items-center shrink-0">
            <div class="flex flex-col">
              <span class="font-sf text-[11px] sm:text-label-sm text-dark-on-surface-variant">Lap</span>
              <span id="bottom-lap" class="font-sf-italic text-[13px] sm:text-[15px] font-semibold text-dark-on-surface tabular-nums">-- / --</span>
            </div>

            <div class="flex flex-col">
              <span class="font-sf text-[11px] sm:text-label-sm text-dark-on-surface-variant">Last Lap</span>
              <span id="lcd-lastlap" class="font-sf-italic text-[13px] sm:text-[15px] font-semibold text-dark-on-surface tabular-nums truncate">--:--.---</span>
            </div>

            <div class="flex flex-col">
              <span class="font-sf text-[11px] sm:text-label-sm text-dark-on-surface-variant">Delta</span>
              <span id="lcd-delta" class="font-sf-italic text-[13px] sm:text-[15px] font-semibold text-dark-on-surface-variant tabular-nums">+0.000</span>
            </div>

            <div class="flex flex-col gap-gutter-xs">
              <div class="flex items-center gap-gutter-xs text-dark-on-surface-variant">
                <span class="material-symbols-outlined text-label-sm" aria-hidden="true">local_gas_station</span>
                <span class="font-sf text-[11px] sm:text-label-sm">Fuel</span>
              </div>
              <span id="lcd-fuel" class="font-sf-italic text-[12px] sm:text-label-lg text-dark-on-surface tabular-nums leading-none">--</span>
              <div class="w-full h-1 rounded-full bg-dark-surface-container-highest overflow-hidden">
                <div id="fuel-bar-fill" class="h-full rounded-full bg-dark-on-surface-variant transition-all duration-300" style="width: 0%"></div>
              </div>
            </div>

            <div class="flex flex-col gap-gutter-xs">
              <div class="flex items-center gap-gutter-xs text-dark-on-surface-variant">
                <span class="material-symbols-outlined text-label-sm" aria-hidden="true">tire_repair</span>
                <span class="font-sf text-[11px] sm:text-label-sm">Tyre</span>
              </div>
              <div class="flex items-center gap-gutter-xs">
                <span id="tyre-badge" class="inline-flex items-center justify-center w-5 h-5 rounded-full border border-white/30 text-white/60 font-sf text-[10px] font-bold shrink-0">-</span>
                <span id="tyre-name" class="font-sf-italic text-[12px] sm:text-label-lg text-white/60 truncate">--</span>
              </div>
            </div>

            <div class="flex flex-col gap-gutter-xs">
              <div class="flex items-center gap-gutter-xs text-dark-on-surface-variant">
                <span class="material-symbols-outlined text-label-sm text-dark-tertiary" aria-hidden="true">bolt</span>
                <span class="font-sf text-[11px] sm:text-label-sm">ERS</span>
              </div>
              <span id="lcd-ers-pct" class="font-sf-italic text-[12px] sm:text-label-lg text-dark-on-surface tabular-nums leading-none">0%</span>
              <div class="w-full h-1 rounded-full bg-dark-surface-container-highest overflow-hidden">
                <div id="ers-bar-fill" class="h-full rounded-full bg-dark-tertiary transition-all duration-150" style="width: 0%"></div>
              </div>
            </div>
          </section>
        </div>

        <!-- RIGHT SIDEBAR: THROTTLE (0-100) -->
        <aside aria-label="Throttle Control" class="w-24 sm:w-32 md:w-36 shrink-0 apple-liquid-glass rounded-lg p-gutter-sm sm:p-gutter-md flex flex-col items-center justify-between gap-gutter-xs sm:gap-gutter-sm">
          <span class="font-sf text-label-lg text-dark-on-surface">Throttle</span>
          <div id="throttle-track" role="slider" tabindex="0" aria-label="Throttle level" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" class="relative flex-1 w-full max-w-[96px] rounded-lg pedal-track-glass overflow-hidden flex flex-col justify-end cursor-ns-resize touch-none">
            <div id="throttle-fill" class="w-full h-full throttle-apple-fill pedal-fill-gpu rounded-t-md pointer-events-none" style="transform: scaleY(0);"></div>
            <div class="absolute inset-0 pedal-edge-sheen pointer-events-none z-10"></div>
            <div class="absolute inset-0 flex flex-col justify-between py-gutter-md items-center pointer-events-none opacity-40 z-10">
              ${renderTickMarks()}
            </div>
            <div class="absolute inset-x-0 bottom-gutter-sm flex items-center justify-center pointer-events-none z-20">
              <span id="throttle-pct" class="font-sf-italic text-headline-lg text-dark-on-surface tabular-nums">0</span>
            </div>
          </div>
        </aside>
      </div>
    </main>
  `;

  // Pre-build 34 semicircular segmented shift-light bars matching Stitch reference
  const arcSvg = document.getElementById('rpm-arc-svg');
  const arcSegments = [];
  const RPM_SEGMENTS = 34;
  if (arcSvg) {
    const ns = 'http://www.w3.org/2000/svg';
    const defs = document.createElementNS(ns, 'defs');
    defs.innerHTML = `<filter id="rpmGlow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="2.4" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
    arcSvg.appendChild(defs);

    const radius = 440;
    const centerX = 320;
    const centerY = 460;
    for (let i = 0; i < RPM_SEGMENTS; i++) {
      const t = i / (RPM_SEGMENTS - 1);
      const angle = -0.64 + t * 1.28;
      const cx = centerX + Math.sin(angle) * radius;
      const cy = centerY - Math.cos(angle) * radius;
      const deg = (angle * 180) / Math.PI;
      const rect = document.createElementNS(ns, 'rect');
      rect.setAttribute('x', (cx - 6.5).toFixed(1));
      rect.setAttribute('y', (cy - 3.5).toFixed(1));
      rect.setAttribute('width', '13');
      rect.setAttribute('height', '7');
      rect.setAttribute('rx', '2.5');
      rect.setAttribute('fill', 'rgba(255,255,255,0.12)');
      rect.setAttribute('transform', `rotate(${deg.toFixed(1)} ${cx.toFixed(1)} ${cy.toFixed(1)})`);
      arcSvg.appendChild(rect);
      arcSegments.push({ el: rect, t });
    }
  }
  let lastArcCount = -1;

  function renderShiftArc() {
    const activeCount = Math.min(RPM_SEGMENTS, Math.max(0, Math.round(((state.rpm - 7200) / 5600) * RPM_SEGMENTS)));
    if (activeCount === lastArcCount) return;
    lastArcCount = activeCount;
    for (let i = 0; i < arcSegments.length; i++) {
      const seg = arcSegments[i];
      if (i < activeCount) {
        const color = seg.t < 0.36 ? '#E8EAED' : seg.t < 0.68 ? '#E040FB' : '#FF1744';
        seg.el.setAttribute('fill', color);
        seg.el.setAttribute('filter', 'url(#rpmGlow)');
      } else {
        seg.el.setAttribute('fill', 'rgba(255,255,255,0.12)');
        seg.el.removeAttribute('filter');
      }
    }
  }

  function applyHudMode() {
    const isPro = state.hudMode === 'pro';
    const modeBtn = document.getElementById('btn-toggle-hud-mode');
    if (modeBtn) {
      modeBtn.textContent = isPro ? 'PRO' : 'CASUAL';
      modeBtn.classList.toggle('text-dark-tertiary', isPro);
      modeBtn.classList.toggle('text-dark-on-surface-variant', !isPro);
    }
    const proStrip = document.getElementById('pro-controls-strip');
    if (proStrip) proStrip.classList.toggle('hidden', !isPro);

    // Compact center telemetry in Pro mode so SPEED | GEAR | RPM never tuck behind action pills
    const arc = document.getElementById('rpm-arc-svg');
    if (arc) {
      arc.classList.toggle('h-8', isPro);
      arc.classList.toggle('sm:h-12', isPro);
      arc.classList.toggle('md:h-16', isPro);
      arc.classList.toggle('h-11', !isPro);
      arc.classList.toggle('sm:h-16', !isPro);
      arc.classList.toggle('md:h-20', !isPro);
    }
    const gearBox = document.getElementById('gear-box-card');
    if (gearBox) {
      gearBox.classList.toggle('w-16', isPro);
      gearBox.classList.toggle('h-16', isPro);
      gearBox.classList.toggle('sm:w-20', isPro);
      gearBox.classList.toggle('sm:h-20', isPro);
      gearBox.classList.toggle('md:w-24', isPro);
      gearBox.classList.toggle('md:h-24', isPro);
      gearBox.classList.toggle('w-20', !isPro);
      gearBox.classList.toggle('h-20', !isPro);
      gearBox.classList.toggle('sm:w-24', !isPro);
      gearBox.classList.toggle('sm:h-24', !isPro);
      gearBox.classList.toggle('md:w-28', !isPro);
      gearBox.classList.toggle('md:h-28', !isPro);
    }
    const gearEl = document.getElementById('lcd-gear');
    if (gearEl) {
      gearEl.classList.toggle('text-[34px]', isPro);
      gearEl.classList.toggle('sm:text-[42px]', isPro);
      gearEl.classList.toggle('md:text-[50px]', isPro);
      gearEl.classList.toggle('text-[42px]', !isPro);
      gearEl.classList.toggle('sm:text-[52px]', !isPro);
      gearEl.classList.toggle('md:text-[60px]', !isPro);
    }
    const speedEl = document.getElementById('lcd-speed');
    if (speedEl) {
      speedEl.classList.toggle('text-[28px]', isPro);
      speedEl.classList.toggle('sm:text-[36px]', isPro);
      speedEl.classList.toggle('md:text-[44px]', isPro);
      speedEl.classList.toggle('text-[34px]', !isPro);
      speedEl.classList.toggle('sm:text-[44px]', !isPro);
      speedEl.classList.toggle('md:text-[50px]', !isPro);
    }
    const rpmEl = document.getElementById('lcd-rpm');
    if (rpmEl) {
      rpmEl.classList.toggle('text-[26px]', isPro);
      rpmEl.classList.toggle('sm:text-[34px]', isPro);
      rpmEl.classList.toggle('md:text-[42px]', isPro);
      rpmEl.classList.toggle('text-[32px]', !isPro);
      rpmEl.classList.toggle('sm:text-[42px]', !isPro);
      rpmEl.classList.toggle('md:text-[48px]', !isPro);
    }
  }

  function updateSessionBadge() {
    const pill = document.getElementById('session-pill');
    const label = document.getElementById('session-label');
    if (!pill || !label) return;
    const key = SESSION_PILL_CLASSES[state.sessionType] ? state.sessionType : 'STANDBY';
    label.textContent = key;
    pill.className = `inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full ${SESSION_PILL_CLASSES[key]} font-sf text-label-sm uppercase`;
  }

  function updateBanner() {
    if (Date.now() < state.ackTimer) return;
    const banner = document.getElementById('lcd-status-banner');
    if (!banner) return;

    if (state.safetyCar === 'SC') {
      banner.textContent = 'SAFETY CAR DEPLOYED';
      banner.className = 'text-[10px] sm:text-[11px] font-semibold tracking-[0.12em] text-dark-tertiary uppercase -mt-2 truncate max-w-full';
    } else if (state.safetyCar === 'VSC') {
      banner.textContent = 'VIRTUAL SAFETY CAR';
      banner.className = 'text-[10px] sm:text-[11px] font-semibold tracking-[0.12em] text-dark-tertiary uppercase -mt-2 truncate max-w-full';
    } else if (state.fiaFlag && state.fiaFlag !== 'NONE' && state.fiaFlag !== 'GREEN') {
      banner.textContent = `${state.fiaFlag} FLAG`;
      banner.className = `text-[10px] sm:text-[11px] font-semibold tracking-[0.12em] ${state.fiaFlag === 'RED' ? 'text-shift-red' : 'text-dark-tertiary'} uppercase -mt-2 truncate max-w-full`;
    } else if (state.pitLimiter) {
      banner.textContent = `PIT LIMITER • ${state.pitLimit} KM/H`;
      banner.className = 'text-[10px] sm:text-[11px] font-semibold tracking-[0.12em] text-shift-red uppercase -mt-2 truncate max-w-full';
    } else if (!state.connected) {
      banner.textContent = 'TELEMETRY DISCONNECTED';
      banner.className = 'text-[10px] sm:text-[11px] font-medium tracking-[0.12em] text-white/35 uppercase -mt-2 truncate max-w-full';
    } else {
      banner.textContent = '';
      banner.className = 'hidden';
    }
  }

  function syncActionButtons() {
    const drsBtn = document.getElementById('btn-flag-drs');
    const drsDot = document.getElementById('drs-dot');
    const drsSub = document.getElementById('drs-sub');
    if (drsBtn && drsDot && drsSub) {
      const isOpen = state.flags.drs;
      const isReady = state.drsAllowed && !isOpen;
      drsBtn.className = `rounded-md ${isOpen ? 'apple-drs-active' : 'apple-glass-pill'} px-gutter-xs sm:px-gutter-sm py-gutter-xs flex items-center gap-gutter-xs sm:gap-gutter-sm text-left active:scale-95 transition-transform duration-state-change`;
      drsDot.className = `inline-block w-2.5 h-2.5 rounded-full shrink-0 ${isOpen ? 'bg-shift-green shadow-[0_0_8px_#00E676]' : isReady ? 'bg-shift-green/75' : 'bg-white/30'}`;
      drsSub.textContent = isOpen ? 'Active' : isReady ? 'Ready' : 'Off';
      drsSub.className = `font-sf text-[11px] sm:text-label-sm ${isOpen ? 'text-dark-on-surface' : 'text-dark-on-surface-variant'} truncate`;
    }

    const ovtBtn = document.getElementById(`btn-flag-${cfg.ovtId}`);
    const ovtDot = document.getElementById('ovt-dot');
    const ovtSub = document.getElementById('ovt-sub');
    if (ovtBtn && ovtDot && ovtSub) {
      const ovtOn = state.ersMode === 'OVT' || state.flags[cfg.ovtId];
      ovtBtn.className = `rounded-md apple-glass-pill ${ovtOn ? 'ring-1 ring-dark-tertiary' : ''} px-gutter-xs sm:px-gutter-sm py-gutter-xs flex items-center gap-gutter-xs sm:gap-gutter-sm text-left active:scale-95 transition-transform duration-state-change`;
      ovtDot.className = `inline-block w-2.5 h-2.5 rounded-full shrink-0 ${ovtOn ? 'bg-dark-tertiary shadow-[0_0_8px_#FFBA20]' : 'bg-dark-on-surface'}`;
      ovtSub.textContent = ovtOn ? 'Active' : 'Ready';
    }

    const pitBtn = document.getElementById('btn-flag-pit');
    const pitSub = document.getElementById('pit-sub');
    if (pitBtn && pitSub) {
      const pitOn = state.pitLimiter || state.flags.pit;
      pitBtn.className = `rounded-md apple-glass-pill ${pitOn ? 'ring-1 ring-shift-red' : ''} px-gutter-xs sm:px-gutter-sm py-gutter-xs flex items-center gap-gutter-xs sm:gap-gutter-sm text-left active:scale-95 transition-transform duration-state-change`;
      pitSub.textContent = state.pitLimiter ? 'Limiter' : state.flags.pit ? 'Active' : 'Request';
    }
  }

  function updateLcd() {
    const gearText = state.gear === 0 ? 'N' : state.gear === -1 ? 'R' : String(state.gear);
    const displaySpeed = speedUnit === 'mph' ? Math.round(state.speed * 0.621371) : Math.round(state.speed);
    document.getElementById('lcd-gear').textContent = gearText;
    document.getElementById('lcd-speed').textContent = String(displaySpeed);
    document.getElementById('lcd-rpm').textContent = Math.round(state.rpm).toLocaleString('en-US');

    const lapStr = state.lap > 0 ? `${state.lap} / ${state.totalLaps > 0 ? state.totalLaps : '--'}` : '-- / --';
    const circuitEl = document.getElementById('top-circuit-readout');
    if (circuitEl) circuitEl.textContent = formatTopVenue(state.track, state.position);
    document.getElementById('bottom-lap').textContent = lapStr;

    const deltaEl = document.getElementById('lcd-delta');
    deltaEl.textContent = state.delta;
    deltaEl.className = `font-sf-italic text-[13px] sm:text-[15px] font-semibold tabular-nums ${state.delta.startsWith('-') ? 'text-shift-green' : 'text-dark-on-surface-variant'}`;

    const ersRounded = Math.round(state.ersPct);
    document.getElementById('lcd-ers-pct').textContent = `${ersRounded}%`;
    document.getElementById('ers-bar-fill').style.width = `${ersRounded}%`;

    const fuelEl = document.getElementById('lcd-fuel');
    const fuelBarEl = document.getElementById('fuel-bar-fill');
    if (state.fuelNum !== null) {
      fuelEl.textContent = `${state.fuelNum >= 0 ? '+' : ''}${state.fuelNum.toFixed(1)} LP`;
      fuelBarEl.style.width = `${Math.max(0, Math.min(100, (state.fuelNum / 5) * 100))}%`;
    } else {
      fuelEl.textContent = '--';
      fuelBarEl.style.width = '0%';
    }

    const tyreInfo = formatTyreDisplay(state.tyreCompound);
    const tyreBadge = document.getElementById('tyre-badge');
    const tyreName = document.getElementById('tyre-name');
    if (tyreBadge && tyreName) {
      tyreBadge.textContent = tyreInfo.code;
      tyreBadge.className = `inline-flex items-center justify-center w-5 h-5 rounded-full border font-sf text-[10px] font-bold shrink-0 ${tyreInfo.badgeClass}`;
      tyreName.textContent = state.tyreAge > 0 ? `${tyreInfo.name} (${state.tyreAge}L)` : tyreInfo.name;
      tyreName.className = `font-sf-italic text-[12px] sm:text-label-lg truncate ${tyreInfo.textClass}`;
    }

    document.getElementById('lcd-lastlap').textContent = state.lastLap;
    document.getElementById('val-bbal').textContent = `${Math.round(state.bbal)}%`;
    document.getElementById('val-diff').textContent = `${Math.round(state.diff)}%`;

    document.getElementById('throttle-track').setAttribute('aria-valuenow', String(state.throttle));
    document.getElementById('brake-track').setAttribute('aria-valuenow', String(state.brake));
    pedalAnimator.kick();

    const wave = document.getElementById('crimson-wave-svg');
    if (wave) wave.style.opacity = (0.55 + Math.min(0.45, (state.rpm / 13000) * 0.45)).toFixed(2);

    updateSessionBadge();
    updateBanner();
    syncActionButtons();
    renderShiftArc();
  }

  function initVerticalPedal(trackId, pedal) {
    const track = document.getElementById(trackId);
    let activePointerId = null;
    const updateFromY = (clientY) => {
      const rect = track.getBoundingClientRect();
      const pct = Math.max(0, Math.min(100, Math.round(((rect.bottom - clientY) / rect.height) * 100)));
      state[pedal] = pct;
      pedalAnimator.setDirect(pedal, pct);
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

  onFastTap('btn-hud-settings', () => {
    triggerHaptic('light');
    navigate('calibration');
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
    if (banner) {
      banner.textContent = 'BOX THIS LAP • CONFIRMED';
      banner.className = 'text-[10px] sm:text-[11px] font-semibold tracking-[0.12em] text-shift-green uppercase -mt-2 truncate max-w-full';
      setTimeout(() => {
        if (banner.isConnected) updateBanner();
      }, 1850);
    }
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
      syncActionButtons();
    });
  });

  const processTelemetryHaptics = createTelemetryHaptics();
  const pedalAnimator = createPedalAnimator({ getThrottle: () => state.throttle, getBrake: () => state.brake });

  wsClient.connect({ autoReconnect: true });

  const unsubStatus = wsClient.onStatus((status) => {
    state.connected = status === 'connected';
    const dot = document.getElementById('ws-dot');
    const label = document.getElementById('ws-label');
    if (dot && label) {
      if (status === 'connected') {
        dot.className = 'inline-block w-2.5 h-2.5 rounded-full bg-shift-green';
        label.textContent = 'Connected';
      } else if (status === 'connecting') {
        dot.className = 'inline-block w-2.5 h-2.5 rounded-full bg-dark-tertiary';
        label.textContent = 'Connecting';
      } else if (status === 'auth_error') {
        dot.className = 'inline-block w-2.5 h-2.5 rounded-full bg-shift-red';
        label.textContent = 'Invalid PIN';
      } else {
        dot.className = 'inline-block w-2.5 h-2.5 rounded-full bg-shift-red';
        label.textContent = 'Disconnected';
      }
    }
    updateBanner();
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
    if (typeof data.fuel === 'number') state.fuelNum = data.fuel;
    if (Array.isArray(data.tyreTemps) && data.tyreTemps.length === 4) state.tyreTemps = data.tyreTemps;
    if (typeof data.tyreCompound === 'string') state.tyreCompound = data.tyreCompound;
    if (typeof data.tyreAge === 'number') state.tyreAge = data.tyreAge;
    if (typeof data.drs === 'boolean') state.flags.drs = data.drs;
    if (typeof data.drsAllowed === 'boolean') state.drsAllowed = data.drsAllowed;
    if (typeof data.pitLimiter === 'boolean') state.pitLimiter = data.pitLimiter;
    if (typeof data.pitLimit === 'number' && data.pitLimit > 0) state.pitLimit = data.pitLimit;
    if (typeof data.bbal === 'number' && data.bbal > 0) state.bbal = data.bbal;
    if (typeof data.position === 'number') state.position = data.position;
    if (typeof data.lap === 'number') state.lap = data.lap;
    if (typeof data.totalLaps === 'number' && data.totalLaps > 0) state.totalLaps = data.totalLaps;
    if (typeof data.sessionType === 'string') state.sessionType = data.sessionType;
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
    pedalAnimator.destroy();
    motionSteer.stop(onMotionSample);
    unsubStatus();
    unsubTelemetry();
    wsClient.disconnect();
  };
}
