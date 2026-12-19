import { h } from './dom';

interface Step {
  target: string;
  title: string;
  text: string;
}

const STEPS: Step[] = [
  { target: 'flip', title: 'Flip to get a feel', text: 'Flip as often as you like. A flip with no call is practice and isn’t scored.' },
  { target: 'calls', title: 'Call the next flip', text: 'One tap picks Heads or Tails for the next flip only. Tap it again to take it back.' },
  { target: 'board', title: 'Your score', text: 'Your hit rate, plus the range your true skill probably sits in. If the whole range is above 50%, you’re beating chance.' },
  { target: 'rules', title: 'The method', text: 'The rules explain the statistics in plain words.' },
  { target: 'new', title: 'Start over anytime', text: 'New game starts fresh. Every game is kept in History, flip by flip.' },
];

/** Spotlight popovers over the play screen. Resolves when finished or skipped. */
export function runTutorial(root: HTMLElement): Promise<void> {
  return new Promise((resolve) => {
    let i = 0;
    const spot = h('div', { class: 'tour-spot', 'aria-hidden': 'true' });
    const count = h('span', { class: 'tour-count' });
    const title = h('h2', { id: 'tour-title' });
    const text = h('p');
    const next = h('button', { class: 'btn btn-primary', type: 'button', onclick: () => go(i + 1) });
    const skip = h('button', { class: 'btn btn-quiet', type: 'button', onclick: () => finish() }, 'Skip tutorial');
    const pop = h('div', { class: 'tour-pop', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'tour-title' }, count, title, text, h('div', { class: 'tour-actions' }, skip, next));
    const layer = h('div', { class: 'tour' }, spot, pop);
    document.body.append(layer);

    const visible = (el: HTMLElement) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
    const targetEl = (s: Step) => {
      const all = [...root.querySelectorAll<HTMLElement>(`[data-tour="${s.target}"]`)];
      return all.find(visible) ?? null;
    };

    function place() {
      const el = targetEl(STEPS[i]);
      if (!el) return;
      const r = el.getBoundingClientRect();
      const pad = 8;
      Object.assign(spot.style, {
        left: `${r.left - pad}px`,
        top: `${r.top - pad}px`,
        width: `${r.width + pad * 2}px`,
        height: `${r.height + pad * 2}px`,
      });
      const pw = Math.min(340, window.innerWidth - 24);
      pop.style.width = `${pw}px`;
      const ph = pop.offsetHeight;
      const below = window.innerHeight - r.bottom;
      const top = below > ph + 24 || below > r.top ? r.bottom + pad + 12 : r.top - pad - 12 - ph;
      const left = Math.min(Math.max(12, r.left + r.width / 2 - pw / 2), window.innerWidth - pw - 12);
      pop.style.left = `${left}px`;
      pop.style.top = `${Math.max(12, Math.min(top, window.innerHeight - ph - 12))}px`;
    }

    function go(n: number) {
      if (n >= STEPS.length) return finish();
      i = n;
      const s = STEPS[i];
      const el = targetEl(s);
      if (!el) return go(n + 1);
      el.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
      count.textContent = `${i + 1} of ${STEPS.length}`;
      title.textContent = s.title;
      text.textContent = s.text;
      next.textContent = i === STEPS.length - 1 ? 'Start playing' : 'Next';
      place();
      next.focus();
    }

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finish();
    };

    function finish() {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
      document.removeEventListener('keydown', onKey);
      layer.remove();
      resolve();
    }

    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    document.addEventListener('keydown', onKey);
    go(0);
  });
}
