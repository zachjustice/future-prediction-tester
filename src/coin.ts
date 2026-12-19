import { h, reducedMotion } from './dom';
import { DotMatrix } from './dotmatrix';
import type { Side } from './rng';

const THICKNESS = 10; // px, rendered as stacked discs

/**
 * The coin is a giant flip-dot: lit yellow on the Heads side, unlit black on
 * the Tails side. It tumbles around its horizontal axis.
 */
export class Coin {
  readonly el: HTMLElement;
  private toss: HTMLElement;
  private body: HTMLElement;
  private shadow: HTMLElement;
  private angle = 0;

  constructor() {
    const face = (side: Side) => {
      const m = new DotMatrix(5, 7, 'coin-glyph');
      m.setText(side, { animate: false });
      return h('div', { class: `coin-face coin-${side}` }, m.el);
    };
    const heads = face('H');
    const tails = face('T');
    heads.style.transform = `translateZ(${THICKNESS / 2}px)`;
    tails.style.transform = `rotateX(180deg) translateZ(${THICKNESS / 2}px)`;

    this.body = h('div', { class: 'coin' }, tails);
    for (let z = -THICKNESS / 2 + 1; z < THICKNESS / 2; z++) {
      const edge = h('div', { class: 'coin-edge' });
      edge.style.transform = `translateZ(${z}px)`;
      this.body.append(edge);
    }
    this.body.append(heads);

    this.toss = h('div', { class: 'coin-toss' }, this.body);
    this.shadow = h('div', { class: 'coin-shadow' });
    this.el = h('div', { class: 'coin-stage', role: 'img', 'aria-label': 'Coin showing heads' }, this.shadow, this.toss);
  }

  get side(): Side {
    return (Math.round(this.angle / 180) % 2 === 0 ? 'H' : 'T') as Side;
  }

  show(side: Side): void {
    if (this.side !== side) this.angle += 180;
    this.body.style.transform = `rotateX(${this.angle}deg)`;
    this.label();
  }

  private label() {
    this.el.setAttribute('aria-label', `Coin showing ${this.side === 'H' ? 'heads' : 'tails'}`);
  }

  async flip(result: Side): Promise<void> {
    const from = this.angle;
    let to = from + 360 * 4;
    if ((Math.round(to / 180) % 2 === 0 ? 'H' : 'T') !== result) to += 180;
    this.angle = to;
    this.body.style.transform = `rotateX(${to}deg)`;
    this.label();

    if (reducedMotion()) {
      await this.body.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 180 }).finished;
      return;
    }

    const D = 950;
    const lift = Math.min(170, Math.max(110, this.el.clientHeight * 0.75));
    const spin = this.body.animate(
      [{ transform: `rotateX(${from}deg)` }, { transform: `rotateX(${to}deg)` }],
      { duration: D * 0.82, easing: 'cubic-bezier(.25,.6,.35,1)' },
    );
    const up = this.toss.animate(
      [
        { transform: 'translateY(0) scale(1)', easing: 'cubic-bezier(.15,.65,.35,1)' },
        { transform: `translateY(${-lift}px) scale(1.12)`, offset: 0.42, easing: 'cubic-bezier(.6,0,.85,.45)' },
        { transform: 'translateY(0) scale(1)', offset: 0.8, easing: 'ease-out' },
        { transform: 'translateY(-9px) scale(1)', offset: 0.89, easing: 'ease-in' },
        { transform: 'translateY(0) scale(1)' },
      ],
      { duration: D },
    );
    this.shadow.animate(
      [
        { transform: 'scale(1)', opacity: 0.55 },
        { transform: 'scale(.45)', opacity: 0.18, offset: 0.42 },
        { transform: 'scale(1)', opacity: 0.55, offset: 0.8 },
        { transform: 'scale(.9)', opacity: 0.45, offset: 0.89 },
        { transform: 'scale(1)', opacity: 0.55 },
      ],
      { duration: D },
    );
    await Promise.all([spin.finished, up.finished]);
    navigator.vibrate?.(12);
  }
}
