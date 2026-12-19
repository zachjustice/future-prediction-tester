import { append, clear, disc, h, icons } from './dom';
import { DotMatrix } from './dotmatrix';
import { score, type Game } from './game';
import { sideName } from './rng';
import { verdict } from './stats';
import type { App, Screen } from './app';

const pct = (x: number) => `${Math.round(x * 100)}%`;

const fmtDate = (t: number) =>
  new Date(t).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

function miniStrip(g: Game, max: number): HTMLElement {
  const ol = h('ol', { class: 'mini-strip', 'aria-hidden': 'true' });
  const shown = g.flips.slice(-max);
  for (const f of shown) {
    const mark = f.call ? (f.call === f.result ? 'hit' : 'miss') : 'practice';
    ol.append(h('li', { class: mark }, disc(f.result)));
  }
  if (g.flips.length > max) ol.prepend(h('li', { class: 'more' }, `+${g.flips.length - max}`));
  return ol;
}

export function createHistoryScreen(app: App): Screen {
  const body = h('div', { class: 'history-body' });
  const backBtn = h('button', { class: 'icon-btn', type: 'button', html: icons.back, onclick: () => history.length > 1 ? history.back() : app.go('#/play') }, h('span', { class: 'icon-label' }, 'Back'));
  const heading = h('h1', { class: 'history-title' }, 'History');
  const top = h('header', { class: 'topbar' }, backBtn, heading, h('a', { class: 'btn btn-quiet', href: '#/play' }, 'Play'));
  const el = h('main', { class: 'screen history' }, top, body);

  function list() {
    heading.textContent = 'History';
    backBtn.setAttribute('aria-label', 'Back');
    clear(body);
    const games = app.store.data.games
      .filter((g) => g.flips.length > 0 || g.id === app.store.data.currentId)
      .sort((a, b) => b.number - a.number);

    const status = h('p', { class: 'io-status', 'aria-live': 'polite' });
    const fileInput = h('input', { type: 'file', accept: 'application/json,.json', class: 'sr-only', tabindex: '-1' });
    fileInput.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      try {
        const n = app.store.importJSON(await file.text());
        status.textContent = n ? `Imported ${n} ${n === 1 ? 'game' : 'games'}.` : 'Those games are already here.';
        if (n) list();
      } catch (e) {
        status.textContent = (e as Error).message;
      }
      fileInput.value = '';
    });

    if (!games.length) {
      body.append(h('p', { class: 'empty' }, 'No games yet. Flip a few and they’ll show up here.'));
    } else {
      const ul = h('ul', { class: 'game-list' });
      for (const g of games) {
        const s = score(g);
        const v = verdict(s.hits, s.calls);
        const isCurrent = g.id === app.store.data.currentId;
        ul.append(
          h(
            'li',
            null,
            h(
              'a',
              { class: 'game-row', href: `#/history/${g.id}` },
              h(
                'div',
                { class: 'row-head' },
                h('span', { class: 'row-title' }, `Game ${g.number}`),
                isCurrent ? h('span', { class: 'row-current' }, 'In progress') : null,
                h('span', { class: 'row-date' }, fmtDate(g.startedAt)),
              ),
              h(
                'p',
                { class: 'row-score' },
                s.calls ? h('strong', null, pct(s.hits / s.calls)) : h('strong', null, '–'),
                s.calls ? ` ${s.hits} of ${s.calls} called` : ' No calls',
                h('span', { class: `row-verdict v-${v.kind}` }, v.kind === 'empty' ? `${s.practice} practice` : v.headline),
              ),
              miniStrip(g, 32),
            ),
          ),
        );
      }
      body.append(ul);
    }

    body.append(
      h(
        'div',
        { class: 'io' },
        h('p', { class: 'io-note' }, 'Games are saved in this browser. Export a copy to keep them or move them to another device.'),
        h(
          'div',
          { class: 'io-actions' },
          h('button', { class: 'btn btn-quiet', type: 'button', html: icons.download, onclick: exportAll, disabled: !games.some((g) => g.flips.length) }, h('span', null, 'Export')),
          h('button', { class: 'btn btn-quiet', type: 'button', html: icons.upload, onclick: () => fileInput.click() }, h('span', null, 'Import')),
          fileInput,
        ),
        status,
      ),
    );
  }

  function exportAll() {
    const blob = new Blob([app.store.exportJSON()], { type: 'application/json' });
    const a = h('a', { href: URL.createObjectURL(blob), download: `hot-hand-history-${new Date().toISOString().slice(0, 10)}.json` });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function detail(id: string) {
    const g = app.store.data.games.find((x) => x.id === id);
    clear(body);
    if (!g) {
      heading.textContent = 'Game not found';
      body.append(h('p', { class: 'empty' }, 'This game isn’t saved in this browser.'), h('a', { class: 'text-link', href: '#/history' }, 'All games'));
      return;
    }
    const s = score(g);
    const v = verdict(s.hits, s.calls);
    const isCurrent = g.id === app.store.data.currentId;
    heading.textContent = `Game ${g.number}`;
    backBtn.setAttribute('aria-label', 'Back');

    const rate = new DotMatrix(23, 7, 'rate rate-small');
    rate.setText(v.interval ? pct(v.interval.rate) : '--', { animate: false });

    const stat = (label: string, value: string | number, note?: string) =>
      h('div', { class: 'stat' }, h('dt', null, label), h('dd', null, String(value), note ? h('small', null, note) : null));

    const sameDay = g.endedAt && new Date(g.startedAt).toDateString() === new Date(g.endedAt).toDateString();
    const clock = (t: number) => new Date(t).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
    const when = !g.endedAt
      ? `Started ${fmtDate(g.startedAt)}`
      : sameDay
        ? `${fmtDate(g.startedAt)} to ${clock(g.endedAt)}`
        : `${fmtDate(g.startedAt)} to ${fmtDate(g.endedAt)}`;

    // Full sequence of discs.
    const seq = h('ol', { class: 'sequence' });
    g.flips.forEach((f, i) => {
      const mark = f.call ? (f.call === f.result ? 'hit' : 'miss') : 'practice';
      seq.append(h('li', { class: `strip-item ${mark}`, title: `Flip ${i + 1}: ${sideName(f.result)}` }, disc(f.result), h('span', { class: 'mark' }, mark === 'hit' ? '✓' : mark === 'miss' ? '×' : '')));
    });

    // Flip-by-flip log.
    const rows: HTMLElement[] = [];
    let hits = 0;
    let calls = 0;
    g.flips.forEach((f, i) => {
      if (f.call) {
        calls++;
        if (f.call === f.result) hits++;
      }
      const outcome = !f.call ? 'Practice' : f.call === f.result ? 'Right' : 'Wrong';
      rows.push(
        h(
          'tr',
          { class: !f.call ? 'practice' : f.call === f.result ? 'hit' : 'miss' },
          h('td', { class: 'num' }, String(i + 1)),
          h('td', null, f.call ? h('span', { class: 'cell-side' }, disc(f.call), sideName(f.call)) : h('span', { class: 'muted' }, '—'), f.callChanges > 1 ? h('small', { class: 'changed', title: 'Call changed before flipping' }, ` changed ${f.callChanges - 1}×`) : null),
          h('td', null, h('span', { class: 'cell-side' }, disc(f.result), sideName(f.result))),
          h('td', { class: 'outcome' }, outcome),
          h('td', { class: 'num' }, calls ? `${hits}/${calls}` : '–'),
          h('td', { class: 'num time' }, new Date(f.at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', second: '2-digit' })),
        ),
      );
    });

    append(
      body,
      h('p', { class: 'detail-when' }, when, isCurrent ? ' · in progress' : ''),
      h(
        'section',
        { class: 'detail-summary' },
        rate.el,
        h(
          'div',
          null,
          h('p', { class: 'count' }, s.calls ? `${s.hits} right of ${s.calls} called` : 'No calls made'),
          v.interval ? h('p', { class: 'detail-range' }, `Likely true hit rate ${pct(v.interval.low)}–${pct(v.interval.high)}`) : null,
          h('p', { class: `verdict-head v-${v.kind}` }, v.headline),
          h('p', { class: 'verdict-detail' }, v.detail),
        ),
      ),
      h(
        'dl',
        { class: 'stats' },
        stat('Flips', s.total),
        stat('Called', s.calls),
        stat('Practice', s.practice),
        stat('Best hit streak', s.longestHitStreak),
        stat('Longest same-side run', s.longestSideRun, 'Long runs are normal in random flips.'),
      ),
      g.flips.length ? h('section', { class: 'detail-block' }, h('h2', null, 'Every flip'), seq) : null,
      g.flips.length
        ? h(
            'section',
            { class: 'detail-block' },
            h('h2', null, 'Flip log'),
            h(
              'div',
              { class: 'table-wrap' },
              h(
                'table',
                { class: 'log' },
                h('thead', null, h('tr', null, h('th', { class: 'num' }, '#'), h('th', null, 'Your call'), h('th', null, 'Result'), h('th', null, 'Outcome'), h('th', { class: 'num' }, 'Score'), h('th', { class: 'num time' }, 'Time'))),
                h('tbody', null, ...rows),
              ),
            ),
          )
        : null,
      h(
        'div',
        { class: 'detail-actions' },
        isCurrent ? h('a', { class: 'btn btn-primary', href: '#/play' }, 'Continue this game') : null,
        h(
          'button',
          {
            class: 'btn btn-danger',
            type: 'button',
            onclick: async () => {
              const ok = await app.confirm({ title: `Delete game ${g.number}?`, body: 'Its flips and score will be gone for good.', ok: 'Delete', danger: true });
              if (!ok) return;
              app.store.remove(g.id);
              app.go('#/history');
            },
          },
          'Delete game',
        ),
      ),
    );
  }

  return {
    el,
    enter(id?: string) {
      if (id) detail(id);
      else list();
      window.scrollTo(0, 0);
    },
  };
}
