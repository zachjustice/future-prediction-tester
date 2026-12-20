import { disc, h } from './dom';
import { sideName, sidesFor, words, type Mode, type Side } from './rng';

type Call = Side | null;

const DRAG_THRESHOLD = 6;

/**
 * Three-position switch for the next call: Heads or Under 7 (left), no call
 * (middle), Tails or Over 7 (right).
 * Tap a label or a spot on the track to pick it, tap the picked side again to return
 * to the middle, or drag the knob. Arrow keys move one position.
 */
export class CallSlider {
  readonly el: HTMLElement;
  private readonly track: HTMLElement;
  private readonly knob: HTMLElement;
  private pos = 1;
  private disabled = false;
  private readonly stops: readonly Call[];
  private readonly text: readonly string[];

  constructor(mode: Mode, private readonly onChange: (call: Call) => void) {
    const [left, right] = sidesFor(mode);
    this.stops = [left, null, right];
    this.text = [sideName(left), words(mode).free, sideName(right)];
    this.knob = h('span', { class: 'cs-knob' });
    this.track = h(
      'span',
      { class: 'cs-track', 'aria-hidden': 'true' },
      h('span', { class: 'cs-detent' }),
      h('span', { class: 'cs-detent' }),
      h('span', { class: 'cs-detent' }),
      this.knob,
    );
    const label = (side: Side, cls: string) =>
      h('span', { class: `cs-label ${cls}`, 'aria-hidden': 'true' }, mode === 'coin' ? disc(side as 'H' | 'T') : null, h('span', null, sideName(side)));
    this.el = h(
      'div',
      {
        class: 'call-switch',
        role: 'slider',
        tabindex: '0',
        'aria-label': `Call the next ${words(mode).flip}`,
        'aria-valuemin': '0',
        'aria-valuemax': '2',
        'data-tour': 'calls',
      },
      label(left, 'cs-left'),
      this.track,
      label(right, 'cs-right'),
    );
    this.el.addEventListener('pointerdown', (e) => this.onPointerDown(e));
    this.el.addEventListener('keydown', (e) => this.onKey(e));
    this.render();
  }

  /** Show a call without reporting it (state comes from the game). */
  set(call: Call): void {
    this.pos = this.stops.indexOf(call);
    this.render();
  }

  setDisabled(disabled: boolean): void {
    this.disabled = disabled;
    this.el.setAttribute('aria-disabled', String(disabled));
  }

  private choose(pos: number): void {
    const changed = pos !== this.pos;
    this.pos = pos;
    this.render();
    if (changed) this.onChange(this.stops[pos]);
  }

  private render(): void {
    this.knob.style.transform = '';
    this.el.dataset.pos = ['H', 'C', 'T'][this.pos];
    this.el.setAttribute('aria-valuenow', String(this.pos));
    this.el.setAttribute('aria-valuetext', this.text[this.pos]);
  }

  /** Distance the knob moves between two neighboring positions. */
  private step(): number {
    return (this.track.clientWidth - this.knob.offsetWidth - 2 * this.knob.offsetLeft) / 2;
  }

  /** Which position a tap at clientX means: left label, a third of the track, or right label. */
  private posAt(x: number): number {
    const r = this.track.getBoundingClientRect();
    if (x < r.left) return 0;
    if (x > r.right) return 2;
    return Math.min(2, Math.floor(((x - r.left) / r.width) * 3));
  }

  private onPointerDown(e: PointerEvent): void {
    if (this.disabled || e.button !== 0) return;
    const startX = e.clientX;
    const step = this.step();
    const startPx = this.pos * step;
    let dragging = false;
    let px = startPx;
    this.el.setPointerCapture(e.pointerId);

    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      if (!dragging && Math.abs(dx) < DRAG_THRESHOLD) return;
      dragging = true;
      this.el.classList.add('dragging');
      px = Math.min(Math.max(startPx + dx, 0), 2 * step);
      this.knob.style.transform = `translateX(${px}px)`;
    };
    const up = (ev: PointerEvent) => {
      this.el.removeEventListener('pointermove', move);
      this.el.removeEventListener('pointerup', up);
      this.el.removeEventListener('pointercancel', up);
      this.el.classList.remove('dragging');
      if (ev.type === 'pointercancel') return this.render();
      if (dragging) return this.choose(Math.round(px / step));
      const tapped = this.posAt(ev.clientX);
      // Tapping the picked side again returns to the middle.
      this.choose(tapped === this.pos && tapped !== 1 ? 1 : tapped);
    };
    this.el.addEventListener('pointermove', move);
    this.el.addEventListener('pointerup', up);
    this.el.addEventListener('pointercancel', up);
  }

  private onKey(e: KeyboardEvent): void {
    if (this.disabled) return;
    const to: Record<string, number> = { ArrowLeft: this.pos - 1, ArrowDown: this.pos - 1, ArrowRight: this.pos + 1, ArrowUp: this.pos + 1, Home: 0, End: 2 };
    if (!(e.key in to)) return;
    e.preventDefault();
    this.choose(Math.min(2, Math.max(0, to[e.key])));
  }
}
