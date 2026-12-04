// Vela Deep — drawing. One canvas, camera centred on the ship and clamped to the
// sector. Bodies are drawn from their kind: banded giants, shining oceans, ember
// worlds cracked with lava, a derelict station, a comet with a glass tail. The
// HUD keeps the fiction: fuel and hull as ship's gauges, discoveries as a chart
// count, and the discovery log down the right side like a captain's page.

import { BODIES, FUEL, PALETTE, SCAN, SECTOR, SHIP, VIEW } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;

export function cameraFor(world) {
  const x = Math.min(Math.max(world.ship.x - VIEW.width / 2, 0), SECTOR.width - VIEW.width);
  const y = Math.min(Math.max(world.ship.y - VIEW.height / 2, 0), SECTOR.height - VIEW.height);
  return { x, y };
}

function drawBody(ctx, body, time) {
  const { x, y, radius: r } = body;
  ctx.save();
  ctx.translate(x, y);

  if (body.kind === 'giant') {
    // Ring first, behind the disc.
    ctx.save();
    ctx.rotate(-0.32);
    ctx.strokeStyle = 'rgba(214, 178, 120, 0.55)';
    ctx.lineWidth = r * 0.16;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.55, r * 0.42, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
    const bands = ['#c98d4e', '#e6bd83', '#a96f38', '#e8cc9a', '#b57e42', '#dcae72'];
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.clip();
    bands.forEach((tone, i) => {
      ctx.fillStyle = tone;
      const bandY = -r + (i * 2 * r) / bands.length;
      ctx.fillRect(-r, bandY + Math.sin(time * 0.3 + i * 1.7) * 2, 2 * r, (2 * r) / bands.length + 2);
    });
    ctx.fillStyle = 'rgba(120, 60, 20, 0.35)';
    ctx.beginPath();
    ctx.ellipse(r * 0.3, r * 0.18, r * 0.22, r * 0.1, 0, 0, TAU);
    ctx.fill();
  } else if (body.kind === 'ocean') {
    const grad = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.2, 0, 0, r);
    grad.addColorStop(0, '#7fd4ff');
    grad.addColorStop(0.55, '#2b7fd4');
    grad.addColorStop(1, '#0d3f7d');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(Math.sin(time * 0.4 + i * 2.1) * r * 0.3, -r * 0.3 + i * r * 0.3, r * 0.16, 0.4, 2.4);
      ctx.stroke();
    }
  } else if (body.kind === 'ember') {
    const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.2, 0, 0, r);
    grad.addColorStop(0, '#5a3b33');
    grad.addColorStop(1, '#1d1216');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#ff7a3c';
    ctx.lineWidth = 2.4;
    ctx.shadowColor = '#ff5a1f';
    ctx.shadowBlur = 9;
    const seams = [[-0.6, -0.2, -0.1, 0.1, 0.4, 0.05], [0.1, -0.6, 0.3, -0.1, 0.55, 0.3], [-0.4, 0.5, 0.05, 0.42, 0.5, 0.62]];
    for (const s of seams) {
      ctx.beginPath();
      ctx.moveTo(s[0] * r, s[1] * r);
      ctx.lineTo(s[2] * r, s[3] * r);
      ctx.lineTo(s[4] * r, s[5] * r);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
  } else if (body.kind === 'ice') {
    const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.15, 0, 0, r);
    grad.addColorStop(0, '#f4fbff');
    grad.addColorStop(0.6, '#b9d9ea');
    grad.addColorStop(1, '#6f97b5');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(90, 130, 160, 0.5)';
    for (const [cx, cy, cr] of [[-0.3, 0.1, 0.16], [0.35, -0.25, 0.12], [0.1, 0.45, 0.1]]) {
      ctx.beginPath();
      ctx.arc(cx * r, cy * r, cr * r, 0, TAU);
      ctx.fill();
    }
  } else if (body.kind === 'forge') {
    const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.2, 0, 0, r);
    grad.addColorStop(0, '#8d8578');
    grad.addColorStop(1, '#3a352c');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 168, 66, 0.75)';
    for (let i = 0; i < 5; i += 1) {
      const a = body.phase + i * 1.35;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.07, 0, TAU);
      ctx.fill();
    }
  } else if (body.kind === 'comet') {
    const tail = ctx.createLinearGradient(0, 0, -r * 4.4, -r * 1.4);
    tail.addColorStop(0, 'rgba(190, 230, 255, 0)');
    tail.addColorStop(1, 'rgba(190, 230, 255, 0.5)');
    ctx.fillStyle = tail;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.7);
    ctx.lineTo(-r * 4.4, -r * 1.7);
    ctx.lineTo(-r * 4.4, r * 0.5);
    ctx.lineTo(0, r * 0.7);
    ctx.closePath();
    ctx.fill();
    const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.2, 0, 0, r);
    grad.addColorStop(0, '#eef7ff');
    grad.addColorStop(1, '#8fb6cc');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fill();
  } else if (body.kind === 'station') {
    ctx.rotate(body.phase + time * 0.05);
    ctx.fillStyle = '#9aa7ba';
    ctx.fillRect(-r, -r * 0.16, 2 * r, r * 0.32);
    ctx.fillRect(-r * 0.16, -r, r * 0.32, 2 * r);
    ctx.fillStyle = '#5d6a7d';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.34, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffb454';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.1, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(90, 140, 220, 0.8)';
    ctx.fillRect(-r * 1.25, -r * 0.3, r * 0.22, r * 0.6);
    ctx.fillRect(r * 1.03, -r * 0.3, r * 0.22, r * 0.6);
  }

  // Night-side shade and the chart ring.
  const shade = ctx.createLinearGradient(-r, 0, r, 0);
  shade.addColorStop(0.55, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(0,0,10,0.42)');
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();

  ctx.strokeStyle = body.charted ? PALETTE.good : 'rgba(255, 180, 84, 0.65)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash(body.charted ? [] : [7, 7]);
  ctx.beginPath();
  ctx.arc(0, 0, r + SCAN.range * 0.45, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);

  if (!body.charted && body.scan > 0) {
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, r + 12, -Math.PI / 2, -Math.PI / 2 + body.scan * TAU);
    ctx.stroke();
  }
  ctx.restore();

  // Name plate.
  ctx.fillStyle = body.charted ? PALETTE.good : PALETTE.text;
  ctx.font = '600 15px ' + '"Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(body.charted ? `${body.name} — CHARTED` : body.name, x, y + r + 26);
}

function drawShip(ctx, world) {
  const ship = world.ship;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flame = ship.boosting ? 30 : 20;
    const flicker = 1 + Math.sin(world.time * 41) * 0.18;
    const grad = ctx.createLinearGradient(-10, 0, -10 - flame * flicker, 0);
    grad.addColorStop(0, 'rgba(255, 214, 130, 0.95)');
    grad.addColorStop(1, 'rgba(255, 110, 40, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-10, -5);
    ctx.lineTo(-10 - flame * flicker, 0);
    ctx.lineTo(-10, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = world.invulnerable > 0 && Math.floor(world.time * 12) % 2 === 0 ? '#8fa8c8' : PALETTE.hull;
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-11, -9);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-11, 9);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2b7fd4';
  ctx.beginPath();
  ctx.arc(4, 0, 3.6, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function bar(ctx, x, y, w, label, frac, colour) {
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(x, y, w, 12);
  ctx.fillStyle = colour;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, 12);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 6);
}

function drawHud(ctx, world) {
  bar(ctx, 22, 30, 210, `FUEL ${Math.round(world.fuel)}`, world.fuel / FUEL.max, world.fuel < 25 ? PALETTE.bad : PALETTE.accent);
  bar(ctx, 22, 76, 210, `HULL ${Math.max(0, Math.round(world.hull))}%`, world.hull / 100, world.hull < 35 ? PALETTE.bad : PALETTE.good);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`DATA ${world.data}`, 22, 122);
  ctx.fillText(`CHARTED ${world.chartedCount} / ${world.bodies.length}`, 22, 146);
  if (world.scooping) {
    ctx.fillStyle = PALETTE.good;
    ctx.fillText('SCOOPING HYDROGEN…', 22, 172);
  }

  // Discovery log, the captain's page down the right side.
  const entries = world.log.slice(-6);
  const panelW = 348;
  const panelX = VIEW.width - panelW - 18;
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(panelX, 18, panelW, 30 + entries.length * 34, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.accent;
  ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('DISCOVERY LOG', panelX + 14, 39);
  ctx.font = '12.5px "Segoe UI", system-ui, sans-serif';
  entries.forEach((entry, i) => {
    ctx.fillStyle = i === entries.length - 1 ? PALETTE.text : PALETTE.muted;
    wrapText(ctx, entry.text, panelX + 14, 62 + i * 34, panelW - 28, 15, 2);
  });

  // Sector minimap.
  const mapW = 196;
  const mapH = 140;
  const mapX = VIEW.width - mapW - 18;
  const mapY = VIEW.height - mapH - 18;
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.beginPath();
  ctx.roundRect(mapX, mapY, mapW, mapH, 8);
  ctx.fill();
  ctx.stroke();
  for (const body of world.bodies) {
    ctx.fillStyle = body.charted ? PALETTE.good : PALETTE.accent;
    ctx.beginPath();
    ctx.arc(mapX + (body.x / SECTOR.width) * mapW, mapY + (body.y / SECTOR.height) * mapH, 3.4, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(mapX + (world.ship.x / SECTOR.width) * mapW, mapY + (world.ship.y / SECTOR.height) * mapH, 3, 0, TAU);
  ctx.fill();

  ctx.fillStyle = PALETTE.muted;
  ctx.font = '12.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('W thrust · A/D turn · S brake · SHIFT boost · E scan · click: set nav mark', 22, VIEW.height - 20);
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

function veil(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(3, 5, 12, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = '800 64px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(title, VIEW.width / 2, 250);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '17px "Segoe UI", system-ui, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 300 + i * 28));
  ctx.textAlign = 'left';
}

/** Draw one frame. `screen` is SCREEN_TITLE, SCREEN_PLAY or SCREEN_OVER. */
export function draw(ctx, world, screen) {
  ctx.fillStyle = PALETTE.space;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cam = cameraFor(world);

  ctx.save();
  ctx.translate(-cam.x, -cam.y);

  const nebulaTones = [PALETTE.nebulaA, PALETTE.nebulaB, PALETTE.nebulaC];
  for (const neb of world.nebulae) {
    const grad = ctx.createRadialGradient(neb.x, neb.y, 0, neb.x, neb.y, neb.r);
    grad.addColorStop(0, nebulaTones[neb.tone]);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(neb.x - neb.r, neb.y - neb.r, neb.r * 2, neb.r * 2);
  }

  for (const star of world.stars) {
    const twinkle = 0.55 + 0.45 * Math.sin(world.time * 1.7 * star.tw + star.x);
    ctx.fillStyle = `rgba(230, 238, 255, ${(0.35 + 0.5 * star.tw) * twinkle})`;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, TAU);
    ctx.fill();
  }

  for (const pod of world.pods) {
    if (pod.taken) continue;
    ctx.save();
    ctx.translate(pod.x, pod.y);
    ctx.rotate(Math.sin(world.time * 1.3 + pod.phase) * 0.3);
    ctx.fillStyle = '#ffb454';
    ctx.fillRect(-7, -10, 14, 20);
    ctx.fillStyle = '#0c1220';
    ctx.fillRect(-7, -3, 14, 3);
    ctx.restore();
  }

  for (const body of world.bodies) drawBody(ctx, body, world.time);

  for (const rock of world.asteroids) {
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.angle);
    ctx.fillStyle = '#6d6257';
    ctx.beginPath();
    for (let i = 0; i < rock.jag.length; i += 1) {
      const a = (i / rock.jag.length) * TAU;
      const rr = rock.r * rock.jag[i];
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  if (world.nav) {
    ctx.strokeStyle = 'rgba(127, 212, 255, 0.8)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(world.ship.x, world.ship.y);
    ctx.lineTo(world.nav.x, world.nav.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(world.nav.x, world.nav.y, 12 + Math.sin(world.time * 3) * 2, 0, TAU);
    ctx.stroke();
  }

  drawShip(ctx, world);
  ctx.restore();

  if (screen !== SCREEN_TITLE) drawHud(ctx, world);

  if (screen === SCREEN_TITLE) {
    veil(ctx, 'VELA DEEP', [
      'A survey of the Vela Deep sector, one tank of fuel at a time.',
      'Chart all seven bodies: ember world, ocean world, derelict and comet.',
      'Thrust drifts — brake before the ring, hold E to scan, skim Ostro to refuel.',
      '',
      'Press ENTER to launch'
    ], PALETTE.text);
  } else if (screen === SCREEN_OVER) {
    if (world.status === 'won') {
      veil(ctx, 'CHART COMPLETE', [
        `All seven bodies charted. Survey data banked: ${world.data}.`,
        'The Vela turns for home with her name on the chart.',
        '',
        'Press R to fly the sector again'
      ], PALETTE.good);
    } else {
      veil(ctx, 'MISSION LOST', [
        world.lostReason,
        `Bodies charted: ${world.chartedCount} of ${world.bodies.length} · Data banked: ${world.data}.`,
        '',
        'Press R to fly the sector again'
      ], PALETTE.bad);
    }
  }
}

export { BODIES };
