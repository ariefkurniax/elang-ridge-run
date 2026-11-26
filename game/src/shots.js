// Elang Ridge Run — deterministic scenes for the screenshots.
//
// ?shot=start, ?shot=play and ?shot=end each pose the same game at a fixed
// moment with seed 1, so the screenshots are real renders of the game's own
// code: the title screen on the home runway, a ring run over the volcano
// island, and a mission complete on the coastal strip.

import { freshState } from './physics.js';

/** Pose the game for a screenshot scene. Returns the posed state. */
export function applyShot(name, world, time) {
  if (name === 'play') {
    const state = freshState(0);
    state.screen = 'play';
    state.dist = 3100;
    state.lat = 8;
    state.alt = 240;
    state.heading = -4;
    state.speedKt = 122;
    state.throttle = 0.72;
    state.pitch = 3;
    state.bank = -14;
    state.vspeed = 6.4;
    state.fuel = 71;
    state.score = 1600;
    state.ringsHit = 3;
    state.time = 63;
    state.gearDown = true;
    state.onGround = false;
    state.message = 'ring 3 of 8 — +500';
    state.messageAt = 62;
    state.best = 0;
    burst(world, 696, 254, 26);
    return state;
  }
  if (name === 'end') {
    const state = freshState(0);
    state.screen = 'over';
    state.dist = 8750;
    state.lat = 0;
    state.alt = 13;
    state.heading = 0;
    state.speedKt = 0;
    state.throttle = 0;
    state.pitch = 0;
    state.bank = 0;
    state.vspeed = 0;
    state.fuel = 42;
    state.score = 8640;
    state.ringsHit = 8;
    state.time = 187;
    state.gearDown = true;
    state.onGround = true;
    state.landed = { bonus: 2140, softness: 0.8, fuelBonus: 210, timeBonus: 320 };
    state.best = 8640;
    return state;
  }
  const state = freshState(0);
  state.screen = 'title';
  state.dist = 120;
  state.lat = 0;
  state.alt = 11;
  state.heading = 0;
  state.speedKt = 0;
  state.throttle = 0.55;
  state.pitch = 0;
  state.bank = 0;
  state.vspeed = 0;
  state.fuel = 100;
  state.score = 0;
  state.ringsHit = 0;
  state.time = time;
  state.gearDown = true;
  state.onGround = true;
  state.best = 0;
  return state;
}

/** A gold burst of particles at a screen point, for the play screenshot. */
function burst(world, x, y, count) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const speed = 40 + (i % 5) * 22;
    world.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 20,
      life: 0.9,
      color: i % 3 === 0 ? '#fff3c4' : '#ffc93c',
      size: 2 + (i % 4),
    });
  }
}
