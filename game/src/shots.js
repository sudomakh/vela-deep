// The screenshot scenes behind ?shot=start|play|play2|end. Each stages the real
// simulation from a fresh sector and flies it with a survey autopilot — steer to
// the nearest uncharted body, brake into its ring, hold the scan — so a frame is
// what honest play looks like, and the same seed always gives the same frame.
// The end scene flies a wasteful pilot who burns the tank dry against one
// heading, the way a careless run really ends.

import { STEP } from './config.js';
import { EVENT_OVER, EVENT_WON } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, setForegroundRocks } from './render.js';

const TAU = Math.PI * 2;

function wrapAngle(a) {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
}

const IDLE = { turn: 0, thrust: false, boost: false, brake: false, scan: false };

/** One step of flying toward a chosen body: brake into its ring, hold the scan. */
function targetInput(world, target) {
  const ship = world.ship;
  if (!target) return IDLE;
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy);
  const toTarget = Math.atan2(dy, dx);
  const diff = wrapAngle(toTarget - ship.angle);
  const input = { turn: 0, thrust: false, boost: false, brake: false, scan: false };

  if (dist < target.radius + world.scanRange - 24) {
    // Inside the ring: kill drift and hold the scan.
    const speed = Math.hypot(ship.vx, ship.vy);
    input.scan = true;
    if (speed > 26) input.brake = true;
    return input;
  }

  input.turn = diff > 0.06 ? 1 : diff < -0.06 ? -1 : 0;
  const speedToward = ship.vx * Math.cos(toTarget) + ship.vy * Math.sin(toTarget);
  if (Math.abs(diff) < 0.35 && speedToward < Math.min(150, dist * 0.55)) input.thrust = true;
  if (dist < 200 && speedToward > 55) input.brake = true;
  return input;
}

/** One step of survey flying toward the nearest uncharted body. */
function surveyInput(world) {
  return targetInput(world, world.nearestUncharted(world.ship.x, world.ship.y));
}

/**
 * Stage the named scene on `world` and return the screen to draw over it.
 * Scenes: start (title over a drifting ship), play (the ringed giant just
 * charted, the ship thrusting away toward the next body — a full, lit frame),
 * play2 (two bodies charted, a third under active scan, the log filling),
 * end (adrift). Staging stops on the state that photographs best, not on a
 * clock, so no scene can land in the empty transit between bodies.
 */
export function stageShot(name, world) {
  world.reset(world.seedValue);
  setForegroundRocks(null);

  if (name === 'end') {
    const careless = { turn: 0.22, thrust: true, boost: false, brake: false, scan: false };
    const limit = Math.round(150 / STEP);
    for (let i = 0; i < limit; i += 1) {
      if (world.step(STEP, careless) & (EVENT_OVER | EVENT_WON)) break;
    }
    return SCREEN_OVER;
  }

  if (name === 'play') {
    // The giant frame, staged deterministically: chart Ostro first, then
    // burn for a rally point off its western rim and freeze mid-flight —
    // ship big in frame, flame lit, clear of the name label that rides
    // the giant's north rim, the ringed giant filling the rest.
    const ostro = world.bodies.find((b) => b.kind === 'giant');
    const limit = Math.round(240 / STEP);
    for (let i = 0; i < limit && ostro && !ostro.charted; i += 1) {
      world.step(STEP, targetInput(world, ostro));
      if (world.status !== 'flying') break;
    }
    if (ostro && ostro.charted && world.status === 'flying') {
      const rally = { x: ostro.x - (ostro.radius + 175), y: ostro.y - 34, radius: -60 };
      const leg = Math.round(20 / STEP);
      for (let i = 0; i < leg; i += 1) {
        world.step(STEP, targetInput(world, rally));
        if (world.status !== 'flying') break;
        const d = Math.hypot(rally.x - world.ship.x, rally.y - world.ship.y);
        if ((d < 165 && world.ship.thrusting) || d < 80) break;
      }
    }
    // Poster layering: dark rocks hung off the camera's near corners, so
    // the frame reads foreground — ship — giant, not ship on wallpaper.
    setForegroundRocks([
      { dx: -380, dz: -40, y: 0, s: 74 },
      { dx: 400, dz: -140, y: 130, s: 58 },
      { dx: -300, dz: -330, y: 160, s: 48 },
      { dx: -250, dz: 95, y: -24, s: 106 }
    ]);
    return SCREEN_PLAY;
  }

  if (name === 'mono') {
    // The poster frame: fly straight to the Monolith and catch the ship
    // (and PIP, riding off its wing) mid-scan against the slab, scan arc
    // lit, debris belt strewn around — the survey meeting the oldest thing
    // in the sector.
    const monolith = world.bodies.find((b) => b.kind === 'monolith');
    const limit = Math.round(420 / STEP);
    for (let i = 0; i < limit; i += 1) {
      world.step(STEP, targetInput(world, monolith));
      if (world.status !== 'flying') break;
      if (world.scanTarget >= 0 && world.bodies[world.scanTarget] === monolith && !monolith.charted) {
        const dist = Math.hypot(monolith.x - world.ship.x, monolith.y - world.ship.y);
        if (monolith.scan >= 0.3 && dist <= monolith.radius + 130) break;
        if (monolith.scan >= 0.92) break;
      }
    }
    setForegroundRocks([
      { dx: -370, dz: -30, y: -4, s: 100 },
      { dx: 395, dz: -120, y: 120, s: 60 },
      { dx: -285, dz: -320, y: 165, s: 50 }
    ]);
    return SCREEN_PLAY;
  }

  if (name === 'play2') {
    // Fly on until two bodies are charted and a third is mid-scan with the
    // ship held close against it: progress arc lit, sparks converging, log
    // entries stacked — the survey in the act of discovering, framed tight.
    const limit = Math.round(420 / STEP);
    for (let i = 0; i < limit; i += 1) {
      world.step(STEP, surveyInput(world));
      if (world.status !== 'flying') break;
      if (world.chartedCount >= 2 && world.scanTarget >= 0) {
        const body = world.bodies[world.scanTarget];
        if (!body.charted) {
          const dist = Math.hypot(body.x - world.ship.x, body.y - world.ship.y);
          if (body.scan >= 0.3 && dist <= body.radius + 125) break;
          if (body.scan >= 0.92) break; // held far out: take the frame anyway
        }
      }
    }
    return SCREEN_PLAY;
  }

  // start: drift quietly for a few seconds under the title.
  const limit = Math.round(4 / STEP);
  for (let i = 0; i < limit; i += 1) world.step(STEP, IDLE);
  return SCREEN_TITLE;
}
