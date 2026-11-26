// Elang Ridge Run — a tiny seeded random generator.
//
// mulberry32: small, fast, and deterministic, so the same seed always grows
// the same clouds, ridge wobble and ring shimmer. The screenshots use seed 1.

/** Make a generator that returns a float in [0, 1) from the given seed. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Clamp a number into [min, max]. */
export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

/** Linear interpolation between a and b. */
export function lerp(a, b, t) {
  return a + (b - a) * t;
}

/** Smooth bump: 1 at the centre, 0 at and beyond the edges. */
export function bump(x) {
  if (x <= -1 || x >= 1) return 0;
  const c = Math.cos((x * Math.PI) / 2);
  return c * c;
}

/** Degrees to radians. */
export function rad(deg) {
  return (deg * Math.PI) / 180;
}

/** Knots to metres per second. */
export function ktToMs(kt) {
  return kt * 0.514444;
}

/** Metres to feet, rounded. */
export function mToFt(m) {
  return Math.round(m * 3.28084);
}

/** Format seconds as M:SS. */
export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
