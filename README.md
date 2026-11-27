<div align="center">
  <img src="docs/images/logo.jpg" alt="Ehsaas F1 HUD Logo" width="140" />
  <h1>Ehsaas F1 HUD</h1>
  <p><strong>Turn your phone into a Formula 1 steering wheel &amp; live telemetry display for F1 2020.</strong></p>

  <p>
    <a href="https://github.com/aditya-pilania/Ehsaas-F1-HUD/releases">
      <img src="https://img.shields.io/github/v/release/aditya-pilania/Ehsaas-F1-HUD?color=00D2BE&label=Download%20Release&style=for-the-badge" alt="Latest Release" />
    </a>
    <img src="https://img.shields.io/badge/Game-F1%202020-E10600?style=for-the-badge" alt="F1 2020" />
    <img src="https://img.shields.io/badge/Platform-Android%20%7C%20iOS%20%7C%20Windows-191C21?style=for-the-badge" alt="Platforms" />
  </p>
</div>

---

I built **Ehsaas F1 HUD** so you can experience Formula 1 sim racing with a real team steering wheel, 15-LED RPM shift lights, live tyre &amp; ERS telemetry, and responsive tilt or thumb-pad steering right on your smartphone—no expensive wheel base required.

## HUD Showcase

<div align="center">
  <img src="docs/images/hud-w11.png" alt="Mercedes W11 Steering Wheel HUD" width="100%" />
  <br /><br />
  <img src="docs/images/hud-overview.png" alt="Ehsaas F1 HUD Overview" width="100%" />
</div>

### Included Cockpit Modes
| Mode | Style &amp; Controls |
| :--- | :--- |
| **Mercedes-AMG W11** | Petronas Teal Liquid Glass, `DAS`, `DRS`, `OVT`, `BBAL`, `DIFF`, `STRAT` / `HPP` / `TYRE` rotaries, 3-tab MFD |
| **Ferrari SF1000** | Racing Crimson Liquid Glass, `K1`, `DRS`, `BMIG`, `SLOW`, `DIFF`, `CHARGE` / `SOC` / `GRIP` rotaries |
| **McLaren MCL35** | Papaya Amber &amp; Blue Liquid Glass, `OT`, `PLIM`, `MIX+`, `DIFF`, `FUEL MIX` / `ERS MODE` / `TYRE` rotaries |
| **Button Controls HUD** | Edge-to-edge `LEFT` / `RIGHT` thumb steering pads with smooth 60Hz steering ramps + `BRK` / `GAS` bars |

---

## How to Play (For Users — No Coding Required)

You don't need VS Code, Node.js, or any developer tools. Just download the release files and race:

1. **Install on Your Phone (Android)**
   - Go to the [**Releases**](https://github.com/aditya-pilania/Ehsaas-F1-HUD/releases) page and download **`Ehsaas-F1-Wheel.apk`**.
   - Tap the file on your phone to install **Ehsaas F1 Wheel**.
2. **Start the PC Bridge (Windows)**
   - Install the [**ViGEmBus Driver**](https://github.com/nefarius/ViGEmBus/releases) once (so Windows detects your phone as an Xbox 360 wheel &amp; pedal controller).
   - Download **`Ehsaas-F1-Bridge.exe`** from [**Releases**](https://github.com/aditya-pilania/Ehsaas-F1-HUD/releases) and double-click it.
   - A window will open showing your PC's Wi-Fi IP address (for example: `192.168.1.42`).
3. **Enable Telemetry in F1 2020**
   - Open **F1 2020 → Settings → Telemetry Settings**:
     - **UDP Telemetry**: `On`
     - **UDP IP Address**: `127.0.0.1`
     - **UDP Port**: `20777`
     - **UDP Send Rate**: `60Hz`
     - **UDP Format**: `2020`
4. **Connect &amp; Drive**
   - Make sure your phone and PC are on the **same Wi-Fi**.
   - Open **Ehsaas F1 Wheel** → tap **CALIBRATION &amp; UDP** → enter the PC IP shown by `Ehsaas-F1-Bridge.exe` → tap **TEST LINK** (`PING XMS • OK`).
   - Tap **Back**, choose your **Team Wheel** and **Controller Mode** (`Tilt` or `Button`), and hit **LAUNCH COCKPIT**.

> **Tip:** In **Tilt Steering**, hold your phone comfortably in landscape and tap **ZERO GYRO** in Calibration Settings to lock your center angle. You can also tune **Lock Angle** (`180°` / `270°` / `360°`), **Deadzone**, **Sensitivity**, and **Haptics**.

---

## Developer Guide

### Repository Structure
```text
├── mobile/                        # Capacitor 6 + Vite + Tailwind CSS mobile app
│   ├── src/
│   │   ├── screens/               # CockpitMenu, CalibrationSettings, WheelHud, ButtonSteeringWheel
│   │   └── services/              # motion.js (60Hz gyro), buttonSteer.js, wsClient.js, haptics.js, storage.js
│   └── capacitor.config.json      # Landscape & fullscreen Capacitor configuration
├── pc-bridge/
│   ├── src/                       # Node.js WebSocket (8080) + F1 2020 UDP (20777) + ViGEmBus bridge
│   ├── test/                      # Unit & integration tests (UDP parser + concurrent WS/UDP flow)
│   └── windows-exe/               # Standalone Python + vgamepad bridge compiled to .exe via PyInstaller
└── .github/workflows/build.yml    # CI workflow: tests bridge, builds Android APK & Windows EXE, publishes Release
```

### 1. Run the Mobile App Locally
```bash
cd mobile
npm install
npm run dev -- --host
```
Open the printed LAN URL on your phone's browser to test UI changes live over Wi-Fi.

To build production assets and sync to native Android/iOS projects:
```bash
npm run build
npx cap add android   # first time only
npx cap add ios       # first time only (macOS)
npx cap sync
npx cap open android  # or: npx cap open ios
```
- **Android Landscape Lock**: Ensure `<activity android:screenOrientation="sensorLandscape" ...>` is set in `android/app/src/main/AndroidManifest.xml` (automatically applied in CI).
- **iOS Landscape Lock**: Restrict `UISupportedInterfaceOrientations` in `Info.plist` to `UIInterfaceOrientationLandscapeLeft` and `UIInterfaceOrientationLandscapeRight`.

### 2. Run &amp; Test the PC Companion Bridge (Node.js)
```bash
cd pc-bridge
npm install
npm test      # Runs F1 2020 UDP packet parser & WebSocket/UDP integration tests
npm start     # Starts ws://0.0.0.0:8080 and UDP listener on 0.0.0.0:20777
```
*(Note: On Windows, `vigemclient` is listed under `optionalDependencies` and requires Python + Visual Studio C++ Build Tools to compile from source; for end-user distribution, CI builds `pc-bridge/windows-exe/bridge.py` with `vgamepad` + PyInstaller.)*

### 3. Extending to Other F1 Games (F1 2021 – F1 25)
- **Controller Input**: Already works in newer F1 titles (and Forza / Assetto Corsa) because ViGEmBus emulates a standard Xbox 360 controller.
- **Telemetry LCD**: Update `packetFormat` and byte offsets in `pc-bridge/src/f12020Parser.js` and `pc-bridge/windows-exe/bridge.py` to match the target year's EA/Codemasters UDP specification.
