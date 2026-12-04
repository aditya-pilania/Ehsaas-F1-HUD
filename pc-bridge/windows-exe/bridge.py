import asyncio
import json
import os
import random
import socket
import struct
import threading
import time
import websockets

try:
    from radio_listener import listen_loop
    from radio_voice import speak
    VOICE_AVAILABLE = True
except ImportError:
    VOICE_AVAILABLE = False

WS_PORT = 8080
UDP_PORT = 20777
PAIRING_PIN = os.environ.get("BRIDGE_PIN") or str(random.randint(1000, 9999))
ALLOWED_EVENTS = {
    "gear_up", "gear_down", "drs", "pit", "ovt", "k1", "ot",
    "mfd", "ack", "neutral", "radio", "bbal", "diff", "rotary",
    "dpad_up", "dpad_down", "dpad_left", "dpad_right",
}
FUEL_MIX_LABELS = ["LEAN", "STD", "RICH", "MAX"]
ERS_MODE_LABELS = ["NONE", "MED", "HOTLAP", "OVT"]
WEATHER_LABELS = ["DRY", "CLOUDY", "OVERCAST", "L.RAIN", "H.RAIN", "STORM"]
FIA_FLAG_LABELS = ["NONE", "GREEN", "BLUE", "YELLOW", "RED"]
SESSION_TYPE_LABELS = {
    1: "PRACTICE",
    2: "PRACTICE",
    3: "PRACTICE",
    4: "PRACTICE",
    5: "QUALIFYING",
    6: "QUALIFYING",
    7: "QUALIFYING",
    8: "QUALIFYING",
    9: "QUALIFYING",
    10: "RACE",
    11: "RACE",
    12: "PRACTICE",
}
SESSION_TYPE_LABELS_2022 = {
    **SESSION_TYPE_LABELS,
    12: "RACE",
    13: "PRACTICE",
}

TRACK_NAMES = {
    0: "MELBOURNE",
    1: "PAUL RICARD",
    2: "SHANGHAI",
    3: "SAKHIR",
    4: "CATALUNYA",
    5: "MONACO",
    6: "MONTREAL",
    7: "SILVERSTONE",
    8: "HOCKENHEIM",
    9: "HUNGARORING",
    10: "SPA",
    11: "MONZA",
    12: "SINGAPORE",
    13: "SUZUKA",
    14: "ABU DHABI",
    15: "AUSTIN",
    16: "INTERLAGOS",
    17: "RED BULL RING",
    18: "SOCHI",
    19: "MEXICO",
    20: "BAKU",
    21: "SAKHIR SHORT",
    22: "SILVERSTONE SHORT",
    23: "AUSTIN SHORT",
    24: "SUZUKA SHORT",
    25: "HANOI",
    26: "ZANDVOORT",
    27: "IMOLA",
    28: "PORTIMAO",
    29: "JEDDAH",
    30: "MIAMI",
}

TYRE_COMPOUND_LABELS = {
    7: "INTER",
    8: "WET",
    9: "DRY",
    10: "WET",
    11: "SUPER",
    12: "SOFT",
    13: "MED",
    14: "HARD",
    15: "WET",
    16: "SOFT C5",
    17: "SOFT C4",
    18: "MED C3",
    19: "HARD C2",
    20: "HARD C1",
}


def get_lan_ip():
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "127.0.0.1"


def format_lap_time(seconds):
    if not seconds or seconds <= 0:
        return "--:--.---"
    mins = int(seconds // 60)
    secs = seconds % 60
    return f"{mins}:{secs:06.3f}"


def format_delta(delta_sec):
    sign = "+" if delta_sec >= 0 else "-"
    return f"{sign}{abs(delta_sec):.3f}"


_BEST_LAP_BY_STATE_ID: dict[int, float] = {}


def parse_f1_2020_packet(data, state):
    if len(data) < 24:
        return False
    packet_format = struct.unpack_from("<H", data, 0)[0]
    if packet_format not in (2020, 2022):
        return False
    is_2022 = packet_format == 2022
    packet_id = data[5]
    player_idx = data[22]
    if player_idx >= 22:
        return False

    if packet_id == 1:
        if len(data) < 38:
            return False
        weather_idx = data[24]
        total_laps = data[27]
        session_type_idx = data[30]
        track_id = struct.unpack_from("<b", data, 31)[0]
        pit_limit = data[37]
        session_labels = SESSION_TYPE_LABELS_2022 if is_2022 else SESSION_TYPE_LABELS
        new_session = session_labels.get(session_type_idx, "")
        new_track = TRACK_NAMES.get(track_id, "")
        if (new_track and new_track != state.get("track")) or (new_session and new_session != state.get("sessionType")):
            state["lastLap"] = "--:--.---"
            state["delta"] = "+0.000"
            state["lap"] = 0
            state["position"] = 0
            _BEST_LAP_BY_STATE_ID.pop(id(state), None)
        state["weather"] = WEATHER_LABELS[weather_idx] if weather_idx < len(WEATHER_LABELS) else "DRY"
        if total_laps > 0:
            state["totalLaps"] = total_laps
        state["sessionType"] = new_session
        if new_track:
            state["track"] = new_track
        if pit_limit > 0:
            state["pitLimit"] = pit_limit
        if len(data) >= 149:
            sc = data[148]
            state["safetyCar"] = "SC" if sc == 1 else "VSC" if sc == 2 else "NONE"
        return True

    if packet_id == 2:
        stride = 43 if is_2022 else 53
        off = 24 + player_idx * stride
        if len(data) < off + (27 if is_2022 else 47):
            return False
        if is_2022:
            last_lap = struct.unpack_from("<I", data, off)[0] / 1000.0
            pos = data[off + 24]
            lap = data[off + 25]
            pit_status = data[off + 26]
            best_lap = _BEST_LAP_BY_STATE_ID.get(id(state), 0.0)
            if last_lap > 0 and (best_lap <= 0 or last_lap < best_lap):
                best_lap = last_lap
                _BEST_LAP_BY_STATE_ID[id(state)] = best_lap
        else:
            last_lap = struct.unpack_from("<f", data, off)[0]
            best_lap = struct.unpack_from("<f", data, off + 12)[0]
            pos = data[off + 44]
            lap = data[off + 45]
            pit_status = data[off + 46]
        if last_lap > 0:
            state["lastLap"] = format_lap_time(last_lap)
            state["delta"] = format_delta(last_lap - best_lap) if best_lap > 0 else "+0.000"
        else:
            state["lastLap"] = "--:--.---"
            state["delta"] = "+0.000"
        state["position"] = pos if pos > 0 else 0
        state["lap"] = lap if lap > 0 else 0
        state["inPit"] = pit_status > 0
        return True

    if packet_id == 6:
        stride = 60 if is_2022 else 58
        tyre_off = 30 if is_2022 else 28
        surf_off = 56 if is_2022 else 54
        off = 24 + player_idx * stride
        if len(data) < off + tyre_off + 4:
            return False
        speed, throttle, _steer, brake = struct.unpack_from("<Hfff", data, off)
        gear = struct.unpack_from("<b", data, off + 15)[0]
        rpm = struct.unpack_from("<H", data, off + 16)[0]
        drs = data[off + 18] == 1
        rl, rr, fl, fr = data[off + tyre_off], data[off + tyre_off + 1], data[off + tyre_off + 2], data[off + tyre_off + 3]
        state["speed"] = speed
        state["throttle"] = round(throttle * 100)
        state["brake"] = round(brake * 100)
        state["gear"] = gear
        state["rpm"] = rpm
        state["drs"] = drs
        state["tyreTemps"] = [fl, fr, rl, rr]
        if len(data) >= off + stride:
            state["kerb"] = any(data[off + surf_off + i] == 1 for i in range(4))
        return True

    if packet_id == 7:
        stride = 47 if is_2022 else 60
        off = 24 + player_idx * stride
        if len(data) < off + (34 if is_2022 else 50):
            return False
        tyre_shift = -4 if is_2022 else 0
        ers_shift = -14 if is_2022 else 0
        fuel_mix = data[off + 2]
        front_bbal = data[off + 3]
        pit_limiter = data[off + 4] == 1
        fuel_laps = struct.unpack_from("<f", data, off + 13)[0]
        drs_allowed = struct.unpack_from("<b", data, off + 22)[0] == 1
        actual_tyre = data[off + 29 + tyre_shift]
        tyre_age = data[off + 31 + tyre_shift]
        fia_flag = struct.unpack_from("<b", data, off + 42 + ers_shift)[0]
        ers_energy = struct.unpack_from("<f", data, off + 43 + ers_shift)[0]
        ers_deploy = data[off + 47 + ers_shift]

        state["mix"] = FUEL_MIX_LABELS[fuel_mix] if fuel_mix < len(FUEL_MIX_LABELS) else "STD"
        if 40 <= front_bbal <= 80:
            state["bbal"] = front_bbal
        state["pitLimiter"] = pit_limiter
        state["fuel"] = round(fuel_laps, 2)
        state["drsAllowed"] = drs_allowed
        if actual_tyre in TYRE_COMPOUND_LABELS:
            state["tyreCompound"] = TYRE_COMPOUND_LABELS[actual_tyre]
        state["tyreAge"] = tyre_age
        state["fiaFlag"] = FIA_FLAG_LABELS[fia_flag] if 0 <= fia_flag < len(FIA_FLAG_LABELS) else "NONE"
        state["ers"] = max(0, min(100, round((ers_energy / 4000000.0) * 100)))
        state["ersMode"] = ERS_MODE_LABELS[ers_deploy] if ers_deploy < len(ERS_MODE_LABELS) else "MED"
        harvest_off = 34 if is_2022 else 48
        if len(data) >= off + harvest_off + 8:
            mguk = struct.unpack_from("<f", data, off + harvest_off)[0]
            mguh = struct.unpack_from("<f", data, off + harvest_off + 4)[0]
            state["ersHarvest"] = max(0, min(100, round(((mguk + mguh) / 4000000.0) * 100)))
        return True

    return False


class VirtualPad:
    def __init__(self):
        self.pad = None
        self.vg = None
        try:
            import vgamepad as vg

            self.vg = vg
            self.pad = vg.VX360Gamepad()
            print("[ViGEm] Virtual Xbox 360 Controller connected (F1 2020 / 2022 ready)")
        except Exception as exc:
            print(f"[ViGEm] Telemetry-only mode ({exc})")
            print("[ViGEm] Install ViGEmBus driver from https://github.com/nefarius/ViGEmBus/releases")

    def set_axes(self, steering, throttle, brake):
        if not self.pad:
            return
        self.pad.left_joystick_float(x_value_float=max(-1.0, min(1.0, steering)), y_value_float=0.0)
        self.pad.right_trigger_float(value_float=max(0.0, min(1.0, throttle / 100.0)))
        self.pad.left_trigger_float(value_float=max(0.0, min(1.0, brake / 100.0)))
        self.pad.update()

    async def pulse(self, btn):
        if not self.pad:
            return
        self.pad.press_button(button=btn)
        self.pad.update()
        await asyncio.sleep(0.07)
        self.pad.release_button(button=btn)
        self.pad.update()

    def trigger_event(self, action, value):
        if not self.pad or not self.vg:
            return
        b = self.vg.XUSB_BUTTON
        mapping = {
            "gear_up": b.XUSB_GAMEPAD_A,
            "gear_down": b.XUSB_GAMEPAD_X,
            "drs": b.XUSB_GAMEPAD_Y,
            "pit": b.XUSB_GAMEPAD_Y,
            "ovt": b.XUSB_GAMEPAD_LEFT_SHOULDER,
            "k1": b.XUSB_GAMEPAD_LEFT_SHOULDER,
            "ot": b.XUSB_GAMEPAD_LEFT_SHOULDER,
            "mfd": b.XUSB_GAMEPAD_B,
            "ack": b.XUSB_GAMEPAD_A,
            "neutral": b.XUSB_GAMEPAD_LEFT_THUMB,
            "radio": b.XUSB_GAMEPAD_RIGHT_SHOULDER,
            "das": b.XUSB_GAMEPAD_RIGHT_SHOULDER,
            "slow": b.XUSB_GAMEPAD_RIGHT_SHOULDER,
            "dpad_up": b.XUSB_GAMEPAD_DPAD_UP,
            "dpad_down": b.XUSB_GAMEPAD_DPAD_DOWN,
            "dpad_left": b.XUSB_GAMEPAD_DPAD_LEFT,
            "dpad_right": b.XUSB_GAMEPAD_DPAD_RIGHT,
        }
        btn = mapping.get(action)
        if not btn:
            if action in ("bbal", "diff"):
                is_minus = isinstance(value, dict) and value.get("dir") == "-"
                btn = b.XUSB_GAMEPAD_DPAD_LEFT if is_minus else b.XUSB_GAMEPAD_DPAD_RIGHT
            elif action == "rotary":
                dial = value.get("dial") if isinstance(value, dict) else ""
                if dial in ("hpp", "soc"):
                    btn = b.XUSB_GAMEPAD_LEFT_SHOULDER
                elif dial in ("tyre", "grip"):
                    btn = b.XUSB_GAMEPAD_DPAD_DOWN
                else:
                    btn = b.XUSB_GAMEPAD_DPAD_UP
        if btn:
            asyncio.create_task(self.pulse(btn))


def handle_voice_command(intent, raw, state, vpad, loop):
    """Handle parsed Ehsaas voice intents using live telemetry and VirtualPad."""
    print(f"[Voice] Intent={intent} | Raw='{raw}'")
    if intent == "open_mfd":
        loop.call_soon_threadsafe(vpad.trigger_event, "mfd", None)
        speak("Opening MFD.")
    elif intent == "box_this_lap":
        loop.call_soon_threadsafe(vpad.trigger_event, "pit", None)
        speak("Copy that, box this lap.")
    elif intent == "tyre_wear":
        compound = state.get("tyreCompound", "SOFT")
        age = state.get("tyreAge", 0)
        temps = state.get("tyreTemps", [90, 90, 90, 90])
        avg_temp = round(sum(temps) / len(temps)) if temps else 0
        speak(f"You are on {compound} tyres, {age} laps old, average temp {avg_temp} degrees.")
    elif intent == "fuel_status":
        fuel = state.get("fuel", 0)
        mix = state.get("mix", "STD")
        speak(f"Fuel remaining {fuel} laps, fuel mix is {mix}.")
    elif intent == "race_update":
        pos = state.get("position", 0)
        lap = state.get("lap", 0)
        total = state.get("totalLaps", 0)
        delta = state.get("delta", "+0.000")
        sc = state.get("safetyCar", "NONE")
        sc_note = f" Safety car status: {sc}." if sc != "NONE" else ""
        speak(f"P{pos}, lap {lap} of {total}, delta {delta}.{sc_note}")
    else:
        speak("Say again, didn't catch that.")


async def main():
    vpad = VirtualPad()
    clients = set()
    telemetry_state = {
        "speed": 0,
        "gear": 0,
        "rpm": 0,
        "throttle": 0,
        "brake": 0,
        "drs": False,
        "drsAllowed": False,
        "ers": 100,
        "ersMode": "MED",
        "ersHarvest": 0,
        "fuel": 0,
        "tyreTemps": [90, 90, 90, 90],
        "tyreCompound": "SOFT",
        "tyreAge": 0,
        "position": 0,
        "lap": 0,
        "totalLaps": 0,
        "track": "",
        "weather": "DRY",
        "safetyCar": "NONE",
        "fiaFlag": "NONE",
        "pitLimiter": False,
        "pitLimit": 60,
        "inPit": False,
        "bbal": 56,
        "mix": "STD",
        "kerb": False,
        "delta": "+0.000",
        "lastLap": "--:--.---",
    }

    async def ws_handler(websocket):
        authed = False
        print(f"[WS] Phone connected: {websocket.remote_address} (awaiting PIN)")
        try:
            async for raw in websocket:
                try:
                    msg = json.loads(raw)
                except Exception:
                    continue
                t = msg.get("type")
                if t == "ping":
                    auth_ok = str(msg.get("pin", "")) == PAIRING_PIN
                    await websocket.send(json.dumps({"type": "pong", "id": msg.get("id"), "t0": msg.get("t0"), "authOk": auth_ok}))
                    continue
                if t == "auth":
                    if str(msg.get("pin", "")) == PAIRING_PIN:
                        authed = True
                        clients.add(websocket)
                        await websocket.send(json.dumps({"type": "auth_ok"}))
                        await websocket.send(json.dumps({"type": "telemetry", "data": telemetry_state}))
                        print(f"[WS] Phone authenticated: {websocket.remote_address}")
                    else:
                        await websocket.send(json.dumps({"type": "auth_error", "reason": "INVALID_PIN"}))
                    continue
                if not authed:
                    continue
                if t == "input":
                    steering = max(-1.0, min(1.0, float(msg.get("steering", 0.0))))
                    throttle = max(0.0, min(100.0, float(msg.get("throttle", 0.0))))
                    brake = max(0.0, min(100.0, float(msg.get("brake", 0.0))))
                    vpad.set_axes(steering, throttle, brake)
                elif t == "event" and msg.get("action") in ALLOWED_EVENTS:
                    vpad.trigger_event(msg.get("action"), msg.get("value"))
        finally:
            clients.discard(websocket)
            if authed:
                vpad.set_axes(0.0, 0.0, 0.0)
            print("[WS] Phone disconnected")

    class UdpProtocol(asyncio.DatagramProtocol):
        def __init__(self):
            self.last_tx = 0.0

        def datagram_received(self, data, addr):
            if not parse_f1_2020_packet(data, telemetry_state):
                return
            now = time.monotonic()
            if now - self.last_tx < 0.016 or not clients:
                return
            self.last_tx = now
            payload = json.dumps({"type": "telemetry", "data": telemetry_state})
            for c in list(clients):
                asyncio.create_task(c.send(payload))

    loop = asyncio.get_running_loop()
    await loop.create_datagram_endpoint(UdpProtocol, local_addr=("0.0.0.0", UDP_PORT))
    lan_ip = get_lan_ip()

    print("====================================================")
    print("  EHSAAS F1 2020 / 2022 PC COMPANION BRIDGE")
    print(f"  Enter this IP in phone app : {lan_ip}")
    print(f"  Pairing PIN                : {PAIRING_PIN}")
    print(f"  WebSocket Port             : {WS_PORT}")
    print(f"  F1 2020/2022 UDP Port      : {UDP_PORT}")
    print(f"  Ehsaas Voice Engineer      : {'ON' if VOICE_AVAILABLE else 'OFF'}")
    print("====================================================")

    if VOICE_AVAILABLE:
        def _voice_worker():
            try:
                listen_loop(lambda intent, raw: handle_voice_command(intent, raw, telemetry_state, vpad, loop))
            except Exception as exc:
                print(f"[Voice] Stopped: {exc}")

        threading.Thread(target=_voice_worker, daemon=True).start()

    async with websockets.serve(ws_handler, "0.0.0.0", WS_PORT, max_size=1024):
        await asyncio.Future()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        pass
