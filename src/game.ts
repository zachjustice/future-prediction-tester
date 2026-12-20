import { diceOutcome, flipCoin, rollDice, type Dice, type Mode, type Outcome, type Side } from './rng';
import { longestRun } from './stats';

export interface Flip {
  /** Coin: H or T. Dice: U, O, or S for a 7. */
  result: Outcome;
  /** The two dice, in dice mode. */
  dice?: Dice;
  /** The player's call for this flip, or null for a free flip. */
  call: Side | null;
  at: number;
  /** How many times the call was set or changed before this flip. */
  callChanges: number;
}

export interface Game {
  id: string;
  mode: Mode;
  number: number;
  startedAt: number;
  endedAt: number | null;
  flips: Flip[];
  pendingCall: Side | null;
  pendingChanges: number;
}

export const gameName = (g: Pick<Game, 'mode' | 'number'>) => `${g.mode === 'dice' ? 'Dice' : 'Coin'} game ${g.number}`;

export type Mark = 'hit' | 'miss' | 'free' | 'push';

/** How a single flip or roll scored. A called 7 is a push: it doesn't count. */
export function markOf(f: Pick<Flip, 'call' | 'result'>): Mark {
  if (!f.call) return 'free';
  if (f.result === 'S') return 'push';
  return f.call === f.result ? 'hit' : 'miss';
}

export function newGame(number: number, mode: Mode = 'coin', now = Date.now()): Game {
  return {
    id: `${now.toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`,
    mode,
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

export type Thrower = () => { result: Outcome; dice?: Dice };

export const defaultThrower = (mode: Mode): Thrower =>
  mode === 'dice'
    ? () => {
        const dice = rollDice();
        return { result: diceOutcome(dice), dice };
      }
    : () => ({ result: flipCoin() });

export function flip(game: Game, thrower: Thrower = defaultThrower(game.mode), now = Date.now()): { game: Game; flip: Flip } {
  const t = thrower();
  const f: Flip = {
    result: t.result,
    ...(t.dice ? { dice: t.dice } : {}),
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
  /** Called rolls that came up 7. */
  pushes: number;
  total: number;
  longestHitStreak: number;
  currentHitStreak: number;
  longestSideRun: number;
}

export function score(game: Game): Score {
  let calls = 0;
  let hits = 0;
  let free = 0;
  let pushes = 0;
  let cur = 0;
  let best = 0;
  for (const f of game.flips) {
    const m = markOf(f);
    if (m === 'free') free++;
    else if (m === 'push') pushes++;
    else {
      calls++;
      if (m === 'hit') {
        hits++;
        cur++;
        best = Math.max(best, cur);
      } else cur = 0;
    }
  }
  return {
    calls,
    hits,
    free,
    pushes,
    total: game.flips.length,
    longestHitStreak: best,
    currentHitStreak: cur,
    longestSideRun: longestRun(game.flips.map((f) => f.result)),
  };
}
