/**
 * Soft, hydraulic fluid animator for vertical gas & brake pedal reservoirs.
 * Uses time-delta based exponential damping for silky-smooth 60/120Hz continuous motion.
 * No layout thrashing, no forced reflows, sub-pixel rendering.
 */
export function createPedalAnimator({ getThrottle, getBrake }) {
  const visual = {
    throttle: 0,
    brake: 0,
    lastTime: performance.now(),
    rafId: null,
  };

  function updateDom(now) {
    const dt = Math.max(0.001, Math.min((now - visual.lastTime) / 1000, 0.05));
    visual.lastTime = now;

    const targetT = getThrottle();
    const targetB = getBrake();

    // Exponential decay smoothing factor (lambda = 12.0 for soft hydraulic feel)
    const factor = 1 - Math.exp(-12.0 * dt);

    visual.throttle += (targetT - visual.throttle) * factor;
    visual.brake += (targetB - visual.brake) * factor;

    if (Math.abs(targetT - visual.throttle) < 0.02) visual.throttle = targetT;
    if (Math.abs(targetB - visual.brake) < 0.02) visual.brake = targetB;

    const tFluid = document.getElementById('throttle-fluid') || document.getElementById('throttle-fill');
    const bFluid = document.getElementById('brake-fluid') || document.getElementById('brake-fill');

    if (tFluid) {
      if (tFluid.classList.contains('pedal-fill-gpu')) {
        tFluid.style.transform = `scaleY(${(visual.throttle / 100).toFixed(4)})`;
      } else {
        tFluid.style.height = `${visual.throttle.toFixed(2)}%`;
      }
    }
    if (bFluid) {
      if (bFluid.classList.contains('pedal-fill-gpu')) {
        bFluid.style.transform = `scaleY(${(visual.brake / 100).toFixed(4)})`;
      } else {
        bFluid.style.height = `${visual.brake.toFixed(2)}%`;
      }
    }

    const tInt = Math.round(visual.throttle);
    const bInt = Math.round(visual.brake);

    const tPct = document.getElementById('throttle-pct');
    const bPct = document.getElementById('brake-pct');

    const tText = tPct ? `${tInt}${tPct.dataset.suffix || ''}` : '';
    const bText = bPct ? `${bInt}${bPct.dataset.suffix || ''}` : '';

    if (tPct && tPct.textContent !== tText) {
      tPct.textContent = tText;
    }
    if (bPct && bPct.textContent !== bText) {
      bPct.textContent = bText;
    }

    const barT = document.getElementById('bar-throttle');
    const barB = document.getElementById('bar-brake');
    if (barT) barT.style.height = `${tInt}%`;
    if (barB) barB.style.height = `${bInt}%`;

    const isMoving =
      Math.abs(targetT - visual.throttle) > 0.02 ||
      Math.abs(targetB - visual.brake) > 0.02;

    if (isMoving) {
      visual.rafId = requestAnimationFrame(updateDom);
    } else {
      visual.rafId = null;
    }
  }

  return {
    kick() {
      if (!visual.rafId) {
        visual.lastTime = performance.now();
        visual.rafId = requestAnimationFrame(updateDom);
      }
    },
    setDirect(pedal, pct) {
      visual[pedal] = pct;
      const el = document.getElementById(pedal + '-fluid') || document.getElementById(pedal + '-fill');
      const pctEl = document.getElementById(pedal + '-pct');
      const barEl = document.getElementById('bar-' + pedal);
      if (el) {
        if (el.classList.contains('pedal-fill-gpu')) {
          el.style.transform = `scaleY(${(pct / 100).toFixed(4)})`;
        } else {
          el.style.height = `${pct}%`;
        }
      }
      if (pctEl) pctEl.textContent = `${Math.round(pct)}${pctEl.dataset.suffix || ''}`;
      if (barEl) barEl.style.height = `${Math.round(pct)}%`;
    },
    destroy() {
      if (visual.rafId) {
        cancelAnimationFrame(visual.rafId);
        visual.rafId = null;
      }
    },
  };
}
