import { h, icons } from './dom';
import type { ConfirmOptions } from './app';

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

export function rulesDialog(onReplayTutorial: () => void): void {
  const d = sheet(
    'rules-title',
    h('button', { class: 'icon-btn sheet-close', type: 'button', 'aria-label': 'Close', html: icons.close, onclick: () => d.close() }),
    h('h2', { id: 'rules-title' }, 'How scoring works'),
    h(
      'ol',
      { class: 'rules' },
      h('li', null, h('strong', null, 'Hit rate'), ' = calls right ÷ calls made. Practice flips don’t count.'),
      h('li', null, 'The ', h('strong', null, 'likely range'), ' is where your true skill probably sits (95% confidence, exact Clopper-Pearson interval). Few calls give a wide range.'),
      h('li', null, 'A pure guesser’s true rate is ', h('strong', null, '50%'), '. Whole range above 50%: you’re beating chance. Range includes 50%: it could be luck, however good the number looks.'),
      h('li', null, '13 of 20 (65%) could be luck. 65 of 100 (also 65%) is not.'),
      h('li', null, 'Guessers clear the bar less than 1 game in 40. Play enough games, though, and one will look great.'),
    ),
    h('h3', null, 'The coin'),
    h('p', null, 'Flips use your browser’s cryptographic random number generator. The coin has no memory, so a streak tells you nothing about the next flip.'),
    h('div', { class: 'sheet-actions' }, h('button', { class: 'btn btn-quiet', type: 'button', onclick: () => (d.close(), onReplayTutorial()) }, 'Replay tutorial'), h('button', { class: 'btn btn-primary', type: 'button', onclick: () => d.close() }, 'Got it')),
  );
  d.addEventListener('close', () => d.remove());
  d.showModal();
}
