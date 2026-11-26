// Elang Ridge Run — ridges, islands, sea and the ring course.
//
// The world is a function, not a map: terrainHeight(dist, lat) answers the
// ground height anywhere on the route, so physics, rendering and the
// screenshots all agree about where the ground is. Islands are smooth bumps
// on a ridge line; the sea is flat at zero; both runways are flat strips.

import { ISLANDS, ROUTE } from './config.js';
import { bump, clamp, mulberry32 } from './random.js';

/** Seeded ridge wobble: three sines with fixed phases, so it never moves. */
const ridgeNoise = (() => {
  const rng = mulberry32(20261126);
  const p1 = rng() * Math.PI * 2;
  const p2 = rng() * Math.PI * 2;
  const p3 = rng() * Math.PI * 2;
  return (dist) =>
    14 * Math.sin(dist / 640 + p1) + 9 * Math.sin(dist / 271 + p2) + 5 * Math.sin(dist / 97 + p3);
})();

/** Is the given distance inside a runway strip? Returns its altitude or 0. */
export function runwayAltAt(dist) {
  if (dist >= ROUTE.homeRunway.from && dist <= ROUTE.homeRunway.to) return ROUTE.homeRunway.alt;
  if (dist >= ROUTE.destRunway.from && dist <= ROUTE.destRunway.to) return ROUTE.destRunway.alt;
  return 0;
}

/** Ground height in metres at a distance along the route and a lateral offset. */
export function terrainHeight(dist, lat) {
  const flat = runwayAltAt(dist);
  if (flat > 0) return flat;
  let height = 0;
  for (const island of ISLANDS) {
    const along = bump((dist - island.center) / island.half);
    if (along <= 0) continue;
    const across = bump(lat / island.latHalf);
    height += island.peak * along * (0.35 + 0.65 * across);
  }
  if (height > 4) height += ridgeNoise(dist) * clamp(height / 120, 0, 1);
  return Math.max(0, height);
}

/** Is this point over open sea (no island under it)? */
export function isSea(dist, lat) {
  return terrainHeight(dist, lat) <= 1 && runwayAltAt(dist) === 0;
}

/** The next ring the pilot has not flown yet, or null when the course is done. */
export function nextRing(mission, ringsHit) {
  return ringsHit < mission.rings.length ? mission.rings[ringsHit] : null;
}

/** How far ahead the next ring is, in metres. Negative when it is behind. */
export function ringAhead(mission, ringsHit, dist) {
  const ring = nextRing(mission, ringsHit);
  return ring ? ring.dist - dist : 0;
}

/** 3D distance in metres between the aircraft and a ring's centre. */
export function distanceToRing(state, ring) {
  const dx = ring.dist - state.dist;
  const dy = ring.lat - state.lat;
  const dz = ring.alt - state.alt;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/** Decorative clouds: seeded positions along the route, fixed for a seed. */
export function makeClouds(count, seed) {
  const rng = mulberry32(seed);
  const clouds = [];
  for (let i = 0; i < count; i++) {
    clouds.push({
      dist: 300 + rng() * 8800,
      lat: (rng() - 0.5) * 320,
      alt: 380 + rng() * 260,
      size: 60 + rng() * 130,
      drift: 2 + rng() * 4,
    });
  }
  return clouds;
}

/** Distant ridge silhouette: a jagged skyline for the far layer. */
export function makeRidgeLine(seed, points = 48) {
  const rng = mulberry32(seed);
  const line = [];
  for (let i = 0; i <= points; i++) {
    const t = i / points;
    const peak = 60 + 90 * Math.abs(Math.sin(t * 9.3 + seed)) + rng() * 55;
    line.push({ t, peak });
  }
  return line;
}
