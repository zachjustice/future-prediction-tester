import '@fontsource/barlow/400.css';
import '@fontsource/barlow/500.css';
import '@fontsource/barlow/600.css';
import '@fontsource/barlow/700.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import './styles.css';
import './casino.css';
import type { App, Screen } from './app';
import { confirmDialog, rulesDialog } from './dialogs';
import { createHistoryScreen } from './history';
import { createIntroScreen } from './intro';
import { createPlayScreen } from './play';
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
    rulesDialog(() => {
      if (!location.hash.startsWith('#/play')) app.go('#/play');
      setTimeout(() => app.startTutorial(), 60);
    });
  },
  confirm: confirmDialog,
  maybeStartTutorial() {
    if (!app.store.data.tutorialDone) setTimeout(() => app.startTutorial(), 250);
  },
  async startTutorial() {
    if (touring) return;
    touring = true;
    await runTutorial(root);
    touring = false;
    app.store.setTutorialDone(true);
  },
};

const screens: Record<string, Screen> = {
  intro: createIntroScreen(app),
  play: createPlayScreen(app),
  history: createHistoryScreen(app),
};
let active: Screen | null = null;

function route() {
  const [, name = '', param] = location.hash.match(/^#\/?([^/]*)\/?(.*)$/) ?? [];
  const screen = screens[name] ?? screens.intro;
  if (active !== screen) {
    active?.leave?.();
    root.replaceChildren(screen.el);
    active = screen;
  }
  document.body.dataset.screen = screens[name] ? name : 'intro';
  screen.enter(param || undefined);
}

window.addEventListener('hashchange', route);
route();
