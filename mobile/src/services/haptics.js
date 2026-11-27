import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { getSettings } from './storage.js';

export async function triggerHaptic(style = 'light') {
  if (!getSettings().haptics) return;
  try {
    const map = {
      light: ImpactStyle.Light,
      medium: ImpactStyle.Medium,
      heavy: ImpactStyle.Heavy
    };
    await Haptics.impact({ style: map[style] || ImpactStyle.Light });
  } catch {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(style === 'heavy' ? 25 : style === 'medium' ? 15 : 8);
    }
  }
}

export async function triggerSelectionHaptic() {
  if (!getSettings().haptics) return;
  try {
    await Haptics.selectionChanged();
  } catch {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(6);
    }
  }
}
