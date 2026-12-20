import { flipCoin, type Side } from './rng';
import { longestRun } from './stats';

export interface Flip {
  result: Side;
  /** The player's call for this flip, or null for a free flip. */
  call: Side | null;
  at: number;
  /** How many times the call was set or changed before this flip. */
  callChanges: number;
}

export interface Game {
  id: string;
  number: number;
  startedAt: number;
  endedAt: number | null;
  flips: Flip[];
  pendingCall: Side | null;
  pendingChanges: number;
}

export function newGame(number: number, now = Date.now()): Game {
  return {
    id: `${now.toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`,
    number,
    startedAt: now,
    endedAt: null,
    flips: [],
    pendingCall: null,
    pendingChanges: 0,
  };
}

/** Set the call for the next flip. Choosing the current call again clears it. */
export function toggleCall(game: Game, side: Side): Game {
  const next = game.pendingCall === side ? null : side;
  return setCall(game, next);
}

/** Set the call for the next flip, or null for a free flip. */
export function setCall(game: Game, call: Side | null): Game {
  if (game.pendingCall === call) return game;
  return { ...game, pendingCall: call, pendingChanges: game.pendingChanges + 1 };
}

export function flip(game: Game, flipper: () => Side = () => flipCoin(), now = Date.now()): { game: Game; flip: Flip } {
  const f: Flip = {
    result: flipper(),
    call: game.pendingCall,
    at: now,
    callChanges: game.pendingCall ? game.pendingChanges : 0,
  };
  return {
    flip: f,
    game: { ...game, flips: [...game.flips, f], pendingCall: null, pendingChanges: 0 },
  };
}

export interface Score {
  calls: number;
  hits: number;
  free: number;
  total: number;
  longestHitStreak: number;
  currentHitStreak: number;
  longestSideRun: number;
}

export function score(game: Game): Score {
  let calls = 0;
  let hits = 0;
  let cur = 0;
  let best = 0;
  for (const f of game.flips) {
    if (!f.call) continue;
    calls++;
    if (f.call === f.result) {
      hits++;
      cur++;
      best = Math.max(best, cur);
    } else {
      cur = 0;
    }
  }
  return {
    calls,
    hits,
    free: game.flips.length - calls,
    total: game.flips.length,
    longestHitStreak: best,
    currentHitStreak: cur,
    longestSideRun: longestRun(game.flips.map((f) => f.result)),
  };
}
