import { h } from './dom';
import type { Mode } from './rng';

interface Step {
  target: string;
  title: string;
  text: string;
}

const SHARED: Step[] = [
  { target: 'board', title: 'Your score', text: 'Hit rate and 95% range. If the whole range is above 50%, you’re beating chance.' },
  { target: 'rules', title: 'Rules', text: 'How scoring works.' },
  { target: 'new', title: 'New game', text: 'Starts a new game. Previous games are saved in History.' },
];

const STEPS: Record<Mode, Step[]> = {
  coin: [
    { target: 'flip', title: 'Free flips', text: 'Flips without a call aren’t scored.' },
    { target: 'calls', title: 'Call the next flip', text: 'Tap or drag to Heads or Tails. The middle position is a free flip.' },
    ...SHARED,
  ],
  dice: [
    { target: 'flip', title: 'Free rolls', text: 'Rolls without a call aren’t scored.' },
    { target: 'calls', title: 'Call the next roll', text: 'Under 7 or over 7. A total of 7 isn’t scored, so guessing averages 50%.' },
    ...SHARED,
  ],
};

/** Spotlight popovers over the play screen. Resolves when finished or skipped. */
export function runTutorial(root: HTMLElement, mode: Mode): Promise<void> {
  const steps = STEPS[mode];
  return new Promise((resolve) => {
    let i = 0;
    const spot = h('div', { class: 'tour-spot', 'aria-hidden': 'true' });
    const count = h('span', { class: 'tour-count' });
    const title = h('h2', { id: 'tour-title' });
    const text = h('p');
    const next = h('button', { class: 'btn btn-primary', type: 'button', onclick: () => go(i + 1) });
    const skip = h('button', { class: 'btn btn-quiet', type: 'button', onclick: () => finish() }, 'Skip');
    const pop = h('div', { class: 'tour-pop', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'tour-title' }, count, title, text, h('div', { class: 'tour-actions' }, skip, next));
    const layer = h('div', { class: 'tour' }, spot, pop);
    document.body.append(layer);

    const visible = (el: HTMLElement) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
    const targetEl = (s: Step) => {
      const all = [...root.querySelectorAll<HTMLElement>(`[data-tour="${s.target}"]`)];
      return all.find(visible) ?? null;
    };

    function place() {
      const el = targetEl(steps[i]);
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
      if (n >= steps.length) return finish();
      i = n;
      const s = steps[i];
      const el = targetEl(s);
      if (!el) return go(n + 1);
      el.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
      count.textContent = `${i + 1} of ${steps.length}`;
      title.textContent = s.title;
      text.textContent = s.text;
      next.textContent = i === steps.length - 1 ? 'Play' : 'Next';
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
