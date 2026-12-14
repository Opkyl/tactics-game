// A tiny seeded random generator (mulberry32): every hit roll, crit and AI tie-break in a
// battle comes from this stream, so ?seed=N replays the same battle roll for roll.
export function createRandom(seed) {
  let a = (seed >>> 0) || 1;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const rollPercent = (rng) => Math.floor(rng() * 100);
