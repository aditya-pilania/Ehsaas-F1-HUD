/**
 * Smooth steering ramp controller for Button Controls mode.
 * Streams normalized steering [-1.0, 1.0] at 60Hz while LEFT/RIGHT pads are held.
 */
export class ButtonSteerController {
  constructor(onSample) {
    this.onSample = onSample;
    this.direction = 0; // -1 = LEFT, 0 = CENTER, 1 = RIGHT
    this.value = 0;
    this.intervalId = null;
    this.lastTick = 0;
  }

  start() {
    if (this.intervalId) return;
    this.lastTick = performance.now();
    this.intervalId = setInterval(() => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - this.lastTick) / 1000);
      this.lastTick = now;

      const attackRate = 3.2; // full lock in ~0.31s
      const returnRate = 4.8; // quick return to center

      if (this.direction === -1) {
        this.value = Math.max(-1.0, this.value - attackRate * dt);
      } else if (this.direction === 1) {
        this.value = Math.min(1.0, this.value + attackRate * dt);
      } else {
        if (Math.abs(this.value) <= returnRate * dt) {
          this.value = 0;
        } else {
          this.value -= Math.sign(this.value) * returnRate * dt;
        }
      }

      this.onSample(this.value);
    }, 1000 / 60);
  }

  setDirection(dir) {
    if (dir === 'LEFT') this.direction = -1;
    else if (dir === 'RIGHT') this.direction = 1;
    else this.direction = 0;
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.direction = 0;
    this.value = 0;
  }
}
