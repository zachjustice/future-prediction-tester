export type Mode = 'coin' | 'dice';

/** A call or a scored outcome. Coin: H/T. Dice: U (under 7) / O (over 7). */
export type Side = 'H' | 'T' | 'U' | 'O';

/** A dice total of exactly 7. Logged, never scored. */
export type Push = 'S';

export type Outcome = Side | Push;

export type Dice = [number, number];

type RandomFill = (buf: Uint32Array<ArrayBuffer>) => Uint32Array<ArrayBuffer>;

const browserCrypto: RandomFill = (buf) => crypto.getRandomValues(buf);

/**
 * One fair coin flip from the Web Crypto CSPRNG (crypto.getRandomValues).
 * 2^32 is even, so the low bit of a uniform 32-bit value is exactly 50/50:
 * no modulo bias, no rejection sampling needed.
 */
export function flipCoin(fill: RandomFill = browserCrypto): Side {
  const buf = new Uint32Array(1);
  fill(buf);
  return (buf[0] & 1) === 0 ? 'H' : 'T';
}

// 2^32 isn't a multiple of 6, so values at or above the largest multiple are
// redrawn. Without this, faces 1 to 4 would come up very slightly more often.
const LIMIT = 2 ** 32 - (2 ** 32 % 6);

/** One fair die, 1 to 6, from the CSPRNG with rejection sampling. */
export function rollDie(fill: RandomFill = browserCrypto): number {
  const buf = new Uint32Array(1);
  for (;;) {
    fill(buf);
    if (buf[0] < LIMIT) return (buf[0] % 6) + 1;
  }
}

export function rollDice(fill: RandomFill = browserCrypto): Dice {
  return [rollDie(fill), rollDie(fill)];
}

/** Under 7 (2 to 6), over 7 (8 to 12), or a push on 7. Under and over are 15 of 36 each. */
export function diceOutcome([a, b]: Dice): Outcome {
  const t = a + b;
  return t < 7 ? 'U' : t > 7 ? 'O' : 'S';
}

export const sidesFor = (mode: Mode): [Side, Side] => (mode === 'dice' ? ['U', 'O'] : ['H', 'T']);

export const sideName = (s: Outcome): string =>
  ({ H: 'Heads', T: 'Tails', U: 'Under 7', O: 'Over 7', S: 'Seven' })[s];

/** Words that change between modes. */
export const words = (mode: Mode) =>
  mode === 'dice'
    ? { flip: 'roll', Flip: 'Roll', flips: 'rolls', Flips: 'Rolls', flipping: 'Rolling…', free: 'Free roll', thing: 'Dice' }
    : { flip: 'flip', Flip: 'Flip', flips: 'flips', Flips: 'Flips', flipping: 'Flipping…', free: 'Free flip', thing: 'Coin' };
