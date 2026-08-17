/**
 * Deterministic PRNG.
 *
 * The mock data must be byte-identical on every reload, otherwise charts jump
 * between renders and nothing can be reasoned about. Everything random in this
 * folder goes through here, seeded from a fixed constant.
 */

export type Rng = () => number;

/** mulberry32 — small, fast, good enough distribution for fixtures. */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [min, max] inclusive. */
export function randInt(rng: Rng, min: number, max: number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

export function pick<T>(rng: Rng, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)];
}

export function pickMany<T>(rng: Rng, items: readonly T[], count: number): T[] {
  const pool = [...items];
  const out: T[] = [];
  for (let i = 0; i < count && pool.length > 0; i += 1) {
    out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  }
  return out;
}

export function chance(rng: Rng, probability: number): boolean {
  return rng() < probability;
}

/**
 * Poisson sample via Knuth's algorithm. Used for per-day submission counts so the
 * daily series has natural-looking dispersion instead of a smooth curve.
 */
export function poisson(rng: Rng, lambda: number): number {
  if (lambda <= 0) return 0;
  // For large lambda the multiplicative form underflows; ours stays small.
  const limit = Math.exp(-lambda);
  let k = 0;
  let p = 1;
  do {
    k += 1;
    p *= rng();
  } while (p > limit);
  return k - 1;
}
