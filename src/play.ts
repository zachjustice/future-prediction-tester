import { Coin } from './coin';
import { clear, disc, h, icons } from './dom';
import { DotMatrix } from './dotmatrix';
import { flip, score, toggleCall, type Game } from './game';
import { sideName, type Side } from './rng';
import { callsToProve, verdict, type Verdict } from './stats';
import type { App, Screen } from './app';

const RANGE_COLS = 41; // 2.5% per dot, so 50% is exactly column 20
const STRIP_MAX = 24;

const pct = (x: number) => `${Math.round(x * 100)}%`;

export function createPlayScreen(app: App): Screen {
  let game: Game = app.store.ensureCurrent();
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
  const practiceText = h('p', { class: 'practice' });
  const rangeValue = h('span', { class: 'range-value' });
  const rangeMatrix = new DotMatrix(RANGE_COLS, 3, 'range');
  const verdictHead = h('p', { class: 'verdict-head' });
  const verdictDetail = h('p', { class: 'verdict-detail' });
  const hint = h('p', { class: 'hint' });
  const srScore = h('p', { class: 'sr-only', 'aria-live': 'polite' });

  const board = h(
    'section',
    { class: 'board', 'aria-label': 'Score', 'data-tour': 'board' },
    h('div', { class: 'board-top' }, rateMatrix.el, h('div', { class: 'board-counts' }, countText, practiceText)),
    h(
      'div',
      { class: 'range' },
      h(
        'div',
        { class: 'range-label' },
        h('span', null, 'Likely true hit rate'),
        h('button', { class: 'inline-help', type: 'button', 'aria-label': 'How the range works', onclick: () => app.openRules(), html: icons.help }),
        rangeValue,
      ),
      h('div', { class: 'range-meter' }, rangeMatrix.el, h('span', { class: 'chance-tick', 'aria-hidden': 'true' })),
      h(
        'div',
        { class: 'range-scale', 'aria-hidden': 'true' },
        h('span', null, '0%'),
        h('span', { class: 'scale-mid' }, '50% = guessing'),
        h('span', null, '100%'),
      ),
    ),
    h('div', { class: 'verdict' }, verdictHead, verdictDetail, hint),
    srScore,
  );

  // ── Coin and result ────────────────────────────────────────
  const coin = new Coin();
  const resultMain = h('p', { class: 'result-main' });
  const resultSub = h('p', { class: 'result-sub' });
  const result = h('div', { class: 'result', 'aria-live': 'polite' }, resultMain, resultSub);

  // ── Controls ───────────────────────────────────────────────
  const callBtn = (side: Side) =>
    h(
      'button',
      { class: `call call-${side}`, type: 'button', 'aria-pressed': 'false', onclick: () => call(side) },
      disc(side),
      h('span', null, sideName(side)),
      h('kbd', null, side),
    );
  const btnH = callBtn('H');
  const btnT = callBtn('T');
  const callPrompt = h('p', { class: 'call-prompt', id: 'call-prompt' });
  const flipLabel = h('span', { class: 'flip-label' }, 'Flip');
  const flipSub = h('span', { class: 'flip-sub' });
  const flipBtn = h(
    'button',
    { class: 'flip', type: 'button', onclick: () => void doFlip(), 'data-tour': 'flip', 'aria-describedby': 'call-prompt' },
    flipLabel,
    flipSub,
  );
  const controls = h(
    'div',
    { class: 'controls' },
    callPrompt,
    h('div', { class: 'calls', role: 'group', 'aria-label': 'Call the next flip', 'data-tour': 'calls' }, btnH, btnT),
    flipBtn,
    h('p', { class: 'keys', 'aria-hidden': 'true' }, 'Keys: ', h('kbd', null, 'H'), ' ', h('kbd', null, 'T'), ' to call, ', h('kbd', null, 'Space'), ' to flip'),
  );

  // ── Recent flips ───────────────────────────────────────────
  const stripList = h('ol', { class: 'strip' });
  const recent = h(
    'section',
    { class: 'recent', 'aria-label': 'Recent flips' },
    h('div', { class: 'recent-head' }, h('h2', null, 'Recent flips'), h('a', { href: '#', class: 'text-link', onclick: (e: Event) => (e.preventDefault(), app.go(`#/history/${game.id}`)) }, 'Full log')),
    stripList,
  );

  const el = h(
    'main',
    { class: 'screen play' },
    top,
    h('div', { class: 'play-grid' }, h('div', { class: 'stage' }, coin.el, result, controls), h('div', { class: 'side' }, board, recent)),
  );

  // ── Behaviour ──────────────────────────────────────────────
  function call(side: Side) {
    if (busy) return;
    game = toggleCall(game, side);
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
    await coin.flip(r.flip.result);
    renderResult(r.flip.result, called);
    renderBoard(true);
    renderStrip(true);
    busy = false;
    renderControls();
  }

  async function startNew() {
    if (busy) return;
    if (game.flips.length > 0) {
      const ok = await app.confirm({
        title: `Start game ${game.number + 1}?`,
        body: `Game ${game.number} is saved in History with every flip.`,
        ok: `Start game ${game.number + 1}`,
      });
      if (!ok) return;
    }
    game = app.store.startNew();
    resultMain.textContent = '';
    resultSub.textContent = '';
    renderAll(true);
  }

  function renderResult(res: Side, called: Side | null) {
    resultMain.textContent = sideName(res);
    result.classList.toggle('hit', called === res);
    result.classList.toggle('miss', !!called && called !== res);
    if (!called) resultSub.textContent = 'Practice flip. Not scored.';
    else if (called === res) resultSub.textContent = `You called ${sideName(called)}. Right.`;
    else resultSub.textContent = `You called ${sideName(called)}. Wrong.`;
  }

  /** Pass the call being flipped while the coin is in the air. */
  function renderControls(flippingCall: Side | null | false = false) {
    const flipping = flippingCall !== false;
    const c = flipping ? flippingCall : game.pendingCall;
    for (const [btn, side] of [[btnH, 'H'], [btnT, 'T']] as const) {
      btn.setAttribute('aria-pressed', String(c === side));
      btn.disabled = flipping;
    }
    flipBtn.disabled = flipping;
    flipBtn.classList.toggle('scored', !!c);
    flipLabel.textContent = flipping ? 'Flipping…' : 'Flip';
    if (flipping) {
      flipSub.textContent = c ? `You called ${sideName(c)}` : 'Practice flip';
      return;
    }
    if (c) {
      flipSub.textContent = `Scored: you’re calling ${sideName(c)}`;
      callPrompt.textContent = `You’re calling ${sideName(c)}. Tap it again to take it back.`;
    } else {
      flipSub.textContent = 'Practice: no call, not scored';
      callPrompt.textContent = 'Call the next flip, or flip without a call to practice.';
    }
  }

  function renderBoard(animate: boolean) {
    const s = score(game);
    const v: Verdict = verdict(s.hits, s.calls);
    const iv = v.interval;
    rateMatrix.setText(iv ? pct(iv.rate) : '--', { animate });
    countText.textContent = s.calls ? `${s.hits} right of ${s.calls} called` : 'Hit rate';
    practiceText.textContent = s.practice ? `${s.practice} practice ${s.practice === 1 ? 'flip' : 'flips'}, not scored` : '';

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

    verdictHead.textContent = v.headline;
    verdictDetail.textContent = v.detail;
    board.dataset.verdict = v.kind;
    hint.textContent = hintFor(s.hits, s.calls, v);
    srScore.textContent = iv
      ? `${s.hits} right of ${s.calls}, ${pct(iv.rate)}. Likely true rate ${pct(iv.low)} to ${pct(iv.high)}. ${v.headline}.`
      : '';
  }

  function renderStrip(animateLast: boolean) {
    clear(stripList);
    const flips = game.flips.slice(-STRIP_MAX);
    if (!flips.length) {
      stripList.append(h('li', { class: 'strip-empty' }, 'Your flips will line up here.'));
      return;
    }
    const offset = game.flips.length - flips.length;
    flips.forEach((f, i) => {
      const mark = f.call ? (f.call === f.result ? 'hit' : 'miss') : 'practice';
      const label = `Flip ${offset + i + 1}: ${sideName(f.result)}${f.call ? `, called ${sideName(f.call)}, ${mark === 'hit' ? 'right' : 'wrong'}` : ', practice'}`;
      const li = h('li', { class: `strip-item ${mark}`, title: label, 'aria-label': label }, disc(f.result), h('span', { class: 'mark', 'aria-hidden': 'true' }, mark === 'hit' ? '✓' : mark === 'miss' ? '×' : ''));
      if (animateLast && i === flips.length - 1) li.classList.add('fresh');
      stripList.append(li);
    });
    stripList.scrollLeft = stripList.scrollWidth;
  }

  function renderAll(animate: boolean) {
    gameLabel.textContent = `Game ${game.number}`;
    const last = game.flips.at(-1);
    coin.show(last?.result ?? 'H');
    if (last && !resultMain.textContent) renderResult(last.result, last.call);
    if (!last) {
      result.classList.remove('hit', 'miss');
      resultMain.textContent = '';
      resultSub.textContent = 'Flip as often as you like to get a feel for the coin.';
    }
    renderControls();
    renderBoard(animate);
    renderStrip(false);
  }

  function onKey(e: KeyboardEvent) {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if (document.querySelector('dialog[open]') || document.querySelector('.tour')) return;
    const k = e.key.toLowerCase();
    if (k === 'h' || k === 't') {
      e.preventDefault();
      call(k === 'h' ? 'H' : 'T');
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
      const cur = app.store.ensureCurrent();
      const changed = cur.id !== game.id;
      game = cur;
      if (changed) resultMain.textContent = '';
      renderAll(true);
      document.addEventListener('keydown', onKey);
      app.maybeStartTutorial();
    },
    leave() {
      document.removeEventListener('keydown', onKey);
    },
  };
}

function hintFor(hits: number, calls: number, v: Verdict): string {
  if (v.kind === 'empty') return '';
  if (v.kind === 'better') return 'A pure guesser gets here less than 1 time in 40. Keep going and see if it holds.';
  if (v.kind === 'worse') return 'Missing this often is as unlikely as hitting this often. Keep going.';
  const need = callsToProve(hits, calls);
  if (need === null) return 'So far this looks the same as guessing.';
  if (need === Infinity) return 'Your rate is barely above 50%. Proving it would take thousands of calls.';
  const more = need - calls;
  return `If you kept a ${Math.round((hits / calls) * 100)}% hit rate, you’d need about ${more} more ${more === 1 ? 'call' : 'calls'} to rule out luck.`;
}
