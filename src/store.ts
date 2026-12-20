import { newGame, type Game } from './game';
import type { Mode } from './rng';

export interface SaveData {
  version: 2;
  games: Game[];
  /** The game in progress for each mode. */
  current: Record<Mode, string | null>;
  /** The mode picked on the title page. */
  mode: Mode;
  tutorialDone: Record<Mode, boolean>;
}

export interface KV {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const KEY = 'hot-hand.v2';
const OLD_KEY = 'hot-hand.v1';

const MODES: readonly Mode[] = ['coin', 'dice'];

const empty = (): SaveData => ({
  version: 2,
  games: [],
  current: { coin: null, dice: null },
  mode: 'coin',
  tutorialDone: { coin: false, dice: false },
});

const isMode = (x: unknown): x is Mode => x === 'coin' || x === 'dice';
const CALLS: Record<Mode, readonly string[]> = { coin: ['H', 'T'], dice: ['U', 'O'] };
const RESULTS: Record<Mode, readonly string[]> = { coin: ['H', 'T'], dice: ['U', 'O', 'S'] };
const isDie = (n: unknown) => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 6;

function isGame(g: any): g is Game {
  if (!g || typeof g.id !== 'string' || typeof g.number !== 'number' || typeof g.startedAt !== 'number' || !Array.isArray(g.flips)) return false;
  const mode: Mode = isMode(g.mode) ? g.mode : 'coin';
  return g.flips.every(
    (f: any) =>
      f &&
      RESULTS[mode].includes(f.result) &&
      (f.call === null || CALLS[mode].includes(f.call)) &&
      typeof f.at === 'number' &&
      (mode === 'coin' || (Array.isArray(f.dice) && f.dice.length === 2 && f.dice.every(isDie))),
  );
}

/** Reads a v2 save, or a v1 save from the coin-only version. */
export function parseSave(raw: string | null): SaveData {
  if (!raw) return empty();
  try {
    const d = JSON.parse(raw);
    if (!d || (d.version !== 1 && d.version !== 2) || !Array.isArray(d.games)) return empty();
    const games: Game[] = d.games.filter(isGame).map((g: Game) => {
      const mode: Mode = isMode(g.mode) ? g.mode : 'coin';
      return {
        ...g,
        mode,
        endedAt: g.endedAt ?? null,
        pendingCall: CALLS[mode].includes(g.pendingCall as string) ? g.pendingCall : null,
        pendingChanges: g.pendingChanges ?? 0,
        flips: g.flips.map((f) => ({ ...f, callChanges: f.callChanges ?? 0 })),
      };
    });
    const valid = (id: unknown, mode: Mode) => (games.some((g) => g.id === id && g.mode === mode) ? (id as string) : null);
    const out = empty();
    out.games = games;
    if (d.version === 1) {
      out.current.coin = valid(d.currentId, 'coin');
      out.tutorialDone.coin = !!d.tutorialDone;
    } else {
      for (const m of MODES) {
        out.current[m] = valid(d.current?.[m], m);
        out.tutorialDone[m] = !!d.tutorialDone?.[m];
      }
      out.mode = isMode(d.mode) ? d.mode : 'coin';
    }
    return out;
  } catch {
    return empty();
  }
}

export class Store {
  data: SaveData;
  constructor(private kv: KV | null) {
    let raw: string | null = null;
    try {
      raw = kv?.getItem(KEY) ?? kv?.getItem(OLD_KEY) ?? null;
    } catch {
      raw = null;
    }
    this.data = parseSave(raw);
  }

  save(): void {
    try {
      this.kv?.setItem(KEY, JSON.stringify(this.data));
    } catch {
      /* Storage full or blocked (private mode): keep playing in memory. */
    }
  }

  get mode(): Mode {
    return this.data.mode;
  }

  setMode(mode: Mode): void {
    if (this.data.mode === mode) return;
    this.data.mode = mode;
    this.save();
  }

  currentFor(mode: Mode): Game | null {
    return this.data.games.find((g) => g.id === this.data.current[mode]) ?? null;
  }

  /** The game in progress for the selected mode. */
  get current(): Game | null {
    return this.currentFor(this.mode);
  }

  isCurrent(g: Game): boolean {
    return this.data.current[g.mode] === g.id;
  }

  /** The current game for the selected mode, creating one if there is none. */
  ensureCurrent(): Game {
    return this.current ?? this.startNew();
  }

  startNew(now = Date.now()): Game {
    const mode = this.mode;
    const prev = this.current;
    // An untouched game isn't worth keeping; replace it instead of stacking blanks.
    if (prev && prev.flips.length === 0) this.data.games = this.data.games.filter((g) => g.id !== prev.id);
    else if (prev && prev.endedAt === null) this.update({ ...prev, endedAt: now, pendingCall: null, pendingChanges: 0 });
    const g = newGame(this.nextNumber(mode), mode, now);
    this.data.games.push(g);
    this.data.current[mode] = g.id;
    this.save();
    return g;
  }

  private nextNumber(mode: Mode): number {
    return this.data.games.filter((g) => g.mode === mode).reduce((m, g) => Math.max(m, g.number), 0) + 1;
  }

  update(game: Game): void {
    const i = this.data.games.findIndex((g) => g.id === game.id);
    if (i >= 0) this.data.games[i] = game;
    this.save();
  }

  remove(id: string): void {
    const g = this.data.games.find((x) => x.id === id);
    this.data.games = this.data.games.filter((x) => x.id !== id);
    if (g && this.data.current[g.mode] === id) this.data.current[g.mode] = null;
    this.save();
  }

  tutorialDone(mode: Mode): boolean {
    return this.data.tutorialDone[mode];
  }

  setTutorialDone(mode: Mode, done: boolean): void {
    this.data.tutorialDone[mode] = done;
    this.save();
  }

  exportJSON(): string {
    return JSON.stringify(this.data, null, 2);
  }

  /** Merge games from an export; games already present (same id) are skipped. Returns count added. */
  importJSON(raw: string): number {
    const incoming = parseSave(raw);
    if (!raw.includes('"version"') || incoming.games.length === 0) {
      throw new Error('That file has no Hot Hand games in it.');
    }
    const have = new Set(this.data.games.map((g) => g.id));
    let added = 0;
    for (const g of incoming.games.sort((a, b) => a.startedAt - b.startedAt)) {
      if (have.has(g.id)) continue;
      this.data.games.push({ ...g, number: this.nextNumber(g.mode), endedAt: g.endedAt ?? g.flips.at(-1)?.at ?? g.startedAt, pendingCall: null, pendingChanges: 0 });
      added++;
    }
    this.save();
    return added;
  }
}
