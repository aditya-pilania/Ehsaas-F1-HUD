<div align="center">
  <img src="docs/images/logo.png" alt="Ehsaas F1 HUD Logo" width="120" />
  <h1>Ehsaas F1 HUD</h1>
  <p><strong>Turn your smartphone into a Formula 1 steering wheel &amp; live telemetry HUD for F1 2020.</strong></p>

  <p>
    <a href="https://github.com/aditya-pilania/Ehsaas-F1-HUD/releases">
      <img src="https://img.shields.io/github/v/release/aditya-pilania/Ehsaas-F1-HUD?color=00D2BE&label=Download%20Release&style=for-the-badge" alt="Latest Release" />
    </a>
    <img src="https://img.shields.io/badge/Game-F1%202020-E10600?style=for-the-badge" alt="F1 2020" />
    <img src="https://img.shields.io/badge/Platform-Android%20%7C%20Windows-191C21?style=for-the-badge" alt="Platforms" />
  </p>
</div>

---

**Ehsaas F1 HUD** turns your phone into a low-latency Formula 1 steering wheel with a 15-LED RPM shift bar, live F1 2020 telemetry (track, weather, DRS availability, tyre temps &amp; compound, ERS, fuel, delta, FIA flags), and precision gravity-roll tilt or thumb-pad steering—no expensive wheel base required.

## Live HTML HUD Showcase

### Cockpit Menu &amp; Calibration Settings
<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/images/screen-menu.png" alt="Cockpit Menu" width="100%" /><br />
      <sub><strong>Cockpit Menu</strong> — Team Wheel &amp; Input Mode Selector</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/images/screen-calibration.png" alt="Calibration &amp; UDP Settings" width="100%" /><br />
      <sub><strong>Calibration &amp; UDP</strong> — Gyro Lock, Deadzone, Sensitivity, MPH/KMH &amp; Bridge IP</sub>
    </td>
  </tr>
</table>

### Steering Wheel &amp; Button Control HUDs
<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/images/screen-w11.png" alt="Mercedes-AMG W11 Steering Wheel" width="100%" /><br />
      <sub><strong>Mercedes-AMG W11</strong> — Petronas Teal Tilt Steering HUD</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/images/screen-sf1000.png" alt="Ferrari SF1000 Steering Wheel" width="100%" /><br />
      <sub><strong>Ferrari SF1000</strong> — Racing Crimson Tilt Steering HUD</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/images/screen-mcl35.png" alt="McLaren MCL35 Steering Wheel" width="100%" /><br />
      <sub><strong>McLaren MCL35</strong> — Papaya Amber &amp; Blue Tilt Steering HUD</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/images/screen-buttons.png" alt="Button Controls HUD" width="100%" /><br />
      <sub><strong>Button Controls HUD</strong> — Left/Right Thumb Steering Pads</sub>
    </td>
  </tr>
</table>

### Cockpit Modes &amp; Features
| Mode | Highlights |
| :--- | :--- |
| **Mercedes-AMG W11** | Petronas Teal Liquid Glass, `DAS`, `DRS` (ready/open glow), `OVT`, `BBAL`, `DIFF`, `STRAT` / `HPP` / `TYRE` rotaries, 3-tab MFD |
| **Ferrari SF1000** | Racing Crimson Liquid Glass, `K1`, `DRS`, `BMIG`, `SLOW`, `DIFF`, `CHARGE` / `SOC` / `TYRE` rotaries |
| **McLaren MCL35** | Papaya Amber &amp; Blue Liquid Glass, `OT`, `PLIM`, `MIX+`, `DIFF`, `FUEL MIX` / `ERS MODE` / `TYRE` rotaries |
| **Button Controls HUD** | Wide `LEFT` / `RIGHT` thumb steering pads with smooth 60Hz steering ramps + wide `BRK` / `GAS` bars |
| **Calibration &amp; Units** | Gravity-roll tilt sensor, `90° / 120° / 180° / 270°` lock angles, live tilt preview bar, `KM/H` or `MPH` toggle, `ZERO` re-center |

---

## How to Play (No Coding Required)

1. **Install on Your Phone (Android)**
   - Download **`Ehsaas-F1-Wheel.apk`** from [**Releases**](https://github.com/aditya-pilania/Ehsaas-F1-HUD/releases) and install it.
2. **Start the PC Bridge (Windows)**
   - Install the [**ViGEmBus Driver**](https://github.com/nefarius/ViGEmBus/releases) once (emulates a hardware Xbox 360 controller on Windows).
   - Download **`Ehsaas-F1-Bridge.exe`** from [**Releases**](https://github.com/aditya-pilania/Ehsaas-F1-HUD/releases) and double-click it.
   - Note the local Wi-Fi IP address printed in the console (e.g. `192.168.1.42`).
3. **Enable UDP Telemetry in F1 2020**
   - Go to **F1 2020 → Settings → Telemetry Settings**:
     - **UDP Telemetry:** `On`
     - **UDP IP Address:** `127.0.0.1`
     - **UDP Port:** `20777`
     - **UDP Send Rate:** `60Hz`
     - **UDP Format:** `2020`
4. **Connect &amp; Race**
   - Connect your phone and PC to the **same Wi-Fi**.
   - Open **Ehsaas F1 Wheel** → **CALIBRATION &amp; UDP** → enter your PC IP → tap **TEST LINK** (`PING XMS • OK`).
   - Pick your **KM/H or MPH** unit, **Lock Angle** (default `120°`), tap **ZERO GYRO** while holding the phone comfortably, then hit **LAUNCH COCKPIT**.

### Recommended F1 2020 Controller Bindings
| HUD Button | Virtual Xbox 360 Input | F1 2020 Action |
| :--- | :--- | :--- |
| `UP ▶` / `◀ DN` | `RB` / `LB` | Gear Up / Gear Down |
| `DRS` | `Y` | Activate DRS |
| `PIT` / `PLIM` | `X` | Pit Limiter |
| `OVT` / `K1` / `OT` | `B` | Overtake / ERS |
| `MFD` | `D-Pad Right` | Open / Cycle MFD |
| `ACK` | `A` | Confirm / Pit Ack |
| `BBAL` / `DIFF` | `D-Pad Left / Right` | Adjust Brake Bias / Diff |
| `STRAT` / `TYRE` | `D-Pad Up / Down` | Navigate MFD Fuel / Tyre |
| `N` (Neutral) | `Left Thumb Click (L3)` | Neutral / Clutch (custom) |

---

## Architecture &amp; Security

- **100% Local LAN:** All WebSocket (`8080`) and UDP (`20777`) traffic stays on your local Wi-Fi network—no cloud servers or external tracking.
- **Input Sanitization:** Axes are clamped (`[-1.0, 1.0]` steering, `[0, 100]` pedals) and malformed packets are safely ignored.

```text
├── mobile/                        # Capacitor 6 + Vite + Tailwind CSS mobile app
│   ├── src/
│   │   ├── screens/               # CockpitMenu, CalibrationSettings, WheelHud, ButtonSteeringWheel
│   │   └── services/              # motion.js (60Hz gravity-roll), buttonSteer.js, wsClient.js, haptics.js, storage.js
│   └── capacitor.config.json      # Landscape & edge-to-edge StatusBar configuration
├── pc-bridge/
│   ├── src/                       # Node.js WebSocket (8080) + F1 2020 UDP (20777) + ViGEmBus bridge
│   ├── test/                      # Unit & integration tests (Packets 1, 2, 6, 7 + WS/UDP flow)
│   └── windows-exe/               # Standalone Python + vgamepad bridge compiled to .exe via PyInstaller
└── .github/workflows/build.yml    # CI workflow: tests bridge, builds Android APK & Windows EXE, publishes Release
```

## Developer Guide

```bash
# 1. Mobile Web / Capacitor App
cd mobile && npm install
npm run dev -- --host   # Live LAN preview
npm run build           # Production bundle

# 2. PC Bridge Tests & Server
cd pc-bridge && npm install
npm test                # Runs F1 2020 UDP parser & WS/UDP integration tests
npm start               # Starts ws://0.0.0.0:8080 and UDP 0.0.0.0:20777
```
