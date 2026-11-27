import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

export async function createVirtualController() {
  try {
    const ViGEmClient = require('vigemclient');
    const client = new ViGEmClient();
    const err = client.connect();
    if (err) {
      throw new Error(`ViGEmBus connect error: ${err.message || err}`);
    }

    const controller = client.createX360Controller();
    const pluginErr = controller.connect();
    if (pluginErr) {
      throw new Error(`X360 controller connect error: ${pluginErr.message || pluginErr}`);
    }

    controller.updateMode = 'manual';
    console.log('[ViGEm] Virtual Xbox 360 Controller connected (F1 2020 ready)');

    const pulseButton = (btnName, durationMs = 70) => {
      const btn = controller.button[btnName];
      if (!btn) return;
      btn.setValue(true);
      controller.update();
      setTimeout(() => {
        btn.setValue(false);
        controller.update();
      }, durationMs);
    };

    return {
      active: true,
      setAxes({ steering, throttle, brake }) {
        controller.axis.leftX.setValue(Math.max(-1, Math.min(1, steering || 0)));
        controller.axis.rightTrigger.setValue(Math.max(0, Math.min(1, (throttle || 0) / 100)));
        controller.axis.leftTrigger.setValue(Math.max(0, Math.min(1, (brake || 0) / 100)));
        controller.update();
      },
      triggerEvent(action, value) {
        switch (action) {
          case 'gear_up':
            pulseButton('RIGHT_SHOULDER');
            break;
          case 'gear_down':
            pulseButton('LEFT_SHOULDER');
            break;
          case 'drs':
            pulseButton('Y');
            break;
          case 'pit':
            pulseButton('X');
            break;
          case 'ovt':
          case 'k1':
          case 'ot':
            pulseButton('B');
            break;
          case 'mfd':
          case 'ack':
            pulseButton('A');
            break;
          case 'neutral':
            pulseButton('BACK');
            break;
          case 'radio':
          case 'das':
          case 'slow':
            pulseButton('START');
            break;
          case 'bbal':
          case 'diff':
          case 'rotary':
            pulseButton(value && String(value).includes('-') ? 'LEFT_THUMB' : 'RIGHT_THUMB');
            break;
          default:
            break;
        }
      },
      disconnect() {
        try {
          controller.disconnect();
        } catch {}
      }
    };
  } catch (err) {
    console.warn(`[ViGEm] Running in TELEMETRY-ONLY mode (${err.message}).`);
    console.warn('[ViGEm] Install ViGEmBus driver on Windows (https://github.com/nefarius/ViGEmBus/releases) to enable virtual steering wheel input.');
    return {
      active: false,
      setAxes() {},
      triggerEvent() {},
      disconnect() {}
    };
  }
}
