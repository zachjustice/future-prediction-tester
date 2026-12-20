import { h, reducedMotion } from './dom';
import type { Dice } from './rng';

// Pip positions on a 3×3 grid, read left to right, top to bottom.
const PIPS: Record<number, number[]> = {
  1: [4],
  2: [2, 6],
  3: [2, 4, 6],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

// Where each face sits on the cube. Opposite faces add up to 7, like real dice.
const FACE_AT: Record<number, string> = {
  1: '',
  6: 'rotateY(180deg)',
  3: 'rotateY(90deg)',
  4: 'rotateY(-90deg)',
  5: 'rotateX(90deg)',
  2: 'rotateX(-90deg)',
};

// The cube rotation that turns each face toward the viewer.
const SHOW: Record<number, [number, number]> = {
  1: [0, 0],
  6: [0, 180],
  3: [0, -90],
  4: [0, 90],
  5: [-90, 0],
  2: [90, 0],
};

/** A flat die face with pips. Size it with font-size. */
export function dieFace(n: number, extra = ''): HTMLElement {
  const face = h('span', { class: `die-face ${extra}`.trim(), 'aria-hidden': 'true' });
  for (let i = 0; i < 9; i++) face.append(h('i', { class: PIPS[n].includes(i) ? 'pip' : '' }));
  return face;
}

class Die {
  readonly el: HTMLElement;
  readonly toss: HTMLElement;
  readonly shadow: HTMLElement;
  private cube: HTMLElement;
  private x = 0;
  private y = 0;
  private z = 0;
  value = 1;

  constructor() {
    this.cube = h('div', { class: 'die' });
    for (let n = 1; n <= 6; n++) {
      const f = h('div', { class: 'die-side' }, dieFace(n));
      f.style.transform = `${FACE_AT[n]} translateZ(calc(var(--die) / 2))`;
      this.cube.append(f);
    }
    this.toss = h('div', { class: 'die-toss' }, h('div', { class: 'die-tilt' }, this.cube));
    this.shadow = h('div', { class: 'die-shadow' });
    this.el = h('div', { class: 'die-slot' }, this.shadow, this.toss);
  }

  private apply() {
    this.cube.style.transform = `rotateZ(${this.z}deg) rotateX(${this.x}deg) rotateY(${this.y}deg)`;
  }

  /** Turn the cube so `n` faces up, adding whole spins. Returns the start and end transforms. */
  aim(n: number, spins: [number, number]): [string, string] {
    const from = this.cube.style.transform || 'rotateZ(0deg) rotateX(0deg) rotateY(0deg)';
    const [sx, sy] = SHOW[n];
    const turn = (cur: number, target: number, k: number) => {
      const base = Math.ceil((cur - target) / 360) * 360 + target;
      return base + 360 * k;
    };
    this.x = turn(this.x, sx, spins[0]);
    this.y = turn(this.y, sy, spins[1]);
    // Dice don't land square to the table edge.
    this.z = Math.round((Math.random() - 0.5) * 24);
    this.value = n;
    this.apply();
    return [from, this.cube.style.transform];
  }

  show(n: number) {
    this.aim(n, [0, 0]);
  }

  get cubeEl() {
    return this.cube;
  }
}

/** Two casino dice that tumble and land on the rolled faces. */
export class DicePair {
  readonly el: HTMLElement;
  private dice: [Die, Die] = [new Die(), new Die()];

  constructor() {
    this.el = h('div', { class: 'dice-stage', role: 'img' }, ...this.dice.map((d) => d.el));
    this.show([3, 4]);
  }

  private label() {
    const [a, b] = this.dice.map((d) => d.value);
    this.el.setAttribute('aria-label', `Dice showing ${a} and ${b}, total ${a + b}`);
  }

  show(values: Dice): void {
    this.dice.forEach((d, i) => d.show(values[i]));
    this.label();
  }

  async roll(values: Dice): Promise<void> {
    const motion = !reducedMotion();
    const runs = this.dice.map(async (d, i) => {
      const spins: [number, number] = [2 + Math.floor(Math.random() * 2), 1 + Math.floor(Math.random() * 2)];
      const [from, to] = d.aim(values[i], spins);
      if (!motion) {
        await d.cubeEl.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 180 }).finished;
        return;
      }
      const D = 1000;
      const delay = i * 70;
      const lift = Math.min(150, Math.max(90, this.el.clientHeight * 0.7)) * (i ? 0.85 : 1);
      const drift = i ? 14 : -14;
      const spin = d.cubeEl.animate([{ transform: from }, { transform: to }], {
        duration: D * 0.8,
        delay,
        easing: 'cubic-bezier(.25,.6,.35,1)',
        fill: 'backwards',
      });
      const up = d.toss.animate(
        [
          { transform: 'translate(0, 0)', easing: 'cubic-bezier(.15,.65,.35,1)' },
          { transform: `translate(${drift}px, ${-lift}px)`, offset: 0.4, easing: 'cubic-bezier(.6,0,.85,.45)' },
          { transform: 'translate(0, 0)', offset: 0.76, easing: 'ease-out' },
          { transform: 'translate(0, -12px)', offset: 0.86, easing: 'ease-in' },
          { transform: 'translate(0, 0)' },
        ],
        { duration: D, delay },
      );
      d.shadow.animate(
        [
          { transform: 'scale(1)', opacity: 0.6 },
          { transform: 'scale(.45)', opacity: 0.2, offset: 0.4 },
          { transform: 'scale(1)', opacity: 0.6, offset: 0.76 },
          { transform: 'scale(.85)', opacity: 0.45, offset: 0.86 },
          { transform: 'scale(1)', opacity: 0.6 },
        ],
        { duration: D, delay },
      );
      await Promise.all([spin.finished, up.finished]);
    });
    await Promise.all(runs);
    this.label();
    navigator.vibrate?.(12);
  }
}
