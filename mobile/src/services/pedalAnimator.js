/**
 * Spring-physics animator for vertical gas & brake pedal bars.
 * Drives GPU scaleY, sheen speed, high-load glow (>=80%), and integer flip.
 */
export function createPedalAnimator({ getThrottle, getBrake }) {
  const visual = { throttle: 0, brake: 0, vThrottle: 0, vBrake: 0, rafId: null };
  let lastThrottleInt = -1;
  let lastBrakeInt = -1;

  function springStep(current, target, velocity, stiffness = 0.18, damping = 0.72) {
    const force = (target - current) * stiffness;
    velocity = velocity * damping + force;
    current += velocity;
    if (Math.abs(target - current) < 0.04 && Math.abs(velocity) < 0.04) {
      current = target;
      velocity = 0;
    }
    return { val: current, vel: velocity };
  }

  function setPctText(el, intVal) {
    if (!el) return;
    el.classList.remove('pedal-pct-flip');
    void el.offsetWidth;
    el.textContent = String(intVal);
    el.classList.add('pedal-pct-flip');
  }

  function updateVisuals(fillEl, pct) {
    if (!fillEl) return;
    fillEl.style.transform = `scaleY(${(pct / 100).toFixed(4)})`;
    fillEl.classList.toggle('pedal-high', pct >= 80);
    const sheen = fillEl.querySelector('.f1-telemetry-sheen');
    if (sheen) {
      sheen.classList.toggle('sheen-active', pct > 2);
      sheen.classList.toggle('sheen-idle', pct <= 2);
    }
  }

  function step() {
    const targetT = getThrottle();
    const targetB = getBrake();

    const ts = springStep(visual.throttle, targetT, visual.vThrottle);
    visual.throttle = ts.val;
    visual.vThrottle = ts.vel;

    const bs = springStep(visual.brake, targetB, visual.vBrake);
    visual.brake = bs.val;
    visual.vBrake = bs.vel;

    updateVisuals(document.getElementById('throttle-fill'), visual.throttle);
    updateVisuals(document.getElementById('brake-fill'), visual.brake);

    const tInt = Math.round(visual.throttle);
    const bInt = Math.round(visual.brake);

    if (tInt !== lastThrottleInt) {
      setPctText(document.getElementById('throttle-pct'), tInt);
      lastThrottleInt = tInt;
    }
    if (bInt !== lastBrakeInt) {
      setPctText(document.getElementById('brake-pct'), bInt);
      lastBrakeInt = bInt;
    }

    const barT = document.getElementById('bar-throttle');
    const barB = document.getElementById('bar-brake');
    if (barT) barT.style.height = `${tInt}%`;
    if (barB) barB.style.height = `${bInt}%`;

    const stillMoving =
      visual.throttle !== targetT || visual.vThrottle !== 0 ||
      visual.brake !== targetB || visual.vBrake !== 0;

    if (stillMoving) {
      visual.rafId = requestAnimationFrame(step);
    } else {
      visual.rafId = null;
    }
  }

  return {
    kick() {
      if (!visual.rafId) {
        visual.rafId = requestAnimationFrame(step);
      }
    },
    destroy() {
      if (visual.rafId) {
        cancelAnimationFrame(visual.rafId);
        visual.rafId = null;
      }
    },
  };
}
