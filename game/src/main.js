// Elang Ridge Run — the loop, the screens and the mission flow.
//
// Boot: build the world, wire input and audio, then run the frame loop. The
// title screen picks a mission; play steps the flight model and spends the
// events it returns (ring, landed, crashed); pause and the end screen wait
// for a key or a click. With ?shot= in the address the game poses one fixed
// scene and draws it once, for the screenshots.

import { MISSIONS } from './config.js';
import { AudioEngine } from './audio.js';
import { Input } from './input.js';
import { freshState, resetState, stepFlight } from './physics.js';
import { drawScene, missionCardAt, project } from './render.js';
import { applyShot } from './shots.js';
import { makeClouds, makeRidgeLine } from './terrain.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const audio = new AudioEngine();
const input = new Input(canvas);

/** Best score, kept in memory and in local storage when it allows it. */
let best = 0;
try {
  best = Number(window.localStorage.getItem('elang-ridge-run-best') || 0) || 0;
} catch {
  best = 0;
}

/** Remember a new best score. */
function saveBest(score) {
  if (score <= best) return;
  best = score;
  try {
    window.localStorage.setItem('elang-ridge-run-best', String(best));
  } catch {
    /* storage unavailable: the in-memory best still stands */
  }
}

/** A fresh world: seeded clouds and ridge lines for the mission. */
function makeWorld(missionIndex) {
  const mission = MISSIONS[missionIndex];
  return {
    clouds: makeClouds(mission.clouds, 1),
    ridgeFar: makeRidgeLine(7),
    ridgeNear: makeRidgeLine(21),
    particles: [],
  };
}

let state = freshState(0);
state.best = best;
let world = makeWorld(0);

/** Start a mission from the title screen. */
function startMission(index) {
  state = freshState(index);
  state.best = best;
  state.screen = 'play';
  world = makeWorld(index);
  audio.start();
  audio.click();
}

/** Restart the current mission after a pause or an ending. */
function restartMission() {
  const missionIndex = state.missionIndex;
  state = resetState(state);
  state.best = best;
  world = makeWorld(missionIndex);
  audio.start();
  audio.click();
}

/** A gold burst where the ring was, in screen space. */
function ringBurst() {
  const ring = state.mission.rings[state.ringsHit - 1];
  let x = 640;
  let y = 330;
  if (ring) {
    const p = project(state, ring.dist, ring.lat, ring.alt);
    if (p) {
      x = p.x;
      y = p.y;
    }
  }
  for (let i = 0; i < 26; i++) {
    const angle = (i / 26) * Math.PI * 2;
    const speed = 50 + (i % 5) * 26;
    world.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 24,
      life: 1,
      color: i % 3 === 0 ? '#fff3c4' : '#ffc93c',
      size: 2 + (i % 4),
    });
  }
}

/** Move the particles one frame and drop the dead ones. */
function stepParticles(dt) {
  for (const p of world.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 60 * dt;
    p.life -= dt * 1.4;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
}

/** Spend one frame's worth of one-shot actions. */
function handleActions(actions) {
  for (const action of actions) {
    if (action.type === 'mute') {
      audio.start();
      audio.toggleMute();
      continue;
    }
    if (action.type === 'gear' && state.screen === 'play') {
      state.gearDown = !state.gearDown;
      state.message = state.gearDown ? 'gear down — three green' : 'gear up';
      state.messageAt = state.time;
      continue;
    }
    if (action.type === 'pause') {
      if (state.screen === 'play') state.screen = 'paused';
      else if (state.screen === 'paused') state.screen = 'play';
      audio.click();
      continue;
    }
    if (action.type === 'restart') {
      if (state.screen !== 'title') restartMission();
      continue;
    }
    if (action.type === 'mission' && state.screen === 'title') {
      startMission(action.index);
      continue;
    }
    if (action.type === 'confirm') {
      audio.start();
      if (state.screen === 'title') startMission(0);
      else if (state.screen === 'paused') state.screen = 'play';
      else if (state.screen === 'over') restartMission();
      continue;
    }
    if (action.type === 'click') {
      audio.start();
      if (state.screen === 'title') {
        const rect = canvas.getBoundingClientRect();
        const x = action.x * rect.width;
        const y = action.y * rect.height;
        const scaleX = 1280 / rect.width;
        const scaleY = 720 / rect.height;
        const index = missionCardAt(x * scaleX, y * scaleY);
        if (index >= 0) startMission(index);
      } else if (state.screen === 'paused') {
        state.screen = 'play';
      } else if (state.screen === 'over') {
        restartMission();
      }
    }
  }
}

/** One animation frame: step the world, then draw it. */
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const time = now / 1000;
  handleActions(input.takeActions());
  if (state.screen === 'play') {
    const event = stepFlight(state, input.readStick(), dt);
    if (event === 'ring') {
      ringBurst();
      audio.chime(true);
    } else if (event === 'landed') {
      audio.chime(true);
      saveBest(state.score);
      state.best = best;
    } else if (event === 'crashed' || event === 'timeout') {
      audio.thud();
      saveBest(state.score);
      state.best = best;
    }
    audio.update(state);
  }
  stepParticles(dt);
  drawScene(ctx, state, world, time);
}

/** Screenshot mode: pose one fixed scene and draw it once. */
function runShot() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return false;
  state = applyShot(shot, world, 4);
  state.best = best;
  drawScene(ctx, state, world, 4);
  document.title = `Elang Ridge Run — ${shot}`;
  return true;
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.screen === 'play') state.screen = 'paused';
});

if (!runShot()) {
  state.best = best;
  requestAnimationFrame(frame);
}
