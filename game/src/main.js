// Vela Deep — boot and the frame loop. One canvas, a fixed-step simulation, and
// three screens (title, play, over). With ?shot=<scene>&seed=<n> in the URL the
// page stages that one scene deterministically and holds it, which is how the
// maker's screenshots are taken; without it, the game plays.

import { STEP, UPGRADES, VIEW } from './config.js';
import { Input } from './input.js';
import { draw, cameraFor, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { World } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed'));
const seed = Number.isInteger(seedParam) && seedParam > 0 ? seedParam : 7;

const world = new World(seed);
world.seedValue = seed;

const status = document.getElementById('status');
function announce(text) {
  if (status) status.textContent = text;
}

let screen = SCREEN_TITLE;
let lastChartedName = '';

const input = new Input(canvas, null);

function handleClick() {
  if (!input.click) return;
  const cam = cameraFor(world);
  world.nav = { x: input.click.x / cam.zoom + cam.x, y: input.click.y / cam.zoom + cam.y };
  input.click = null;
}

function frame() {
  if (screen === SCREEN_TITLE) {
    world.step(STEP, { turn: 0, thrust: false, boost: false, brake: false, scan: false });
    if (input.startPressed) {
      screen = SCREEN_PLAY;
      announce('Launched. Chart all ten bodies.');
    }
  } else if (screen === SCREEN_PLAY) {
    handleClick();
    for (const key of input.takeBuys()) {
      const def = UPGRADES.find((u) => u.key === key);
      if (def && world.buyUpgrade(def.id)) announce(`${def.name} fitted.`);
    }
    const events = world.step(STEP, input.read());
    if (world.lastCharted && world.lastCharted.name !== lastChartedName) {
      lastChartedName = world.lastCharted.name;
      announce(`${lastChartedName} charted. ${world.chartedCount} of ${world.bodies.filter((b) => b.kind !== 'exchange').length}.`);
    }
    if (world.status !== 'flying') screen = SCREEN_OVER;
  } else if (screen === SCREEN_OVER) {
    if (input.restartPressed) {
      world.reset(seed);
      world.seedValue = seed;
      lastChartedName = '';
      screen = SCREEN_TITLE;
    }
  }
  draw(ctx, world, screen);
}

const shot = params.get('shot');
if (shot) {
  const staged = stageShot(shot, world);
  draw(ctx, world, staged);
  document.title = `Vela Deep — ${shot}`;
  window.__velaShotReady = true;
} else {
  let last = performance.now();
  let acc = 0;
  const loop = (now) => {
    acc += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (acc >= STEP) {
      frame();
      acc -= STEP;
    }
    draw(ctx, world, screen);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
