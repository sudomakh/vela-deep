// The screenshot scenes behind ?shot=start|play|play2|end. Each stages the real
// simulation from a fresh sector and flies it with a survey autopilot — steer to
// the nearest uncharted body, brake into its ring, hold the scan — so a frame is
// what honest play looks like, and the same seed always gives the same frame.
// The end scene flies a wasteful pilot who burns the tank dry against one
// heading, the way a careless run really ends.

import { SCAN, STEP } from './config.js';
import { EVENT_OVER, EVENT_WON } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const TAU = Math.PI * 2;

function wrapAngle(a) {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
}

const IDLE = { turn: 0, thrust: false, boost: false, brake: false, scan: false };

/** One step of survey flying toward the nearest uncharted body. */
function surveyInput(world) {
  const ship = world.ship;
  const target = world.nearestUncharted(ship.x, ship.y);
  if (!target) return IDLE;
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy);
  const toTarget = Math.atan2(dy, dx);
  const diff = wrapAngle(toTarget - ship.angle);
  const input = { turn: 0, thrust: false, boost: false, brake: false, scan: false };

  if (dist < target.radius + SCAN.range - 24) {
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

  if (name === 'end') {
    const careless = { turn: 0.22, thrust: true, boost: false, brake: false, scan: false };
    const limit = Math.round(150 / STEP);
    for (let i = 0; i < limit; i += 1) {
      if (world.step(STEP, careless) & (EVENT_OVER | EVENT_WON)) break;
    }
    return SCREEN_OVER;
  }

  if (name === 'play') {
    // Fly the survey until the first body is charted, then catch the ship
    // under thrust on its way to the second, the giant still filling the
    // frame behind it, its chart ring freshly green.
    const limit = Math.round(240 / STEP);
    let sinceChart = -1;
    for (let i = 0; i < limit; i += 1) {
      world.step(STEP, surveyInput(world));
      if (world.status !== 'flying') break;
      if (sinceChart < 0 && world.chartedCount >= 1) sinceChart = 0;
      if (sinceChart >= 0) {
        sinceChart += 1;
        if (sinceChart > 27 && world.ship.thrusting) {
          for (let j = 0; j < 5; j += 1) world.step(STEP, surveyInput(world));
          break;
        }
      }
    }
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
