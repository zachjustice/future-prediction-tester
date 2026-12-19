import { h } from './dom';
import { DotMatrix } from './dotmatrix';
import type { App, Screen } from './app';

export function createIntroScreen(app: App): Screen {
  const title = new DotMatrix(47, 7, 'title');
  const start = h('button', { class: 'btn btn-primary btn-big', type: 'button', onclick: () => app.go('#/play') }, 'Start');
  const historyLink = h('a', { class: 'text-link', href: '#/history' }, 'Past games');

  const el = h(
    'main',
    { class: 'screen intro' },
    h(
      'div',
      { class: 'intro-inner' },
      h('h1', { class: 'intro-title' }, h('span', { class: 'sr-only' }, 'Hot Hand'), title.el),
      h('p', { class: 'intro-sub' }, 'Can you call a coin flip?'),
      h(
        'p',
        { class: 'intro-copy' },
        'Call heads or tails, then flip. Your score shows whether you’re really predicting the coin or just on a lucky streak.',
      ),
      h('div', { class: 'intro-actions' }, start, historyLink),
    ),
  );

  return {
    el,
    enter() {
      const cur = app.store.current;
      const played = app.store.data.games.some((g) => g.flips.length > 0);
      start.textContent = cur && cur.flips.length ? `Continue game ${cur.number}` : 'Start';
      historyLink.hidden = !played;
      title.setBits(new Array(47 * 7).fill(false), { animate: false });
      requestAnimationFrame(() => title.setText('HOT HAND', { pattern: 'scatter', step: 18 }));
    },
  };
}
