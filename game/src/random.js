// A small seeded random source (mulberry32). One seed, one sector: the same seed
// always lays out the same stars, asteroids and pods, which is what makes the
// screenshot scenes repeatable.

export function makeRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Random float in [min, max). */
export function between(rng, min, max) {
  return min + rng() * (max - min);
}

/** Random whole number in [min, max]. */
export function whole(rng, min, max) {
  return Math.floor(between(rng, min, max + 1));
}
