# Ehsaas F1 2020 Mobile Steering Wheel & PC Companion Bridge

Complete mobile steering wheel & telemetry HUD (Capacitor + Vite) paired with a Windows PC Companion Bridge (`ws://0.0.0.0:8080`, F1 2020 UDP `20777`, ViGEmBus virtual controller).

## Architecture

- **`mobile/`** — Vite + Tailwind CSS + Capacitor 6 app targeting **Android** and **iOS**, locked to landscape fullscreen mode.
  - `CockpitMenu`: Team wheel selector (`W11`, `SF1000`, `MCL35`), controller mode (`Tilt Steering` vs `Button Controls`), live bridge status, and launch CTA.
  - `CalibrationSettings`: Gyro lock angle (`180°` / `270°` / `360°`), deadzone (`0–15%`), sensitivity (`0.5x–2.0x`), zero-gyro calibration, haptics toggle, PC IP, F1 UDP port (`20777`), Bridge WS port (`8080`), telemetry rate (`20/30/60 Hz`), and `TEST LINK` ping. All persisted in `localStorage`.
  - `WheelHud` (`W11SteeringWheel`, `SF1000SteeringWheel`, `MCL35SteeringWheel`): 60Hz `@capacitor/motion` gyroscope steering, 0–100% vertical `BRK` / `GAS` bars, `◀ DN` / `UP ▶` paddles, team-specific buttons (`DRS`, `PIT`/`PLIM`, `OVT`/`K1`/`OT`, `MFD`/`PAGE`, `N`, `BBAL`/`BMIG`, `DIFF`, rotary dials), 15-LED RPM shift bar, and live F1 2020 LCD telemetry.
  - `ButtonSteeringWheel`: Smooth 60Hz steering ramps from `LEFT` / `RIGHT` thumb pads + vertical `BRK` / `GAS` bars and cockpit controls.
- **`pc-bridge/`** — Node.js companion server:
  - Listens for F1 2020 UDP telemetry on port `20777` (Packet ID 2 Lap Data, Packet ID 6 Car Telemetry, Packet ID 7 Car Status).
  - Broadcasts live `speed`, `gear`, `rpm`, `throttle`, `brake`, `drs`, `ers`, `fuel`, and `tyreTemps` over WebSocket (`ws://0.0.0.0:8080`).
  - Feeds incoming steering, `BRK`, `GAS`, gear shifts, and button events into a Windows **ViGEmBus** virtual Xbox 360 controller (`vigemclient`).

---

## 1. PC Companion Bridge Setup (Windows)

1. **Install ViGEmBus Driver** (required so F1 2020 detects the phone as a controller):
   - Download and install the latest **ViGEmBus** setup from: <https://github.com/nefarius/ViGEmBus/releases>
2. **Install & Start the Bridge**:
   ```powershell
   cd pc-bridge
   npm install
   npm start
   ```
   The terminal will display your PC's LAN IP (e.g. `ws://192.168.1.42:8080`).
3. **Configure F1 2020 Telemetry**:
   - In F1 2020: **Settings → Telemetry Settings**:
     - **UDP Telemetry**: `On`
     - **UDP Broadcast Mode**: `Off` (or `On` if sharing)
     - **UDP IP Address**: `127.0.0.1`
     - **UDP Port**: `20777`
     - **UDP Send Rate**: `60Hz`
     - **UDP Format**: `2020`
   - Ensure Windows Firewall allows Node.js on TCP port `8080` and UDP port `20777` for your local network.

---

## 2. Mobile App Setup (Capacitor + Vite)

### Quick Browser / Local Network Test
```powershell
cd mobile
npm install
npm run dev -- --host
```
Open the shown LAN URL on your phone, tap **CALIBRATION & UDP**, enter your PC's LAN IP, tap **TEST LINK**, and launch!

### Build & Install on Android / iOS
```powershell
cd mobile
npm install
npm run build

# Add native platforms (first time only)
npx cap add android
npx cap add ios

# Sync web assets & plugins
npx cap sync
```

#### Android Landscape Lock
In `mobile/android/app/src/main/AndroidManifest.xml`, ensure the `<activity>` tag includes:
```xml
android:screenOrientation="sensorLandscape"
```
Then open in Android Studio to build & install to your phone:
```powershell
npx cap open android
```

#### iOS Landscape Lock & Motion Permissions
In `mobile/ios/App/App/Info.plist`, set `UISupportedInterfaceOrientations` to `UIInterfaceOrientationLandscapeLeft` and `UIInterfaceOrientationLandscapeRight`.
Then open in Xcode:
```powershell
npx cap open ios
```
