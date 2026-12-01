import asyncio
import json
import os
import random
import socket
import struct
import time
import websockets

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


def parse_f1_2020_packet(data, state):
    if len(data) < 24:
        return False
    packet_format = struct.unpack_from("<H", data, 0)[0]
    if packet_format != 2020:
        return False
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
        new_session = SESSION_TYPE_LABELS.get(session_type_idx, "")
        new_track = TRACK_NAMES.get(track_id, "")
        if (new_track and new_track != state.get("track")) or (new_session and new_session != state.get("sessionType")):
            state["lastLap"] = "--:--.---"
            state["delta"] = "+0.000"
            state["lap"] = 0
            state["position"] = 0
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
        off = 24 + player_idx * 53
        if len(data) < off + 47:
            return False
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
        off = 24 + player_idx * 58
        if len(data) < off + 32:
            return False
        speed, throttle, _steer, brake = struct.unpack_from("<Hfff", data, off)
        gear = struct.unpack_from("<b", data, off + 15)[0]
        rpm = struct.unpack_from("<H", data, off + 16)[0]
        drs = data[off + 18] == 1
        rl, rr, fl, fr = data[off + 28], data[off + 29], data[off + 30], data[off + 31]
        state["speed"] = speed
        state["throttle"] = round(throttle * 100)
        state["brake"] = round(brake * 100)
        state["gear"] = gear
        state["rpm"] = rpm
        state["drs"] = drs
        state["tyreTemps"] = [fl, fr, rl, rr]
        if len(data) >= off + 58:
            state["kerb"] = any(data[off + i] == 1 for i in (54, 55, 56, 57))
        return True

    if packet_id == 7:
        off = 24 + player_idx * 60
        if len(data) < off + 50:
            return False
        fuel_mix = data[off + 2]
        front_bbal = data[off + 3]
        pit_limiter = data[off + 4] == 1
        fuel_laps = struct.unpack_from("<f", data, off + 13)[0]
        drs_allowed = struct.unpack_from("<b", data, off + 22)[0] == 1
        actual_tyre = data[off + 29]
        tyre_age = data[off + 31]
        fia_flag = struct.unpack_from("<b", data, off + 42)[0]
        ers_energy = struct.unpack_from("<f", data, off + 43)[0]
        ers_deploy = data[off + 47]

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
        if len(data) >= off + 56:
            mguk = struct.unpack_from("<f", data, off + 48)[0]
            mguh = struct.unpack_from("<f", data, off + 52)[0]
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
            print("[ViGEm] Virtual Xbox 360 Controller connected (F1 2020 ready)")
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
    print("  EHSAAS F1 2020 PC COMPANION BRIDGE")
    print(f"  Enter this IP in phone app : {lan_ip}")
    print(f"  Pairing PIN                : {PAIRING_PIN}")
    print(f"  WebSocket Port             : {WS_PORT}")
    print(f"  F1 2020 UDP Port           : {UDP_PORT}")
    print("====================================================")

    async with websockets.serve(ws_handler, "0.0.0.0", WS_PORT, max_size=1024):
        await asyncio.Future()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        pass
