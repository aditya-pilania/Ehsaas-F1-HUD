import './styles/main.css';
import { initNativeShell } from './services/nativeShell.js';
import { renderCockpitMenu } from './screens/CockpitMenu.js';
import { renderCalibrationSettings } from './screens/CalibrationSettings.js';
import { renderWheelHud } from './screens/WheelHud.js';
import { renderButtonSteeringWheel } from './screens/ButtonSteeringWheel.js';

const app = document.getElementById('app');
let cleanupCurrent = null;

function navigate(route, params = {}) {
  if (typeof cleanupCurrent === 'function') {
    cleanupCurrent();
    cleanupCurrent = null;
  }

  switch (route) {
    case 'calibration':
      cleanupCurrent = renderCalibrationSettings(app, navigate);
      break;
    case 'wheel':
      cleanupCurrent = renderWheelHud(app, navigate, params.team || 'w11');
      break;
    case 'button-wheel':
      cleanupCurrent = renderButtonSteeringWheel(app, navigate);
      break;
    case 'menu':
    default:
      cleanupCurrent = renderCockpitMenu(app, navigate);
      break;
  }
}

initNativeShell();
const initialScreen = new URLSearchParams(window.location.search).get('screen') || 'menu';
navigate(initialScreen);
