// Vela Deep — drawing. One canvas, camera centred on the ship and clamped to the
// sector. Everything is painted from code: layered starfields and nebulae,
// banded giants with ring systems, shining oceans, ember worlds cracked with
// lava, a derelict station, a comet with a glass tail. The HUD keeps the
// fiction: fuel and hull as ship's gauges, discoveries as a chart count, and
// the discovery log down the right side like a captain's page.

import { BODIES, FONT, FUEL, PALETTE, SCAN, SECTOR, VIEW } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;

/** Deterministic 0..1 hash of a number, so sparkles and tints never flicker. */
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function fract(n) {
  return n - Math.floor(n);
}

export function cameraFor(world) {
  const x = Math.min(Math.max(world.ship.x - VIS_W / 2, 0), SECTOR.width - VIS_W);
  const y = Math.min(Math.max(world.ship.y - VIS_H / 2, 0), SECTOR.height - VIS_H);
  return { x, y, w: VIS_W, h: VIS_H, zoom: ZOOM };
}

/**
 * The camera's zoom: the world is painted ZOOM times larger than the logical
 * canvas, so the ship and the body it is visiting fill the frame instead of
 * floating small in a wide empty sector. The visible window is VIEW / ZOOM.
 */
export const ZOOM = 1.7;
const VIS_W = VIEW.width / ZOOM;
const VIS_H = VIEW.height / ZOOM;

/* ------------------------------------------------------------------ */
/* Background: deep-space gradient, layered nebulae, a 3-class starfield */
/* ------------------------------------------------------------------ */

const NEBULA_TONES = [
  { core: 'rgba(124, 74, 226, 0.66)', mid: 'rgba(74, 44, 156, 0.34)' },
  { core: 'rgba(34, 142, 198, 0.60)', mid: 'rgba(18, 84, 134, 0.32)' },
  { core: 'rgba(198, 68, 106, 0.54)', mid: 'rgba(122, 40, 76, 0.28)' }
];
const STAR_TINTS = ['#ffffff', '#d7e6ff', '#ffe9c4', '#ffc9c9', '#c9f2ff'];

function drawBackground(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#060a1a');
  grad.addColorStop(0.5, '#04060f');
  grad.addColorStop(1, '#02030a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function drawNebulae(ctx, world) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  world.nebulae.forEach((neb, i) => {
    const tone = NEBULA_TONES[neb.tone % NEBULA_TONES.length];
    // Three soft layers: a wide wash, the body of the cloud, a brighter heart.
    const layers = [
      [neb.r * 1.25, tone.mid],
      [neb.r * 0.82, tone.mid],
      [neb.r * 0.45, tone.core]
    ];
    for (const [r, colour] of layers) {
      const g = ctx.createRadialGradient(neb.x, neb.y, 0, neb.x, neb.y, r);
      g.addColorStop(0, colour);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(neb.x - r, neb.y - r, r * 2, r * 2);
    }
    // Offset wisps, so the cloud is not a perfect circle.
    for (let k = 0; k < 3; k += 1) {
      const a = hash(i * 17 + k * 5) * TAU;
      const d = neb.r * (0.3 + hash(i * 31 + k) * 0.4);
      const wx = neb.x + Math.cos(a) * d;
      const wy = neb.y + Math.sin(a) * d * 0.7;
      const wr = neb.r * (0.28 + hash(i * 7 + k * 13) * 0.22);
      const g = ctx.createRadialGradient(wx, wy, 0, wx, wy, wr);
      g.addColorStop(0, tone.core);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(wx - wr, wy - wr, wr * 2, wr * 2);
    }
  });
  ctx.restore();
}

function drawStars(ctx, world) {
  for (const star of world.stars) {
    const phase = hash(star.x * 0.37 + star.y * 0.91) * TAU;
    const twinkle = 0.6 + 0.4 * Math.sin(world.time * (0.9 + star.tw * 1.6) + phase);
    const tint = STAR_TINTS[Math.floor(hash(star.x * 1.3 + star.y * 2.1) * STAR_TINTS.length)];
    const alpha = (0.42 + 0.58 * star.tw) * twinkle;
    if (star.r > 1.55) {
      // Bright stars get a soft halo and, for the brightest, a sparkle cross.
      const halo = ctx.createRadialGradient(star.x, star.y, 0, star.x, star.y, star.r * 4.2);
      halo.addColorStop(0, `rgba(200, 220, 255, ${0.20 * twinkle})`);
      halo.addColorStop(1, 'rgba(200, 220, 255, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(star.x - star.r * 4.2, star.y - star.r * 4.2, star.r * 8.4, star.r * 8.4);
      if (hash(star.x * 3.7 - star.y) > 0.55) {
        ctx.strokeStyle = `rgba(220, 235, 255, ${0.35 * twinkle})`;
        ctx.lineWidth = 1;
        const s = star.r * 3.4;
        ctx.beginPath();
        ctx.moveTo(star.x - s, star.y);
        ctx.lineTo(star.x + s, star.y);
        ctx.moveTo(star.x, star.y - s);
        ctx.lineTo(star.x, star.y + s);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = alpha;
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r * 1.12, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function drawVignette(ctx) {
  const g = ctx.createRadialGradient(
    VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.42,
    VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.98
  );
  g.addColorStop(0, 'rgba(2, 3, 9, 0)');
  g.addColorStop(1, 'rgba(2, 3, 9, 0.40)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

/* ------------------------------------------------------------------ */
/* Far sky (screen space): a parallax star dusting and the parent sun  */
/* ------------------------------------------------------------------ */

function wrapPos(v, m) {
  return ((v % m) + m) % m;
}

/**
 * A sparse layer of far stars sliding on a slight parallax against the
 * camera, plus the sector's parent star — a bright sun with a flare in the
 * upper sky. Painted in screen space over the world, under the HUD, so no
 * frame of open space is ever bare black.
 */
function drawFarSky(ctx, cam, time) {
  for (let i = 0; i < 170; i += 1) {
    const depth = 0.3 + hash(i * 1.71) * 0.7;
    const sx = wrapPos(hash(i * 12.9) * VIEW.width - cam.x * 0.03 * depth, VIEW.width);
    const sy = wrapPos(hash(i * 78.2) * VIEW.height - cam.y * 0.03 * depth, VIEW.height);
    const tw = 0.55 + 0.45 * Math.sin(time * (0.7 + depth) + i * 1.31);
    ctx.globalAlpha = (0.22 + 0.5 * depth) * tw;
    ctx.fillStyle = STAR_TINTS[i % STAR_TINTS.length];
    ctx.beginPath();
    ctx.arc(sx, sy, 0.7 + depth * 0.95, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // The parent sun: halo, core and flare spikes, drifting a breath slower
  // than the world so it reads as very far away.
  const sunX = 470 - cam.x * 0.012;
  const sunY = 26 - cam.y * 0.012;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const halo = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, 215);
  halo.addColorStop(0, 'rgba(255, 226, 168, 0.34)');
  halo.addColorStop(0.35, 'rgba(255, 196, 110, 0.13)');
  halo.addColorStop(1, 'rgba(255, 180, 90, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 215, sunY - 215, 430, 430);
  // An anamorphic streak through the core.
  const streak = ctx.createLinearGradient(sunX - 190, 0, sunX + 190, 0);
  streak.addColorStop(0, 'rgba(160, 210, 255, 0)');
  streak.addColorStop(0.5, 'rgba(190, 225, 255, 0.20)');
  streak.addColorStop(1, 'rgba(160, 210, 255, 0)');
  ctx.fillStyle = streak;
  ctx.fillRect(sunX - 190, sunY - 2.5, 380, 5);
  ctx.restore();
  // Flare spikes and the hot core.
  ctx.strokeStyle = 'rgba(255, 240, 205, 0.5)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(sunX - 44, sunY);
  ctx.lineTo(sunX + 44, sunY);
  ctx.moveTo(sunX, sunY - 44);
  ctx.lineTo(sunX, sunY + 44);
  ctx.stroke();
  const core = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, 17);
  core.addColorStop(0, 'rgba(255, 255, 248, 0.98)');
  core.addColorStop(0.55, 'rgba(255, 232, 175, 0.85)');
  core.addColorStop(1, 'rgba(255, 200, 110, 0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 17, 0, TAU);
  ctx.fill();
}

/* ------------------------------------------------------------------ */
/* The survey-route debris belt: decoration only, never simulated     */
/* ------------------------------------------------------------------ */

// Legs of the classic survey routes (sector fractions): out to the ringed
// giant, on to the forge world and the ice moon, back to the derelict and
// the comet, or up to the ocean world. Belt rocks are strewn along every
// leg, so the frames a survey actually flies are never empty of stone.
const BELT_LEGS = [
  [[0.45, 0.38], [0.55, 0.52]], // start -> Ostro, the giant
  [[0.55, 0.52], [0.68, 0.86]], // Ostro -> Anvil Prime
  [[0.68, 0.86], [0.86, 0.62]], // Anvil Prime -> Mirra
  [[0.55, 0.52], [0.30, 0.72]], // Ostro -> Kestrel Hulk
  [[0.30, 0.72], [0.10, 0.55]], // Kestrel Hulk -> the Pale Comet
  [[0.55, 0.52], [0.78, 0.16]]  // Ostro -> Thaleia
];

function drawBelt(ctx) {
  let placed = 0;
  for (const [[afx, afy], [bfx, bfy]] of BELT_LEGS) {
    const ax = afx * SECTOR.width;
    const ay = afy * SECTOR.height;
    const dx = (bfx - afx) * SECTOR.width;
    const dy = (bfy - afy) * SECTOR.height;
    const len = Math.hypot(dx, dy);
    const nx = -dy / len;
    const ny = dx / len;
    for (let i = 0; i < 52; i += 1) {
      placed += 1;
      const t = hash(placed * 3.17);
      const off = (hash(placed * 7.71) - 0.5) * 300;
      const x = ax + dx * t + nx * off;
      const y = ay + dy * t + ny * off;
      const r = 2.5 + hash(placed * 5.33) * 7.5;
      const rot = hash(placed * 9.13) * TAU;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      const g = ctx.createRadialGradient(-r * 0.4, -r * 0.4, r * 0.2, 0, 0, r * 1.3);
      g.addColorStop(0, 'rgba(168, 152, 128, 0.95)');
      g.addColorStop(0.6, 'rgba(110, 98, 84, 0.9)');
      g.addColorStop(1, 'rgba(56, 48, 40, 0.85)');
      ctx.fillStyle = g;
      ctx.beginPath();
      for (let k = 0; k < 7; k += 1) {
        const a = (k / 7) * TAU;
        const rr = r * (0.72 + hash(placed * 13.7 + k * 3.1) * 0.46);
        if (k === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
  // Fine dust motes along the same legs, for depth.
  ctx.fillStyle = 'rgba(200, 185, 160, 0.5)';
  for (let i = 0; i < 300; i += 1) {
    const [[afx, afy], [bfx, bfy]] = BELT_LEGS[Math.floor(hash(i * 1.93) * BELT_LEGS.length)];
    const t = hash(i * 4.37);
    const ax = afx * SECTOR.width;
    const ay = afy * SECTOR.height;
    const dx = (bfx - afx) * SECTOR.width;
    const dy = (bfy - afy) * SECTOR.height;
    const len = Math.hypot(dx, dy);
    const off = (hash(i * 8.51) - 0.5) * 380;
    const x = ax + dx * t + (-dy / len) * off;
    const y = ay + dy * t + (dx / len) * off;
    ctx.beginPath();
    ctx.arc(x, y, 0.8 + hash(i * 6.19) * 1.1, 0, TAU);
    ctx.fill();
  }
}

/* ------------------------------------------------------------------ */
/* Small props: fuel pods and asteroids                                */
/* ------------------------------------------------------------------ */

function drawPod(ctx, pod, time) {
  ctx.save();
  ctx.translate(pod.x, pod.y);
  const pulse = 0.5 + 0.5 * Math.sin(time * 2.6 + pod.phase);
  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, 30 + pulse * 8);
  halo.addColorStop(0, `rgba(255, 180, 84, ${0.30 + pulse * 0.18})`);
  halo.addColorStop(1, 'rgba(255, 180, 84, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(-40, -40, 80, 80);

  ctx.rotate(Math.sin(time * 1.3 + pod.phase) * 0.3);
  const body = ctx.createLinearGradient(-8, 0, 8, 0);
  body.addColorStop(0, '#8a5a24');
  body.addColorStop(0.35, '#ffc26b');
  body.addColorStop(0.6, '#ffb454');
  body.addColorStop(1, '#7c4c1c');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.roundRect(-8, -12, 16, 24, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 12, 4, 0.55)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Dark band and a glowing gauge window.
  ctx.fillStyle = '#14100a';
  ctx.fillRect(-8, -3.5, 16, 3);
  ctx.fillStyle = `rgba(160, 255, 190, ${0.55 + pulse * 0.45})`;
  ctx.beginPath();
  ctx.roundRect(-4.5, 2.5, 9, 5, 2);
  ctx.fill();
  // Blinking cap light.
  ctx.fillStyle = pulse > 0.5 ? '#fff3d6' : 'rgba(255, 200, 120, 0.35)';
  ctx.beginPath();
  ctx.arc(0, -12, 2.2, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawAsteroid(ctx, rock) {
  ctx.save();
  ctx.translate(rock.x, rock.y);
  ctx.rotate(rock.angle);
  const grad = ctx.createRadialGradient(-rock.r * 0.4, -rock.r * 0.4, rock.r * 0.2, 0, 0, rock.r * 1.25);
  grad.addColorStop(0, '#9a8b78');
  grad.addColorStop(0.55, '#6d6257');
  grad.addColorStop(1, '#38312a');
  ctx.fillStyle = grad;
  ctx.beginPath();
  for (let i = 0; i < rock.jag.length; i += 1) {
    const a = (i / rock.jag.length) * TAU;
    const rr = rock.r * rock.jag[i];
    if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  // Craters, placed by the rock's own jag so they never wander.
  ctx.fillStyle = 'rgba(30, 25, 20, 0.45)';
  for (let i = 0; i < 3; i += 1) {
    const a = hash(rock.jag[i] * 91 + i * 7) * TAU;
    const d = rock.r * 0.42;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * d, Math.sin(a) * d, rock.r * (0.14 + hash(rock.jag[i] * 57) * 0.1), 0, TAU);
    ctx.fill();
  }
  // Lit rim on the upper-left edge.
  ctx.strokeStyle = 'rgba(230, 220, 200, 0.28)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < rock.jag.length; i += 1) {
    const a = (i / rock.jag.length) * TAU;
    if (a < Math.PI * 0.55 || a > Math.PI * 1.35) continue;
    const rr = rock.r * rock.jag[i];
    if (i === 0 || a - TAU / rock.jag.length < Math.PI * 0.55) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.stroke();
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* The seven bodies                                                    */
/* ------------------------------------------------------------------ */

// Per-kind atmosphere colour and the lit-side rim colour.
const BODY_GLOW = {
  giant: 'rgba(255, 176, 92, ',
  ocean: 'rgba(96, 190, 255, ',
  ember: 'rgba(255, 110, 50, ',
  ice: 'rgba(180, 225, 255, ',
  forge: 'rgba(255, 150, 70, ',
  comet: 'rgba(190, 230, 255, ',
  station: 'rgba(160, 190, 230, '
};

function atmosphere(ctx, body, r) {
  const g = ctx.createRadialGradient(0, 0, r * 0.92, 0, 0, r * 1.55);
  g.addColorStop(0, BODY_GLOW[body.kind] + '0.30)');
  g.addColorStop(0.55, BODY_GLOW[body.kind] + '0.10)');
  g.addColorStop(1, BODY_GLOW[body.kind] + '0)');
  ctx.fillStyle = g;
  ctx.fillRect(-r * 1.6, -r * 1.6, r * 3.2, r * 3.2);
}

function terminator(ctx, r) {
  // Soft night side falling away to the lower right.
  const g = ctx.createRadialGradient(-r * 0.45, -r * 0.45, r * 0.35, r * 0.25, r * 0.3, r * 1.75);
  g.addColorStop(0, 'rgba(2, 4, 12, 0)');
  g.addColorStop(0.62, 'rgba(2, 4, 12, 0)');
  g.addColorStop(1, 'rgba(2, 4, 12, 0.58)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();
  // Rim light on the lit limb.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.20)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, r - 0.8, Math.PI * 0.72, Math.PI * 1.42);
  ctx.stroke();
}

function disc(ctx, r, stops) {
  const g = ctx.createRadialGradient(-r * 0.38, -r * 0.38, r * 0.15, 0, 0, r * 1.05);
  for (const [at, colour] of stops) g.addColorStop(at, colour);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();
}

function paintGiant(ctx, body, r, time) {
  // Ring, back half — in front half is repainted after the disc.
  const ring = (front) => {
    ctx.save();
    ctx.rotate(-0.32);
    const passes = [
      [r * 0.30, front ? 'rgba(226, 192, 138, 0.50)' : 'rgba(226, 192, 138, 0.30)'],
      [r * 0.17, front ? 'rgba(248, 224, 178, 0.65)' : 'rgba(248, 224, 178, 0.38)'],
      [r * 0.07, front ? 'rgba(190, 148, 96, 0.55)' : 'rgba(190, 148, 96, 0.30)']
    ];
    for (const [w, colour] of passes) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = w;
      ctx.beginPath();
      if (front) ctx.ellipse(0, 0, r * 1.58, r * 0.44, 0, Math.PI * 0.06, Math.PI * 0.94);
      else ctx.ellipse(0, 0, r * 1.58, r * 0.44, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  };
  ring(false);
  const bands = ['#d99a52', '#f0cd96', '#b57a3e', '#ecca9e', '#c98d4e', '#e2b478', '#a96f38', '#efd3a0'];
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.clip();
  const base = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.2, 0, 0, r * 1.1);
  base.addColorStop(0, '#f4d9a8');
  base.addColorStop(1, '#9c652f');
  ctx.fillStyle = base;
  ctx.fillRect(-r, -r, 2 * r, 2 * r);
  bands.forEach((tone, i) => {
    const bandY = -r + (i * 2 * r) / bands.length;
    const h = (2 * r) / bands.length;
    ctx.fillStyle = tone;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.moveTo(-r, bandY);
    for (let x = -r; x <= r; x += r / 6) {
      ctx.lineTo(x, bandY + Math.sin(x * 0.02 + time * 0.25 + i * 1.9) * 2.6);
    }
    ctx.lineTo(r, bandY + h + 3);
    ctx.lineTo(-r, bandY + h + 3);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  });
  // The great storm spot.
  const spot = ctx.createRadialGradient(r * 0.28, r * 0.2, 2, r * 0.28, r * 0.2, r * 0.26);
  spot.addColorStop(0, 'rgba(255, 214, 160, 0.85)');
  spot.addColorStop(0.6, 'rgba(214, 110, 52, 0.55)');
  spot.addColorStop(1, 'rgba(214, 110, 52, 0)');
  ctx.fillStyle = spot;
  ctx.beginPath();
  ctx.ellipse(r * 0.28, r * 0.2, r * 0.27, r * 0.14, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  terminator(ctx, r);
  ring(true);
}

function paintOcean(ctx, body, r, time) {
  disc(ctx, r, [[0, '#8fdcff'], [0.45, '#2f8fe0'], [0.8, '#14579f'], [1, '#0a3568']]);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.clip();
  // Shallow seas glowing through the blue.
  ctx.fillStyle = 'rgba(120, 230, 220, 0.20)';
  for (const [cx, cy, cr] of [[-0.25, 0.3, 0.34], [0.4, -0.05, 0.26], [0.05, -0.5, 0.2]]) {
    ctx.beginPath();
    ctx.ellipse(cx * r, cy * r, cr * r, cr * r * 0.62, 0.4, 0, TAU);
    ctx.fill();
  }
  // Cloud swirls drifting slowly over the face.
  for (let i = 0; i < 5; i += 1) {
    const cx = Math.sin(time * 0.11 + i * 2.3) * r * 0.34;
    const cy = -r * 0.52 + i * r * 0.27;
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.16 + 0.1 * Math.sin(i * 3.1)})`;
    ctx.lineWidth = r * 0.075;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, r * (0.2 + (i % 3) * 0.07), 0.5 + i, 2.2 + i * 0.7);
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
  // Specular shine, upper left.
  const spec = ctx.createRadialGradient(-r * 0.42, -r * 0.46, 2, -r * 0.42, -r * 0.46, r * 0.62);
  spec.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
  spec.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = spec;
  ctx.fillRect(-r, -r, 2 * r, 2 * r);
  ctx.restore();
  terminator(ctx, r);
}

function paintEmber(ctx, body, r, time) {
  disc(ctx, r, [[0, '#6b4436'], [0.5, '#3c2320'], [1, '#150c10']]);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.clip();
  // Cooling plates of darker basalt.
  ctx.fillStyle = 'rgba(12, 7, 9, 0.5)';
  for (const [cx, cy, cr] of [[-0.35, -0.3, 0.3], [0.3, 0.42, 0.36], [0.45, -0.35, 0.22]]) {
    ctx.beginPath();
    ctx.ellipse(cx * r, cy * r, cr * r, cr * r * 0.7, 0.8, 0, TAU);
    ctx.fill();
  }
  // Lava seams: a wide hot glow, then a bright core line.
  const seams = [
    [-0.62, -0.2, -0.1, 0.08, 0.42, 0.02], [0.08, -0.62, 0.3, -0.12, 0.56, 0.3],
    [-0.42, 0.52, 0.04, 0.4, 0.52, 0.62], [-0.15, -0.55, -0.3, -0.05, -0.58, 0.3]
  ];
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const pass of [[5.2, 'rgba(255, 90, 31, 0.5)'], [2.2, '#ff8a3c'], [1, '#ffd9a0']]) {
    ctx.strokeStyle = pass[1];
    ctx.lineWidth = pass[0];
    ctx.shadowColor = '#ff5a1f';
    ctx.shadowBlur = pass[0] === 5.2 ? 12 : 6;
    for (const s of seams) {
      ctx.beginPath();
      ctx.moveTo(s[0] * r, s[1] * r);
      ctx.lineTo(s[2] * r, s[3] * r);
      ctx.lineTo(s[4] * r, s[5] * r);
      ctx.stroke();
    }
  }
  ctx.shadowBlur = 0;
  // Ember pools breathing with the heat.
  for (let i = 0; i < 4; i += 1) {
    const a = body.phase + i * 1.9;
    const px = Math.cos(a) * r * 0.5;
    const py = Math.sin(a) * r * 0.5;
    const glow = 0.5 + 0.5 * Math.sin(time * 1.8 + i * 2.2);
    const g = ctx.createRadialGradient(px, py, 0, px, py, r * 0.2);
    g.addColorStop(0, `rgba(255, 170, 70, ${0.5 + glow * 0.4})`);
    g.addColorStop(1, 'rgba(255, 110, 40, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(px - r * 0.2, py - r * 0.2, r * 0.4, r * 0.4);
  }
  ctx.restore();
  terminator(ctx, r);
}

function paintIce(ctx, body, r, time) {
  disc(ctx, r, [[0, '#ffffff'], [0.5, '#cfe8f5'], [0.85, '#84a9c4'], [1, '#5d82a0']]);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.clip();
  // Craters with a lit rim.
  for (const [cx, cy, cr] of [[-0.3, 0.12, 0.17], [0.36, -0.26, 0.12], [0.08, 0.46, 0.1], [-0.5, -0.35, 0.09]]) {
    ctx.fillStyle = 'rgba(96, 132, 162, 0.5)';
    ctx.beginPath();
    ctx.arc(cx * r, cy * r, cr * r, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(cx * r, cy * r, cr * r, Math.PI * 0.8, Math.PI * 1.5);
    ctx.stroke();
  }
  // Fracture lines in pale cyan.
  ctx.strokeStyle = 'rgba(140, 200, 235, 0.5)';
  ctx.lineWidth = 1.2;
  for (const s of [[-0.7, 0.2, -0.2, 0.05, 0.3, 0.2], [0.1, -0.7, 0.25, -0.2, 0.15, 0.35], [-0.45, -0.5, -0.1, -0.15, -0.35, 0.3]]) {
    ctx.beginPath();
    ctx.moveTo(s[0] * r, s[1] * r);
    ctx.lineTo(s[2] * r, s[3] * r);
    ctx.lineTo(s[4] * r, s[5] * r);
    ctx.stroke();
  }
  // Glints that catch the light as the world turns.
  for (let i = 0; i < 6; i += 1) {
    const gx = (hash(body.phase * 31 + i * 7) - 0.5) * 1.4 * r;
    const gy = (hash(body.phase * 47 + i * 11) - 0.5) * 1.4 * r;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * 1.4 + i * 1.7 + body.phase));
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.75 * tw})`;
    ctx.lineWidth = 1.2;
    const s = 4 + tw * 4;
    ctx.beginPath();
    ctx.moveTo(gx - s, gy);
    ctx.lineTo(gx + s, gy);
    ctx.moveTo(gx, gy - s);
    ctx.lineTo(gx, gy + s);
    ctx.stroke();
  }
  ctx.restore();
  terminator(ctx, r);
}

function paintForge(ctx, body, r, time) {
  disc(ctx, r, [[0, '#a89a86'], [0.5, '#6e6355'], [1, '#2e2a24']]);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.clip();
  // Iron-dark patches and strata.
  ctx.fillStyle = 'rgba(24, 20, 16, 0.45)';
  for (const [cx, cy, cr] of [[-0.3, -0.35, 0.3], [0.42, 0.3, 0.26], [-0.1, 0.5, 0.2]]) {
    ctx.beginPath();
    ctx.ellipse(cx * r, cy * r, cr * r, cr * r * 0.66, 0.5, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(210, 195, 170, 0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.arc(0, r * 1.15, r * (0.75 + i * 0.22), Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }
  // Forge vents breathing orange light.
  for (let i = 0; i < 5; i += 1) {
    const a = body.phase + i * 1.35;
    const px = Math.cos(a) * r * 0.55;
    const py = Math.sin(a) * r * 0.55;
    const glow = 0.55 + 0.45 * Math.sin(time * 2.1 + i * 2.6);
    const g = ctx.createRadialGradient(px, py, 0, px, py, r * 0.17);
    g.addColorStop(0, `rgba(255, 196, 92, ${0.65 + glow * 0.35})`);
    g.addColorStop(0.5, `rgba(255, 130, 40, ${0.4 * glow})`);
    g.addColorStop(1, 'rgba(255, 110, 40, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(px - r * 0.17, py - r * 0.17, r * 0.34, r * 0.34);
    ctx.fillStyle = '#ffe9bb';
    ctx.beginPath();
    ctx.arc(px, py, r * 0.028, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  terminator(ctx, r);
}

function paintComet(ctx, body, r, time) {
  // Two layered tails: a wide dust fan and a narrow bright streamer.
  const flick = 1 + Math.sin(time * 2.3 + body.phase) * 0.05;
  const fan = ctx.createLinearGradient(0, 0, -r * 5.2 * flick, -r * 1.6);
  fan.addColorStop(0, 'rgba(190, 230, 255, 0)');
  fan.addColorStop(1, 'rgba(190, 230, 255, 0.34)');
  ctx.fillStyle = fan;
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.8);
  ctx.lineTo(-r * 5.2 * flick, -r * 2.1);
  ctx.lineTo(-r * 5.2 * flick, r * 0.8);
  ctx.lineTo(0, r * 0.8);
  ctx.closePath();
  ctx.fill();
  const jet = ctx.createLinearGradient(0, 0, -r * 4.2 * flick, -r * 1.1);
  jet.addColorStop(0, 'rgba(225, 245, 255, 0)');
  jet.addColorStop(1, 'rgba(225, 245, 255, 0.55)');
  ctx.fillStyle = jet;
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.34);
  ctx.lineTo(-r * 4.2 * flick, -r * 1.35);
  ctx.lineTo(-r * 4.2 * flick, -r * 0.5);
  ctx.lineTo(0, r * 0.34);
  ctx.closePath();
  ctx.fill();
  // Shed glass sparkling along the tail.
  for (let i = 0; i < 9; i += 1) {
    const t = fract(hash(body.phase * 13 + i * 3.3) + time * 0.03);
    const px = -t * r * 4.4;
    const py = -t * r * 1.05 + Math.sin(i * 4.1) * r * 0.3;
    ctx.fillStyle = `rgba(220, 242, 255, ${0.65 * (1 - t)})`;
    ctx.beginPath();
    ctx.arc(px, py, 1.6, 0, TAU);
    ctx.fill();
  }
  // Coma glow, then the icy head.
  const coma = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 2.1);
  coma.addColorStop(0, 'rgba(200, 235, 255, 0.4)');
  coma.addColorStop(1, 'rgba(200, 235, 255, 0)');
  ctx.fillStyle = coma;
  ctx.fillRect(-r * 2.1, -r * 2.1, r * 4.2, r * 4.2);
  disc(ctx, r, [[0, '#ffffff'], [0.55, '#cfe6f2'], [1, '#7ea6bf']]);
  ctx.fillStyle = 'rgba(110, 150, 175, 0.5)';
  for (const [cx, cy, cr] of [[-0.25, 0.2, 0.14], [0.3, -0.15, 0.1]]) {
    ctx.beginPath();
    ctx.arc(cx * r, cy * r, cr * r, 0, TAU);
    ctx.fill();
  }
}

function paintStation(ctx, body, r, time) {
  ctx.save();
  ctx.rotate(body.phase + time * 0.05);
  // Solar wings: gradient panels with a grid of cells.
  for (const side of [-1, 1]) {
    const px = side * r * 1.06;
    const panel = ctx.createLinearGradient(px - r * 0.26, 0, px + r * 0.26, 0);
    panel.addColorStop(0, '#2c5f9e');
    panel.addColorStop(0.5, '#7db4ea');
    panel.addColorStop(1, '#274f83');
    ctx.fillStyle = panel;
    ctx.fillRect(px - r * 0.26, -r * 0.34, r * 0.52, r * 0.68);
    ctx.strokeStyle = 'rgba(10, 20, 40, 0.6)';
    ctx.lineWidth = 1;
    for (let gx = 1; gx < 4; gx += 1) {
      ctx.beginPath();
      ctx.moveTo(px - r * 0.26 + gx * r * 0.13, -r * 0.34);
      ctx.lineTo(px - r * 0.26 + gx * r * 0.13, r * 0.34);
      ctx.stroke();
    }
    for (let gy = 1; gy < 3; gy += 1) {
      ctx.beginPath();
      ctx.moveTo(px - r * 0.26, -r * 0.34 + gy * r * 0.23);
      ctx.lineTo(px + r * 0.26, -r * 0.34 + gy * r * 0.23);
      ctx.stroke();
    }
  }
  // Truss arms and the cross spar.
  const metal = ctx.createLinearGradient(0, -r, 0, r);
  metal.addColorStop(0, '#c3cedd');
  metal.addColorStop(0.5, '#8b99ae');
  metal.addColorStop(1, '#525f70');
  ctx.fillStyle = metal;
  ctx.fillRect(-r, -r * 0.13, 2 * r, r * 0.26);
  ctx.fillRect(-r * 0.13, -r, r * 0.26, 2 * r);
  // Hub with a lit ring and a breathing beacon.
  const hub = ctx.createRadialGradient(-r * 0.1, -r * 0.1, 2, 0, 0, r * 0.38);
  hub.addColorStop(0, '#d7e0ec');
  hub.addColorStop(1, '#5d6a7d');
  ctx.fillStyle = hub;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.36, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(220, 232, 248, 0.5)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  const beacon = 0.5 + 0.5 * Math.sin(time * 3.2 + body.phase);
  ctx.fillStyle = `rgba(255, 190, 90, ${0.45 + beacon * 0.55})`;
  ctx.shadowColor = '#ffb454';
  ctx.shadowBlur = 6 + beacon * 8;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.1, 0, TAU);
  ctx.fill();
  ctx.shadowBlur = 0;
  // Window lights along the spar.
  ctx.fillStyle = 'rgba(190, 225, 255, 0.85)';
  for (const wx of [-0.7, -0.45, 0.45, 0.7]) {
    ctx.fillRect(wx * r - 1.6, -1.6, 3.2, 3.2);
  }
  ctx.restore();
}

const PAINTERS = {
  giant: paintGiant, ocean: paintOcean, ember: paintEmber, ice: paintIce,
  forge: paintForge, comet: paintComet, station: paintStation
};

function drawBody(ctx, body, time) {
  const { x, y, radius: r } = body;
  ctx.save();
  ctx.translate(x, y);
  atmosphere(ctx, body, r);
  if (body.kind === 'station') {
    paintStation(ctx, body, r, time);
  } else {
    PAINTERS[body.kind](ctx, body, r, time);
  }
  ctx.restore();

  // The chart ring: a slow-rotating dashed orbit, green once charted.
  ctx.save();
  ctx.translate(x, y);
  const ringR = r + SCAN.range * 0.45;
  ctx.strokeStyle = body.charted ? 'rgba(123, 227, 168, 0.75)' : 'rgba(255, 180, 84, 0.5)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash(body.charted ? [] : [7, 9]);
  ctx.lineDashOffset = -time * 14;
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  if (body.charted) {
    // A small sealed badge at the ring's top-right.
    const bx = Math.cos(-0.7) * ringR;
    const by = Math.sin(-0.7) * ringR;
    ctx.fillStyle = '#123324';
    ctx.strokeStyle = PALETTE.good;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(bx, by, 8.5, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = PALETTE.good;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx - 4, by + 0.5);
    ctx.lineTo(bx - 1.2, by + 3.6);
    ctx.lineTo(bx + 4.4, by - 3.4);
    ctx.stroke();
  }
  if (!body.charted && body.scan > 0) {
    // Scan in progress: a glowing progress arc, a pulse ring, converging sparks.
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 5;
    ctx.shadowColor = '#ffb454';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(0, 0, r + 12, -Math.PI / 2, -Math.PI / 2 + body.scan * TAU);
    ctx.stroke();
    ctx.shadowBlur = 0;
    const pulse = fract(time * 0.55);
    ctx.strokeStyle = `rgba(127, 212, 255, ${0.5 * (1 - pulse)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r + 14 + pulse * (ringR - r - 14), 0, TAU);
    ctx.stroke();
    for (let i = 0; i < 12; i += 1) {
      const a = i / 12 * TAU + time * 1.6;
      const rr = ringR - fract(time * 0.8 + i * 0.173) * (ringR - r - 16);
      ctx.fillStyle = 'rgba(160, 225, 255, 0.8)';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, 2, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();

  // Name plate: a small dark pill with a status dot.
  ctx.font = '600 14px ' + FONT;
  const label = body.charted ? `${body.name} — CHARTED` : body.name;
  const tw = ctx.measureText(label).width;
  const px = x - tw / 2 - 16;
  const py = y + r + 16;
  ctx.fillStyle = 'rgba(5, 9, 18, 0.72)';
  ctx.strokeStyle = 'rgba(140, 180, 255, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(px, py, tw + 32, 24, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = body.charted ? PALETTE.good : PALETTE.accent;
  ctx.beginPath();
  ctx.arc(px + 11, py + 12, 3.4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = body.charted ? PALETTE.good : PALETTE.text;
  ctx.textAlign = 'left';
  ctx.fillText(label, px + 19, py + 16.5);
}

/* ------------------------------------------------------------------ */
/* The ship, with a fading engine trail and thrust sparks              */
/* ------------------------------------------------------------------ */

// Frame-to-frame paint state (trail points in world space). Reset whenever
// the world clock runs backwards, which is how a fresh sector announces itself.
const fx = { lastTime: -1, trail: [] };

function updateFx(world) {
  if (world.time < fx.lastTime - 0.001) fx.trail.length = 0;
  const dt = Math.min(0.06, Math.max(0, world.time - fx.lastTime));
  fx.lastTime = world.time;
  const ship = world.ship;
  if (dt > 0) {
    fx.trail.push({ x: ship.x - Math.cos(ship.angle) * 13, y: ship.y - Math.sin(ship.angle) * 13, age: 0 });
    if (fx.trail.length > 90) fx.trail.shift();
  }
  for (const p of fx.trail) p.age += dt;
  while (fx.trail.length && fx.trail[0].age > 0.65) fx.trail.shift();
}

function drawTrail(ctx) {
  for (const p of fx.trail) {
    const k = 1 - p.age / 0.65;
    ctx.fillStyle = `rgba(120, 200, 255, ${0.20 * k})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 1 + 4.5 * k, 0, TAU);
    ctx.fill();
  }
}

function drawShip(ctx, world) {
  const ship = world.ship;
  const time = world.time;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  // Painted larger than its collision radius: the Vela is the hero of every
  // frame and should read at a glance, flame and all.
  ctx.scale(1.3, 1.3);

  if (ship.thrusting) {
    const flame = ship.boosting ? 34 : 22;
    const flicker = 1 + Math.sin(time * 43) * 0.16 + Math.sin(time * 29) * 0.08;
    const len = flame * flicker;
    // Engine glow halo.
    const glow = ctx.createRadialGradient(-11, 0, 0, -11, 0, len * 1.15);
    glow.addColorStop(0, 'rgba(255, 170, 80, 0.40)');
    glow.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-11 - len * 1.15, -len * 1.15, len * 2.3, len * 2.3);
    // Three nested flame tongues: outer orange, mid gold, white core.
    const tongues = [
      [1, 5.6, 'rgba(255, 104, 32, 0.55)'],
      [0.68, 3.8, 'rgba(255, 178, 64, 0.85)'],
      [0.4, 2, 'rgba(255, 244, 214, 0.95)']
    ];
    for (const [scale, half, colour] of tongues) {
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.moveTo(-10, -half);
      ctx.quadraticCurveTo(-10 - len * scale * 0.6, 0, -10 - len * scale, 0);
      ctx.quadraticCurveTo(-10 - len * scale * 0.6, 0, -10, half);
      ctx.closePath();
      ctx.fill();
    }
    // Sparks spat from the nozzle, placed by the clock so any single frame
    // (a screenshot, say) still shows the drive working.
    for (let i = 0; i < 9; i += 1) {
      const age = fract(time * 5.2 + i * 0.381);
      const sx = -12 - age * (len + 34);
      const sy = Math.sin(i * 12.9 + Math.floor(time * 5.2 + i * 0.381) * 7) * (2 + age * 6);
      ctx.fillStyle = `rgba(255, ${Math.round(190 - age * 90)}, 90, ${0.75 * (1 - age)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 2.1 * (1 - age) + 0.5, 0, TAU);
      ctx.fill();
    }
  }

  const flickerHull = world.invulnerable > 0 && Math.floor(time * 12) % 2 === 0;
  // Wings first, under the fuselage.
  ctx.fillStyle = flickerHull ? '#7d94b5' : '#8298b8';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, side * 4);
    ctx.lineTo(-13, side * 15);
    ctx.lineTo(-15.5, side * 15.5);
    ctx.lineTo(-14, side * 6);
    ctx.lineTo(-7, side * 2.5);
    ctx.closePath();
    ctx.fill();
    // Wing accent stripe and a blinking tip light.
    ctx.fillStyle = PALETTE.accent;
    ctx.fillRect(-13.5, side * 12.4 - 1, 7, 2);
    ctx.fillStyle = side < 0 ? '#ff6b5e' : '#7be3a8';
    ctx.globalAlpha = Math.sin(time * 4.4) > 0 ? 0.95 : 0.3;
    ctx.beginPath();
    ctx.arc(-14.5, side * 15, 1.7, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = flickerHull ? '#7d94b5' : '#8298b8';
  }
  // Fuselage with a lit-to-shaded metal gradient.
  const hullGrad = ctx.createLinearGradient(0, -8, 0, 8);
  hullGrad.addColorStop(0, flickerHull ? '#a9bedd' : '#f7fafd');
  hullGrad.addColorStop(0.5, flickerHull ? '#8fa8c8' : '#c9d6e8');
  hullGrad.addColorStop(1, flickerHull ? '#5f7699' : '#7186a3');
  ctx.fillStyle = hullGrad;
  ctx.beginPath();
  ctx.moveTo(19, 0);
  ctx.quadraticCurveTo(10, -5.4, -4, -5.8);
  ctx.lineTo(-11, -4.2);
  ctx.quadraticCurveTo(-8, 0, -11, 4.2);
  ctx.lineTo(-4, 5.8);
  ctx.quadraticCurveTo(10, 5.4, 19, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(8, 14, 26, 0.55)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Spine line and the glowing cockpit.
  ctx.strokeStyle = 'rgba(70, 92, 122, 0.6)';
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-8, 0);
  ctx.stroke();
  const canopy = ctx.createRadialGradient(5.5, -1, 0.5, 5.5, 0, 5);
  canopy.addColorStop(0, '#ffffff');
  canopy.addColorStop(0.45, '#aee6ff');
  canopy.addColorStop(1, 'rgba(43, 127, 212, 0.9)');
  ctx.fillStyle = canopy;
  ctx.shadowColor = '#7fd4ff';
  ctx.shadowBlur = 7;
  ctx.beginPath();
  ctx.ellipse(5.5, 0, 5, 3.1, 0, 0, TAU);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* HUD                                                                 */
/* ------------------------------------------------------------------ */

function panel(ctx, x, y, w, h) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(13, 22, 42, 0.88)');
  g.addColorStop(1, 'rgba(6, 10, 20, 0.84)');
  ctx.fillStyle = g;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
  // A hairline of light along the top edge.
  ctx.strokeStyle = 'rgba(190, 220, 255, 0.20)';
  ctx.beginPath();
  ctx.moveTo(x + 10, y + 0.5);
  ctx.lineTo(x + w - 10, y + 0.5);
  ctx.stroke();
}

function gauge(ctx, x, y, w, label, valueText, frac, stops, warn) {
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '700 10.5px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 5);
  ctx.fillStyle = warn ? PALETTE.bad : PALETTE.text;
  ctx.font = '700 12.5px ' + FONT;
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + w, y - 4);
  ctx.textAlign = 'left';
  // Track, gradient fill, segment ticks.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 11, 5.5);
  ctx.fill();
  const fw = Math.max(0, Math.min(1, frac)) * w;
  if (fw > 2) {
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, stops[0]);
    g.addColorStop(1, stops[1]);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(x, y, fw, 11, 5.5);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(5, 8, 14, 0.5)';
  for (let i = 1; i < 10; i += 1) ctx.fillRect(x + (w / 10) * i - 0.5, y + 1.5, 1, 8);
  ctx.strokeStyle = 'rgba(160, 195, 240, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, 11, 5.5);
  ctx.stroke();
}

function drawHud(ctx, world) {
  // Ship's systems, top-left in one panel.
  const px = 16;
  const py = 16;
  const pw = 258;
  panel(ctx, px, py, pw, 158);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = '700 10.5px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText('I S V   V E L A  —  S Y S T E M S', px + 14, py + 19);
  gauge(ctx, px + 14, py + 40, pw - 28, 'FUEL', `${Math.round(world.fuel)} / ${FUEL.max}`,
    world.fuel / FUEL.max, world.fuel < 25 ? ['#ff9a7a', '#e33f2e'] : ['#ffd27a', '#ff8a3c'], world.fuel < 25);
  gauge(ctx, px + 14, py + 76, pw - 28, 'HULL', `${Math.max(0, Math.round(world.hull))}%`,
    world.hull / 100, world.hull < 35 ? ['#ff9a7a', '#e33f2e'] : ['#a5f0c5', '#2fbf71'], world.hull < 35);
  // Data readout.
  ctx.fillStyle = PALETTE.accent;
  ctx.save();
  ctx.translate(px + 19, py + 108);
  ctx.rotate(Math.PI / 4);
  ctx.fillRect(-4.4, -4.4, 8.8, 8.8);
  ctx.restore();
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '700 10.5px ' + FONT;
  ctx.fillText('DATA BANKED', px + 32, py + 112);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '700 14px ' + FONT;
  ctx.textAlign = 'right';
  ctx.fillText(`${world.data}`, px + pw - 14, py + 113);
  ctx.textAlign = 'left';
  // Chart progress as seven pips.
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '700 10.5px ' + FONT;
  ctx.fillText('CHARTED', px + 14, py + 138);
  world.bodies.forEach((body, i) => {
    const cx = px + 84 + i * 19;
    const cy = py + 134;
    if (body.charted) {
      ctx.fillStyle = PALETTE.good;
      ctx.shadowColor = PALETTE.good;
      ctx.shadowBlur = 5;
      ctx.beginPath();
      ctx.arc(cx, cy, 5.5, 0, TAU);
      ctx.fill();
      ctx.shadowBlur = 0;
    } else {
      ctx.strokeStyle = 'rgba(200, 215, 240, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, 5.5, 0, TAU);
      ctx.stroke();
    }
  });
  ctx.fillStyle = PALETTE.text;
  ctx.font = '700 12.5px ' + FONT;
  ctx.textAlign = 'right';
  ctx.fillText(`${world.chartedCount}/${world.bodies.length}`, px + pw - 14, py + 139);
  ctx.textAlign = 'left';
  if (world.scooping) {
    ctx.fillStyle = PALETTE.good;
    ctx.font = '700 12px ' + FONT;
    const dots = '.'.repeat(1 + Math.floor(world.time * 2) % 3);
    ctx.fillText(`SCOOPING HYDROGEN${dots}`, px + 14, py + 176);
  }

  // Discovery log, the captain's page down the right side.
  const entries = world.log.slice(-6);
  const panelW = 356;
  const panelX = VIEW.width - panelW - 16;
  panel(ctx, panelX, 16, panelW, 36 + entries.length * 34);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = '700 11px ' + FONT;
  ctx.fillText('D I S C O V E R Y   L O G', panelX + 14, 37);
  ctx.strokeStyle = 'rgba(140, 180, 255, 0.25)';
  ctx.beginPath();
  ctx.moveTo(panelX + 14, 46);
  ctx.lineTo(panelX + panelW - 14, 46);
  ctx.stroke();
  ctx.font = '12.5px ' + FONT;
  entries.forEach((entry, i) => {
    const latest = i === entries.length - 1;
    if (latest) {
      ctx.fillStyle = PALETTE.accent;
      ctx.fillRect(panelX + 14, 58 + i * 34, 3, 26);
    }
    ctx.fillStyle = latest ? PALETTE.text : PALETTE.muted;
    wrapText(ctx, entry.text, panelX + 26, 66 + i * 34, panelW - 40, 15, 2);
  });

  // Sector minimap.
  const mapW = 212;
  const mapH = 158;
  const mapX = VIEW.width - mapW - 16;
  const mapY = VIEW.height - mapH - 16;
  panel(ctx, mapX, mapY, mapW, mapH);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '700 10px ' + FONT;
  ctx.fillText('S E C T O R   M A P', mapX + 12, mapY + 17);
  const ix = mapX + 12;
  const iy = mapY + 26;
  const iw = mapW - 24;
  const ih = mapH - 38;
  ctx.strokeStyle = 'rgba(140, 180, 255, 0.13)';
  ctx.lineWidth = 1;
  for (let gx = 1; gx < 4; gx += 1) {
    ctx.beginPath();
    ctx.moveTo(ix + (iw / 4) * gx, iy);
    ctx.lineTo(ix + (iw / 4) * gx, iy + ih);
    ctx.stroke();
  }
  for (let gy = 1; gy < 3; gy += 1) {
    ctx.beginPath();
    ctx.moveTo(ix, iy + (ih / 3) * gy);
    ctx.lineTo(ix + iw, iy + (ih / 3) * gy);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(140, 180, 255, 0.28)';
  ctx.strokeRect(ix, iy, iw, ih);
  // The camera's window on the sector.
  const cam = cameraFor(world);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.30)';
  ctx.strokeRect(
    ix + (cam.x / SECTOR.width) * iw, iy + (cam.y / SECTOR.height) * ih,
    (cam.w / SECTOR.width) * iw, (cam.h / SECTOR.height) * ih
  );
  for (const body of world.bodies) {
    const bx = ix + (body.x / SECTOR.width) * iw;
    const by = iy + (body.y / SECTOR.height) * ih;
    ctx.fillStyle = body.charted ? PALETTE.good : PALETTE.accent;
    ctx.beginPath();
    ctx.arc(bx, by, 3.4, 0, TAU);
    ctx.fill();
    if (!body.charted) {
      ctx.strokeStyle = 'rgba(255, 180, 84, 0.4)';
      ctx.beginPath();
      ctx.arc(bx, by, 6, 0, TAU);
      ctx.stroke();
    }
  }
  // The ship: a pulsing ring and a heading triangle.
  const sx = ix + (world.ship.x / SECTOR.width) * iw;
  const sy = iy + (world.ship.y / SECTOR.height) * ih;
  const pulse = fract(world.time * 0.8);
  ctx.strokeStyle = `rgba(255, 255, 255, ${0.55 * (1 - pulse)})`;
  ctx.beginPath();
  ctx.arc(sx, sy, 3 + pulse * 7, 0, TAU);
  ctx.stroke();
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(world.ship.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(5.5, 0);
  ctx.lineTo(-4, -3.4);
  ctx.lineTo(-4, 3.4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Controls, in a quiet pill along the bottom.
  const hint = 'W thrust · A/D turn · S brake · SHIFT boost · E scan · click: set nav mark';
  ctx.font = '12.5px ' + FONT;
  const hw = ctx.measureText(hint).width + 36;
  const hx = (VIEW.width - hw) / 2;
  ctx.fillStyle = 'rgba(6, 10, 20, 0.66)';
  ctx.strokeStyle = 'rgba(140, 180, 255, 0.18)';
  ctx.beginPath();
  ctx.roundRect(hx, VIEW.height - 38, hw, 26, 13);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'center';
  ctx.fillText(hint, VIEW.width / 2, VIEW.height - 20.5);
  ctx.textAlign = 'left';
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = text.split(' ');
  let line = '';
  let lines = 0;
  for (const word of words) {
    const test = line === '' ? word : `${line} ${word}`;
    if (ctx.measureText(test).width > maxWidth && line !== '') {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines += 1;
      if (lines >= maxLines) return;
      line = word;
    } else {
      line = test;
    }
  }
  if (lines < maxLines) ctx.fillText(line, x, y + lines * lineHeight);
}

/* ------------------------------------------------------------------ */
/* Title and end screens                                               */
/* ------------------------------------------------------------------ */

/** A big decorative world hanging in the corner of a veil screen. */
function backdropPlanet(ctx, kind, cx, cy, r) {
  ctx.save();
  ctx.translate(cx, cy);
  const fake = { kind, phase: 1.3, charted: false, scan: 0 };
  atmosphere(ctx, fake, r);
  if (kind === 'giant') paintGiant(ctx, fake, r, 2.5);
  else if (kind === 'ocean') paintOcean(ctx, fake, r, 2.5);
  else paintEmber(ctx, fake, r, 2.5);
  ctx.restore();
}

function veil(ctx, world, kind, title, lines, accent, prompt) {
  const shade = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  shade.addColorStop(0, 'rgba(3, 5, 12, 0.42)');
  shade.addColorStop(0.55, 'rgba(3, 5, 12, 0.58)');
  shade.addColorStop(1, 'rgba(2, 3, 9, 0.82)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  if (kind === 'giant') backdropPlanet(ctx, 'giant', VIEW.width * 0.90, VIEW.height * 1.07, 305);
  else if (kind === 'ocean') backdropPlanet(ctx, 'ocean', VIEW.width * 0.90, VIEW.height * 1.08, 288);
  else if (kind === 'ember') backdropPlanet(ctx, 'ember', VIEW.width * 0.05, VIEW.height * 1.12, 268);

  ctx.textAlign = 'center';
  // Eyebrow line above the title.
  ctx.fillStyle = PALETTE.accent;
  ctx.font = '700 12.5px ' + FONT;
  try { ctx.letterSpacing = '5px'; } catch { /* older engines: no tracking */ }
  ctx.fillText('I S V   V E L A   ·   S E C T O R   S U R V E Y', VIEW.width / 2, 168);
  // The title itself, gradient-filled with a coloured bloom.
  const tg = ctx.createLinearGradient(0, 196, 0, 268);
  tg.addColorStop(0, '#ffffff');
  tg.addColorStop(0.55, '#cfe2ff');
  tg.addColorStop(1, accent);
  ctx.font = '800 76px ' + FONT;
  try { ctx.letterSpacing = '4px'; } catch { /* older engines: no tracking */ }
  ctx.shadowColor = accent;
  ctx.shadowBlur = 30;
  ctx.fillStyle = tg;
  ctx.fillText(title, VIEW.width / 2, 262);
  ctx.shadowBlur = 0;
  try { ctx.letterSpacing = '0px'; } catch { /* older engines: no tracking */ }
  // A rule under the title.
  const rule = ctx.createLinearGradient(VIEW.width / 2 - 190, 0, VIEW.width / 2 + 190, 0);
  rule.addColorStop(0, 'rgba(255, 180, 84, 0)');
  rule.addColorStop(0.5, 'rgba(255, 180, 84, 0.85)');
  rule.addColorStop(1, 'rgba(255, 180, 84, 0)');
  ctx.fillStyle = rule;
  ctx.fillRect(VIEW.width / 2 - 190, 284, 380, 2);
  // The lines, shadowed so they read over the planet glow.
  ctx.font = '17px ' + FONT;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
  ctx.shadowBlur = 6;
  lines.forEach((line, i) => {
    ctx.fillStyle = i === 0 ? PALETTE.text : PALETTE.muted;
    ctx.fillText(line, VIEW.width / 2, 330 + i * 29);
  });
  ctx.shadowBlur = 0;
  // The prompt, as a breathing pill.
  const pulse = 0.72 + 0.28 * Math.sin(world.time * 2.4);
  ctx.font = '700 15px ' + FONT;
  const pw = ctx.measureText(prompt).width + 52;
  const px = (VIEW.width - pw) / 2;
  const py = 330 + lines.length * 29 + 22;
  ctx.fillStyle = `rgba(255, 180, 84, ${0.10 * pulse})`;
  ctx.strokeStyle = `rgba(255, 180, 84, ${0.45 + 0.4 * pulse})`;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(px, py, pw, 40, 20);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = `rgba(255, 224, 170, ${0.75 + 0.25 * pulse})`;
  ctx.fillText(prompt, VIEW.width / 2, py + 26);
  ctx.textAlign = 'left';
}

/** Draw one frame. `screen` is SCREEN_TITLE, SCREEN_PLAY or SCREEN_OVER. */
export function draw(ctx, world, screen) {
  updateFx(world);
  drawBackground(ctx);
  const cam = cameraFor(world);

  ctx.save();
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  drawNebulae(ctx, world);
  drawStars(ctx, world);
  drawBelt(ctx);
  drawTrail(ctx);

  for (const pod of world.pods) {
    if (!pod.taken) drawPod(ctx, pod, world.time);
  }

  for (const body of world.bodies) drawBody(ctx, body, world.time);

  for (const rock of world.asteroids) drawAsteroid(ctx, rock);

  if (world.nav) {
    ctx.strokeStyle = 'rgba(127, 212, 255, 0.75)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 9]);
    ctx.lineDashOffset = -world.time * 26;
    ctx.beginPath();
    ctx.moveTo(world.ship.x, world.ship.y);
    ctx.lineTo(world.nav.x, world.nav.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const p = 12 + Math.sin(world.time * 3) * 2.5;
    ctx.beginPath();
    ctx.arc(world.nav.x, world.nav.y, p, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(world.nav.x, world.nav.y, 2.6, 0, TAU);
    ctx.fillStyle = 'rgba(160, 225, 255, 0.9)';
    ctx.fill();
    ctx.font = '700 10px ' + FONT;
    ctx.fillStyle = 'rgba(160, 225, 255, 0.85)';
    ctx.textAlign = 'center';
    ctx.fillText('NAV', world.nav.x, world.nav.y - p - 7);
    ctx.textAlign = 'left';
  }

  drawShip(ctx, world);
  ctx.restore();

  drawFarSky(ctx, cam, world.time);
  drawVignette(ctx);

  if (screen !== SCREEN_TITLE) drawHud(ctx, world);

  if (screen === SCREEN_TITLE) {
    veil(ctx, world, 'giant', 'VELA DEEP', [
      'A survey of the Vela Deep sector, one tank of fuel at a time.',
      'Chart all seven bodies: ember world, ocean world, derelict and comet.',
      'Thrust drifts — brake before the ring, hold E to scan, skim Ostro to refuel.'
    ], '#8fc3ff', 'PRESS ENTER TO LAUNCH');
  } else if (screen === SCREEN_OVER) {
    if (world.status === 'won') {
      veil(ctx, world, 'ocean', 'CHART COMPLETE', [
        `All seven bodies charted. Survey data banked: ${world.data}.`,
        'The Vela turns for home with her name on the chart.'
      ], PALETTE.good, 'PRESS R TO FLY THE SECTOR AGAIN');
    } else {
      veil(ctx, world, 'ember', 'MISSION LOST', [
        world.lostReason,
        `Bodies charted: ${world.chartedCount} of ${world.bodies.length} · Data banked: ${world.data}.`
      ], PALETTE.bad, 'PRESS R TO FLY THE SECTOR AGAIN');
    }
  }
}

export { BODIES };
