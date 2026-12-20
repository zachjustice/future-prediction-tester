import type { Mode } from './rng';
import type { Store } from './store';

export interface Screen {
  el: HTMLElement;
  enter(param?: string): void;
  leave?(): void;
}

export interface ConfirmOptions {
  title: string;
  body: string;
  ok: string;
  cancel?: string;
  danger?: boolean;
}

export interface App {
  store: Store;
  go(hash: string): void;
  openRules(): void;
  confirm(opts: ConfirmOptions): Promise<boolean>;
  maybeStartTutorial(mode: Mode): void;
  startTutorial(mode: Mode): void;
}
