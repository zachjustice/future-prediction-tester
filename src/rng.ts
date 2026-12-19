export type Side = 'H' | 'T';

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

export const sideName = (s: Side): string => (s === 'H' ? 'Heads' : 'Tails');
