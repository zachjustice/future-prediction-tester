export interface Interval {
  rate: number;
  low: number;
  high: number;
}

// ── Exact binomial (Clopper-Pearson) interval ─────────────────
// Guarantees at least 95% coverage for every n, so a pure guesser is
// wrongly told "better than chance" at most 2.5% of the time, even after
// only a handful of calls. (Wilson and the normal approximation are
// anti-conservative at small n: Wilson would call 4 of 4 "proven".)

const LANCZOS = [
  676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
  12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
];

function lgamma(x: number): number {
  if (x < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - lgamma(1 - x);
  x -= 1;
  let a = 0.99999999999980993;
  const t = x + 7.5;
  for (let i = 0; i < 8; i++) a += LANCZOS[i] / (x + i + 1);
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}

/** Continued fraction for the incomplete beta (Numerical Recipes, betacf). */
function betacf(a: number, b: number, x: number): number {
  const EPS = 1e-14;
  const FPMIN = 1e-300;
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < FPMIN) d = FPMIN;
  d = 1 / d;
  let hh = d;
  for (let m = 1; m <= 10000; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    hh *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    hh *= del;
    if (Math.abs(del - 1) < EPS) break;
  }
  return hh;
}

/** Regularized incomplete beta I_x(a, b): the Beta(a, b) CDF at x. */
export function betaCdf(x: number, a: number, b: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const front = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  return x < (a + 1) / (a + b + 2) ? (front * betacf(a, b, x)) / a : 1 - (front * betacf(b, a, 1 - x)) / b;
}

/** Inverse Beta CDF by bisection (the CDF is monotone in x). */
function betaQuantile(q: number, a: number, b: number): number {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (betaCdf(mid, a, b) < q) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/**
 * Two-sided 95% Clopper-Pearson interval for k successes in n trials.
 * `k` may be fractional (used when projecting a rate forward).
 */
export function exactInterval(k: number, n: number, alpha = 0.05): Interval | null {
  if (n <= 0) return null;
  return {
    rate: k / n,
    low: k <= 0 ? 0 : betaQuantile(alpha / 2, k, n - k + 1),
    high: k >= n ? 1 : betaQuantile(1 - alpha / 2, k + 1, n - k),
  };
}

export type VerdictKind = 'empty' | 'luck' | 'better' | 'worse';

export interface Verdict {
  kind: VerdictKind;
  headline: string;
  detail: string;
  interval: Interval | null;
}

const pct = (x: number) => `${Math.round(x * 100)}%`;

/** Plain-language verdict: does the 95% range clear 50%? */
export function verdict(hits: number, calls: number): Verdict {
  const iv = exactInterval(hits, calls);
  if (!iv) {
    return {
      kind: 'empty',
      headline: 'No calls yet',
      detail: 'Pick heads or tails, then flip. Only called flips are scored.',
      interval: null,
    };
  }
  if (iv.low > 0.5) {
    return {
      kind: 'better',
      headline: 'Better than chance',
      detail: `Even the low end of your range, ${pct(iv.low)}, beats a guesser’s 50%.`,
      interval: iv,
    };
  }
  if (iv.high < 0.5) {
    return {
      kind: 'worse',
      headline: 'Worse than chance',
      detail: `Your whole range sits below 50%. Guessers land here sometimes too.`,
      interval: iv,
    };
  }
  return {
    kind: 'luck',
    headline: 'Can’t rule out luck',
    detail: `Your true rate could be anywhere from ${pct(iv.low)} to ${pct(iv.high)}. That includes 50%, the rate of pure guessing.`,
    interval: iv,
  };
}

/**
 * If the player kept their current hit rate, how many total calls until the
 * range clears 50%? Returns null when the rate is not above 50%, and
 * Infinity when it would take more than `cap` calls.
 */
export function callsToProve(hits: number, calls: number, cap = 20_000): number | null {
  if (calls <= 0) return null;
  const p = hits / calls;
  if (p <= 0.5) return null;
  const clears = (m: number) => (exactInterval(p * m, m) as Interval).low > 0.5;
  if (clears(calls)) return calls;
  if (!clears(cap)) return Infinity;
  // Lower bound rises monotonically with m at a fixed p > 0.5.
  let lo = calls;
  let hi = cap;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (clears(mid)) hi = mid;
    else lo = mid;
  }
  return hi;
}

/** Longest run of identical values. */
export function longestRun<T>(xs: readonly T[]): number {
  let best = 0;
  let cur = 0;
  for (let i = 0; i < xs.length; i++) {
    cur = i > 0 && xs[i] === xs[i - 1] ? cur + 1 : 1;
    if (cur > best) best = cur;
  }
  return best;
}
