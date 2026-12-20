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
        h('li', null, 'A ', h('strong', null, '7'), ' is logged but not scored.'),
        h('li', null, 'Under and over each come up in 15 of the 36 possible rolls. With 7s excluded, each is exactly 50%.'),
        h('li', null, h('strong', null, 'Hit rate'), ' = correct calls ÷ scored calls. Free rolls and 7s aren’t scored.'),
      ]
    : [
        h('li', null, h('strong', null, 'Hit rate'), ' = correct calls ÷ scored calls. Free flips aren’t scored.'),
      ];
  const d = sheet(
    'rules-title',
    h('button', { class: 'icon-btn sheet-close', type: 'button', 'aria-label': 'Close', html: icons.close, onclick: () => d.close() }),
    h('h2', { id: 'rules-title' }, 'How scoring works'),
    h(
      'ol',
      { class: 'rules' },
      ...items,
      h('li', null, 'The ', h('strong', null, '95% range'), ' shows where your true hit rate likely falls. Fewer calls give a wider range. It’s calculated with the exact Clopper-Pearson interval.'),
      h('li', null, 'Guessing averages ', h('strong', null, '50%'), '. If your whole range is above 50%, you’re beating chance. If it includes 50%, your results could be luck.'),
      h('li', null, '13 of 20 and 65 of 100 are both 65%, but only 65 of 100 rules out luck.'),
      h('li', null, 'Pure guessing reaches “Better than chance” in fewer than 1 in 40 games. Over many games, that will occasionally happen by luck.'),
    ),
    dice ? h('h3', null, 'Why not 7 or more?') : null,
    dice ? h('p', null, 'A total of 7 or more comes up in 21 of 36 rolls, about 58%. Always calling it would score above 50% with no skill.') : null,
    h('h3', null, dice ? 'The dice' : 'The coin'),
    h('p', null, dice ? 'Each die is rolled with your browser’s cryptographic random number generator. Past rolls have no effect on the next one.' : 'Each flip uses your browser’s cryptographic random number generator. Past flips have no effect on the next one.'),
    h('div', { class: 'sheet-actions' }, h('button', { class: 'btn btn-quiet', type: 'button', onclick: () => (d.close(), onReplayTutorial()) }, 'Replay tutorial'), h('button', { class: 'btn btn-primary', type: 'button', onclick: () => d.close() }, 'Done')),
  );
  d.addEventListener('close', () => d.remove());
  d.showModal();
}
