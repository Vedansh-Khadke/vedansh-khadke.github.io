// Plays the product windows. The HTML holds the finished state, so a scene
// only ever hides things and brings them back.
import { typer } from './type.js';

export class Scene {
  constructor(el) {
    this.el = el;
    this.steps = el.dataset.steps.split(',').map(Number);
    this.items = [...el.querySelectorAll('[data-at]')].map(node => ({
      node, at: +node.dataset.at, until: +(node.dataset.until || Infinity),
      type: 'type' in node.dataset ? typer(node) : null
    }));
    this.time = 0;
    this.step = -1;
    this.done = false;
    el.querySelector('.replay')?.addEventListener('click', () => this.play(true));
  }
  play(restart) {
    if (restart) { this.time = 0; this.step = -1; this.done = false; }
    if (this.done || this.raf) return;
    this.el.classList.add('playing');
    this.draw();
    let last = performance.now();
    const tick = now => {
      this.time += Math.min(now - last, 60);
      last = now;
      this.draw();
      this.raf = this.done ? 0 : requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }
  pause() { cancelAnimationFrame(this.raf); this.raf = 0; }
  draw() {
    let step = 0;
    while (step < this.steps.length && this.time >= this.steps[step]) step++;
    let typing = false;
    for (const it of this.items) {
      const on = step >= it.at && step < it.until;
      if (step !== this.step) {
        it.node.classList.toggle('on', on);
        it.node.classList.toggle('off', step >= it.until);
      }
      if (it.type) {
        const n = it.at > step ? 0 : (this.time - (this.steps[it.at - 1] || 0)) / 36;
        it.type.show(n);
        const busy = on && n < it.type.total;
        it.node.classList.toggle('caret', busy);
        typing ||= busy;
      }
    }
    if (step !== this.step) { this.step = step; this.el.dataset.step = step; }
    this.done = step === this.steps.length && !typing;
  }
}
