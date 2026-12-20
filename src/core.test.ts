import { describe, expect, it } from 'vitest';
import { diceOutcome, flipCoin, rollDie } from './rng';
import { betaCdf, callsToProve, exactInterval, longestRun, verdict } from './stats';
import { flip, markOf, newGame, score, setCall, toggleCall } from './game';
import { parseSave, Store, type KV } from './store';

describe('flipCoin', () => {
  it('maps the low bit of the random word to a side', () => {
    expect(flipCoin((b) => ((b[0] = 2), b))).toBe('H');
    expect(flipCoin((b) => ((b[0] = 0xffffffff), b))).toBe('T');
  });

  it('is close to 50/50 with the real CSPRNG', () => {
    const n = 20_000;
    let heads = 0;
    for (let i = 0; i < n; i++) if (flipCoin() === 'H') heads++;
    // 5 standard deviations: a false failure is about 1 in 3.5 million.
    expect(Math.abs(heads - n / 2)).toBeLessThan(5 * Math.sqrt(n / 4));
  });
});

describe('exactInterval (Clopper-Pearson)', () => {
  it('matches reference values', () => {
    const a = exactInterval(13, 20)!;
    expect(a.low).toBeCloseTo(0.4078, 3);
    expect(a.high).toBeCloseTo(0.8461, 3);
    const b = exactInterval(65, 100)!;
    expect(b.low).toBeCloseTo(0.5481, 3);
    expect(b.high).toBeCloseTo(0.7427, 3);
    expect(exactInterval(0, 10)!.low).toBe(0);
    expect(exactInterval(10, 10)!.high).toBe(1);
    expect(exactInterval(4, 4)!.low).toBeCloseTo(0.025 ** 0.25, 6);
    expect(exactInterval(0, 0)).toBeNull();
    expect(betaCdf(0.3, 2, 5)).toBeCloseTo(0.579825, 5);
  });

  it('never tells a pure guesser "better" more than 2.5% of the time', () => {
    for (const n of [1, 4, 5, 6, 10, 20, 37, 50, 100, 200, 500]) {
      let p = 0;
      let logC = 0; // log C(n, k)
      for (let k = 0; k <= n; k++) {
        if (k > 0) logC += Math.log(n - k + 1) - Math.log(k);
        if (exactInterval(k, n)!.low > 0.5) p += Math.exp(logC - n * Math.LN2);
      }
      expect(p).toBeLessThanOrEqual(0.025 + 1e-9);
    }
  });

  it('needs 6 of 6 before a perfect run counts', () => {
    expect(verdict(5, 5).kind).toBe('luck');
    expect(verdict(6, 6).kind).toBe('better');
  });
});

describe('verdict', () => {
  it('gives the four plain-language outcomes', () => {
    expect(verdict(0, 0).kind).toBe('empty');
    expect(verdict(13, 20).kind).toBe('luck');
    expect(verdict(65, 100).kind).toBe('better');
    expect(verdict(30, 100).kind).toBe('worse');
  });
});

describe('callsToProve', () => {
  it('projects the calls needed at the current rate', () => {
    expect(callsToProve(5, 10)).toBeNull();
    expect(callsToProve(65, 100)).toBe(100);
    const need = callsToProve(13, 20)!;
    expect(need).toBeGreaterThan(20);
    expect(exactInterval(0.65 * need, need)!.low).toBeGreaterThan(0.5);
    expect(exactInterval(0.65 * (need - 1), need - 1)!.low).toBeLessThanOrEqual(0.5);
    expect(callsToProve(5001, 10000)).toBe(Infinity);
  });
});

describe('longestRun', () => {
  it('finds the longest streak', () => {
    expect(longestRun([])).toBe(0);
    expect(longestRun(['H', 'T', 'T', 'T', 'H', 'H'])).toBe(3);
  });
});

describe('game', () => {
  it('scores only called flips and records call changes', () => {
    let g = newGame(1, 'coin', 0);
    g = flip(g, () => ({ result: 'H' }), 1).game; // free flip
    g = toggleCall(g, 'H');
    g = toggleCall(g, 'T'); // changed mind
    let r = flip(g, () => ({ result: 'T' }), 2);
    expect(r.flip).toEqual({ result: 'T', call: 'T', at: 2, callChanges: 2 });
    g = r.game;
    expect(g.pendingCall).toBeNull();
    g = toggleCall(g, 'H');
    g = flip(g, () => ({ result: 'T' }), 3).game;
    const s = score(g);
    expect(s).toMatchObject({ calls: 2, hits: 1, free: 1, total: 3, longestHitStreak: 1, currentHitStreak: 0 });
  });

  it('clears the call when the same side is chosen again', () => {
    const g = toggleCall(toggleCall(newGame(1), 'H'), 'H');
    expect(g.pendingCall).toBeNull();
  });

  it('sets the call from the slider and only counts real changes', () => {
    let g = setCall(newGame(1), 'T');
    g = setCall(g, 'T');
    expect(g).toMatchObject({ pendingCall: 'T', pendingChanges: 1 });
    g = setCall(g, null);
    expect(g).toMatchObject({ pendingCall: null, pendingChanges: 2 });
  });
});

describe('store', () => {
  const memory = (): KV & { map: Map<string, string> } => {
    const map = new Map<string, string>();
    return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v) };
  };

  it('keeps earlier games when starting a new one', () => {
    const kv = memory();
    const s = new Store(kv);
    const g1 = s.ensureCurrent();
    s.update(flip(toggleCall(g1, 'H'), () => ({ result: 'H' })).game);
    const g2 = s.startNew();
    expect(g2.number).toBe(2);
    const reloaded = new Store(kv);
    expect(reloaded.data.games).toHaveLength(2);
    expect(reloaded.data.games[0].endedAt).not.toBeNull();
    expect(reloaded.data.games[0].flips).toHaveLength(1);
    expect(reloaded.current?.id).toBe(g2.id);
  });

  it('survives corrupt data and imports exports', () => {
    expect(parseSave('{nope').games).toEqual([]);
    const a = new Store(memory());
    a.update(flip(a.ensureCurrent(), () => ({ result: 'T' })).game);
    const b = new Store(memory());
    b.ensureCurrent();
    expect(b.importJSON(a.exportJSON())).toBe(1);
    expect(b.importJSON(a.exportJSON())).toBe(0);
    expect(() => b.importJSON('{"hello":1}')).toThrow();
  });
});

describe('dice', () => {
  it('rolls fair dice with rejection sampling', () => {
    const seq = [0xffffffff, 0]; // the first value is in the biased tail and is redrawn
    expect(rollDie((b) => ((b[0] = seq.shift()!), b))).toBe(1);
    const counts = [0, 0, 0, 0, 0, 0];
    const n = 60_000;
    for (let i = 0; i < n; i++) counts[rollDie() - 1]++;
    const sd = Math.sqrt(n * (1 / 6) * (5 / 6));
    for (const c of counts) expect(Math.abs(c - n / 6)).toBeLessThan(5 * sd);
  });

  it('splits 36 combinations into 15 under, 6 sevens, 15 over', () => {
    const tally: Record<string, number> = { U: 0, S: 0, O: 0 };
    for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) tally[diceOutcome([a, b])]++;
    expect(tally).toEqual({ U: 15, S: 6, O: 15 });
  });

  it('treats a called 7 as a push that is neither scored nor breaks a streak', () => {
    let g = newGame(1, 'dice', 0);
    const roll = (dice: [number, number]) => () => ({ result: diceOutcome(dice), dice });
    g = flip(setCall(g, 'O'), roll([5, 4]), 1).game; // 9, right
    g = flip(setCall(g, 'O'), roll([3, 4]), 2).game; // 7, push
    g = flip(setCall(g, 'O'), roll([6, 6]), 3).game; // 12, right
    g = flip(g, roll([1, 1]), 4).game; // free roll
    g = flip(setCall(g, 'U'), roll([6, 2]), 5).game; // 8, wrong
    expect(g.flips[1]).toMatchObject({ result: 'S', dice: [3, 4], call: 'O' });
    expect(markOf(g.flips[1])).toBe('push');
    expect(score(g)).toMatchObject({ calls: 3, hits: 2, pushes: 1, free: 1, total: 5, longestHitStreak: 2, currentHitStreak: 0 });
  });

  it('keeps a game in progress for each mode, numbered separately', () => {
    const map = new Map<string, string>();
    const kv: KV = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v) };
    const s = new Store(kv);
    const coin = s.ensureCurrent();
    s.update(flip(coin, () => ({ result: 'H' })).game);
    s.setMode('dice');
    const dice = s.ensureCurrent();
    expect(dice).toMatchObject({ mode: 'dice', number: 1 });
    s.update(flip(setCall(dice, 'U'), () => ({ result: 'U', dice: [1, 2] })).game);
    const r = new Store(kv);
    expect(r.mode).toBe('dice');
    expect(r.current?.id).toBe(dice.id);
    expect(r.currentFor('coin')?.id).toBe(coin.id);
  });

  it('reads saves from the coin-only version', () => {
    const v1 = JSON.stringify({
      version: 1,
      currentId: 'a',
      tutorialDone: true,
      games: [{ id: 'a', number: 3, startedAt: 1, endedAt: null, flips: [{ result: 'H', call: 'T', at: 2 }], pendingCall: null }],
    });
    const d = parseSave(v1);
    expect(d.games[0].mode).toBe('coin');
    expect(d.current).toEqual({ coin: 'a', dice: null });
    expect(d.tutorialDone).toEqual({ coin: true, dice: false });
  });

  it('rejects dice games with impossible rolls', () => {
    const bad = JSON.stringify({ version: 2, games: [{ id: 'x', mode: 'dice', number: 1, startedAt: 1, flips: [{ result: 'U', call: null, at: 2, dice: [0, 9] }] }] });
    expect(parseSave(bad).games).toEqual([]);
  });
});
