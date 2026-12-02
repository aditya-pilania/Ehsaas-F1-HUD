import { getSettings, saveSettings } from '../services/storage.js';
import { triggerHaptic } from '../services/haptics.js';
import { enterFullscreen } from '../services/nativeShell.js';
import { wsClient } from '../services/wsClient.js';

const TEAM_NAMES = {
  w11: 'MERCEDES W11',
  sf1000: 'FERRARI SF1000',
  mcl35: 'MCLAREN MCL35'
};

export function renderCockpitMenu(container, navigate) {
  document.body.className = 'cockpit-ambient text-dark-on-background w-screen h-screen overflow-hidden select-none';
  let settings = getSettings();

  container.innerHTML = `
    <div class="w-full h-full flex items-center justify-center p-gutter-sm sm:p-gutter-md overflow-y-auto">
      <main class="w-full max-w-[820px] flex flex-col gap-gutter-sm sm:gap-gutter-md">
        <!-- Top Brand & UDP Link Status -->
        <header class="flex items-center justify-between gap-gutter-md px-gutter-lg py-gutter-sm rounded-lg liquid-glass">
          <div class="flex items-center gap-gutter-sm">
            <span class="material-symbols-outlined text-headline-lg text-petronas-teal" aria-hidden="true">sports_motorsports</span>
            <div class="flex flex-col">
              <h1 class="font-headline text-title-md text-dark-on-surface uppercase tracking-wider">F1 2020 PITWALL CONTROLLER</h1>
              <span class="font-label text-label-sm text-dark-on-surface-variant">SELECT WHEEL HUD &amp; INPUT SCHEME</span>
            </div>
          </div>

          <div class="flex items-center gap-gutter-md">
            <div class="flex items-center gap-gutter-xs">
              <span id="menu-bridge-dot" role="status" aria-label="PC Bridge Status" class="inline-block w-2.5 h-2.5 rounded-full bg-dark-tertiary"></span>
              <span id="menu-bridge-label" class="font-mono text-mono-sm text-dark-on-surface tabular-nums">CHECKING...</span>
            </div>

            <button id="btn-open-settings" type="button" class="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-sm liquid-glass-sub text-petronas-teal font-label text-label-sm uppercase hover:border-petronas-teal active:scale-95 transition-transform duration-state-change">
              <span class="material-symbols-outlined text-title-md" aria-hidden="true">tune</span>
              <span>CALIBRATION &amp; UDP</span>
            </button>
          </div>
        </header>

        <!-- Main 2-Column Setup Grid -->
        <div class="grid grid-cols-12 gap-gutter-md items-stretch">
          <!-- Left: Team Wheel Selector (7 cols) -->
          <section aria-label="Select Team Steering Wheel" class="col-span-7 rounded-lg liquid-glass p-gutter-md flex flex-col gap-gutter-sm">
            <div class="flex items-center justify-between">
              <h2 class="font-label text-label-lg text-dark-on-surface uppercase tracking-wider">1. TEAM STEERING HUD</h2>
              <span id="selected-team-label" class="font-mono text-mono-sm text-petronas-teal">${TEAM_NAMES[settings.team]}</span>
            </div>

            <div class="grid grid-cols-1 gap-gutter-sm">
              <button id="team-w11" type="button" class="flex items-center justify-between gap-gutter-md p-gutter-sm sm:p-gutter-md rounded-md liquid-glass-sub text-left transition-transform duration-state-change active:scale-95">
                <div class="flex items-center gap-gutter-md">
                  <span class="w-3 h-9 rounded-full bg-petronas-teal"></span>
                  <div class="flex flex-col">
                    <span class="font-headline text-title-md text-dark-on-surface">MERCEDES-AMG W11</span>
                    <span class="font-label text-label-sm text-dark-on-surface-variant">DAS • STRAT / HPP / TYRE • SILVERSTONE</span>
                  </div>
                </div>
                <span class="team-icon material-symbols-outlined text-title-md text-dark-outline" aria-hidden="true">radio_button_unchecked</span>
              </button>

              <button id="team-sf1000" type="button" class="flex items-center justify-between gap-gutter-md p-gutter-sm sm:p-gutter-md rounded-md liquid-glass-sub text-left transition-transform duration-state-change active:scale-95">
                <div class="flex items-center gap-gutter-md">
                  <span class="w-3 h-9 rounded-full bg-shift-red"></span>
                  <div class="flex flex-col">
                    <span class="font-headline text-title-md text-dark-on-surface">FERRARI SF1000</span>
                    <span class="font-label text-label-sm text-dark-on-surface-variant">K1 • BMIG / SLOW • CHARGE / SOC / GRIP</span>
                  </div>
                </div>
                <span class="team-icon material-symbols-outlined text-title-md text-dark-outline" aria-hidden="true">radio_button_unchecked</span>
              </button>

              <button id="team-mcl35" type="button" class="flex items-center justify-between gap-gutter-md p-gutter-sm sm:p-gutter-md rounded-md liquid-glass-sub text-left transition-transform duration-state-change active:scale-95">
                <div class="flex items-center gap-gutter-md">
                  <span class="w-3 h-9 rounded-full bg-dark-tertiary"></span>
                  <div class="flex flex-col">
                    <span class="font-headline text-title-md text-dark-on-surface">MCLAREN MCL35</span>
                    <span class="font-label text-label-sm text-dark-on-surface-variant">OT • PLIM / MIX+ • PAPAYA TELEMETRY</span>
                  </div>
                </div>
                <span class="team-icon material-symbols-outlined text-title-md text-dark-outline" aria-hidden="true">radio_button_unchecked</span>
              </button>
            </div>
          </section>

          <!-- Right: Controller Mode & Connection (5 cols) -->
          <section aria-label="Controller Mode and Telemetry Link" class="col-span-5 rounded-lg liquid-glass p-gutter-md flex flex-col justify-between gap-gutter-sm">
            <div class="flex flex-col gap-gutter-sm">
              <h2 class="font-label text-label-lg text-dark-on-surface uppercase tracking-wider">2. CONTROLLER MODE</h2>

              <div class="grid grid-cols-1 gap-gutter-sm">
                <button id="ctrl-tilt" type="button" class="flex items-center justify-between gap-gutter-sm p-gutter-sm sm:p-gutter-md rounded-md liquid-glass-sub text-left transition-all duration-state-change active:scale-95">
                  <div class="flex items-center gap-gutter-sm">
                    <span class="ctrl-icon material-symbols-outlined text-title-md text-petronas-teal" aria-hidden="true">screen_rotation</span>
                    <div class="flex flex-col">
                      <span class="font-label text-label-lg text-dark-on-surface uppercase">TILT STEERING</span>
                      <span class="font-label text-label-sm text-dark-on-surface-variant">Gyro steer + 0–100% BRK/GAS bars</span>
                    </div>
                  </div>
                  <span class="ctrl-select-icon material-symbols-outlined text-title-md text-dark-outline shrink-0" aria-hidden="true">radio_button_unchecked</span>
                </button>

                <button id="ctrl-buttons" type="button" class="flex items-center justify-between gap-gutter-sm p-gutter-sm sm:p-gutter-md rounded-md liquid-glass-sub text-left transition-all duration-state-change active:scale-95">
                  <div class="flex items-center gap-gutter-sm">
                    <span class="ctrl-icon material-symbols-outlined text-title-md text-dark-on-surface-variant" aria-hidden="true">gamepad</span>
                    <div class="flex flex-col">
                      <span class="font-label text-label-lg text-dark-on-surface uppercase">BUTTON CONTROLS</span>
                      <span class="font-label text-label-sm text-dark-on-surface-variant">◀ / ▶ thumb pads + BRK/GAS bars</span>
                    </div>
                  </div>
                  <span class="ctrl-select-icon material-symbols-outlined text-title-md text-dark-outline shrink-0" aria-hidden="true">radio_button_unchecked</span>
                </button>
              </div>
            </div>

            <!-- PC / Console UDP Connection -->
            <div class="flex flex-col gap-gutter-xs pt-gutter-sm border-t border-dark-outline-variant">
              <div class="flex items-center justify-between">
                <h3 class="font-label text-label-sm text-dark-on-surface-variant uppercase">3. F1 2020 / 2022 UDP &amp; GYRO</h3>
                <button id="btn-edit-udp" type="button" class="font-label text-label-sm text-petronas-teal uppercase">EDIT</button>
              </div>
              <div class="grid grid-cols-3 gap-gutter-xs">
                <div class="col-span-2 bg-dark-surface-container-lowest border border-dark-outline-variant rounded-sm px-gutter-sm py-gutter-xs flex flex-col">
                  <span class="font-label text-label-sm text-dark-on-surface-variant">PC IP</span>
                  <span id="menu-pc-ip" class="font-mono text-mono-sm text-dark-on-surface tabular-nums truncate">${settings.pcIp}</span>
                </div>
                <div class="col-span-1 bg-dark-surface-container-lowest border border-dark-outline-variant rounded-sm px-gutter-sm py-gutter-xs flex flex-col">
                  <span class="font-label text-label-sm text-dark-on-surface-variant">PORT</span>
                  <span id="menu-udp-port" class="font-mono text-mono-sm text-petronas-teal tabular-nums">${settings.udpPort}</span>
                </div>
              </div>
            </div>

            <!-- Launch CTA -->
            <button id="launch-btn" type="button" class="w-full py-gutter-sm sm:py-gutter-md px-gutter-lg rounded-md bg-dark-primary text-dark-on-primary border border-petronas-teal font-headline text-title-md uppercase tracking-wider flex items-center justify-center gap-gutter-sm transition-transform duration-state-change active:scale-95">
              <span class="material-symbols-outlined text-title-md" aria-hidden="true">play_arrow</span>
              <span>LAUNCH COCKPIT</span>
            </button>
          </section>
        </div>
      </main>
    </div>
  `;

  function applySelectionUi() {
    settings = getSettings();
    document.getElementById('selected-team-label').textContent = TEAM_NAMES[settings.team];
    document.getElementById('menu-pc-ip').textContent = settings.pcIp;
    document.getElementById('menu-udp-port').textContent = String(settings.udpPort);

    ['w11', 'sf1000', 'mcl35'].forEach((id) => {
      const el = document.getElementById(`team-${id}`);
      const icon = el.querySelector('.team-icon');
      const selected = id === settings.team;
      el.className = selected
        ? 'flex items-center justify-between gap-gutter-md p-gutter-sm sm:p-gutter-md rounded-md liquid-glass-sub border-2 border-petronas-teal text-left transition-transform duration-state-change active:scale-95'
        : 'flex items-center justify-between gap-gutter-md p-gutter-sm sm:p-gutter-md rounded-md liquid-glass-sub text-left transition-transform duration-state-change active:scale-95';
      icon.textContent = selected ? 'check_circle' : 'radio_button_unchecked';
      icon.className = selected
        ? 'team-icon material-symbols-outlined text-title-md text-petronas-teal'
        : 'team-icon material-symbols-outlined text-title-md text-dark-outline';
    });

    const tiltEl = document.getElementById('ctrl-tilt');
    const btnEl = document.getElementById('ctrl-buttons');
    const isTilt = settings.controlMode === 'tilt';

    const updateCtrlCard = (el, selected) => {
      el.className = selected
        ? 'flex items-center justify-between gap-gutter-sm p-gutter-sm sm:p-gutter-md rounded-md liquid-glass-sub border-2 border-petronas-teal bg-petronas-teal/15 shadow-[0_0_20px_rgba(0,210,190,0.2)] text-left transition-all duration-state-change active:scale-95'
        : 'flex items-center justify-between gap-gutter-sm p-gutter-sm sm:p-gutter-md rounded-md liquid-glass-sub opacity-75 text-left transition-all duration-state-change active:scale-95';
      const icon = el.querySelector('.ctrl-icon');
      const check = el.querySelector('.ctrl-select-icon');
      if (icon) {
        icon.className = selected
          ? 'ctrl-icon material-symbols-outlined text-title-md text-petronas-teal'
          : 'ctrl-icon material-symbols-outlined text-title-md text-dark-on-surface-variant';
      }
      if (check) {
        check.textContent = selected ? 'check_circle' : 'radio_button_unchecked';
        check.className = selected
          ? 'ctrl-select-icon material-symbols-outlined text-title-md text-petronas-teal shrink-0'
          : 'ctrl-select-icon material-symbols-outlined text-title-md text-dark-outline shrink-0';
      }
    };

    updateCtrlCard(tiltEl, isTilt);
    updateCtrlCard(btnEl, !isTilt);
  }

  ['w11', 'sf1000', 'mcl35'].forEach((team) => {
    document.getElementById(`team-${team}`).addEventListener('click', () => {
      triggerHaptic('light');
      saveSettings({ team });
      applySelectionUi();
    });
  });

  document.getElementById('ctrl-tilt').addEventListener('click', () => {
    triggerHaptic('light');
    saveSettings({ controlMode: 'tilt' });
    applySelectionUi();
  });

  document.getElementById('ctrl-buttons').addEventListener('click', () => {
    triggerHaptic('light');
    saveSettings({ controlMode: 'buttons' });
    applySelectionUi();
  });

  document.getElementById('btn-open-settings').addEventListener('click', () => {
    triggerHaptic('light');
    navigate('calibration');
  });

  document.getElementById('btn-edit-udp').addEventListener('click', () => {
    triggerHaptic('light');
    navigate('calibration');
  });

  document.getElementById('launch-btn').addEventListener('click', async () => {
    triggerHaptic('medium');
    await enterFullscreen();
    const latest = getSettings();
    if (latest.controlMode === 'buttons') {
      navigate('button-wheel');
    } else {
      navigate('wheel', { team: latest.team });
    }
  });

  applySelectionUi();

  // Probe PC bridge status
  const dotEl = document.getElementById('menu-bridge-dot');
  const labelEl = document.getElementById('menu-bridge-label');
  wsClient
    .testLink(1200)
    .then((res) => {
      if (!dotEl.isConnected) return;
      const rtt = typeof res === 'object' ? res.rtt : res;
      const authOk = typeof res === 'object' ? res.authOk : true;
      dotEl.className = authOk
        ? 'inline-block w-2.5 h-2.5 rounded-full bg-shift-green'
        : 'inline-block w-2.5 h-2.5 rounded-full bg-dark-tertiary';
      labelEl.textContent = authOk ? `BRIDGE READY (${rtt}MS)` : `PIN NEEDED (${rtt}MS)`;
    })
    .catch(() => {
      if (!dotEl.isConnected) return;
      dotEl.className = 'inline-block w-2.5 h-2.5 rounded-full bg-dark-tertiary';
      labelEl.textContent = 'BRIDGE STANDBY';
    });

  return () => {};
}
