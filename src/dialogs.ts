import { h, icons } from './dom';
import type { ConfirmOptions } from './app';
import type { Mode } from './rng';

function sheet(labelId: string, ...content: (Node | null)[]): HTMLDialogElement {
  const d = h('dialog', { class: 'sheet', 'aria-labelledby': labelId }, ...content);
  // Click on the backdrop closes.
  d.addEventListener('click', (e) => {
    if (e.target === d) d.close('cancel');
  });
  document.body.append(d);
  return d;
}

export function confirmDialog(o: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => {
    const ok = h('button', { class: `btn ${o.danger ? 'btn-danger-solid' : 'btn-primary'}`, type: 'button', onclick: () => d.close('ok') }, o.ok);
    const d = sheet(
      'confirm-title',
      h('h2', { id: 'confirm-title' }, o.title),
      h('p', null, o.body),
      h('div', { class: 'sheet-actions' }, h('button', { class: 'btn btn-quiet', type: 'button', onclick: () => d.close('cancel') }, o.cancel ?? 'Cancel'), ok),
    );
    d.addEventListener('close', () => {
      resolve(d.returnValue === 'ok');
      d.remove();
    });
    d.showModal();
    ok.focus();
  });
}

export function rulesDialog(mode: Mode, onReplayTutorial: () => void): void {
  const dice = mode === 'dice';
  const items = dice
    ? [
        h('li', null, 'Call ', h('strong', null, 'under 7'), ' or ', h('strong', null, 'over 7'), ', then roll two dice.'),
        h('li', null, 'A ', h('strong', null, '7'), ' doesn’t count either way. It’s logged, not scored.'),
        h('li', null, 'Under and over each come up in 15 of the 36 ways two dice can land. With 7s set aside, they’re even.'),
        h('li', null, h('strong', null, 'Hit rate'), ' = calls right ÷ calls scored. Free rolls and 7s don’t count.'),
      ]
    : [
        h('li', null, h('strong', null, 'Hit rate'), ' = calls right ÷ calls made. Free flips don’t count.'),
      ];
  const d = sheet(
    'rules-title',
    h('button', { class: 'icon-btn sheet-close', type: 'button', 'aria-label': 'Close', html: icons.close, onclick: () => d.close() }),
    h('h2', { id: 'rules-title' }, 'How scoring works'),
    h(
      'ol',
      { class: 'rules' },
      ...items,
      h('li', null, 'The ', h('strong', null, 'likely range'), ' is where your real hit rate falls, with 95% confidence. Fewer calls mean a wider range. It uses the exact Clopper-Pearson interval.'),
      h('li', null, 'Guessing gets ', h('strong', null, '50%'), '. If your whole range is above 50%, you’re beating chance. If it includes 50%, it could be luck.'),
      h('li', null, '13 of 20 and 65 of 100 are both 65%. Only 65 of 100 rules out luck.'),
      h('li', null, 'Guessers clear the bar less than 1 game in 40. Over many games, expect a fluke.'),
    ),
    dice ? h('h3', null, 'Why not 7 or more?') : null,
    dice ? h('p', null, '7 or more comes up in 21 of 36 rolls, about 58%. Someone who always called it would look skilled without any skill.') : null,
    h('h3', null, dice ? 'The dice' : 'The coin'),
    h('p', null, dice ? 'Each die comes from your browser’s secure random number generator. Streaks don’t predict the next roll.' : 'Flips come from your browser’s secure random number generator. Streaks don’t predict the next flip.'),
    h('div', { class: 'sheet-actions' }, h('button', { class: 'btn btn-quiet', type: 'button', onclick: () => (d.close(), onReplayTutorial()) }, 'Replay tutorial'), h('button', { class: 'btn btn-primary', type: 'button', onclick: () => d.close() }, 'Got it')),
  );
  d.addEventListener('close', () => d.remove());
  d.showModal();
}
