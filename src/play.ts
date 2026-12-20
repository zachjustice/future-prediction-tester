import { CallSlider } from './callslider';
import { Coin } from './coin';
import { DicePair } from './dice';
import { clear, h, icons } from './dom';
import { DotMatrix } from './dotmatrix';
import { flip, gameName, markOf, score, setCall, toggleCall, type Flip, type Game } from './game';
import { markSymbol, resultMarker } from './markers';
import { sideName, words, type Mode, type Side } from './rng';
import { callsToProve, verdict, type Verdict } from './stats';
import type { App, Screen } from './app';

const RANGE_COLS = 41; // 2.5% per dot, so 50% is exactly column 20
const STRIP_MAX = 24;

const pct = (x: number) => `${Math.round(x * 100)}%`;

export function createPlayScreen(app: App, mode: Mode): Screen {
  const w = words(mode);
  const keyFor: Record<string, Side> = mode === 'dice' ? { u: 'U', o: 'O' } : { h: 'H', t: 'T' };
  let game: Game = app.store.currentFor(mode) ?? app.store.ensureCurrent();
  let busy = false;

  // ── Top bar ────────────────────────────────────────────────
  const gameLabel = h('span', { class: 'game-no' });
  const topBtn = (icon: string, label: string, onClick: () => void, tour?: string) =>
    h('button', { class: 'icon-btn', type: 'button', 'aria-label': label, title: label, onclick: onClick, 'data-tour': tour, html: icon }, h('span', { class: 'icon-label' }, label));
  const newBtn = topBtn(icons.restart, 'New game', () => void startNew(), 'new');
  const top = h(
    'header',
    { class: 'topbar' },
    h('a', { class: 'wordmark', href: '#/' }, 'Hot Hand'),
    gameLabel,
    h(
      'nav',
      { class: 'top-actions' },
      topBtn(icons.help, 'Rules', () => app.openRules(), 'rules'),
      topBtn(icons.history, 'History', () => app.go('#/history'), 'history'),
      newBtn,
    ),
  );

  // ── Score board ────────────────────────────────────────────
  const rateMatrix = new DotMatrix(23, 7, 'rate');
  const countText = h('p', { class: 'count' });
  const freeText = h('p', { class: 'free-count' });
  const pushText = h('p', { class: 'free-count' });
  const rangeValue = h('span', { class: 'range-value' });
  const rangeMatrix = new DotMatrix(RANGE_COLS, 3, 'range');
  const verdictHead = h('p', { class: 'verdict-head' });
  const verdictDetail = h('p', { class: 'verdict-detail' });
  const hint = h('p', { class: 'hint' });
  const srScore = h('p', { class: 'sr-only', 'aria-live': 'polite' });

  // On phones the board collapses to one summary row so the whole screen fits.
  let expanded = false;
  const sumRate = h('span', { class: 'sum-rate' });
  const sumVerdict = h('span', { class: 'sum-verdict' });
  const sumCount = h('span', { class: 'sum-count' });
  const sumMore = h('span', { class: 'sum-more-label' });
  const toggle = h(
    'button',
    {
      class: 'board-toggle',
      type: 'button',
      'aria-expanded': 'false',
      'aria-controls': 'board-details',
      onclick: () => setExpanded(!expanded),
    },
    h('span', { class: 'sum-title' }, 'Score'),
    sumRate,
    h('span', { class: 'sum-text' }, sumVerdict, sumCount),
    h('span', { class: 'sum-more', 'aria-hidden': 'true' }, sumMore, h('span', { class: 'sum-chevron', html: icons.chevron })),
  );

  const details = h(
    'div',
    { class: 'board-details', id: 'board-details' },
    h('div', { class: 'board-top' }, rateMatrix.el, h('div', { class: 'board-counts' }, countText, freeText, pushText)),
    h(
      'div',
      { class: 'range' },
      h(
        'div',
        { class: 'range-label' },
        h('span', null, '95% range'),
        h('button', { class: 'inline-help', type: 'button', 'aria-label': 'How the range works', onclick: () => app.openRules(), html: icons.help }),
        rangeValue,
      ),
      h('div', { class: 'range-meter' }, rangeMatrix.el, h('span', { class: 'chance-tick', 'aria-hidden': 'true' })),
      h(
        'div',
        { class: 'range-scale', 'aria-hidden': 'true' },
        h('span', null, '0%'),
        h('span', { class: 'scale-mid' }, '50% = chance'),
        h('span', null, '100%'),
      ),
    ),
    h('div', { class: 'verdict' }, verdictHead, verdictDetail, hint),
  );

  const board = h('section', { class: 'board', 'aria-label': 'Score', 'data-tour': 'board' }, toggle, details, srScore);

  function setExpanded(open: boolean) {
    expanded = open;
    board.toggleAttribute('data-expanded', open);
    toggle.setAttribute('aria-expanded', String(open));
    sumMore.textContent = open ? 'Less' : 'More';
  }
  setExpanded(false);

  // ── Coin or dice, and result ───────────────────────────────
  const coin = mode === 'coin' ? new Coin() : null;
  const dice = mode === 'dice' ? new DicePair() : null;
  const thrower = (coin?.el ?? dice!.el);
  thrower.classList.add('thrower');
  const resultMain = h('p', { class: 'result-main' });
  const resultSub = h('p', { class: 'result-sub' });
  const result = h('div', { class: 'result', 'aria-live': 'polite' }, resultMain, resultSub);

  // ── Controls ───────────────────────────────────────────────
  const slider = new CallSlider(mode, (c) => setPending(c));
  const flipLabel = h('span', { class: 'flip-label' }, w.Flip);
  const flipSub = h('span', { class: 'flip-sub' });
  const flipBtn = h(
    'button',
    { class: 'flip', type: 'button', onclick: () => void doFlip(), 'data-tour': 'flip' },
    flipLabel,
    flipSub,
  );
  const controls = h(
    'div',
    { class: 'controls' },
    slider.el,
    flipBtn,
    h('p', { class: 'keys', 'aria-hidden': 'true' }, h('kbd', null, mode === 'dice' ? 'U' : 'H'), ' or ', h('kbd', null, mode === 'dice' ? 'O' : 'T'), ' to call, ', h('kbd', null, 'Space'), ` to ${w.flip}`),
  );

  // ── Recent flips ───────────────────────────────────────────
  const stripList = h('ol', { class: 'strip' });
  const recent = h(
    'section',
    { class: 'recent', 'aria-label': `Recent ${w.flips}` },
    h('div', { class: 'recent-head' }, h('h2', null, `Recent ${w.flips}`), h('a', { href: '#', class: 'text-link', onclick: (e: Event) => (e.preventDefault(), app.go(`#/history/${game.id}`)) }, 'Full log')),
    stripList,
  );

  const el = h(
    'main',
    { class: `screen play play-${mode}` },
    top,
    h('div', { class: 'play-grid' }, h('div', { class: 'stage' }, thrower, result, controls), h('div', { class: 'side' }, board, recent)),
  );

  // ── Behaviour ──────────────────────────────────────────────
  function call(side: Side) {
    if (busy) return;
    game = toggleCall(game, side);
    app.store.update(game);
    renderControls();
  }

  function setPending(c: Side | null) {
    if (busy) return;
    game = setCall(game, c);
    app.store.update(game);
    renderControls();
  }

  async function doFlip() {
    if (busy) return;
    busy = true;
    const called = game.pendingCall;
    const r = flip(game);
    game = r.game;
    app.store.update(game);
    renderControls(called);
    resultMain.textContent = '';
    resultSub.textContent = '';
    result.classList.remove('hit', 'miss');
    if (coin) await coin.flip(r.flip.result as 'H' | 'T');
    else await dice!.roll(r.flip.dice!);
    renderResult(r.flip);
    renderBoard(true);
    renderStrip(true);
    busy = false;
    renderControls();
  }

  async function startNew() {
    if (busy) return;
    if (game.flips.length > 0) {
      const next = gameName({ mode, number: game.number + 1 });
      const ok = await app.confirm({
        title: `Start ${next.toLowerCase()}?`,
        body: `${gameName(game)} will be saved in History.`,
        ok: 'Start',
      });
      if (!ok) return;
    }
    game = app.store.startNew();
    resultMain.textContent = '';
    resultSub.textContent = '';
    renderAll(true);
  }

  function renderResult(f: Flip) {
    const mark = markOf(f);
    if (f.dice) {
      const t = f.dice[0] + f.dice[1];
      resultMain.textContent = t === 7 ? 'Seven' : `${t}, ${f.result === 'U' ? 'under' : 'over'} 7`;
    } else resultMain.textContent = sideName(f.result);
    result.classList.toggle('hit', mark === 'hit');
    result.classList.toggle('miss', mark === 'miss');
    if (!f.call) resultSub.textContent = w.free;
    else if (mark === 'push') resultSub.textContent = `Called ${sideName(f.call)}. A 7 isn’t scored.`;
    else resultSub.textContent = `Called ${sideName(f.call)}. ${mark === 'hit' ? 'Correct' : 'Incorrect'}.`;
  }

  /** Pass the call being flipped while the coin is in the air. */
  function renderControls(flippingCall: Side | null | false = false) {
    const flipping = flippingCall !== false;
    const c = flipping ? flippingCall : game.pendingCall;
    slider.set(c);
    slider.setDisabled(flipping);
    flipBtn.disabled = flipping;
    flipBtn.classList.toggle('scored', !!c);
    flipLabel.textContent = flipping ? w.flipping : w.Flip;
    if (flipping) flipSub.textContent = c ? `Called ${sideName(c)}` : w.free;
    else flipSub.textContent = c ? 'Scored' : w.free;
  }

  function renderBoard(animate: boolean) {
    const s = score(game);
    const v: Verdict = verdict(s.hits, s.calls);
    const iv = v.interval;
    rateMatrix.setText(iv ? pct(iv.rate) : '--', { animate });
    countText.textContent = s.calls ? `${s.hits} of ${s.calls} correct` : 'Hit rate';
    freeText.textContent = s.free ? `${s.free} free ${s.free === 1 ? w.flip : w.flips}` : '';
    pushText.textContent = s.pushes ? `${s.pushes} called ${s.pushes === 1 ? '7' : '7s'}, not scored` : '';

    const bits = new Array<boolean>(RANGE_COLS * 3).fill(false);
    if (iv) {
      const a = Math.round(iv.low * 40);
      const b = Math.round(iv.high * 40);
      for (let c = a; c <= b; c++) bits[RANGE_COLS + c] = true;
      const r = Math.round(iv.rate * 40);
      bits[r] = bits[RANGE_COLS + r] = bits[2 * RANGE_COLS + r] = true;
    }
    rangeMatrix.setBits(bits, { animate, step: 8 });
    rangeValue.textContent = iv ? `${pct(iv.low)}–${pct(iv.high)}` : '';

    sumRate.textContent = iv ? pct(iv.rate) : '--';
    sumVerdict.textContent = v.headline;
    sumCount.textContent = s.calls ? `${s.hits} of ${s.calls} correct` : '';

    verdictHead.textContent = v.headline;
    verdictDetail.textContent = v.kind === 'empty' ? `Only called ${w.flips} are scored.` : v.detail;
    board.dataset.verdict = v.kind;
    hint.textContent = hintFor(s.hits, s.calls, v);
    srScore.textContent = iv
      ? `${s.hits} of ${s.calls} correct, ${pct(iv.rate)}. 95% range ${pct(iv.low)} to ${pct(iv.high)}. ${v.headline}.`
      : '';
  }

  function renderStrip(animateLast: boolean) {
    clear(stripList);
    const flips = game.flips.slice(-STRIP_MAX);
    if (!flips.length) {
      stripList.append(h('li', { class: 'strip-empty' }, `No ${w.flips} yet.`));
      return;
    }
    const offset = game.flips.length - flips.length;
    flips.forEach((f, i) => {
      const mark = markOf(f);
      const what = f.dice ? `${f.dice[0]} and ${f.dice[1]}, total ${f.dice[0] + f.dice[1]}` : sideName(f.result);
      const how = mark === 'free' ? `, ${w.free.toLowerCase()}` : mark === 'push' ? `, called ${sideName(f.call!)}, not scored` : `, called ${sideName(f.call!)}, ${mark === 'hit' ? 'correct' : 'incorrect'}`;
      const label = `${w.Flip} ${offset + i + 1}: ${what}${how}`;
      const li = h('li', { class: `strip-item ${mark}`, title: label, 'aria-label': label }, resultMarker(f, mode), h('span', { class: 'mark', 'aria-hidden': 'true' }, markSymbol(mark)));
      if (animateLast && i === flips.length - 1) li.classList.add('fresh');
      stripList.append(li);
    });
    stripList.scrollLeft = stripList.scrollWidth;
  }

  function renderAll(animate: boolean) {
    gameLabel.textContent = gameName(game);
    const last = game.flips.at(-1);
    if (coin) coin.show((last?.result as 'H' | 'T') ?? 'H');
    else dice!.show(last?.dice ?? [3, 4]);
    if (last && !resultMain.textContent) renderResult(last);
    if (!last) {
      result.classList.remove('hit', 'miss');
      resultMain.textContent = '';
      resultSub.textContent = '';
    }
    renderControls();
    renderBoard(animate);
    renderStrip(false);
  }

  function onKey(e: KeyboardEvent) {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if (document.querySelector('dialog[open]') || document.querySelector('.tour')) return;
    const k = e.key.toLowerCase();
    if (keyFor[k]) {
      e.preventDefault();
      call(keyFor[k]);
    } else if (k === ' ' || k === 'enter') {
      // Let a focused button handle its own Enter/Space.
      if ((e.target as HTMLElement)?.closest('button, a, input')) return;
      e.preventDefault();
      void doFlip();
    }
  }

  return {
    el,
    enter() {
      app.store.setMode(mode);
      const cur = app.store.ensureCurrent();
      const changed = cur.id !== game.id;
      game = cur;
      if (changed) resultMain.textContent = '';
      renderAll(true);
      document.addEventListener('keydown', onKey);
      app.maybeStartTutorial(mode);
    },
    leave() {
      document.removeEventListener('keydown', onKey);
    },
  };
}

function hintFor(hits: number, calls: number, v: Verdict): string {
  if (v.kind === 'empty') return '';
  if (v.kind === 'better') return 'Guessing alone gets a result this good less than 1 time in 40.';
  if (v.kind === 'worse') return 'Guessing alone gets a result this poor less than 1 time in 40.';
  const need = callsToProve(hits, calls);
  if (need === null) return '';
  if (need === Infinity) return 'At this hit rate, ruling out luck would take more than 20,000 calls.';
  const more = need - calls;
  return `At a steady ${Math.round((hits / calls) * 100)}%, about ${more} more ${more === 1 ? 'call' : 'calls'} would rule out luck.`;
}
