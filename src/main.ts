import '@fontsource/barlow/400.css';
import '@fontsource/barlow/500.css';
import '@fontsource/barlow/600.css';
import '@fontsource/barlow/700.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import './styles.css';
import './casino.css';
import './dice.css';
import type { App, Screen } from './app';
import { confirmDialog, rulesDialog } from './dialogs';
import { createHistoryScreen } from './history';
import { createIntroScreen } from './intro';
import { createPlayScreen } from './play';
import type { Mode } from './rng';
import { Store } from './store';
import { runTutorial } from './tutorial';

function localStore() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const root = document.getElementById('app')!;
let touring = false;

const app: App = {
  store: new Store(localStore()),
  go(hash) {
    if (location.hash === hash) route();
    else location.hash = hash;
  },
  openRules() {
    const mode = app.store.mode;
    rulesDialog(mode, () => {
      if (!location.hash.startsWith('#/play')) app.go(`#/play/${mode}`);
      setTimeout(() => app.startTutorial(mode), 60);
    });
  },
  confirm: confirmDialog,
  maybeStartTutorial(mode) {
    if (!app.store.tutorialDone(mode)) setTimeout(() => app.startTutorial(mode), 250);
  },
  async startTutorial(mode) {
    if (touring) return;
    touring = true;
    await runTutorial(root, mode);
    touring = false;
    app.store.setTutorialDone(mode, true);
  },
};

const plays: Record<Mode, Screen> = {
  coin: createPlayScreen(app, 'coin'),
  dice: createPlayScreen(app, 'dice'),
};
const screens: Record<string, Screen> = {
  intro: createIntroScreen(app),
  history: createHistoryScreen(app),
};
let active: Screen | null = null;

function route() {
  const [, name = '', param] = location.hash.match(/^#\/?([^/]*)\/?(.*)$/) ?? [];
  let screen = screens[name] ?? screens.intro;
  if (name === 'play') {
    if (param === 'coin' || param === 'dice') app.store.setMode(param);
    screen = plays[app.store.mode];
  }
  if (active !== screen) {
    active?.leave?.();
    root.replaceChildren(screen.el);
    active = screen;
  }
  document.body.dataset.screen = name === 'play' || screens[name] ? name : 'intro';
  screen.enter(param || undefined);
}

window.addEventListener('hashchange', route);
route();
