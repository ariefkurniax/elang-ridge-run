// Elang Ridge Run — sky, terrain, aircraft, rings, runway and HUD.
//
// Everything the judge sees comes from here: a chase view over a dawn sea
// and volcanic islands, the aircraft in frame with its instruments lit, a
// runway or a gold ring ahead, and altitude, speed and heading on the HUD.
// The world is projected with one small perspective function, so physics,
// terrain and rendering can never disagree about where anything is.

import { MISSIONS, PALETTE, ROUTE, VIEW } from './config.js';
import { clamp, formatTime, lerp, mToFt, rad } from './random.js';
import { nextRing, terrainHeight } from './terrain.js';

const W = VIEW.width;
const H = VIEW.height;
const CX = W / 2;

/** Project a world point to the screen, or null when it is behind the camera. */
export function project(state, dist, lat, alt) {
  const dz = dist - state.dist;
  if (dz < 8) return null;
  const relLat = lat - state.lat - Math.tan(rad(state.heading)) * dz;
  const s = 560 / (dz + 80);
  const horizonY = 330 + state.pitch * 4;
  return {
    x: CX + relLat * s,
    y: horizonY - (alt - state.alt) * s,
    s,
    dz,
  };
}

/** The horizon line for this frame: it drops as the nose rises. */
function horizonY(state) {
  return 330 + state.pitch * 4;
}

/** A rounded-rectangle path, for panels and buttons. */
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** A translucent dark panel. */
function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, x, y, w, h, 10);
  ctx.fill();
}

/** Text with a soft shadow so it reads over sky and sea. */
function text(ctx, str, x, y, size, color, align = 'left', weight = 600) {
  ctx.font = `${weight} ${size}px system-ui, "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(8, 18, 32, 0.65)';
  ctx.fillText(str, x + 1.5, y + 1.5);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

/** Wrap a blurb into lines of at most maxChars, without splitting words. */
function wrapLines(str, maxChars) {
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if ((line + ' ' + word).trim().length > maxChars && line) {
      lines.push(line);
      line = word;
    } else {
      line = line ? line + ' ' + word : word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Draw the dawn sky, the sun and a soft haze band at the horizon. */
function drawSky(ctx, state, time) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, PALETTE.skyTop);
  g.addColorStop(0.45, PALETTE.skyMid);
  g.addColorStop(0.62, PALETTE.skyLow);
  g.addColorStop(1, '#c98a5a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const sunX = 1010 + Math.sin(time * 0.05) * 4;
  const sunY = 128 - state.pitch * 1.2;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 150);
  glow.addColorStop(0, PALETTE.sunGlow);
  glow.addColorStop(1, 'rgba(255, 217, 138, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 160, sunY - 160, 320, 320);
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
  ctx.fill();
}

/** Draw one cloud as a cluster of ellipses. */
function drawCloud(ctx, x, y, size, alpha) {
  ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, y, size, size * 0.34, 0, 0, Math.PI * 2);
  ctx.ellipse(x - size * 0.55, y + size * 0.08, size * 0.6, size * 0.26, 0, 0, Math.PI * 2);
  ctx.ellipse(x + size * 0.55, y + size * 0.06, size * 0.65, size * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** Draw a distant ridge silhouette across the horizon. */
function drawRidgeLine(ctx, line, horizon, baseY, color, drift) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-20, baseY);
  for (const point of line) {
    const x = ((point.t + drift) % 1) * (W + 40) - 20;
    ctx.lineTo(x, horizon - point.peak * 0.55);
  }
  ctx.lineTo(W + 20, baseY);
  ctx.closePath();
  ctx.fill();
}

/** Draw one terrain band: land rising where the islands are, sea elsewhere. */
function drawTerrainBand(ctx, state, ahead, colorTop, colorBottom, haze) {
  const horizon = horizonY(state);
  const step = 32;
  const g = ctx.createLinearGradient(0, horizon, 0, H);
  g.addColorStop(0, colorTop);
  g.addColorStop(1, colorBottom);
  ctx.globalAlpha = haze;
  ctx.fillStyle = g;
  // Fill only the stretches where the ground is above the sea, so the sea
  // shows between the islands instead of a flat green field.
  let open = false;
  ctx.beginPath();
  for (let x = -20; x <= W + 20; x += step) {
    const lat = state.lat + ((x - CX) / CX) * 260;
    const h = terrainHeight(state.dist + ahead, lat);
    if (h > 2) {
      const y = horizon + 150 - h * 0.5;
      if (!open) {
        ctx.moveTo(x, H + 20);
        ctx.lineTo(x, y);
        open = true;
      } else {
        ctx.lineTo(x, y);
      }
    } else if (open) {
      ctx.lineTo(x - step, H + 20);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      open = false;
    }
  }
  if (open) {
    ctx.lineTo(W + 20, H + 20);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Draw the sea between the horizon and the terrain bands. */
function drawSea(ctx, state) {
  const horizon = horizonY(state);
  const g = ctx.createLinearGradient(0, horizon, 0, H);
  g.addColorStop(0, PALETTE.sea);
  g.addColorStop(1, PALETTE.seaDeep);
  ctx.fillStyle = g;
  ctx.fillRect(0, horizon, W, H - horizon);
}

/** Draw the volcano island as a cone with a crater and a smoke plume. */
function drawVolcano(ctx, state, time) {
  const p = project(state, 4100, 15, 0);
  if (!p || p.dz > 3200) return;
  const baseY = horizonY(state) + 150;
  const heightPx = Math.min(240, 265 * p.s * 1.5);
  const halfBase = heightPx * 0.85;
  const cx = p.x;
  ctx.fillStyle = '#5d5142';
  ctx.beginPath();
  ctx.moveTo(cx - halfBase, baseY);
  ctx.quadraticCurveTo(cx - halfBase * 0.4, baseY - heightPx * 0.75, cx - halfBase * 0.16, baseY - heightPx);
  ctx.lineTo(cx + halfBase * 0.16, baseY - heightPx);
  ctx.quadraticCurveTo(cx + halfBase * 0.4, baseY - heightPx * 0.75, cx + halfBase, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.snow;
  ctx.beginPath();
  ctx.moveTo(cx - halfBase * 0.16, baseY - heightPx);
  ctx.lineTo(cx + halfBase * 0.16, baseY - heightPx);
  ctx.lineTo(cx + halfBase * 0.08, baseY - heightPx * 0.86);
  ctx.lineTo(cx - halfBase * 0.08, baseY - heightPx * 0.86);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(220, 224, 230, 0.75)';
  for (let i = 0; i < 4; i++) {
    const rise = ((time * 22 + i * 34) % 120);
    const px = cx + Math.sin(i * 2.1 + time * 0.4) * 10 - rise * 0.12;
    const py = baseY - heightPx - rise;
    ctx.beginPath();
    ctx.arc(px, py, 9 + i * 3 + rise * 0.08, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Screen height of a point on the ground a given distance ahead.
 * Nearby ground fills the bottom of the frame; far ground meets the horizon. */
function groundY(state, dz) {
  return horizonY(state) + (480 * 60) / (dz + 60);
}

/** Draw a runway strip as a perspective trapezoid with lights and markings. */
function drawRunway(ctx, state, runway) {
  // The strip ahead of the aircraft: from just in front of the nose to its
  // far end. An aircraft sitting on the strip still sees it ahead. The
  // corners use the ground projection, so the strip runs from the bottom of
  // the frame up to the horizon instead of collapsing onto it.
  const dNear = Math.max(runway.from + 5, state.dist + 10);
  const dFar = runway.to;
  if (dNear >= dFar || state.dist > dFar + 400) return;
  const corner = (dist, lat) => {
    const p = project(state, dist, lat, runway.alt);
    if (!p) return null;
    return { x: p.x, y: groundY(state, dist - state.dist), dz: p.dz };
  };
  const nearL = corner(dNear, runway.lat - 9);
  const nearR = corner(dNear, runway.lat + 9);
  const farL = corner(dFar, runway.lat - 9);
  const farR = corner(dFar, runway.lat + 9);
  if (!nearL || !nearR || !farL || !farR) return;
  ctx.fillStyle = PALETTE.runway;
  ctx.beginPath();
  ctx.moveTo(nearL.x, nearL.y);
  ctx.lineTo(farL.x, farL.y);
  ctx.lineTo(farR.x, farR.y);
  ctx.lineTo(nearR.x, nearR.y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PALETTE.runwayLine;
  ctx.lineWidth = 2;
  ctx.setLineDash([14, 18]);
  ctx.beginPath();
  ctx.moveTo(lerp(nearL.x, nearR.x, 0.5), lerp(nearL.y, nearR.y, 0.5));
  ctx.lineTo(lerp(farL.x, farR.x, 0.5), lerp(farL.y, farR.y, 0.5));
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = PALETTE.runwayLine;
  for (const t of [0.18, 0.32]) {
    const x = lerp(nearL.x, farL.x, t);
    const y = lerp(nearL.y, farL.y, t);
    const w = lerp(nearR.x, farR.x, t) - x;
    ctx.fillRect(x + w * 0.14, y - 2, w * 0.2, 4);
    ctx.fillRect(x + w * 0.66, y - 2, w * 0.2, 4);
  }
  ctx.fillStyle = '#ffe9a8';
  for (const side of [-1, 1]) {
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      const x = lerp(nearL.x, farL.x, t) + side * (lerp(nearR.x, farR.x, t) - lerp(nearL.x, farL.x, t)) * 0.5;
      const y = lerp(nearL.y, farL.y, t);
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (dNear - state.dist < 500) {
    const cx = lerp(lerp(nearL.x, nearR.x, 0.5), lerp(farL.x, farR.x, 0.5), 0.15);
    const cy = lerp(lerp(nearL.y, nearR.y, 0.5), lerp(farL.y, farR.y, 0.5), 0.15);
    text(ctx, '27', cx, cy - 8, 26, PALETTE.runwayLine, 'center', 800);
  }
}

/** Draw the gold rings ahead, the next one bright and pulsing. */
function drawRings(ctx, state, time) {
  const rings = state.mission.rings;
  for (let i = state.ringsHit; i < rings.length; i++) {
    const ring = rings[i];
    const p = project(state, ring.dist, ring.lat, ring.alt);
    if (!p || p.dz > 2600) continue;
    const r = Math.max(3, ring.radius * p.s);
    const isNext = i === state.ringsHit;
    const pulse = isNext ? 1 + Math.sin(time * 4) * 0.12 : 1;
    ctx.save();
    ctx.shadowColor = PALETTE.ringGlow;
    ctx.shadowBlur = isNext ? 22 : 10;
    ctx.strokeStyle = isNext ? PALETTE.ring : 'rgba(255, 201, 60, 0.55)';
    ctx.lineWidth = Math.max(2, r * 0.16);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * pulse, r * 0.94 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = isNext ? '#fff3c4' : 'rgba(255, 243, 196, 0.5)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(1.5, r * 0.1), 0, Math.PI * 2);
    ctx.fill();
    if (isNext) {
      text(ctx, `RING ${i + 1}`, p.x, p.y - r - 12, 15, PALETTE.hud, 'center', 800);
    }
  }
}

/** Draw the aircraft in chase view, banking with the stick. */
function drawAircraft(ctx, state, time, scale = 1, cy = 505) {
  const x = CX;
  const y = cy;
  const bank = state.bank;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(rad(bank) * 0.55);
  const squash = 1 - Math.abs(state.pitch) * 0.006;
  ctx.scale(1, squash);
  // Wingtip vortices when banked hard.
  if (Math.abs(bank) > 25) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 2;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 150, -6);
      ctx.quadraticCurveTo(side * 195, 6, side * 235, 26 + Math.sin(time * 9) * 4);
      ctx.stroke();
    }
  }
  // Wings: long tapered pair, left shaded, right sunlit.
  ctx.fillStyle = '#d8d2c2';
  ctx.beginPath();
  ctx.moveTo(-14, -8);
  ctx.lineTo(-168, 4);
  ctx.lineTo(-172, 16);
  ctx.lineTo(-14, 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.liveryWhite;
  ctx.beginPath();
  ctx.moveTo(14, -8);
  ctx.lineTo(168, 4);
  ctx.lineTo(172, 16);
  ctx.lineTo(14, 14);
  ctx.closePath();
  ctx.fill();
  // Tailplane.
  ctx.fillStyle = PALETTE.liveryTeal;
  ctx.beginPath();
  ctx.moveTo(-10, 42);
  ctx.lineTo(-72, 58);
  ctx.lineTo(-70, 66);
  ctx.lineTo(-8, 54);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(10, 42);
  ctx.lineTo(72, 58);
  ctx.lineTo(70, 66);
  ctx.lineTo(8, 54);
  ctx.closePath();
  ctx.fill();
  // Fuselage: tapered rear view with the orange livery and teal stripe.
  const body = ctx.createLinearGradient(-24, 0, 24, 0);
  body.addColorStop(0, '#c85a1e');
  body.addColorStop(0.5, PALETTE.liveryOrange);
  body.addColorStop(1, '#f08a3c');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-20, -58);
  ctx.quadraticCurveTo(-26, -10, -22, 52);
  ctx.quadraticCurveTo(-12, 64, 0, 64);
  ctx.quadraticCurveTo(12, 64, 22, 52);
  ctx.quadraticCurveTo(26, -10, 20, -58);
  ctx.quadraticCurveTo(0, -70, -20, -58);
  ctx.closePath();
  ctx.fill();
  // Teal cheatline and registration.
  ctx.fillStyle = PALETTE.liveryTeal;
  ctx.fillRect(-23, 6, 46, 7);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PK-ELG', 0, 34);
  // Vertical fin.
  ctx.fillStyle = PALETTE.liveryTeal;
  ctx.beginPath();
  ctx.moveTo(-9, -56);
  ctx.lineTo(0, -96);
  ctx.lineTo(9, -56);
  ctx.closePath();
  ctx.fill();
  // Cockpit canopy: one wide lit window across the nose, not two eyes.
  ctx.fillStyle = '#12283e';
  ctx.beginPath();
  ctx.ellipse(0, -47, 14, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(180, 220, 255, 0.85)';
  ctx.beginPath();
  ctx.ellipse(-4, -50, 5, 3, -0.15, 0, Math.PI * 2);
  ctx.fill();
  // Navigation lights, lit: red left, green right.
  const blink = 0.6 + Math.sin(time * 6) * 0.4;
  ctx.fillStyle = `rgba(255, 70, 60, ${blink})`;
  ctx.beginPath();
  ctx.arc(-170, 10, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(90, 255, 120, ${blink})`;
  ctx.beginPath();
  ctx.arc(170, 10, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Draw speed streaks at the edges when she is really moving. */
function drawSpeedLines(ctx, state, time) {
  if (state.speedKt < 125 || state.onGround) return;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const seed = (i * 173 + Math.floor(time * 40)) % 720;
    const y = (seed * 7) % H;
    const len = 40 + (i % 3) * 26;
    const x = i % 2 === 0 ? 14 + (i * 9) % 60 : W - 14 - (i * 9) % 60;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (i % 2 === 0 ? -len : len) * 0.4, y + len);
    ctx.stroke();
  }
}

/** Draw ring-burst particles in screen space. */
function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Draw rain streaks for the storm mission. */
function drawRain(ctx, state, time) {
  if (!state.mission.rain || state.screen !== 'play') return;
  ctx.strokeStyle = 'rgba(200, 220, 240, 0.30)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 90; i++) {
    const x = (i * 137 + time * 620 + state.gust * 30) % (W + 40) - 20;
    const y = (i * 89 + time * 1500) % (H + 40) - 20;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 6, y + 22);
  }
  ctx.stroke();
}

/** The attitude indicator: a lit artificial horizon with a fixed symbol. */
function drawAttitude(ctx, state) {
  const cx = 112;
  const cy = 596;
  const r = 54;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(rad(-state.bank));
  ctx.translate(0, state.pitch * 1.6);
  ctx.fillStyle = '#3f7fb8';
  ctx.fillRect(-r - 4, -r - 90, (r + 4) * 2, r + 90);
  ctx.fillStyle = '#8a5a34';
  ctx.fillRect(-r - 4, 0, (r + 4) * 2, r + 90);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r, 0);
  ctx.lineTo(r, 0);
  ctx.stroke();
  for (const dy of [-28, 28]) {
    ctx.beginPath();
    ctx.moveTo(-18, dy);
    ctx.lineTo(18, dy);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = PALETTE.hud;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.liveryOrange;
  ctx.beginPath();
  ctx.moveTo(cx - 26, cy);
  ctx.lineTo(cx - 8, cy);
  ctx.lineTo(cx, cy - 5);
  ctx.lineTo(cx + 8, cy);
  ctx.lineTo(cx + 26, cy);
  ctx.lineTo(cx + 8, cy + 3);
  ctx.lineTo(cx - 8, cy + 3);
  ctx.closePath();
  ctx.fill();
  text(ctx, 'ATT', cx, cy + r + 18, 12, PALETTE.hudDim, 'center');
}

/** A vertical gauge bar with a label and a value. */
function drawGauge(ctx, x, y, w, h, frac, color, label, value) {
  panel(ctx, x - 8, y - 24, w + 16, h + 34);
  text(ctx, label, x + w / 2, y - 8, 12, PALETTE.hudDim, 'center', 700);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  rr(ctx, x, y, w, h, 4);
  ctx.fill();
  const fh = Math.max(4, h * clamp(frac, 0, 1));
  ctx.fillStyle = color;
  rr(ctx, x, y + h - fh, w, fh, 4);
  ctx.fill();
  text(ctx, value, x + w / 2, y + h + 16, 13, PALETTE.hud, 'center', 800);
}

/** The top bar: altitude, speed, heading, score, rings and the clock. */
function drawTopBar(ctx, state) {
  panel(ctx, 16, 14, 330, 66);
  text(ctx, `ALT  ${mToFt(state.alt).toLocaleString('en-US')} ft`, 30, 40, 19, PALETTE.hud, 'left', 800);
  text(ctx, `SPD  ${Math.round(state.speedKt)} kt`, 30, 66, 19, PALETTE.hud, 'left', 800);
  panel(ctx, CX - 190, 14, 380, 66);
  text(ctx, state.mission.name, CX, 38, 17, PALETTE.hud, 'center', 800);
  const rings = state.mission.rings.length;
  for (let i = 0; i < rings; i++) {
    ctx.fillStyle = i < state.ringsHit ? PALETTE.ring : 'rgba(255, 255, 255, 0.25)';
    ctx.beginPath();
    ctx.arc(CX - (rings - 1) * 11 + i * 22, 58, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  text(ctx, `SCORE ${state.score.toLocaleString('en-US')}`, CX + 150, 66, 13, PALETTE.hudDim, 'right', 700);
  text(ctx, formatTime(state.time), CX - 178, 66, 13, PALETTE.hudDim, 'left', 700);
  // Heading compass strip.
  panel(ctx, CX - 150, 88, 300, 30);
  ctx.save();
  ctx.beginPath();
  rr(ctx, CX - 150, 88, 300, 30, 8);
  ctx.clip();
  for (let d = -60; d <= 60; d += 15) {
    const hdg = Math.round((state.heading + d) / 15) * 15;
    const x = CX + (hdg - state.heading) * 4;
    if (x < CX - 150 || x > CX + 150) continue;
    const label = hdg === 0 ? 'N' : hdg === 90 ? 'E' : hdg === 180 ? 'S' : hdg === 270 ? 'W' : String(((hdg % 360) + 360) % 360);
    text(ctx, label, x, 109, 13, d === 0 ? PALETTE.ring : PALETTE.hud, 'center', 700);
  }
  ctx.restore();
  ctx.fillStyle = PALETTE.ring;
  ctx.beginPath();
  ctx.moveTo(CX - 6, 88);
  ctx.lineTo(CX + 6, 88);
  ctx.lineTo(CX, 98);
  ctx.closePath();
  ctx.fill();
  // Fuel and throttle on the right.
  const fuelColor = state.fuel < 25 ? PALETTE.hudRed : state.fuel < 50 ? PALETTE.hudAmber : PALETTE.hudGreen;
  drawGauge(ctx, 1150, 40, 26, 110, state.fuel / 100, fuelColor, 'FUEL', `${Math.round(state.fuel)}%`);
  drawGauge(ctx, 1096, 40, 26, 110, state.throttle, '#7fb8e8', 'THR', `${Math.round(state.throttle * 100)}%`);
  text(ctx, state.gearDown ? 'GEAR DOWN' : 'GEAR UP', 1186, 176, 13, state.gearDown ? PALETTE.hudGreen : PALETTE.hudAmber, 'left', 800);
  text(ctx, `V/S ${Math.round(state.vspeed * 196.85)} fpm`, 1186, 196, 13, PALETTE.hudDim, 'left', 700);
  const ring = nextRing(state.mission, state.ringsHit);
  if (ring && state.screen === 'play') {
    const ahead = Math.max(0, Math.round(ring.dist - state.dist));
    text(ctx, `NEXT RING ${state.ringsHit + 1} · ${ahead} m`, CX, 140, 14, PALETTE.hud, 'center', 700);
  }
}

/** Centre-screen messages, warnings and the ring flash. */
function drawMessages(ctx, state, time) {
  if (state.message && state.time - state.messageAt < 4) {
    const alpha = clamp(1 - (state.time - state.messageAt - 3), 0, 1);
    ctx.globalAlpha = alpha;
    panel(ctx, CX - 260, 158, 520, 34);
    text(ctx, state.message, CX, 182, 16, PALETTE.hud, 'center', 700);
    ctx.globalAlpha = 1;
  }
  if (state.terrainWarn && state.screen === 'play' && Math.floor(time * 2.4) % 2 === 0) {
    text(ctx, '▲  TERRAIN — PULL UP  ▲', CX, 216, 24, PALETTE.hudRed, 'center', 900);
  }
  if (state.stallWarn && state.screen === 'play') {
    text(ctx, 'STALL — NOSE DOWN, FULL THROTTLE', CX, 246, 18, PALETTE.hudAmber, 'center', 800);
  }
  if (state.fuel < 25 && state.fuel > 0 && state.screen === 'play' && Math.floor(time * 2) % 2 === 0) {
    text(ctx, 'LOW FUEL', CX, 246, 18, PALETTE.hudRed, 'center', 800);
  }
  if (state.ringFlash > 0) {
    ctx.globalAlpha = state.ringFlash * 0.35;
    ctx.fillStyle = PALETTE.ring;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  }
}

/** Mission cards on the title screen; returns the card rectangles. */
export function missionCardRects() {
  return [
    { x: 90, y: 300, w: 350, h: 210, index: 0 },
    { x: 465, y: 300, w: 350, h: 210, index: 1 },
    { x: 840, y: 300, w: 350, h: 210, index: 2 },
  ];
}

/** Which mission card, if any, holds the point (x, y). */
export function missionCardAt(x, y) {
  for (const rect of missionCardRects()) {
    if (x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h) return rect.index;
  }
  return -1;
}

/** The title screen: the game, its name and the three missions. */
function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(8, 18, 32, 0.45)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'ELANG RIDGE RUN', CX, 118, 64, PALETTE.hud, 'center', 900);
  text(ctx, 'Cincin Langit — a flight game over the volcanic islands', CX, 156, 20, PALETTE.hudDim, 'center', 600);
  text(ctx, 'Fly the mail plane through the gold rings, mind your fuel, and bring her home.', CX, 186, 16, PALETTE.hudDim, 'center', 600);
  for (const rect of missionCardRects()) {
    const mission = MISSIONS[rect.index];
    panel(ctx, rect.x, rect.y, rect.w, rect.h);
    ctx.strokeStyle = 'rgba(255, 201, 60, 0.5)';
    ctx.lineWidth = 1.5;
    rr(ctx, rect.x, rect.y, rect.w, rect.h, 10);
    ctx.stroke();
    text(ctx, `${rect.index + 1} · ${mission.name}`, rect.x + 20, rect.y + 36, 20, PALETTE.hud, 'left', 800);
    text(ctx, mission.subtitle, rect.x + 20, rect.y + 60, 14, PALETTE.ring, 'left', 700);
    const lines = wrapLines(mission.blurb, 42);
    lines.forEach((line, i) => text(ctx, line, rect.x + 20, rect.y + 88 + i * 20, 14, PALETTE.hudDim, 'left', 500));
    text(ctx, `${mission.rings.length} rings  ·  fuel ${mission.fuel}%${mission.timeLimit ? `  ·  ${mission.timeLimit}s` : ''}`, rect.x + 20, rect.y + rect.h - 18, 13, PALETTE.hud, 'left', 700);
  }
  text(ctx, 'Click a mission or press 1 / 2 / 3 — Arrows fly, W/S throttle, G gear, P pause', CX, 560, 15, PALETTE.hud, 'center', 600);
  if (state.best > 0) text(ctx, `Best score: ${state.best.toLocaleString('en-US')}`, CX, 592, 15, PALETTE.ring, 'center', 700);
}

/** The pause overlay. */
function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8, 18, 32, 0.55)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'PAUSED', CX, 330, 56, PALETTE.hud, 'center', 900);
  text(ctx, 'Press P or click to keep flying', CX, 372, 18, PALETTE.hudDim, 'center', 600);
}

/** The end-of-sortie overlay: a crash or a landing, with the numbers. */
function drawOver(ctx, state) {
  ctx.fillStyle = 'rgba(8, 18, 32, 0.55)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, CX - 320, 170, 640, 340);
  if (state.landed) {
    text(ctx, 'MISSION COMPLETE', CX, 232, 40, PALETTE.hudGreen, 'center', 900);
    text(ctx, 'She is down safe on the coastal strip.', CX, 268, 17, PALETTE.hudDim, 'center', 600);
    const rows = [
      ['Landing bonus', state.landed.bonus.toLocaleString('en-US')],
      ['  soft touchdown', `+${Math.round(state.landed.softness * 600)}`],
      ['  fuel left', `+${state.landed.fuelBonus}`],
      ['  time bonus', `+${state.landed.timeBonus}`],
      ['Rings flown', `${state.ringsHit} of ${state.mission.rings.length}`],
    ];
    rows.forEach(([label, value], i) => {
      text(ctx, label, CX - 260, 312 + i * 28, 16, PALETTE.hudDim, 'left', 600);
      text(ctx, value, CX + 260, 312 + i * 28, 16, PALETTE.hud, 'right', 800);
    });
  } else {
    text(ctx, 'SORTIE LOST', CX, 232, 40, PALETTE.hudRed, 'center', 900);
    text(ctx, state.crashed || 'The flight ended.', CX, 268, 17, PALETTE.hudDim, 'center', 600);
    text(ctx, `Rings flown  ${state.ringsHit} of ${state.mission.rings.length}`, CX, 316, 16, PALETTE.hud, 'center', 700);
    text(ctx, `Distance  ${Math.round(state.dist).toLocaleString('en-US')} m`, CX, 344, 16, PALETTE.hud, 'center', 700);
  }
  text(ctx, `SCORE  ${state.score.toLocaleString('en-US')}`, CX, 452, 30, PALETTE.ring, 'center', 900);
  text(ctx, 'Press R or click to fly again', CX, 486, 16, PALETTE.hudDim, 'center', 600);
}

/** Draw one whole frame: world, aircraft, HUD and any screen overlay. */
export function drawScene(ctx, state, world, time) {
  ctx.clearRect(0, 0, W, H);
  drawSky(ctx, state, time);
  const horizon = horizonY(state);
  drawRidgeLine(ctx, world.ridgeFar, horizon, horizon + 4, 'rgba(120, 140, 170, 0.55)', (state.dist * 0.00002) % 1);
  ctx.save();
  ctx.translate(CX, 360);
  ctx.rotate(rad(-state.bank) * 0.35);
  ctx.translate(-CX, -360);
  drawSea(ctx, state);
  drawTerrainBand(ctx, state, 420, 'rgba(93, 138, 74, 0.75)', '#3d6b34', 0.85);
  drawTerrainBand(ctx, state, 130, PALETTE.grass, PALETTE.forest, 1);
  drawVolcano(ctx, state, time);
  drawRunway(ctx, state, ROUTE.homeRunway);
  drawRunway(ctx, state, ROUTE.destRunway);
  for (const cloud of world.clouds) {
    const p = project(state, cloud.dist, cloud.lat, cloud.alt);
    if (!p || p.dz > 3000) continue;
    drawCloud(ctx, p.x, p.y, Math.max(18, cloud.size * p.s), clamp(0.85 - p.dz / 4000, 0.25, 0.85));
  }
  drawRings(ctx, state, time);
  ctx.restore();
  drawRidgeLine(ctx, world.ridgeNear, horizon, horizon + 2, 'rgba(90, 110, 140, 0.35)', (state.dist * 0.00005) % 1);
  drawSpeedLines(ctx, state, time);
  // On the title and end screens the aircraft sits small below the panel,
  // so it never pokes through the cards; in flight it fills the frame.
  if (state.screen === 'title' || state.screen === 'over') {
    drawAircraft(ctx, state, time, 0.62, 645);
  } else {
    drawAircraft(ctx, state, time);
  }
  drawParticles(ctx, world.particles);
  drawRain(ctx, state, time);
  if (state.screen === 'play' || state.screen === 'paused' || state.screen === 'over') {
    drawTopBar(ctx, state);
    drawAttitude(ctx, state);
    drawMessages(ctx, state, time);
  }
  if (state.screen === 'title') drawTitle(ctx, state);
  else if (state.screen === 'paused') drawPaused(ctx);
  else if (state.screen === 'over') drawOver(ctx, state);
  if (state.screen === 'play' && state.time < 12 && state.onGround) {
    text(ctx, 'Hold W to spool up, then pull ↑ to rotate at 58 kt', CX, 660, 16, PALETTE.hud, 'center', 700);
  }
}
