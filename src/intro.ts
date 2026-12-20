import { disc, h } from './dom';
import { dieFace } from './dice';
import { DotMatrix } from './dotmatrix';
import { gameName } from './game';
import type { Mode } from './rng';
import type { App, Screen } from './app';

const COPY: Record<Mode, { sub: string; copy: string }> = {
  coin: { sub: 'Can you call a coin flip?', copy: 'Call heads or tails, then flip. Your score shows whether you’re beating chance.' },
  dice: { sub: 'Can you call a dice roll?', copy: 'Call over or under 7, then roll two dice. Your score shows whether you’re beating chance.' },
};

export function createIntroScreen(app: App): Screen {
  const title = new DotMatrix(47, 7, 'title');
  const sub = h('p', { class: 'intro-sub' });
  const copy = h('p', { class: 'intro-copy' });
  const start = h('button', { class: 'btn btn-primary btn-big', type: 'button', onclick: () => app.go(`#/play/${app.store.mode}`) }, 'Start');
  const historyLink = h('a', { class: 'text-link', href: '#/history' }, 'History');

  // Two bet boxes printed on the felt. A real radio group underneath.
  const radios: Partial<Record<Mode, HTMLInputElement>> = {};
  const option = (mode: Mode, name: string, desc: string, icon: HTMLElement) => {
    const input = h('input', { type: 'radio', name: 'mode', value: mode, class: 'sr-only' });
    input.addEventListener('change', () => select(mode));
    radios[mode] = input;
    return h(
      'label',
      { class: `mode-option mode-${mode}` },
      input,
      h('span', { class: 'mode-icon', 'aria-hidden': 'true' }, icon),
      h('span', { class: 'mode-text' }, h('span', { class: 'mode-name' }, name), h('span', { class: 'mode-desc' }, desc)),
    );
  };
  const pair = h('span', { class: 'mode-dice' }, dieFace(5), dieFace(2));
  const picker = h(
    'fieldset',
    { class: 'mode-picker' },
    h('legend', { class: 'sr-only' }, 'Game'),
    option('coin', 'Coin', 'Heads or tails', disc('H')),
    option('dice', 'Dice', 'Over or under 7', pair),
  );

  function select(mode: Mode) {
    app.store.setMode(mode);
    render();
  }

  function render() {
    const mode = app.store.mode;
    radios[mode]!.checked = true;
    sub.textContent = COPY[mode].sub;
    copy.textContent = COPY[mode].copy;
    const cur = app.store.current;
    start.textContent = cur && cur.flips.length ? `Continue ${gameName(cur).toLowerCase()}` : 'Start';
  }

  const el = h(
    'main',
    { class: 'screen intro' },
    h(
      'div',
      { class: 'intro-inner' },
      h('h1', { class: 'intro-title' }, h('span', { class: 'sr-only' }, 'Hot Hand'), title.el),
      sub,
      copy,
      picker,
      h('div', { class: 'intro-actions' }, start, historyLink),
    ),
  );

  return {
    el,
    enter() {
      render();
      historyLink.hidden = !app.store.data.games.some((g) => g.flips.length > 0);
      title.setBits(new Array(47 * 7).fill(false), { animate: false });
      requestAnimationFrame(() => title.setText('HOT HAND', { pattern: 'scatter', step: 18 }));
    },
  };
}
