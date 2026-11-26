// Elang Ridge Run — the flight model, collisions and landings.
//
// One step advances the aircraft by dt seconds. Speed chases the throttle,
// pitch trades speed for altitude, bank turns the nose, and the wing quits
// below stall speed. Fuel burns with throttle, wind pushes the aircraft
// sideways, and the ground, the sea and the runway all have the last word.

import { MISSIONS, PHYSICS, ROUTE, SCORE } from './config.js';
import { clamp, ktToMs, rad } from './random.js';
import { distanceToRing, nextRing, runwayAltAt, terrainHeight } from './terrain.js';

/** A fresh aircraft at the start of a mission, sitting on the home runway. */
export function freshState(missionIndex) {
  const mission = MISSIONS[missionIndex];
  return {
    missionIndex,
    mission,
    screen: 'title',
    dist: 120,
    lat: 0,
    alt: ROUTE.homeRunway.alt + 3,
    heading: 0,
    speedKt: 0,
    throttle: 0,
    pitch: 0,
    bank: 0,
    vspeed: 0,
    fuel: mission.fuel,
    score: 0,
    ringsHit: 0,
    time: 0,
    gearDown: true,
    onGround: true,
    crashed: null,
    landed: null,
    message: '',
    messageAt: 0,
    ringFlash: 0,
    stallWarn: false,
    terrainWarn: false,
    gust: 0,
  };
}

/** Reset the state for a new attempt at the same mission. */
export function resetState(state) {
  const fresh = freshState(state.missionIndex);
  fresh.screen = 'play';
  return fresh;
}

/**
 * Advance the flight model by dt seconds.
 * input: { pitchIn (-1..1), rollIn (-1..1), throttleIn (-1..1), mouseSteer }
 * Returns an event string ('ring', 'landed', 'crashed', 'timeout', 'fuel') or ''.
 */
export function stepFlight(state, input, dt) {
  if (state.screen !== 'play') return '';
  state.time += dt;

  // Throttle chases the lever; the engine answers at about half a second.
  state.throttle = clamp(state.throttle + input.throttleIn * 0.55 * dt, 0, 1);

  // Target speed follows the throttle; climbing bleeds it, diving feeds it.
  const targetKt =
    PHYSICS.minKt + state.throttle * (PHYSICS.maxKt - PHYSICS.minKt) -
    Math.max(0, state.pitch) * 1.4;
  const accel = state.onGround ? 0.9 : 0.45;
  state.speedKt += (targetKt - state.speedKt) * Math.min(1, accel * dt);
  if (state.onGround) state.speedKt = Math.max(0, state.speedKt);

  // Pitch and bank answer the stick at once, then ease back when it centres.
  const pitchRate = 26;
  const bankRate = 70;
  if (input.pitchIn !== 0) state.pitch = clamp(state.pitch + input.pitchIn * pitchRate * dt, PHYSICS.pitchMin, PHYSICS.pitchMax);
  else state.pitch *= Math.max(0, 1 - 1.6 * dt);
  if (input.rollIn !== 0) state.bank = clamp(state.bank + input.rollIn * bankRate * dt, -PHYSICS.bankMax, PHYSICS.bankMax);
  else state.bank *= Math.max(0, 1 - 2.2 * dt);

  // The bank turns the nose; the turn tightens as the wing bites.
  const turnRate = Math.tan(rad(state.bank)) * 9.81 / Math.max(30, ktToMs(state.speedKt));
  state.heading = clamp(state.heading + (turnRate * 57.2958 * dt) / 1, -38, 38);

  // Wind gusts push the aircraft sideways; stronger in the storm mission,
  // but never stronger than a pilot can crab against on final.
  const wind = state.mission.wind;
  if (wind > 0) {
    state.gust = Math.sin(state.time * 0.9) * 3.5 * wind + Math.sin(state.time * 2.3) * 1.5 * wind;
    state.lat += state.gust * dt;
  }

  // Move along the route and sideways with the heading.
  const speedMs = ktToMs(state.speedKt);
  state.dist += Math.cos(rad(state.heading)) * speedMs * dt;
  state.lat += Math.sin(rad(state.heading)) * speedMs * dt;
  state.lat = clamp(state.lat, -110, 110);

  // Vertical speed follows the pitch; below stall speed she sinks instead.
  const stalled = state.speedKt < PHYSICS.stallKt && !state.onGround;
  state.stallWarn = stalled;
  let vs = Math.sin(rad(state.pitch)) * speedMs;
  if (stalled) vs -= (PHYSICS.stallKt - state.speedKt) * 0.35;
  if (state.bank !== 0 && !state.onGround) vs -= Math.abs(state.bank) * 0.012;
  state.vspeed = vs;

  // Rotation: the wheels leave the ground once she is fast enough and pulled.
  if (state.onGround) {
    if (state.speedKt > PHYSICS.rotateKt && state.pitch > 2) {
      state.onGround = false;
      state.alt = ROUTE.homeRunway.alt + 4;
      state.message = ' airborne — gear up when you are climbing';
      state.messageAt = state.time;
    } else {
      // Sitting on the strip: the wheels are on the ground, 3 m below the
      // aircraft's reference point.
      state.alt = runwayAltAt(state.dist) + 3;
      state.vspeed = 0;
    }
  } else {
    state.alt += vs * dt;
  }

  // Fuel burns with the throttle; an empty tank ends the sortie gliding down.
  state.fuel = Math.max(0, state.fuel - (PHYSICS.fuelBase + state.throttle * PHYSICS.fuelPerThrottle) * dt);
  if (state.fuel <= 0 && !state.onGround) {
    state.throttle = 0;
  }

  // The next ring: close enough along the route and near its centre, it counts.
  const ring = nextRing(state.mission, state.ringsHit);
  if (ring && Math.abs(state.dist - ring.dist) < PHYSICS.ringAlong) {
    const d = distanceToRing(state, ring);
    if (d < ring.radius + PHYSICS.ringSlack) {
      state.ringsHit += 1;
      const centred = d < 12;
      state.score += SCORE.ring + (centred ? SCORE.ringCentred : 0);
      state.ringFlash = 1;
      state.message = centred ? `ring ${state.ringsHit} — dead centre! +${SCORE.ring + SCORE.ringCentred}` : `ring ${state.ringsHit} of ${state.mission.rings.length} — +${SCORE.ring}`;
      state.messageAt = state.time;
      if (state.ringsHit >= state.mission.rings.length) {
        state.message = 'course complete — bring her home to the coastal strip';
        state.messageAt = state.time;
      }
      return 'ring';
    }
  }
  if (state.ringFlash > 0) state.ringFlash = Math.max(0, state.ringFlash - dt * 2.2);

  // Terrain warning when the ridge ahead is uncomfortably close.
  const ahead = terrainHeight(state.dist + 220, state.lat);
  state.terrainWarn = !state.onGround && state.alt < ahead + 42;

  // The ground: a runway landing is judged, anything else is a crash.
  // The wheels hang 3 m below the aircraft's reference point, so a
  // touchdown is the wheels meeting the ground. Sitting on the strip the
  // wheels are exactly on it, so a climb away just after rotation — wheels
  // already above the strip — is never a touchdown.
  const ground = terrainHeight(state.dist, state.lat);
  const wheels = state.alt - 3;
  if (!state.onGround && wheels <= ground) {
    const onDestRunway =
      state.dist >= ROUTE.destRunway.from && state.dist <= ROUTE.destRunway.to &&
      Math.abs(state.lat) <= PHYSICS.landingLatMax;
    if (onDestRunway && state.ringsHit >= state.mission.rings.length) {
      return judgeLanding(state, ground);
    }
    if (state.fuel <= 0) {
      state.crashed = 'out of fuel — she came down short of the strip';
    } else if (onDestRunway) {
      state.crashed = 'landed early — the course was not finished';
    } else if (ground <= 1) {
      state.crashed = 'ditched in the sea';
    } else {
      state.crashed = 'flew into the ridge';
    }
    state.screen = 'over';
    return 'crashed';
  }

  // The storm mission has a clock; when it runs out, the sortie is over.
  if (state.mission.timeLimit > 0 && state.time > state.mission.timeLimit) {
    state.crashed = 'out of time — the storm closed in';
    state.screen = 'over';
    return 'timeout';
  }

  // Past the end of the route without landing: a missed approach, not a crash.
  if (state.dist > ROUTE.end + 400) {
    state.crashed = 'flew past the strip — missed approach';
    state.screen = 'over';
    return 'crashed';
  }
  return '';
}

/** Judge a touchdown on the destination strip: soft and slow wins. */
function judgeLanding(state, ground) {
  const vs = state.vspeed;
  const soft = state.gearDown && vs > PHYSICS.landingVsMax &&
    state.speedKt >= PHYSICS.landingKtMin && state.speedKt <= PHYSICS.landingKtMax &&
    Math.abs(state.bank) <= PHYSICS.landingBankMax;
  if (!soft) {
    if (!state.gearDown) state.crashed = 'landed gear-up on the strip';
    else if (vs <= PHYSICS.landingVsMax) state.crashed = 'slammed the runway — too hard';
    else if (state.speedKt > PHYSICS.landingKtMax) state.crashed = 'too fast for the strip';
    else if (state.speedKt < PHYSICS.landingKtMin) state.crashed = 'stalled onto the runway';
    else state.crashed = 'landed banked — she tipped over';
    state.screen = 'over';
    return 'crashed';
  }
  const softness = clamp(1 - Math.abs(vs) / Math.abs(PHYSICS.landingVsMax), 0, 1);
  const fuelBonus = Math.round(state.fuel * SCORE.fuelPerPercent);
  const timeBonus = state.mission.timeLimit > 0
    ? Math.max(0, Math.round((state.mission.timeLimit - state.time) * SCORE.timePerSecond))
    : Math.max(0, Math.round((300 - state.time) * SCORE.timePerSecond));
  const landingBonus = SCORE.landingBase + Math.round(softness * SCORE.landingSoftMax) + fuelBonus + timeBonus;
  state.score += landingBonus;
  state.alt = ground + 3;
  state.onGround = true;
  state.landed = { bonus: landingBonus, softness, fuelBonus, timeBonus };
  state.screen = 'over';
  return 'landed';
}
