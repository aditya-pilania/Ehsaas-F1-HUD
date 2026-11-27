import asyncio
import json
import socket
import struct
import time
import websockets

WS_PORT = 8080
UDP_PORT = 20777
FUEL_MIX_LABELS = ["LEAN", "STD", "RICH", "MAX"]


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

    if packet_id == 2:
        off = 24 + player_idx * 53
        if len(data) < off + 43:
            return False
        last_lap = struct.unpack_from("<f", data, off)[0]
        pos = data[off + 40]
        lap = data[off + 41]
        if last_lap > 0:
            state["lastLap"] = format_lap_time(last_lap)
        if pos > 0:
            state["position"] = pos
        if lap > 0:
            state["lap"] = lap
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
        return True

    if packet_id == 7:
        off = 24 + player_idx * 60
        if len(data) < off + 50:
            return False
        fuel_mix = data[off + 2]
        fuel_laps = struct.unpack_from("<f", data, off + 13)[0]
        ers_energy = struct.unpack_from("<f", data, off + 45)[0]
        state["mix"] = FUEL_MIX_LABELS[fuel_mix] if fuel_mix < len(FUEL_MIX_LABELS) else "STD"
        state["fuel"] = round(fuel_laps, 2)
        state["ers"] = max(0, min(100, round((ers_energy / 4000000.0) * 100)))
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
            "gear_up": b.XUSB_GAMEPAD_RIGHT_SHOULDER,
            "gear_down": b.XUSB_GAMEPAD_LEFT_SHOULDER,
            "drs": b.XUSB_GAMEPAD_Y,
            "pit": b.XUSB_GAMEPAD_X,
            "ovt": b.XUSB_GAMEPAD_B,
            "k1": b.XUSB_GAMEPAD_B,
            "ot": b.XUSB_GAMEPAD_B,
            "mfd": b.XUSB_GAMEPAD_A,
            "ack": b.XUSB_GAMEPAD_A,
            "neutral": b.XUSB_GAMEPAD_BACK,
            "radio": b.XUSB_GAMEPAD_START,
            "das": b.XUSB_GAMEPAD_START,
            "slow": b.XUSB_GAMEPAD_START,
        }
        btn = mapping.get(action)
        if btn:
            asyncio.create_task(self.pulse(btn))


async def main():
    vpad = VirtualPad()
    clients = set()
    telemetry_state = {
        "speed": 0,
        "gear": 0,
        "rpm": 4100,
        "throttle": 0,
        "brake": 0,
        "drs": False,
        "ers": 100,
        "fuel": 0,
        "tyreTemps": [90, 90, 90, 90],
        "position": 1,
        "lap": 1,
        "mix": "STD",
        "lastLap": "--:--.---",
    }

    async def ws_handler(websocket):
        clients.add(websocket)
        print(f"[WS] Phone connected: {websocket.remote_address}")
        await websocket.send(json.dumps({"type": "telemetry", "data": telemetry_state}))
        try:
            async for raw in websocket:
                try:
                    msg = json.loads(raw)
                except Exception:
                    continue
                t = msg.get("type")
                if t == "ping":
                    await websocket.send(json.dumps({"type": "pong", "id": msg.get("id"), "t0": msg.get("t0")}))
                elif t == "input":
                    vpad.set_axes(
                        float(msg.get("steering", 0.0)),
                        float(msg.get("throttle", 0.0)),
                        float(msg.get("brake", 0.0)),
                    )
                elif t == "event":
                    vpad.trigger_event(msg.get("action"), msg.get("value"))
        finally:
            clients.discard(websocket)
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
    print(f"  WebSocket Port             : {WS_PORT}")
    print(f"  F1 2020 UDP Port           : {UDP_PORT}")
    print("====================================================")

    async with websockets.serve(ws_handler, "0.0.0.0", WS_PORT):
        await asyncio.Future()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        pass
