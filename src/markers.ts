import { disc, h } from './dom';
import type { Flip } from './game';
import type { Mode } from './rng';

/**
 * The small marker for one result in strips and logs.
 * Coin: a mini token. Dice: a tile with the total, brass for over 7,
 * black for under 7, an outline for a 7.
 */
export function resultMarker(f: Pick<Flip, 'result' | 'dice'>, mode: Mode): HTMLElement {
  if (mode === 'coin') return disc(f.result as 'H' | 'T');
  const total = f.dice ? f.dice[0] + f.dice[1] : 0;
  return h('span', { class: `tile tile-${f.result}`, 'aria-hidden': 'true' }, h('span', { class: 'tile-num' }, String(total)));
}

export const markSymbol = (mark: string) => (mark === 'hit' ? '✓' : mark === 'miss' ? '×' : '');
