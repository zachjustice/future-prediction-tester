import { newGame, type Game } from './game';

export interface SaveData {
  version: 1;
  games: Game[];
  currentId: string | null;
  tutorialDone: boolean;
}

export interface KV {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const KEY = 'hot-hand.v1';

const empty = (): SaveData => ({ version: 1, games: [], currentId: null, tutorialDone: false });

function isSide(x: unknown): boolean {
  return x === 'H' || x === 'T';
}

function isGame(g: any): g is Game {
  return (
    g &&
    typeof g.id === 'string' &&
    typeof g.number === 'number' &&
    typeof g.startedAt === 'number' &&
    Array.isArray(g.flips) &&
    g.flips.every((f: any) => f && isSide(f.result) && (f.call === null || isSide(f.call)) && typeof f.at === 'number')
  );
}

export function parseSave(raw: string | null): SaveData {
  if (!raw) return empty();
  try {
    const d = JSON.parse(raw);
    if (!d || d.version !== 1 || !Array.isArray(d.games)) return empty();
    const games = d.games.filter(isGame).map((g: Game) => ({
      ...g,
      endedAt: g.endedAt ?? null,
      pendingCall: isSide(g.pendingCall) ? g.pendingCall : null,
      pendingChanges: g.pendingChanges ?? 0,
      flips: g.flips.map((f) => ({ ...f, callChanges: f.callChanges ?? 0 })),
    }));
    const currentId = games.some((g: Game) => g.id === d.currentId) ? d.currentId : null;
    return { version: 1, games, currentId, tutorialDone: !!d.tutorialDone };
  } catch {
    return empty();
  }
}

export class Store {
  data: SaveData;
  constructor(private kv: KV | null) {
    let raw: string | null = null;
    try {
      raw = kv?.getItem(KEY) ?? null;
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

  get current(): Game | null {
    return this.data.games.find((g) => g.id === this.data.currentId) ?? null;
  }

  /** The current game, creating game 1 if there is none. */
  ensureCurrent(): Game {
    return this.current ?? this.startNew();
  }

  startNew(now = Date.now()): Game {
    const prev = this.current;
    // An untouched game isn't worth keeping; replace it instead of stacking blanks.
    if (prev && prev.flips.length === 0) this.data.games = this.data.games.filter((g) => g.id !== prev.id);
    else if (prev && prev.endedAt === null) this.update({ ...prev, endedAt: now, pendingCall: null, pendingChanges: 0 });
    const number = this.data.games.reduce((m, g) => Math.max(m, g.number), 0) + 1;
    const g = newGame(number, now);
    this.data.games.push(g);
    this.data.currentId = g.id;
    this.save();
    return g;
  }

  update(game: Game): void {
    const i = this.data.games.findIndex((g) => g.id === game.id);
    if (i >= 0) this.data.games[i] = game;
    this.save();
  }

  remove(id: string): void {
    this.data.games = this.data.games.filter((g) => g.id !== id);
    if (this.data.currentId === id) this.data.currentId = null;
    this.save();
  }

  setTutorialDone(done: boolean): void {
    this.data.tutorialDone = done;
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
    let next = this.data.games.reduce((m, g) => Math.max(m, g.number), 0);
    let added = 0;
    for (const g of incoming.games.sort((a, b) => a.startedAt - b.startedAt)) {
      if (have.has(g.id)) continue;
      this.data.games.push({ ...g, number: ++next, endedAt: g.endedAt ?? g.flips.at(-1)?.at ?? g.startedAt, pendingCall: null, pendingChanges: 0 });
      added++;
    }
    this.save();
    return added;
  }
}
