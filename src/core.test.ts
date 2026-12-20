import { describe, expect, it } from 'vitest';
import { flipCoin } from './rng';
import { betaCdf, callsToProve, exactInterval, longestRun, verdict } from './stats';
import { flip, newGame, score, setCall, toggleCall } from './game';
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
    let g = newGame(1, 0);
    g = flip(g, () => 'H', 1).game; // free flip
    g = toggleCall(g, 'H');
    g = toggleCall(g, 'T'); // changed mind
    let r = flip(g, () => 'T', 2);
    expect(r.flip).toEqual({ result: 'T', call: 'T', at: 2, callChanges: 2 });
    g = r.game;
    expect(g.pendingCall).toBeNull();
    g = toggleCall(g, 'H');
    g = flip(g, () => 'T', 3).game;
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
    s.update(flip(toggleCall(g1, 'H'), () => 'H').game);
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
    a.update(flip(a.ensureCurrent(), () => 'T').game);
    const b = new Store(memory());
    b.ensureCurrent();
    expect(b.importJSON(a.exportJSON())).toBe(1);
    expect(b.importJSON(a.exportJSON())).toBe(0);
    expect(() => b.importJSON('{"hello":1}')).toThrow();
  });
});
