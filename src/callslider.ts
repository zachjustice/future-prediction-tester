import { disc, h } from './dom';
import type { Side } from './rng';

type Call = Side | null;

const STOPS: readonly Call[] = ['H', null, 'T'];
const TEXT = ['Heads', 'Free flip', 'Tails'];
const DRAG_THRESHOLD = 6;

/**
 * Three-stop slider for the next call: Heads (left), no call (middle), Tails (right).
 * Tap a stop to pick it, tap the picked side again to return to the middle,
 * or drag from anywhere on the track. Arrow keys move one stop.
 */
export class CallSlider {
  readonly el: HTMLElement;
  private readonly thumb: HTMLElement;
  private pos = 1;
  private disabled = false;

  constructor(private readonly onChange: (call: Call) => void) {
    this.thumb = h('span', { class: 'cs-thumb', 'aria-hidden': 'true' });
    const zone = (i: number, cls: string, key?: string) =>
      h(
        'span',
        { class: `cs-zone ${cls}`, 'aria-hidden': 'true' },
        STOPS[i] ? disc(STOPS[i] as Side) : null,
        h('span', null, TEXT[i]),
        key ? h('kbd', null, key) : null,
      );
    this.el = h(
      'div',
      {
        class: 'call-slider',
        role: 'slider',
        tabindex: '0',
        'aria-label': 'Call the next flip',
        'aria-valuemin': '0',
        'aria-valuemax': '2',
        'data-tour': 'calls',
      },
      this.thumb,
      zone(0, 'cs-left', 'H'),
      zone(1, 'cs-mid'),
      zone(2, 'cs-right', 'T'),
    );
    this.el.addEventListener('pointerdown', (e) => this.onPointerDown(e));
    this.el.addEventListener('keydown', (e) => this.onKey(e));
    this.render();
  }

  /** Show a call without reporting it (state comes from the game). */
  set(call: Call): void {
    this.pos = STOPS.indexOf(call);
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
    if (changed) this.onChange(STOPS[pos]);
  }

  private render(): void {
    this.thumb.style.transform = '';
    this.el.dataset.pos = ['H', 'C', 'T'][this.pos];
    this.el.setAttribute('aria-valuenow', String(this.pos));
    this.el.setAttribute('aria-valuetext', TEXT[this.pos]);
  }

  private stopWidth(): number {
    return this.thumb.getBoundingClientRect().width;
  }

  private onPointerDown(e: PointerEvent): void {
    if (this.disabled || e.button !== 0) return;
    const startX = e.clientX;
    const w = this.stopWidth();
    const startPx = this.pos * w;
    let dragging = false;
    let px = startPx;
    this.el.setPointerCapture(e.pointerId);

    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      if (!dragging && Math.abs(dx) < DRAG_THRESHOLD) return;
      dragging = true;
      this.el.classList.add('dragging');
      px = Math.min(Math.max(startPx + dx, 0), 2 * w);
      this.thumb.style.transform = `translateX(${px}px)`;
    };
    const up = (ev: PointerEvent) => {
      this.el.removeEventListener('pointermove', move);
      this.el.removeEventListener('pointerup', up);
      this.el.removeEventListener('pointercancel', up);
      this.el.classList.remove('dragging');
      if (ev.type === 'pointercancel') return this.render();
      if (dragging) return this.choose(Math.round(px / w));
      const rect = this.thumb.parentElement!.getBoundingClientRect();
      const inset = this.thumb.offsetLeft;
      const tapped = Math.min(2, Math.max(0, Math.floor((ev.clientX - rect.left - inset) / w)));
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
