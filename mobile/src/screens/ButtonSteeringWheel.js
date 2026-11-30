import { createTelemetryHaptics, triggerHaptic, triggerSelectionHaptic } from '../services/haptics.js';
import { ButtonSteerController } from '../services/buttonSteer.js';
import { createPedalAnimator } from '../services/pedalAnimator.js';
import { getSettings, saveSettings } from '../services/storage.js';
import { wsClient } from '../services/wsClient.js';

const TEAM_THEME = {
  w11: {
    ambientClass: 'apple-ambient-w11',
    heroGlowClass: 'hero-silk-glow-w11',
    gearBoxClass: 'apple-gear-box apple-gear-box-w11',
    waveColorA: '#00D2BE',
    waveColorB: '#38BDF8',
    waveStroke: 'rgba(0, 210, 190, 0.50)',
    tag: 'W11',
    tagClass: 'text-petronas-teal'
  },
  sf1000: {
    ambientClass: 'apple-ambient',
    heroGlowClass: 'hero-silk-glow',
    gearBoxClass: 'apple-gear-box',
    waveColorA: '#FF1744',
    waveColorB: '#FF5252',
    waveStroke: 'rgba(255, 82, 110, 0.56)',
    tag: 'SF1000',
    tagClass: 'text-shift-red'
  },
  mcl35: {
    ambientClass: 'apple-ambient-mcl35',
    heroGlowClass: 'hero-silk-glow-mcl35',
    gearBoxClass: 'apple-gear-box apple-gear-box-mcl35',
    waveColorA: '#FF8000',
    waveColorB: '#FFBA20',
    waveStroke: 'rgba(255, 160, 40, 0.54)',
    tag: 'MCL35',
    tagClass: 'text-dark-tertiary'
  }
};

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

function renderTickMarks() {
  return Array.from({ length: 10 }, () => '<span class="w-3 border-t border-dark-on-surface-variant"></span>').join('');
}

export function renderButtonSteeringWheel(container, navigate) {
  const settings = getSettings();
  const cfg = TEAM_THEME[settings.team] || TEAM_THEME.w11;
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
    ersPct: 100,
    drs: false,
    drsAllowed: false,
    ovt: false,
    pit: false,
    connected: false,
    stratIdx: 1,
    hppIdx: 1
  };

  const stratModes = ['LEAN', 'STD', 'RICH', 'MAX'];
  const hppModes = ['NONE', 'MED', 'HOTLAP', 'OVT'];
  const pedalAnimator = createPedalAnimator({ getThrottle: () => state.throttle, getBrake: () => state.brake });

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
          <span class="hidden sm:inline-block font-sf text-body-md text-dark-on-surface-variant">Button Controller</span>
          <span class="hidden md:inline-block text-[11px] font-semibold tracking-wider uppercase ${cfg.tagClass}">${cfg.tag}</span>
        </div>

        <!-- Center Session Segmented Pill -->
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

        <!-- Right Status + Mode + Settings -->
        <div class="flex items-center gap-gutter-xs sm:gap-gutter-sm shrink-0">
          <button id="btn-toggle-hud-mode" type="button" class="px-2.5 h-7 rounded-full apple-glass-pill font-sf text-[11px] uppercase active:scale-95"></button>
          <span class="inline-flex items-center gap-gutter-xs px-gutter-xs py-gutter-xs font-sf text-body-md text-dark-on-surface">
            <span id="ws-dot" class="inline-block w-2.5 h-2.5 rounded-full bg-dark-tertiary"></span>
            <span id="ws-label" class="hidden sm:inline">Connecting</span>
          </span>
          <button id="btn-hud-settings" type="button" aria-label="Calibration and UDP Settings" class="w-9 h-9 rounded-full apple-glass-pill flex items-center justify-center text-dark-on-surface active:scale-95 transition-transform">
            <span class="material-symbols-outlined text-title-md" aria-hidden="true">settings</span>
          </button>
        </div>
      </header>

      <!-- MAIN 3-COLUMN BUTTON CONTROLLER ROW -->
      <div class="flex-1 min-h-0 w-full flex items-stretch gap-gutter-sm sm:gap-gutter-md">
        <!-- LEFT THUMB ZONE: STEER LEFT/RIGHT + GEAR DOWN + DRS -->
        <aside aria-label="Button Steering Controls" class="w-40 sm:w-48 shrink-0 apple-liquid-glass rounded-lg p-gutter-sm sm:p-gutter-md flex flex-col justify-between gap-gutter-sm">
          <div class="flex items-center justify-between">
            <span class="font-sf text-label-sm text-dark-on-surface-variant uppercase tracking-wider">STEER</span>
            <span id="steer-dir-label" class="font-sf text-label-sm text-petronas-teal tabular-nums">CENTER</span>
          </div>

          <!-- Large Left / Right Steering Pads -->
          <div class="grid grid-cols-2 gap-gutter-sm flex-1">
            <button id="btn-steer-left" type="button" aria-label="Steer left" class="h-full rounded-lg apple-glass-pill text-dark-on-surface flex flex-col items-center justify-center gap-gutter-xs active:scale-95 transition-all duration-state-change touch-none">
              <span class="material-symbols-outlined text-headline-lg text-petronas-teal" aria-hidden="true">chevron_left</span>
              <span class="font-sf text-label-sm uppercase">LEFT</span>
            </button>

            <button id="btn-steer-right" type="button" aria-label="Steer right" class="h-full rounded-lg apple-glass-pill text-dark-on-surface flex flex-col items-center justify-center gap-gutter-xs active:scale-95 transition-all duration-state-change touch-none">
              <span class="material-symbols-outlined text-headline-lg text-petronas-teal" aria-hidden="true">chevron_right</span>
              <span class="font-sf text-label-sm uppercase">RIGHT</span>
            </button>
          </div>

          <!-- Gear Down & DRS -->
          <div class="grid grid-cols-2 gap-gutter-sm shrink-0">
            <button id="btn-gear-down" type="button" aria-label="Gear down" class="py-gutter-sm rounded-md apple-glass-pill text-dark-on-surface font-sf text-label-lg uppercase active:scale-95 transition-transform duration-state-change flex items-center justify-center gap-0.5">
              <span class="material-symbols-outlined text-title-md" aria-hidden="true">chevron_left</span>
              <span>DN</span>
            </button>
            <button id="btn-drs" type="button" class="py-gutter-sm rounded-md apple-glass-pill text-dark-on-surface font-sf text-label-lg uppercase active:scale-95 transition-transform duration-state-change">
              <span>DRS</span>
            </button>
          </div>
        </aside>

        <!-- CENTER: APPLE LIQUID GLASS TELEMETRY -->
        <section aria-label="Central Telemetry" class="relative flex-1 min-w-0 apple-liquid-glass ${cfg.heroGlowClass} rounded-lg p-gutter-sm sm:p-gutter-md flex flex-col justify-between gap-gutter-xs sm:gap-gutter-sm overflow-hidden">
          <!-- Layered Team Silk Waves -->
          <svg class="absolute inset-x-0 bottom-10 w-full h-36 pointer-events-none" viewBox="0 0 600 140" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id="btnWaveA" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stop-color="${cfg.waveColorA}" stop-opacity="0"></stop>
                <stop offset="35%" stop-color="${cfg.waveColorA}" stop-opacity="0.32"></stop>
                <stop offset="68%" stop-color="${cfg.waveColorB}" stop-opacity="0.44"></stop>
                <stop offset="100%" stop-color="${cfg.waveColorA}" stop-opacity="0"></stop>
              </linearGradient>
            </defs>
            <path d="M0,95 C140,125 220,40 340,75 C450,108 520,50 600,68 L600,140 L0,140 Z" fill="url(#btnWaveA)"></path>
            <path d="M0,95 C140,125 220,40 340,75 C450,108 520,50 600,68" fill="none" stroke="${cfg.waveStroke}" stroke-width="1.5"></path>
          </svg>

          <!-- Semicircular 34-Segment RPM Arc -->
          <div class="relative z-10 w-full flex items-center justify-center shrink-0">
            <svg id="rpm-arc-svg" class="w-full max-w-[540px] h-14 sm:h-16 md:h-20" viewBox="0 0 640 96" aria-label="RPM Arc"></svg>
          </div>

          <!-- SPEED | GEAR | RPM -->
          <div class="relative z-10 grid grid-cols-12 gap-gutter-sm items-center my-auto">
            <div class="col-span-4 flex flex-col items-center">
              <span class="font-sf italic text-label-sm text-dark-on-surface-variant uppercase tracking-wider mb-1">SPEED</span>
              <span id="lcd-speed" class="font-sf-italic text-[32px] sm:text-[40px] md:text-[46px] text-white leading-none tracking-tight tabular-nums">0</span>
              <span class="font-sf italic text-label-sm text-dark-on-surface-variant uppercase mt-1">${speedUnit === 'mph' ? 'MPH' : 'KM/H'}</span>
            </div>

            <div class="col-span-4 flex items-center justify-center">
              <div class="w-20 sm:w-24 h-20 sm:h-24 rounded-lg ${cfg.gearBoxClass} flex flex-col items-center justify-center gap-gutter-xs">
                <span class="font-sf text-label-sm text-dark-on-surface-variant uppercase tracking-wider">GEAR</span>
                <span id="lcd-gear" class="font-sf text-[42px] sm:text-[50px] md:text-[58px] font-semibold text-white tabular-nums leading-none">N</span>
              </div>
            </div>

            <div class="col-span-4 flex flex-col items-center">
              <span class="font-sf italic text-label-sm text-dark-on-surface-variant uppercase tracking-wider mb-1">RPM</span>
              <span id="lcd-rpm" class="font-sf-italic text-[30px] sm:text-[38px] md:text-[44px] text-white leading-none tracking-tight tabular-nums">0</span>
            </div>
          </div>

          <!-- Quick Cockpit Action Pills (OVERTAKE | PIT | MFD) + Compact Info -->
          <div class="relative z-10 flex flex-col gap-gutter-xs shrink-0">
            <div class="grid grid-cols-3 gap-gutter-xs sm:gap-gutter-sm">
              <button id="btn-ovt" type="button" class="rounded-md apple-glass-pill px-gutter-sm py-gutter-xs flex items-center justify-center gap-1.5 text-dark-on-surface active:scale-95 transition-transform">
                <span class="w-2 h-2 rounded-full bg-dark-tertiary"></span>
                <span class="font-sf text-label-sm sm:text-label-lg uppercase">OVERTAKE</span>
              </button>
              <button id="btn-pit" type="button" class="rounded-md apple-glass-pill px-gutter-sm py-gutter-xs flex items-center justify-center gap-1.5 text-dark-on-surface active:scale-95 transition-transform">
                <span class="material-symbols-outlined text-label-lg" aria-hidden="true">garage</span>
                <span class="font-sf text-label-sm sm:text-label-lg uppercase">PIT</span>
              </button>
              <button id="btn-mfd" type="button" class="rounded-md apple-glass-pill px-gutter-sm py-gutter-xs flex items-center justify-center gap-1.5 text-dark-on-surface active:scale-95 transition-transform">
                <span class="material-symbols-outlined text-label-lg" aria-hidden="true">tune</span>
                <span class="font-sf text-label-sm sm:text-label-lg uppercase">MFD</span>
              </button>
            </div>

            <div class="flex items-center justify-between px-1 text-[11px] text-dark-on-surface-variant tabular-nums">
              <span id="lcd-pos">POS --</span>
              <span id="lcd-lap">LAP -- / --</span>
              <span id="lcd-ers" class="text-dark-tertiary">ERS 100%</span>
              <span id="lcd-steer-val">STEER 0.00</span>
            </div>

            <!-- Pro Mode Only: Compact Fuel Mix / ERS Strip -->
            <div id="pro-bottom-strip" class="hidden grid grid-cols-2 gap-gutter-sm pt-gutter-xs border-t border-white/10">
              <button id="btn-rotary-strat" type="button" class="flex items-center justify-between px-gutter-sm py-gutter-xs rounded-md apple-glass-pill active:scale-95">
                <span class="font-sf text-label-sm text-dark-on-surface-variant">FUEL MIX</span>
                <span id="val-strat" class="font-sf text-label-lg text-dark-tertiary tabular-nums">STD</span>
              </button>
              <button id="btn-rotary-hpp" type="button" class="flex items-center justify-between px-gutter-sm py-gutter-xs rounded-md apple-glass-pill active:scale-95">
                <span class="font-sf text-label-sm text-dark-on-surface-variant">ERS MODE</span>
                <span id="val-hpp" class="font-sf text-label-lg text-petronas-teal tabular-nums">MED</span>
              </button>
            </div>
          </div>
        </section>

        <!-- RIGHT THUMB ZONE: GEAR UP + DUAL APPLE BRAKE & THROTTLE GAUGES -->
        <aside aria-label="Brake and Acceleration Controls" class="w-44 sm:w-52 shrink-0 apple-liquid-glass rounded-lg p-gutter-sm sm:p-gutter-md flex flex-col justify-between gap-gutter-sm">
          <button id="btn-gear-up" type="button" aria-label="Gear up" class="w-full py-gutter-sm rounded-full apple-glass-pill text-dark-on-surface font-sf text-label-lg uppercase active:scale-95 transition-transform duration-state-change flex items-center justify-center gap-1">
            <span>GEAR UP</span>
            <span class="material-symbols-outlined text-title-md" aria-hidden="true">chevron_right</span>
          </button>

          <div class="grid grid-cols-2 gap-gutter-sm flex-1">
            <div class="flex flex-col items-center justify-between gap-gutter-xs">
              <span class="font-sf text-label-sm text-dark-on-surface">Brake</span>
              <div id="brake-track" role="slider" tabindex="0" aria-label="Brake level" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" class="relative flex-1 w-full rounded-lg pedal-track-glass overflow-hidden flex flex-col justify-end cursor-ns-resize touch-none">
                <div id="brake-fill" class="w-full h-full brake-apple-fill pedal-fill-gpu rounded-t-md pointer-events-none" style="transform: scaleY(0);"></div>
                <div class="absolute inset-0 pedal-edge-sheen pointer-events-none z-10"></div>
                <div class="absolute inset-0 flex flex-col justify-between py-gutter-md items-center pointer-events-none opacity-40 z-10">
                  ${renderTickMarks()}
                </div>
                <div class="absolute inset-x-0 bottom-gutter-xs flex items-center justify-center pointer-events-none z-20">
                  <span id="brake-pct" class="font-sf-italic text-title-md text-dark-on-surface tabular-nums">0</span>
                </div>
              </div>
            </div>

            <div class="flex flex-col items-center justify-between gap-gutter-xs">
              <span class="font-sf text-label-sm text-dark-on-surface">Throttle</span>
              <div id="throttle-track" role="slider" tabindex="0" aria-label="Throttle level" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" class="relative flex-1 w-full rounded-lg pedal-track-glass overflow-hidden flex flex-col justify-end cursor-ns-resize touch-none">
                <div id="throttle-fill" class="w-full h-full throttle-apple-fill pedal-fill-gpu rounded-t-md pointer-events-none" style="transform: scaleY(0);"></div>
                <div class="absolute inset-0 pedal-edge-sheen pointer-events-none z-10"></div>
                <div class="absolute inset-0 flex flex-col justify-between py-gutter-md items-center pointer-events-none opacity-40 z-10">
                  ${renderTickMarks()}
                </div>
                <div class="absolute inset-x-0 bottom-gutter-xs flex items-center justify-center pointer-events-none z-20">
                  <span id="throttle-pct" class="font-sf-italic text-title-md text-dark-on-surface tabular-nums">0</span>
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </main>
  `;

  // Pre-build 34 semicircular RPM arc segments
  const arcSvg = document.getElementById('rpm-arc-svg');
  const arcSegments = [];
  const RPM_SEGMENTS = 34;
  if (arcSvg) {
    const ns = 'http://www.w3.org/2000/svg';
    const defs = document.createElementNS(ns, 'defs');
    defs.innerHTML = `<filter id="btnRpmGlow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="2.4" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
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
        seg.el.setAttribute('filter', 'url(#btnRpmGlow)');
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
    const proStrip = document.getElementById('pro-bottom-strip');
    if (proStrip) proStrip.classList.toggle('hidden', !isPro);
  }

  function updateSessionBadge() {
    const pill = document.getElementById('session-pill');
    const label = document.getElementById('session-label');
    if (!pill || !label) return;
    const key = SESSION_PILL_CLASSES[state.sessionType] ? state.sessionType : 'STANDBY';
    label.textContent = key;
    pill.className = `inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full ${SESSION_PILL_CLASSES[key]} font-sf text-label-sm uppercase`;
  }

  function updateLcd() {
    const gearText = state.gear === 0 ? 'N' : state.gear === -1 ? 'R' : String(state.gear);
    const displaySpeed = speedUnit === 'mph' ? Math.round(state.speed * 0.621371) : Math.round(state.speed);
    document.getElementById('lcd-gear').textContent = gearText;
    document.getElementById('lcd-speed').textContent = String(displaySpeed);
    document.getElementById('lcd-rpm').textContent = Math.round(state.rpm).toLocaleString('en-US');
    document.getElementById('lcd-pos').textContent = state.position > 0 ? `POS P${state.position}` : 'POS --';
    document.getElementById('lcd-lap').textContent =
      state.lap > 0 ? `LAP ${state.lap} / ${state.totalLaps > 0 ? state.totalLaps : '--'}` : 'LAP -- / --';
    document.getElementById('lcd-ers').textContent = `ERS ${Math.round(state.ersPct)}%`;

    const circuitEl = document.getElementById('top-circuit-readout');
    if (circuitEl) circuitEl.textContent = formatTopVenue(state.track, state.position);

    const drsBtn = document.getElementById('btn-drs');
    if (drsBtn) {
      drsBtn.className = `py-gutter-sm rounded-md ${state.drs ? 'apple-drs-active' : 'apple-glass-pill'} text-dark-on-surface font-sf text-label-lg uppercase active:scale-95 transition-transform duration-state-change`;
    }

    pedalAnimator.kick();
    updateSessionBadge();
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

  const steerCtrl = new ButtonSteerController((val) => {
    state.steering = val;
    const label = document.getElementById('lcd-steer-val');
    if (label) label.textContent = `STEER ${val.toFixed(2)}`;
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
      btn.classList.add('ring-2', 'ring-petronas-teal', 'bg-petronas-teal/20');
      document.getElementById('steer-dir-label').textContent = dir;
      steerCtrl.setDirection(dir);
    };
    const endPad = (e) => {
      e.preventDefault();
      btn.classList.remove('ring-2', 'ring-petronas-teal', 'bg-petronas-teal/20');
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
      if (flag === 'drs') {
        updateLcd();
      } else {
        btn.classList.toggle('ring-2', state[flag]);
        btn.classList.toggle('ring-white', state[flag]);
      }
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
  });

  const unsubTelemetry = wsClient.onTelemetry((data) => {
    if (typeof data.speed === 'number') state.speed = data.speed;
    if (typeof data.gear === 'number') state.gear = data.gear;
    if (typeof data.rpm === 'number') state.rpm = data.rpm;
    if (typeof data.ers === 'number') state.ersPct = data.ers;
    if (typeof data.position === 'number') state.position = data.position;
    if (typeof data.lap === 'number') state.lap = data.lap;
    if (typeof data.totalLaps === 'number' && data.totalLaps > 0) state.totalLaps = data.totalLaps;
    if (typeof data.sessionType === 'string') state.sessionType = data.sessionType;
    if (typeof data.track === 'string') state.track = data.track;
    if (typeof data.drs === 'boolean') state.drs = data.drs;
    if (typeof data.drsAllowed === 'boolean') state.drsAllowed = data.drsAllowed;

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
    pedalAnimator.destroy();
    steerCtrl.stop();
    unsubStatus();
    unsubTelemetry();
    wsClient.disconnect();
  };
}
