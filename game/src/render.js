// Vela Deep — drawing, third age: a real 3D scene (three.js, vendored under
// game/vendor/) under a 2D canvas HUD. The world stays a flat simulation —
// the renderer lifts it: planets are lit spheres with procedural canvas
// textures, the giant wears a ring system, the Monolith stands lit in teal,
// and PIP the survey drone rides the Vela's wing in every frame. The house
// palette is retro-warm: amber and teal over deep green-black space, a golden
// parent star — deliberately not the purple-blue every other survey wears.

import { ASTEROIDS, BODIES, FONT, FUEL, PALETTE, SECTOR, UPGRADES, VIEW } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;
const THREE = window.THREE;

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

/* World plane -> three.js: world x stays x, world y becomes z, y is up. */
const CAM_H = 350; // camera height above the plane
const CAM_D = 252; // and this far south of the ship, looking north

/* ------------------------------------------------------------------ */
/* Procedural canvas textures                                          */
/* ------------------------------------------------------------------ */

function canvasTexture(w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  paint(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.encoding = THREE.sRGBEncoding;
  tex.anisotropy = 4;
  return tex;
}

function bandsTexture(stops, wobble, seed) {
  return canvasTexture(768, 384, (g, w, h) => {
    let y = 0;
    let i = 0;
    while (y < h) {
      const bh = 10 + hash(seed + i * 3.3) * 30;
      g.fillStyle = stops[i % stops.length];
      g.beginPath();
      g.moveTo(0, y);
      for (let x = 0; x <= w; x += 32) {
        g.lineTo(x, y + Math.sin(x * 0.02 + seed + i * 1.7) * wobble);
      }
      g.lineTo(w, y + bh + wobble);
      g.lineTo(0, y + bh + wobble);
      g.closePath();
      g.fill();
      y += bh;
      i += 1;
    }
  });
}

function planetTexture(kind, seed) {
  switch (kind) {
    case 'giant':
      return bandsTexture(['#d99e4e', '#b97a34', '#ecc987', '#9c5f27', '#e2b96e', '#8f5426', '#dca856'], 3, seed);
    case 'desert':
      return bandsTexture(['#d9ab5e', '#c1903c', '#e5c078', '#a8742f', '#dcb26a'], 6, seed + 40);
    case 'ocean':
      return canvasTexture(768, 384, (g, w, h) => {
        g.fillStyle = '#175d75';
        g.fillRect(0, 0, w, h);
        for (let i = 0; i < 70; i += 1) {
          const y = hash(seed + i * 1.31) * h;
          const len = 60 + hash(seed + i * 2.7) * 220;
          const x = hash(seed + i * 4.1) * w;
          g.strokeStyle = `rgba(${90 + hash(i) * 60}, ${180 + hash(i * 3) * 40}, 200, ${0.10 + hash(i * 7) * 0.16})`;
          g.lineWidth = 3 + hash(seed + i) * 9;
          g.beginPath();
          g.moveTo(x, y);
          g.bezierCurveTo(x + len * 0.3, y - 12 + hash(i) * 24, x + len * 0.7, y + 12 - hash(i) * 24, x + len, y);
          g.stroke();
        }
        for (let i = 0; i < 420; i += 1) {
          g.fillStyle = `rgba(230, 250, 255, ${0.05 + hash(seed + i * 9.1) * 0.13})`;
          g.fillRect(hash(seed + i * 3.7) * w, hash(seed + i * 6.3) * h, 2.4, 1.6);
        }
        // Cloud swirls: soft white arcs that read as weather from orbit.
        for (let i = 0; i < 26; i += 1) {
          const cx = hash(seed + i * 8.3) * w;
          const cy = hash(seed + i * 4.9) * h;
          const cr = 16 + hash(seed + i * 6.1) * 46;
          const grad = g.createRadialGradient(cx, cy, 2, cx, cy, cr);
          grad.addColorStop(0, `rgba(240, 252, 255, ${0.16 + hash(seed + i) * 0.14})`);
          grad.addColorStop(1, 'rgba(240, 252, 255, 0)');
          g.fillStyle = grad;
          g.beginPath();
          g.arc(cx, cy, cr, 0, TAU);
          g.fill();
          g.strokeStyle = `rgba(240, 252, 255, ${0.10 + hash(seed + i * 3) * 0.10})`;
          g.lineWidth = 2.2;
          g.beginPath();
          g.arc(cx, cy, cr * 0.62, hash(seed + i) * 3, hash(seed + i) * 3 + 2.4);
          g.stroke();
        }
      });
    case 'ember':
    case 'forge':
      return canvasTexture(768, 384, (g, w, h) => {
        g.fillStyle = kind === 'ember' ? '#191114' : '#241b16';
        g.fillRect(0, 0, w, h);
        for (let i = 0; i < 560; i += 1) {
          const v = 18 + hash(seed + i * 1.9) * 30;
          g.fillStyle = `rgb(${v + 14}, ${v * 0.8}, ${v * 0.62})`;
          g.beginPath();
          g.arc(hash(seed + i * 3.3) * w, hash(seed + i * 5.1) * h, 2 + hash(seed + i) * 9, 0, TAU);
          g.fill();
        }
        // Craters: dark bowls with one lit rim, so the rock reads as terrain.
        for (let i = 0; i < 34; i += 1) {
          const cx = hash(seed + i * 4.3) * w;
          const cy = hash(seed + i * 6.7) * h;
          const cr = 5 + hash(seed + i * 2.9) * 17;
          g.fillStyle = 'rgba(6, 4, 6, 0.5)';
          g.beginPath();
          g.arc(cx, cy, cr, 0, TAU);
          g.fill();
          g.strokeStyle = 'rgba(190, 130, 90, 0.35)';
          g.lineWidth = 1.6;
          g.beginPath();
          g.arc(cx, cy, cr, Math.PI * 1.05, Math.PI * 1.75);
          g.stroke();
        }
        // Glowing cracks: random walks that branch like lightning in rock.
        g.lineCap = 'round';
        for (let i = 0; i < 44; i += 1) {
          let x = hash(seed + i * 7.7) * w;
          let y = hash(seed + i * 3.9) * h;
          g.strokeStyle = kind === 'ember' ? 'rgba(255, 122, 46, 0.95)' : 'rgba(255, 158, 64, 0.9)';
          g.shadowColor = '#ff6a1e';
          g.shadowBlur = 9;
          g.lineWidth = 1.4 + hash(seed + i) * 1.8;
          g.beginPath();
          g.moveTo(x, y);
          const steps = 5 + Math.floor(hash(seed + i * 11) * 6);
          for (let s = 0; s < steps; s += 1) {
            x += (hash(seed + i * 13 + s * 3) - 0.42) * 52;
            y += (hash(seed + i * 17 + s * 5) - 0.5) * 30;
            g.lineTo(x, y);
          }
          g.stroke();
        }
        g.shadowBlur = 0;
      });
    case 'ice':
      return canvasTexture(768, 384, (g, w, h) => {
        g.fillStyle = '#c4e2ee';
        g.fillRect(0, 0, w, h);
        for (let i = 0; i < 44; i += 1) {
          g.fillStyle = `rgba(255, 255, 255, ${0.12 + hash(seed + i) * 0.2})`;
          g.beginPath();
          g.arc(hash(seed + i * 2.9) * w, hash(seed + i * 4.7) * h, 14 + hash(seed + i * 7) * 44, 0, TAU);
          g.fill();
        }
        // Pressure ridges: long bright seams where the ice shelf buckled.
        g.strokeStyle = 'rgba(255, 255, 255, 0.5)';
        for (let i = 0; i < 12; i += 1) {
          let x = hash(seed + i * 11.3) * w;
          const y0 = hash(seed + i * 13.7) * h;
          g.lineWidth = 1.4 + hash(seed + i) * 1.6;
          g.beginPath();
          g.moveTo(x, y0);
          for (let s = 0; s < 5; s += 1) {
            x += 30 + hash(seed + i + s * 2) * 46;
            g.lineTo(x, y0 + (hash(seed + i * 3 + s) - 0.5) * 26);
          }
          g.stroke();
        }
        g.strokeStyle = 'rgba(110, 170, 200, 0.55)';
        for (let i = 0; i < 30; i += 1) {
          let x = hash(seed + i * 5.3) * w;
          let y = hash(seed + i * 8.1) * h;
          g.lineWidth = 1 + hash(seed + i) * 1.4;
          g.beginPath();
          g.moveTo(x, y);
          for (let s = 0; s < 4; s += 1) {
            x += (hash(seed + i + s) - 0.5) * 60;
            y += (hash(seed + i * 2 + s) - 0.5) * 34;
            g.lineTo(x, y);
          }
          g.stroke();
        }
      });
    case 'shard':
      return canvasTexture(768, 384, (g, w, h) => {
        g.fillStyle = '#57665f';
        g.fillRect(0, 0, w, h);
        for (let i = 0; i < 440; i += 1) {
          const v = 60 + hash(seed + i * 2.3) * 46;
          g.fillStyle = `rgb(${v * 0.82}, ${v}, ${v * 0.9})`;
          g.beginPath();
          g.arc(hash(seed + i * 3.1) * w, hash(seed + i * 4.9) * h, 3 + hash(seed + i) * 12, 0, TAU);
          g.fill();
        }
        g.strokeStyle = 'rgba(110, 255, 224, 0.85)';
        g.shadowColor = '#3ef2c8';
        g.shadowBlur = 8;
        for (let i = 0; i < 16; i += 1) {
          let x = hash(seed + i * 6.7) * w;
          let y = hash(seed + i * 9.3) * h;
          g.lineWidth = 1.6;
          g.beginPath();
          g.moveTo(x, y);
          for (let s = 0; s < 5; s += 1) {
            x += (hash(seed + i * 3 + s) - 0.5) * 70;
            y += (hash(seed + i * 5 + s) - 0.5) * 40;
            g.lineTo(x, y);
          }
          g.stroke();
        }
        g.shadowBlur = 0;
      });
    default:
      return bandsTexture(['#b9cdd2', '#93aeb6', '#cfe0e4'], 2, seed);
  }
}

/** Wispy alpha cloud layer for the giant and the ocean world. */
function cloudTexture(seed) {
  return canvasTexture(768, 384, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 90; i += 1) {
      const cx = hash(seed + i * 3.9) * w;
      const cy = hash(seed + i * 6.3) * h;
      const cr = 14 + hash(seed + i * 2.2) * 52;
      const grad = g.createRadialGradient(cx, cy, 1, cx, cy, cr);
      grad.addColorStop(0, `rgba(255, 252, 244, ${0.10 + hash(seed + i) * 0.16})`);
      grad.addColorStop(1, 'rgba(255, 252, 244, 0)');
      g.fillStyle = grad;
      g.beginPath();
      g.ellipse(cx, cy, cr * 1.9, cr * 0.55, 0, 0, TAU);
      g.fill();
    }
  });
}

/** A soft radial glow sprite texture in one colour. */
function glowTexture(r, gcol, b, inner = 1) {
  return canvasTexture(128, 128, (g) => {
    const grad = g.createRadialGradient(64, 64, 2, 64, 64, 64);
    grad.addColorStop(0, `rgba(255, 250, 238, ${0.9 * inner})`);
    grad.addColorStop(0.25, `rgba(${r}, ${gcol}, ${b}, ${0.55 * inner})`);
    grad.addColorStop(1, `rgba(${r}, ${gcol}, ${b}, 0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  });
}

const GLOW_TONES = {
  giant: [255, 176, 92],
  ocean: [96, 200, 235],
  ember: [255, 110, 50],
  ice: [180, 225, 255],
  forge: [255, 150, 70],
  comet: [190, 230, 255],
  station: [170, 200, 235],
  exchange: [255, 205, 110],
  desert: [255, 196, 96],
  shard: [110, 255, 224],
  monolith: [64, 242, 200]
};

function labelSprite(name, charted) {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(4, 20, 15, 0.74)';
  g.strokeStyle = charted ? 'rgba(123, 227, 168, 0.9)' : 'rgba(255, 180, 84, 0.75)';
  g.lineWidth = 4;
  g.beginPath();
  g.roundRect(106, 26, 428, 76, 38);
  g.fill();
  g.stroke();
  g.font = '700 44px "Segoe UI", system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const label = charted ? `✓ ${name}` : name;
  let size = 44;
  while (g.measureText(label).width > 400 && size > 24) {
    size -= 3;
    g.font = `700 ${size}px "Segoe UI", system-ui, sans-serif`;
  }
  g.fillStyle = charted ? '#a9f0c6' : '#f5efe2';
  g.fillText(label, 320, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.encoding = THREE.sRGBEncoding;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(168, 33.6, 1);
  return sprite;
}

/* ------------------------------------------------------------------ */
/* Scene construction (once)                                           */
/* ------------------------------------------------------------------ */

let R = null; // the render state, built on first draw

/**
 * Poster staging hook: near-camera silhouette rocks for the screenshot
 * scenes, as {dx, dz, y, s} offsets from the ship. Null in normal play.
 */
let FG_SPEC = null;
export function setForegroundRocks(spec) {
  FG_SPEC = spec;
}

function makeGlowSprite(tone, scale, opacity) {
  const [r, g, b] = tone;
  const mat = new THREE.SpriteMaterial({
    map: glowTexture(r, g, b),
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(scale, scale, 1);
  return sprite;
}

function buildBodyNode(def, index) {
  const group = new THREE.Group();
  const r = def.radius;
  const tone = GLOW_TONES[def.kind] || [255, 200, 120];
  const node = { def, group, spin: (hash(index * 7.3) - 0.5) * 0.14 };

  const glow = makeGlowSprite(tone, r * 3.6, 0.5);
  group.add(glow);
  node.glow = glow;

  if (def.kind === 'monolith') {
    // The slab: near-black, standing tall out of the plane, glyphs burning
    // teal down its face, shards in slow orbit, its own cold light.
    const glyphTex = canvasTexture(256, 512, (g, w, h) => {
      g.fillStyle = '#05080a';
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(64, 242, 200, 0.95)';
      g.shadowColor = '#3ef2c8';
      g.shadowBlur = 12;
      for (let col = 0; col < 3; col += 1) {
        let y = 30 + hash(index + col) * 30;
        while (y < h - 40) {
          const len = 12 + hash(y * 0.37 + col * 9) * 26;
          if (hash(y * 1.13 + col) > 0.3) g.fillRect(44 + col * 62, y, len, 7);
          y += 26 + hash(y + col * 31) * 30;
        }
      }
      g.shadowBlur = 0;
    });
    const slabMat = new THREE.MeshStandardMaterial({
      color: 0x11161a, roughness: 0.32, metalness: 0.65,
      emissive: 0x2ef2c8, emissiveIntensity: 0.85, emissiveMap: glyphTex, map: glyphTex
    });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(30, 104, 10), slabMat);
    slab.position.y = 40;
    slab.rotation.y = 0.5;
    group.add(slab);
    node.spinTarget = slab;
    // Light architecture at the slab's feet: two amber guide strips and a
    // ring of small teal pylons, so the site reads as tended, not found.
    const stripMat = new THREE.MeshBasicMaterial({ color: 0xffb454 });
    for (const side of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(64, 1.2, 3), stripMat);
      strip.position.set(side * 6, 1, side * 26);
      strip.rotation.y = 0.5;
      group.add(strip);
    }
    const pylonMat = new THREE.MeshStandardMaterial({ color: 0x223330, roughness: 0.5, metalness: 0.6, emissive: 0x2ef2c8, emissiveIntensity: 1.4 });
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * TAU;
      const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.3, 9, 6), pylonMat);
      pylon.position.set(Math.cos(a) * 44, 4.5, Math.sin(a) * 44);
      group.add(pylon);
    }
    const light = new THREE.PointLight(0x3ef2c8, 1.5, 560);
    light.position.y = 46;
    group.add(light);
    node.light = light;
    const shardGeo = new THREE.DodecahedronGeometry(4.5);
    const shardMat = new THREE.MeshStandardMaterial({ color: 0x3d4a46, roughness: 0.9, flatShading: true });
    node.orbiters = [];
    for (let i = 0; i < 6; i += 1) {
      const s = new THREE.Mesh(shardGeo, shardMat);
      group.add(s);
      node.orbiters.push(s);
    }
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(r * 1.5, 40),
      new THREE.MeshBasicMaterial({ color: 0x0d2a24, transparent: true, opacity: 0.55, depthWrite: false })
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = -1.5;
    group.add(disc);
  } else if (def.kind === 'exchange') {
    // Kestrel Exchange: the sector's one working trade dock — a grand
    // rotating habitat ring on a lit spine, docking arms with amber lamps,
    // solar wings, and a warm window band. The biggest silhouette in frame.
    const metal = new THREE.MeshStandardMaterial({ color: 0xb9c4c9, roughness: 0.38, metalness: 0.85 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x39434b, roughness: 0.55, metalness: 0.7 });
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 74, 14), metal);
    spine.rotation.z = Math.PI / 2;
    spine.position.y = 10;
    group.add(spine);
    const winTex = canvasTexture(256, 32, (g, w, h) => {
      g.fillStyle = '#2a2118';
      g.fillRect(0, 0, w, h);
      for (let x = 6; x < w; x += 14) {
        g.fillStyle = hash(x * 1.7) > 0.32 ? '#ffd98f' : '#57452a';
        g.fillRect(x, 10, 7, 11);
      }
    });
    const ringGroup = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(40, 6.5, 12, 44),
      new THREE.MeshStandardMaterial({ color: 0x8e9aa1, roughness: 0.42, metalness: 0.8 }));
    ring.rotation.y = Math.PI / 2;
    ringGroup.add(ring);
    const winBand = new THREE.Mesh(new THREE.TorusGeometry(40, 6.9, 8, 44),
      new THREE.MeshStandardMaterial({ color: 0x33270f, emissive: 0xffc46b, emissiveIntensity: 1.15, emissiveMap: winTex, map: winTex, roughness: 0.4 }));
    winBand.rotation.y = Math.PI / 2;
    ringGroup.add(winBand);
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI;
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 76, 8), dark);
      spoke.rotation.x = a; // lies in the ring's YZ plane, hub to rim both ways
      ringGroup.add(spoke);
    }
    ringGroup.position.y = 10;
    group.add(ringGroup);
    node.spinTarget = ringGroup;
    // Docking arms fore and aft, amber lamp at each tip.
    node.dockLamps = [];
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(30, 2.6, 4.4), dark);
      arm.position.set(side * 44, 10, 0);
      group.add(arm);
      const lampMat = new THREE.MeshBasicMaterial({ color: 0xffb454 });
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(2.2, 10, 8), lampMat);
      lamp.position.set(side * 59, 10, 0);
      group.add(lamp);
      node.dockLamps.push(lampMat);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(44, 1.4, 17),
        new THREE.MeshStandardMaterial({ color: 0x14424e, roughness: 0.35, metalness: 0.4, emissive: 0x0d3a44, emissiveIntensity: 0.55 }));
      panel.position.set(side * 20, 26, 0);
      panel.rotation.z = side * 0.16;
      group.add(panel);
    }
    const dockLight = new THREE.PointLight(0xffc46b, 1.1, 620);
    dockLight.position.y = 26;
    group.add(dockLight);
    node.light = dockLight;
    const beaconMat2 = new THREE.MeshBasicMaterial({ color: 0x51ff9a });
    const beaconTop = new THREE.Mesh(new THREE.SphereGeometry(2.4, 10, 8), beaconMat2);
    beaconTop.position.y = 24;
    group.add(beaconTop);
    node.beaconMat = beaconMat2;
    group.position.y = 6;
  } else if (def.kind === 'station') {
    const metal = new THREE.MeshStandardMaterial({ color: 0x93a3ad, roughness: 0.42, metalness: 0.85 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x39434b, roughness: 0.6, metalness: 0.7 });
    const core = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 7.5, 58, 14), metal);
    core.rotation.z = Math.PI / 2;
    group.add(core);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(24, 3.2, 10, 36), dark);
    ring.rotation.y = Math.PI / 2;
    group.add(ring);
    node.spinTarget = ring;
    const panelTex = canvasTexture(128, 64, (g, w, h) => {
      g.fillStyle = '#12333d';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(120, 220, 210, 0.5)';
      for (let x = 0; x <= w; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
      for (let y = 0; y <= h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    });
    const panelMat = new THREE.MeshStandardMaterial({ map: panelTex, roughness: 0.35, metalness: 0.4, emissive: 0x0d3a44, emissiveIntensity: 0.5, emissiveMap: panelTex });
    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(36, 1.6, 15), panelMat);
      p.position.set(side * 30, 6, 0);
      p.rotation.y = side * 0.22;
      group.add(p);
    }
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff5a4a });
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(2.6, 10, 10), beaconMat);
    beacon.position.y = 13;
    group.add(beacon);
    node.beaconMat = beaconMat;
    group.position.y = 7;
  } else if (def.kind === 'comet') {
    const geo = new THREE.IcosahedronGeometry(r, 1);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const j = 0.78 + hash(i * 3.71 + index) * 0.45;
      pos.setXYZ(i, pos.getX(i) * j, pos.getY(i) * j * 0.82, pos.getZ(i) * j);
    }
    geo.computeVertexNormals();
    const rock = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
      map: planetTexture('comet', index * 13 + 5), roughness: 0.85, flatShading: true
    }));
    group.add(rock);
    node.spinTarget = rock;
    const tailMat = new THREE.MeshBasicMaterial({
      color: 0x9fd4ef, transparent: true, opacity: 0.30,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false
    });
    const tail = new THREE.Mesh(new THREE.ConeGeometry(r * 0.85, r * 6.4, 20, 1, true), tailMat);
    tail.position.set(-r * 3.4, r * 0.5, -r * 1.2);
    tail.rotation.z = -Math.PI / 2 - 0.16;
    tail.rotation.y = 0.34;
    group.add(tail);
  } else {
    // Planets proper: a lit sphere, an atmosphere shell, a slow spin.
    const tex = planetTexture(def.kind, index * 13 + 5);
    const mat = def.kind === 'ocean'
      ? new THREE.MeshPhongMaterial({ map: tex, shininess: 55, specular: new THREE.Color(0x86c9dd) })
      : new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, metalness: 0.02 });
    if (def.kind === 'ember' || def.kind === 'forge' || def.kind === 'shard') {
      mat.emissive = new THREE.Color(def.kind === 'shard' ? 0x1d5c4a : 0xb33c08);
      mat.emissiveMap = tex;
      mat.emissiveIntensity = def.kind === 'shard' ? 0.8 : 1.05;
    }
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(r, 44, 30), mat);
    sphere.rotation.z = 0.18;
    group.add(sphere);
    node.spinTarget = sphere;
    if (def.kind === 'giant' || def.kind === 'ocean') {
      const clouds = new THREE.Mesh(
        new THREE.SphereGeometry(r * 1.04, 36, 24),
        new THREE.MeshStandardMaterial({ map: cloudTexture(index * 7 + 3), transparent: true, roughness: 1, depthWrite: false })
      );
      clouds.rotation.z = 0.18;
      group.add(clouds);
      node.clouds = clouds;
    }
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(r * 1.13, 32, 22),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(tone[0] / 255, tone[1] / 255, tone[2] / 255),
        transparent: true, opacity: 0.15, side: THREE.BackSide,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false
      })
    );
    group.add(shell);
    if (def.kind === 'giant') {
      // Ring bands run radially: the canvas v axis maps to ring radius.
      const ringTex = canvasTexture(16, 256, (g, w, h) => {
        for (let y = 0; y < h; y += 1) {
          const t = y / h;
          const a = 0.10 + 0.62 * Math.abs(Math.sin(t * 20) * 0.6 + Math.sin(t * 43 + 2) * 0.4);
          g.fillStyle = `rgba(233, 192, 118, ${a})`;
          g.fillRect(0, y, w, 1);
        }
      });
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(r * 1.38, r * 2.05, 96, 1),
        new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })
      );
      ring.rotation.x = -Math.PI / 2 + 0.34;
      ring.rotation.y = 0.12;
      group.add(ring);
    }
    if (def.kind === 'shard') {
      // The Crown never fell apart: a ring of its own broken pieces.
      const fragGeo = new THREE.DodecahedronGeometry(3.6);
      const fragMat = new THREE.MeshStandardMaterial({ color: 0x67766e, roughness: 0.95, flatShading: true });
      const frags = new THREE.InstancedMesh(fragGeo, fragMat, 42);
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const e = new THREE.Euler();
      for (let i = 0; i < 42; i += 1) {
        const a = (i / 42) * TAU + hash(i * 3.3) * 0.3;
        const rr = r * (1.45 + hash(i * 7.1) * 0.5);
        e.set(hash(i) * 3, hash(i * 2) * 3, hash(i * 3) * 3);
        q.setFromEuler(e);
        const s = 0.6 + hash(i * 5.7) * 1.1;
        m.compose(new THREE.Vector3(Math.cos(a) * rr, (hash(i * 9.4) - 0.5) * 14, Math.sin(a) * rr), q, new THREE.Vector3(s, s, s));
        frags.setMatrixAt(i, m);
      }
      group.add(frags);
    }
  }

  // Name plate and the flat survey rings live above the plane picture.
  const label = labelSprite(def.name, false);
  label.position.set(0, def.kind === 'monolith' ? 122 : r * 0.35 + 16, -(r + 40));
  group.add(label);
  node.label = label;
  node.labelCharted = labelSprite(def.name, true);
  node.labelCharted.position.copy(label.position);
  node.labelCharted.visible = false;
  group.add(node.labelCharted);

  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffb454, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false
  });
  const scanRing = new THREE.Mesh(new THREE.RingGeometry(0.984, 1.0, 72), ringMat);
  scanRing.rotation.x = -Math.PI / 2;
  scanRing.position.y = 1.2;
  group.add(scanRing);
  node.scanRing = scanRing;
  node.ringMat = ringMat;

  const doneMat = new THREE.MeshBasicMaterial({
    color: 0x7be3a8, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false
  });
  const doneRing = new THREE.Mesh(new THREE.RingGeometry(0.94, 1.0, 72), doneMat);
  doneRing.rotation.x = -Math.PI / 2;
  doneRing.position.y = 1.0;
  doneRing.visible = false;
  group.add(doneRing);
  node.doneRing = doneRing;

  const arcMat = new THREE.MeshBasicMaterial({
    color: 0xffe1a8, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false
  });
  node.arcMat = arcMat;
  node.arc = null;
  node.arcShown = -1;

  group.position.set(def.fx * SECTOR.width, 0, def.fy * SECTOR.height);
  return node;
}

function buildShip() {
  const ship = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xe9e1cd, roughness: 0.34, metalness: 0.55 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x3a4148, roughness: 0.5, metalness: 0.7 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xd97c2b, roughness: 0.45, metalness: 0.4 });

  const fuselage = new THREE.Mesh(new THREE.CapsuleGeometry(5.6, 15, 6, 12), hullMat);
  fuselage.rotation.z = Math.PI / 2;
  ship.add(fuselage);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(5.4, 11, 14), accentMat);
  nose.rotation.z = -Math.PI / 2;
  nose.position.x = 15.5;
  ship.add(nose);
  const cockpit = new THREE.Mesh(
    new THREE.SphereGeometry(3.6, 14, 12),
    new THREE.MeshStandardMaterial({ color: 0x1c2422, roughness: 0.15, metalness: 0.3, emissive: 0xffb454, emissiveIntensity: 0.9 })
  );
  cockpit.scale.set(1.25, 0.72, 0.9);
  cockpit.position.set(6.5, 3.4, 0);
  ship.add(cockpit);
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(11, 1.1, 17), darkMat);
    wing.position.set(-7.5, -0.4, side * 9.5);
    wing.rotation.y = side * -0.38;
    ship.add(wing);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.5, 3.4),
      new THREE.MeshStandardMaterial({ color: 0x552200, emissive: 0xff8a3c, emissiveIntensity: 1.6 }));
    tip.position.set(-11.5, -0.4, side * 16.6);
    ship.add(tip);
    const navMat = new THREE.MeshBasicMaterial({ color: side < 0 ? 0xff4a3c : 0x51ff9a });
    const nav = new THREE.Mesh(new THREE.SphereGeometry(1.5, 8, 8), navMat);
    nav.position.set(-4, 0.6, side * 13.5);
    ship.add(nav);
    if (side < 0) ship.userData.navMatL = navMat; else ship.userData.navMatR = navMat;
  }
  const fin = new THREE.Mesh(new THREE.BoxGeometry(8, 6.5, 1), accentMat);
  fin.position.set(-9.5, 3.6, 0);
  fin.rotation.z = 0.35;
  ship.add(fin);

  // Greeble pass: the ship stops reading as three primitives and starts
  // reading as a machine — spine tanks, a dish, hull panel seams, amber
  // accent stripes and a row of lit portholes down the flank.
  for (const side of [-1, 1]) {
    const tank = new THREE.Mesh(new THREE.CapsuleGeometry(2.1, 6.5, 4, 10), darkMat);
    tank.rotation.z = Math.PI / 2;
    tank.position.set(-3.5, -3.4, side * 4.6);
    ship.add(tank);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(15, 0.85, 0.5),
      new THREE.MeshStandardMaterial({ color: 0xd97c2b, roughness: 0.4, metalness: 0.4, emissive: 0x903c00, emissiveIntensity: 0.55 }));
    stripe.position.set(0.5, 1.1, side * 5.62);
    ship.add(stripe);
  }
  const keel = new THREE.Mesh(new THREE.BoxGeometry(13, 1.6, 3.2), darkMat);
  keel.position.set(-1, -4.6, 0);
  ship.add(keel);
  const dish = new THREE.Mesh(new THREE.SphereGeometry(3.1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2.6),
    new THREE.MeshStandardMaterial({ color: 0xcabf9f, roughness: 0.3, metalness: 0.7, side: THREE.DoubleSide }));
  dish.position.set(-6.5, 5.4, 0);
  dish.rotation.x = -0.5;
  dish.rotation.z = 0.35;
  ship.add(dish);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 5.5, 6), darkMat);
  mast.position.set(-6.5, 3.4, 0);
  ship.add(mast);
  const portMat = new THREE.MeshBasicMaterial({ color: 0xffd98f });
  for (let i = 0; i < 4; i += 1) {
    for (const side of [-1, 1]) {
      const port = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 0.4), portMat);
      port.position.set(-3.5 + i * 3.1, -0.9, side * 5.6);
      ship.add(port);
    }
  }
  const seamMat = new THREE.MeshBasicMaterial({ color: 0x4a4234 });
  for (const sx of [-6, 1.5, 8.5]) {
    const seam = new THREE.Mesh(new THREE.TorusGeometry(5.62, 0.28, 6, 20), seamMat);
    seam.rotation.y = Math.PI / 2;
    seam.position.x = sx;
    seam.scale.set(1, 1, 0.92);
    ship.add(seam);
  }

  // Engine flame: two additive cones, lit by one real point light.
  const flame = new THREE.Group();
  const outer = new THREE.Mesh(
    new THREE.ConeGeometry(4.4, 19, 14, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xff7a26, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })
  );
  outer.rotation.z = -Math.PI / 2;
  outer.position.x = -9.5;
  flame.add(outer);
  const inner = new THREE.Mesh(
    new THREE.ConeGeometry(2.3, 12, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffe2ae, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })
  );
  inner.rotation.z = -Math.PI / 2;
  inner.position.x = -6;
  flame.add(inner);
  flame.position.x = -11;
  ship.add(flame);
  const engineLight = new THREE.PointLight(0xff9a3c, 0.5, 300);
  engineLight.position.set(-14, 2, 0);
  ship.add(engineLight);
  ship.userData.flame = flame;
  ship.userData.engineLight = engineLight;
  return ship;
}

function buildPip() {
  // PIP: a palm-sized survey drone — teal shell, one huge amber eye, a
  // humming ring. It rides the Vela's port wing and photobombs every frame.
  const pip = new THREE.Group();
  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(4.4, 18, 14),
    new THREE.MeshStandardMaterial({ color: 0x1f8a7a, roughness: 0.3, metalness: 0.6 })
  );
  shell.scale.set(1.15, 0.88, 1);
  pip.add(shell);
  const eye = new THREE.Mesh(
    new THREE.SphereGeometry(2.3, 14, 12),
    new THREE.MeshStandardMaterial({ color: 0x201404, emissive: 0xffc46b, emissiveIntensity: 2.4, roughness: 0.2 })
  );
  eye.position.set(3.4, 0.7, 0);
  pip.add(eye);
  const eyeGlow = makeGlowSprite([255, 196, 107], 17, 0.65);
  eyeGlow.position.set(4.4, 0.7, 0);
  pip.add(eyeGlow);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(6.4, 0.7, 8, 28),
    new THREE.MeshStandardMaterial({ color: 0xd9c9a3, roughness: 0.35, metalness: 0.8, emissive: 0x694d1f, emissiveIntensity: 0.5 })
  );
  ring.rotation.x = Math.PI / 2.4;
  pip.add(ring);
  pip.userData.ring = ring;
  const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 5, 6),
    new THREE.MeshStandardMaterial({ color: 0x8a97a3, metalness: 0.8, roughness: 0.4 }));
  stalk.position.set(-2.4, 5, 0);
  stalk.rotation.z = 0.4;
  pip.add(stalk);
  const tipMat = new THREE.MeshBasicMaterial({ color: 0xffb454 });
  const tip = new THREE.Mesh(new THREE.SphereGeometry(1.15, 8, 8), tipMat);
  tip.position.set(-3.4, 7.3, 0);
  pip.add(tip);
  pip.userData.tipMat = tipMat;
  for (const side of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.SphereGeometry(1.7, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0x14524a, roughness: 0.4, metalness: 0.5 }));
    pod.scale.set(1.3, 0.8, 0.8);
    pod.position.set(-1.5, -1.2, side * 4.6);
    pip.add(pod);
  }
  return pip;
}

const BELT_LEGS = [
  [[0.45, 0.38], [0.55, 0.52]],
  [[0.55, 0.52], [0.68, 0.86]],
  [[0.68, 0.86], [0.86, 0.62]],
  [[0.55, 0.52], [0.30, 0.72]],
  [[0.30, 0.72], [0.10, 0.55]],
  [[0.55, 0.52], [0.78, 0.16]],
  [[0.45, 0.38], [0.44, 0.09]], // start -> the Monolith: its own debris court
  [[0.55, 0.52], [0.44, 0.09]]
];
const BELT_COUNT = 416;

function init() {
  const glCanvas = document.createElement('canvas');
  glCanvas.id = 'gl';
  document.body.insertBefore(glCanvas, document.body.firstChild);
  const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true });
  renderer.setSize(VIEW.width, VIEW.height, false);
  renderer.setPixelRatio(1);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.setClearColor(0x04120d, 1);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x04120d, 0.00034);
  const camera = new THREE.PerspectiveCamera(50, VIEW.width / VIEW.height, 1, 9000);

  scene.add(new THREE.HemisphereLight(0xffe3b8, 0x0b2f28, 0.6));
  const sunLight = new THREE.DirectionalLight(0xffd9a0, 1.25);
  scene.add(sunLight);
  scene.add(sunLight.target);

  // The golden parent star: halo + core sprites that ride with the camera.
  const sun = new THREE.Group();
  sun.add(makeGlowSprite([255, 196, 110], 900, 0.55));
  sun.add(makeGlowSprite([255, 232, 175], 300, 0.95));
  scene.add(sun);

  // Starfield: three depths of warm-tinted points in a box around the play.
  const starGroup = new THREE.Group();
  const starLayers = [
    { n: 900, size: 1.7, opacity: 0.75 },
    { n: 420, size: 2.8, opacity: 0.9 },
    { n: 130, size: 4.4, opacity: 1 }
  ];
  for (const [li, layer] of starLayers.entries()) {
    const pos = new Float32Array(layer.n * 3);
    const col = new Float32Array(layer.n * 3);
    const tints = [[1, 1, 1], [0.92, 0.97, 1], [1, 0.93, 0.8], [1, 0.85, 0.72], [0.85, 1, 0.95]];
    for (let i = 0; i < layer.n; i += 1) {
      pos[i * 3] = (hash(i * 3.1 + li * 91) - 0.5) * 5600;
      pos[i * 3 + 1] = -60 - hash(i * 5.7 + li * 57) * 500 + (li === 2 ? 260 * hash(i * 9.3) : 0);
      pos[i * 3 + 2] = (hash(i * 7.9 + li * 31) - 0.5) * 5600;
      const t = tints[Math.floor(hash(i * 1.7 + li) * tints.length)];
      col[i * 3] = t[0];
      col[i * 3 + 1] = t[1];
      col[i * 3 + 2] = t[2];
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({
      size: layer.size, sizeAttenuation: false, vertexColors: true,
      transparent: true, opacity: layer.opacity, depthWrite: false, fog: false
    });
    starGroup.add(new THREE.Points(geo, mat));
  }
  scene.add(starGroup);

  const bodies = BODIES.map((def, i) => {
    const node = buildBodyNode(def, i);
    scene.add(node.group);
    return node;
  });

  // Simulated asteroids: one instanced mesh, matrices per frame.
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0xa08b6d, roughness: 0.95, flatShading: true });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, ASTEROIDS);
  rocks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(rocks);

  // The decorative belt along the survey legs (+ the Monolith's court).
  const belt = new THREE.InstancedMesh(rockGeo, rockMat.clone(), BELT_COUNT);
  {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    let placed = 0;
    for (const [[afx, afy], [bfx, bfy]] of BELT_LEGS) {
      const ax = afx * SECTOR.width;
      const ay = afy * SECTOR.height;
      const dx = (bfx - afx) * SECTOR.width;
      const dy = (bfy - afy) * SECTOR.height;
      const len = Math.hypot(dx, dy);
      for (let i = 0; i < 52 && placed < BELT_COUNT; i += 1) {
        placed += 1;
        const t = hash(placed * 3.17);
        const off = (hash(placed * 7.71) - 0.5) * 300;
        const x = ax + dx * t + (-dy / len) * off;
        const z = ay + dy * t + (dx / len) * off;
        const s = 2.5 + hash(placed * 5.33) * 7.5;
        e.set(hash(placed) * 3, hash(placed * 2.2) * 3, hash(placed * 4.1) * 3);
        q.setFromEuler(e);
        m.compose(new THREE.Vector3(x, (hash(placed * 6.3) - 0.5) * 22, z), q, new THREE.Vector3(s, s * 0.8, s));
        belt.setMatrixAt(placed - 1, m);
      }
    }
    belt.count = placed;
  }
  scene.add(belt);

  // Nebulae get built per world (positions live on the world object).
  const nebulaGroup = new THREE.Group();
  scene.add(nebulaGroup);

  const ship = buildShip();
  ship.scale.setScalar(1.6); // visual bulk only — the sim keeps its own radius
  scene.add(ship);
  const pip = buildPip();
  pip.scale.setScalar(1.3);
  scene.add(pip);

  // Fuel pods.
  const podProto = new THREE.Group();
  const can = new THREE.Mesh(
    new THREE.CylinderGeometry(5, 5, 13, 12),
    new THREE.MeshStandardMaterial({ color: 0xd98a2e, roughness: 0.4, metalness: 0.5 })
  );
  podProto.add(can);
  const win = new THREE.Mesh(new THREE.BoxGeometry(5.5, 3.4, 5.5), new THREE.MeshBasicMaterial({ color: 0xa4ffc0 }));
  win.position.y = 1;
  podProto.add(win);
  podProto.add(makeGlowSprite([255, 180, 84], 52, 0.5));
  const pods = [];
  for (let i = 0; i < 6; i += 1) {
    const p = podProto.clone();
    scene.add(p);
    pods.push(p);
  }

  // Distress beacon buoy.
  const beacon = new THREE.Group();
  const buoy = new THREE.Mesh(new THREE.SphereGeometry(5, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xd8dee2, roughness: 0.35, metalness: 0.6, emissive: 0x2ee6c8, emissiveIntensity: 0.7 }));
  beacon.add(buoy);
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(1.6, 3.4, 130, 10, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x2ee6c8, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })
  );
  beam.position.y = 65;
  beacon.add(beam);
  beacon.add(makeGlowSprite([46, 230, 200], 90, 0.6));
  beacon.visible = false;
  scene.add(beacon);

  // Trails: ship (amber) and PIP (teal), fading point ribbons.
  function makeTrail(color, n, size) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const mat = new THREE.PointsMaterial({
      size, sizeAttenuation: true, vertexColors: true, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    scene.add(points);
    return { points, history: [], color: new THREE.Color(color), n };
  }
  const shipTrail = makeTrail(0xff9a3c, 70, 7);
  const pipTrail = makeTrail(0x2ee6c8, 40, 5);

  // The veil backdrop planet, parented to the camera for title/end screens.
  scene.add(camera);
  const veilPlanet = new THREE.Group();
  const veilSphere = new THREE.Mesh(new THREE.SphereGeometry(238, 44, 30),
    new THREE.MeshStandardMaterial({ map: planetTexture('giant', 71), roughness: 0.9 }));
  veilPlanet.add(veilSphere);
  const veilRing = new THREE.Mesh(
    new THREE.RingGeometry(238 * 1.38, 238 * 2.05, 96, 1),
    new THREE.MeshBasicMaterial({ color: 0xf5d9a8, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false })
  );
  veilRing.rotation.x = -Math.PI / 2 + 0.34;
  veilPlanet.add(veilRing);
  veilPlanet.position.set(310, -330, -660);
  veilPlanet.visible = false;
  camera.add(veilPlanet);
  const veilLight = new THREE.PointLight(0xffd9a0, 1.3, 0);
  veilLight.position.set(-260, 320, 160);
  camera.add(veilLight);

  // Foreground silhouette rocks: near-camera, unlit, pure shape. The
  // screenshot staging enables them so poster frames gain a near layer.
  const fgGroup = new THREE.Group();
  const fgMat = new THREE.MeshBasicMaterial({ color: 0x16261b, fog: false });
  const fgRocks = [];
  for (let i = 0; i < 6; i += 1) {
    const geo = new THREE.DodecahedronGeometry(1, 0);
    const posA = geo.attributes.position;
    for (let v = 0; v < posA.count; v += 1) {
      const j = 0.72 + hash(i * 31 + v * 3.7) * 0.6;
      posA.setXYZ(v, posA.getX(v) * j, posA.getY(v) * j * 0.8, posA.getZ(v) * j);
    }
    geo.computeVertexNormals();
    const rock = new THREE.Mesh(geo, fgMat);
    rock.visible = false;
    fgGroup.add(rock);
    fgRocks.push(rock);
  }
  scene.add(fgGroup);

  R = {
    renderer, scene, camera, sun, sunLight, starGroup, nebulaGroup, bodies,
    rocks, ship, pip, pods, beacon, shipTrail, pipTrail, veilPlanet, veilSphere, veilRing, fgRocks,
    nebulaeBuiltFor: null, lastAngle: 0, bank: 0, trailClock: 0, veilKind: null, navMark: null
  };
  return R;
}

function buildNebulae(world) {
  const tones = [[232, 150, 52], [38, 178, 160], [198, 90, 50]];
  world.nebulae.forEach((neb, i) => {
    const tone = tones[neb.tone % tones.length];
    const layers = [[2.6, 0.13], [1.7, 0.17], [0.95, 0.2]];
    for (const [mult, op] of layers) {
      const s = makeGlowSprite(tone, neb.r * mult, op);
      s.position.set(neb.x, -30, neb.y);
      R.nebulaGroup.add(s);
    }
    for (let k = 0; k < 3; k += 1) {
      const a = hash(i * 17 + k * 5) * TAU;
      const d = neb.r * (0.3 + hash(i * 31 + k) * 0.4);
      const s = makeGlowSprite(tone, neb.r * (0.55 + hash(i * 7 + k * 13) * 0.45), 0.15);
      s.position.set(neb.x + Math.cos(a) * d, -24, neb.y + Math.sin(a) * d * 0.7);
      R.nebulaGroup.add(s);
    }
  });
  R.nebulaeBuiltFor = world;
}

/* ------------------------------------------------------------------ */
/* Per-frame sync: the simulation's state, worn by the 3D scene        */
/* ------------------------------------------------------------------ */

const _m4 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();

function pushTrail(trail, x, y, z) {
  trail.history.unshift({ x, y, z });
  if (trail.history.length > trail.n) trail.history.pop();
  const pos = trail.points.geometry.attributes.position;
  const col = trail.points.geometry.attributes.color;
  for (let i = 0; i < trail.n; i += 1) {
    const p = trail.history[Math.min(i, trail.history.length - 1)] || { x, y, z };
    pos.setXYZ(i, p.x, p.y, p.z);
    const fade = Math.pow(1 - i / trail.n, 1.6);
    col.setXYZ(i, trail.color.r * fade, trail.color.g * fade, trail.color.b * fade);
  }
  pos.needsUpdate = true;
  col.needsUpdate = true;
}

function syncScene(world, screen) {
  const t = world.time;
  const ship = world.ship;

  // Camera: high astern of the ship, looking down the plane at it.
  const tx = ship.x;
  const tz = ship.y;
  R.camera.position.set(tx, CAM_H, tz + CAM_D);
  R.camera.lookAt(tx, 0, tz - 26);
  R.sun.position.set(tx - 620, 330, tz - 1500);
  R.sunLight.position.set(tx - 420, 640, tz - 330);
  R.sunLight.target.position.set(tx, 0, tz);
  if (world.event && world.event.type === 'storm') {
    R.sunLight.intensity = 0.92 + Math.sin(t * 31) * 0.22 + Math.sin(t * 57) * 0.12;
  } else {
    R.sunLight.intensity = 1.1;
  }
  R.starGroup.position.set(tx, 0, tz);

  // Bodies.
  world.bodies.forEach((body, i) => {
    const node = R.bodies[i];
    if (node.spinTarget) {
      if (node.def.kind === 'monolith') node.spinTarget.rotation.y = 0.5 + Math.sin(t * 0.11 + body.phase) * 0.1;
      else if (node.def.kind === 'station') node.spinTarget.rotation.x = t * 0.25 + body.phase;
      else node.spinTarget.rotation.y = t * 0.03 * (i % 2 ? 1 : -1) + body.phase;
    }
    if (node.clouds) node.clouds.rotation.y = t * 0.045 * (i % 2 ? 1 : -1) + body.phase;
    if (node.orbiters) {
      node.orbiters.forEach((s, k) => {
        const a = t * (0.24 + k * 0.05) + k * 1.7 + body.phase;
        s.position.set(Math.cos(a) * 52, 18 + Math.sin(t * 0.6 + k * 2.1) * 16, Math.sin(a) * 52);
        s.rotation.set(a * 1.3, a * 0.7, 0);
      });
      node.light.intensity = 1.3 + Math.sin(t * 1.7 + body.phase) * 0.45;
    }
    if (node.beaconMat) node.beaconMat.color.setHex(Math.sin(t * 4 + body.phase) > 0 ? 0xff5a4a : 0x571d16);
    if (node.def.kind === 'exchange') {
      const warm = Math.sin(t * 4 + body.phase) > 0;
      node.beaconMat.color.setHex(warm ? 0x51ff9a : 0x14401f);
      if (node.dockLamps) {
        const lampOn = Math.sin(t * 2.6 + body.phase) > -0.25;
        node.dockLamps.forEach((m) => m.color.setHex(lampOn ? 0xffb454 : 0x6b4a1c));
      }
      if (node.light) node.light.intensity = world.docked ? 1.9 : 1.1;
    }
    const range = body.radius + world.scanRange;
    node.scanRing.scale.set(range, range, 1);
    node.ringMat.opacity = world.scanTarget === i ? 0.65 + 0.3 * Math.sin(t * 6) : 0.32;
    node.ringMat.color.setHex(body.charted ? 0x7be3a8 : 0xffb454);
    node.doneRing.visible = body.charted;
    node.doneRing.scale.set(body.radius + 16, body.radius + 16, 1);
    node.label.visible = !body.charted;
    node.labelCharted.visible = body.charted;
    node.glow.material.opacity = body.charted ? 0.34 : 0.5;
    // Scan progress arc, rebuilt only when the shown fraction moves.
    const shown = world.scanTarget === i || body.charted ? body.scan : 0;
    if (Math.abs(shown - node.arcShown) > 0.01) {
      node.arcShown = shown;
      if (node.arc) {
        node.group.remove(node.arc);
        node.arc.geometry.dispose();
        node.arc = null;
      }
      if (shown > 0.01) {
        const rr = body.radius + world.scanRange * 0.55;
        const arc = new THREE.Mesh(
          new THREE.RingGeometry(rr - 3.5, rr + 3.5, 48, 1, 0, Math.max(0.02, shown) * TAU),
          node.arcMat
        );
        arc.rotation.x = -Math.PI / 2;
        arc.rotation.z = Math.PI / 2;
        arc.position.y = 2;
        node.group.add(arc);
        node.arc = arc;
      }
    }
  });

  // Asteroids.
  world.asteroids.forEach((rock, i) => {
    _e.set(rock.angle, rock.angle * 0.7, rock.angle * 0.3);
    _q.setFromEuler(_e);
    _v.set(rock.x, 0, rock.y);
    _s.set(rock.r, rock.r * 0.78, rock.r * 1.08);
    R.rocks.setMatrixAt(i, _m4.compose(_v, _q, _s));
  });
  R.rocks.instanceMatrix.needsUpdate = true;

  // Pods.
  world.pods.forEach((pod, i) => {
    const p = R.pods[i];
    p.visible = !pod.taken;
    if (pod.taken) return;
    p.position.set(pod.x, 4 + Math.sin(t * 1.3 + pod.phase) * 2.2, pod.y);
    p.rotation.y = Math.sin(t * 0.9 + pod.phase) * 0.4;
  });

  // Beacon.
  if (world.beacon) {
    R.beacon.visible = true;
    R.beacon.position.set(world.beacon.x, 5 + Math.sin(t * 2 + world.beacon.phase) * 2.5, world.beacon.y);
    R.beacon.rotation.y = t * 0.8;
  } else {
    R.beacon.visible = false;
  }

  // Ship.
  R.ship.position.set(ship.x, 7, ship.y);
  R.ship.rotation.set(0, -ship.angle, 0);
  const angleVel = (ship.angle - R.lastAngle) * 60;
  R.lastAngle = ship.angle;
  R.bank += (Math.max(-0.5, Math.min(0.5, -angleVel * 0.35)) - R.bank) * 0.12;
  R.ship.rotation.x = R.bank;
  const flame = R.ship.userData.flame;
  flame.visible = ship.thrusting;
  if (ship.thrusting) {
    const flick = 0.85 + hash(Math.floor(t * 47)) * 0.45;
    flame.scale.set(flick * (ship.boosting ? 1.5 : 1), 1, 1);
    R.ship.userData.engineLight.intensity = ship.boosting ? 2.4 : 1.5;
  } else {
    R.ship.userData.engineLight.intensity = 0.35;
  }
  const blink = Math.sin(t * 3.2) > 0;
  R.ship.userData.navMatL.color.setHex(blink ? 0xff4a3c : 0x571d16);
  R.ship.userData.navMatR.color.setHex(blink ? 0x51ff9a : 0x14401f);

  // PIP: station off the port wing, bobbing, ring humming, eye on the ship.
  const orbit = ship.angle + 2.45 + Math.sin(t * 0.7) * 0.22;
  const pipX = ship.x + Math.cos(orbit) * 42;
  const pipZ = ship.y + Math.sin(orbit) * 42;
  const pipY = 15 + Math.sin(t * 2.2) * 3.2;
  R.pip.position.set(pipX, pipY, pipZ);
  R.pip.lookAt(ship.x + ship.vx * 0.22, 8, ship.y + ship.vy * 0.22);
  R.pip.userData.ring.rotation.z = t * 1.8;
  R.pip.userData.ring.rotation.x = Math.PI / 2.4 + Math.sin(t * 1.3) * 0.3;
  R.pip.userData.tipMat.color.setHex(Math.sin(t * 5) > 0.4 ? 0xffb454 : 0x6b4a1c);

  // Trails.
  R.trailClock += 1;
  if (ship.thrusting && R.trailClock % 2 === 0) {
    pushTrail(R.shipTrail,
      ship.x - Math.cos(ship.angle) * 20, 5, ship.y - Math.sin(ship.angle) * 20);
  }
  if (R.trailClock % 3 === 0) pushTrail(R.pipTrail, pipX, pipY - 2, pipZ);

  // Nav mark: a pillar of light where the player clicked.
  if (world.nav) {
    if (!R.navMark) {
      R.navMark = new THREE.Group();
      const pin = new THREE.Mesh(
        new THREE.CylinderGeometry(1.2, 1.2, 60, 8),
        new THREE.MeshBasicMaterial({ color: 0x7fd8ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
      );
      pin.position.y = 30;
      R.navMark.add(pin);
      R.navMark.add(makeGlowSprite([127, 216, 255], 44, 0.6));
      R.scene.add(R.navMark);
    }
    R.navMark.visible = true;
    R.navMark.position.set(world.nav.x, 0, world.nav.y);
  } else if (R.navMark) {
    R.navMark.visible = false;
  }

  // Foreground silhouettes: parked off the camera's near corners while a
  // poster scene runs, hidden in every other frame.
  R.fgRocks.forEach((rock, i) => {
    const spec = FG_SPEC && FG_SPEC[i];
    rock.visible = !!spec && screen === SCREEN_PLAY;
    if (!spec) return;
    rock.position.set(tx + spec.dx, spec.y, tz + spec.dz);
    rock.scale.set(spec.s, spec.s * 0.8, spec.s);
    rock.rotation.set(t * 0.03 * (i + 1), t * 0.021 * (i + 2), 0);
  });

  // Veil backdrop planet (title / end screens), dressed per screen.
  const veilKind = screen === SCREEN_TITLE ? 'giant' : screen === SCREEN_OVER
    ? (world.status === 'won' ? 'ocean' : 'ember') : null;
  R.veilPlanet.visible = veilKind !== null;
  if (veilKind && R.veilKind !== veilKind) {
    R.veilKind = veilKind;
    R.veilSphere.material.map = planetTexture(veilKind, 71);
    R.veilRing.visible = veilKind === 'giant';
    if (veilKind === 'ember') {
      R.veilSphere.material.emissive = new THREE.Color(0xb33c08);
      R.veilSphere.material.emissiveMap = R.veilSphere.material.map;
      R.veilSphere.material.emissiveIntensity = 1.0;
    } else {
      R.veilSphere.material.emissive = new THREE.Color(0x000000);
      R.veilSphere.material.emissiveMap = null;
    }
    R.veilSphere.material.needsUpdate = true;
  }
  if (veilKind) R.veilSphere.rotation.y = t * 0.02;
}

/* ------------------------------------------------------------------ */
/* 2D overlay: vignette, storm static, HUD, veils                      */
/* ------------------------------------------------------------------ */

function drawVignette(ctx) {
  const g = ctx.createRadialGradient(
    VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.42,
    VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.98
  );
  g.addColorStop(0, 'rgba(2, 8, 6, 0)');
  g.addColorStop(1, 'rgba(2, 8, 6, 0.42)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function drawStormStatic(ctx, world) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 190, 92, 0.20)';
  ctx.lineWidth = 1;
  const n = 26;
  const tick = Math.floor(world.time * 9);
  for (let i = 0; i < n; i += 1) {
    const x = hash(i * 13.7 + tick * 3.1) * VIEW.width;
    const y = hash(i * 7.9 + tick) * VIEW.height;
    const len = 20 + hash(i * 3.3 + tick) * 70;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + len * 0.24);
    ctx.stroke();
  }
  ctx.restore();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(5, 19, 15, 0.86)';
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
  // The house signature: one thick amber bar riding the panel's top edge,
  // with a short teal counter-bar — a designed object, not a debug box.
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.clip();
  const bar = ctx.createLinearGradient(x, 0, x + w, 0);
  bar.addColorStop(0, '#ffb454');
  bar.addColorStop(0.72, '#ffb454');
  bar.addColorStop(0.72, '#2ee6c8');
  bar.addColorStop(1, '#2ee6c8');
  ctx.fillStyle = bar;
  ctx.fillRect(x, y, w, 4.5);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.fillRect(x, y + 4.5, w, 1);
  ctx.restore();
}

/** Tiny shape-icons for the gauges: droplet, shield, data diamond. */
function gaugeIcon(ctx, kind, cx, cy, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  if (kind === 'fuel') {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 7);
    ctx.bezierCurveTo(cx + 5.4, cy - 0.5, cx + 5.8, cy + 2.2, cx + 5.8, cy + 3.6);
    ctx.bezierCurveTo(cx + 5.8, cy + 7.4, cx + 3.2, cy + 9, cx, cy + 9);
    ctx.bezierCurveTo(cx - 3.2, cy + 9, cx - 5.8, cy + 7.4, cx - 5.8, cy + 3.6);
    ctx.bezierCurveTo(cx - 5.8, cy + 2.2, cx - 5.4, cy - 0.5, cx, cy - 7);
    ctx.fill();
    ctx.fillStyle = 'rgba(4, 16, 12, 0.55)';
    ctx.beginPath();
    ctx.arc(cx - 1.6, cy + 3.4, 2, 0, TAU);
    ctx.fill();
  } else if (kind === 'hull') {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 8);
    ctx.lineTo(cx + 6.8, cy - 5.4);
    ctx.lineTo(cx + 6.8, cy + 1.6);
    ctx.bezierCurveTo(cx + 6.8, cy + 6.2, cx + 3.4, cy + 8.4, cx, cy + 9.6);
    ctx.bezierCurveTo(cx - 3.4, cy + 8.4, cx - 6.8, cy + 6.2, cx - 6.8, cy + 1.6);
    ctx.lineTo(cx - 6.8, cy - 5.4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(4, 16, 12, 0.55)';
    ctx.fillRect(cx - 1.1, cy - 3.4, 2.2, 7.4);
    ctx.fillRect(cx - 3.4, cy - 1.1, 6.8, 2.2);
  } else {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-5, -5, 10, 10);
    ctx.fillStyle = 'rgba(4, 16, 12, 0.5)';
    ctx.fillRect(-2, -2, 4, 4);
    ctx.restore();
  }
  ctx.restore();
}

function sectionTitle(ctx, x, y, text) {
  ctx.fillStyle = PALETTE.accent;
  ctx.fillRect(x, y - 8, 4, 11);
  ctx.font = '800 12px ' + FONT;
  ctx.textAlign = 'left';
  try { ctx.letterSpacing = '2.5px'; } catch { /* older engines: no tracking */ }
  ctx.fillText(text, x + 11, y);
  try { ctx.letterSpacing = '0px'; } catch { /* older engines: no tracking */ }
}

function gauge(ctx, x, y, w, kind, label, valueText, frac, stops, warn) {
  gaugeIcon(ctx, kind, x + 8, y - 1, warn ? '#ff8a76' : stops[1]);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '800 10px ' + FONT;
  ctx.textAlign = 'left';
  try { ctx.letterSpacing = '1.6px'; } catch { /* older engines: no tracking */ }
  ctx.fillText(label, x + 22, y - 5);
  try { ctx.letterSpacing = '0px'; } catch { /* older engines: no tracking */ }
  ctx.fillStyle = warn ? PALETTE.bad : PALETTE.text;
  ctx.font = '800 17px ' + FONT;
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + w, y - 2);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
  ctx.beginPath();
  ctx.roundRect(x, y + 3, w, 12, 6);
  ctx.fill();
  const fw = Math.max(0, Math.min(1, frac)) * w;
  if (fw > 2) {
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, stops[0]);
    g.addColorStop(1, stops[1]);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(x, y + 3, fw, 12, 6);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(5, 8, 14, 0.5)';
  for (let i = 1; i < 10; i += 1) ctx.fillRect(x + (w / 10) * i - 0.5, y + 4.5, 1, 9);
  ctx.strokeStyle = 'rgba(255, 196, 107, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y + 3, w, 12, 6);
  ctx.stroke();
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

function drawHud(ctx, world) {
  // Ship's systems, top-left in one panel.
  const px = 16;
  const py = 16;
  const pw = 272;
  panel(ctx, px, py, pw, 178);
  sectionTitle(ctx, px + 14, py + 25, 'ISV VELA — SYSTEMS');
  gauge(ctx, px + 14, py + 52, pw - 28, 'fuel', 'FUEL', `${Math.round(world.fuel)} / ${FUEL.max}`,
    world.fuel / FUEL.max, world.fuel < 25 ? ['#ff9a7a', '#e33f2e'] : ['#ffd27a', '#ff8a3c'], world.fuel < 25);
  gauge(ctx, px + 14, py + 94, pw - 28, 'hull', 'HULL', `${Math.max(0, Math.round(world.hull))} / ${world.hullMax}`,
    world.hull / world.hullMax, world.hull < 35 ? ['#ff9a7a', '#e33f2e'] : ['#a5f0c5', '#2fbf71'], world.hull < 35);
  // Data readout: a fat diamond, a quiet label, a big number.
  gaugeIcon(ctx, 'data', px + 22, py + 130, PALETTE.accent);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '800 10px ' + FONT;
  try { ctx.letterSpacing = '1.6px'; } catch { /* older engines: no tracking */ }
  ctx.fillText('DATA BANKED', px + 36, py + 134);
  try { ctx.letterSpacing = '0px'; } catch { /* older engines: no tracking */ }
  ctx.fillStyle = PALETTE.text;
  ctx.font = '800 19px ' + FONT;
  ctx.textAlign = 'right';
  ctx.fillText(`${world.data}`, px + pw - 14, py + 136);
  ctx.textAlign = 'left';
  // Chart progress as pips, one per chartable body (the Exchange never charts).
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '800 10px ' + FONT;
  try { ctx.letterSpacing = '1.6px'; } catch { /* older engines: no tracking */ }
  ctx.fillText('CHARTED', px + 14, py + 164);
  try { ctx.letterSpacing = '0px'; } catch { /* older engines: no tracking */ }
  const chartable = world.bodies.filter((b) => b.kind !== 'exchange');
  const n = chartable.length;
  const pipStep = (pw - 84 - 52) / (n - 1);
  chartable.forEach((body, i) => {
    const cx = px + 84 + i * pipStep;
    const cy = py + 160;
    if (body.charted) {
      ctx.fillStyle = PALETTE.good;
      ctx.shadowColor = PALETTE.good;
      ctx.shadowBlur = 5;
      ctx.beginPath();
      ctx.arc(cx, cy, 4.6, 0, TAU);
      ctx.fill();
      ctx.shadowBlur = 0;
    } else {
      ctx.strokeStyle = 'rgba(230, 220, 195, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, 4.6, 0, TAU);
      ctx.stroke();
    }
  });
  ctx.fillStyle = PALETTE.text;
  ctx.font = '800 14px ' + FONT;
  ctx.textAlign = 'right';
  ctx.fillText(`${world.chartedCount}/${n}`, px + pw - 14, py + 165);
  ctx.textAlign = 'left';
  if (world.scooping) {
    ctx.fillStyle = PALETTE.good;
    ctx.font = '800 12.5px ' + FONT;
    const dots = '.'.repeat(1 + Math.floor(world.time * 2) % 3);
    ctx.fillText(`SCOOPING HYDROGEN${dots}`, px + 14, py + 196);
  }
  if (world.docked) {
    const ready = world.data >= 25;
    ctx.fillStyle = ready ? '#ffd98f' : PALETTE.muted;
    ctx.font = '800 12.5px ' + FONT;
    try { ctx.letterSpacing = '1.2px'; } catch { /* older engines: no tracking */ }
    ctx.fillText(ready ? '⚓ DOCKED — KESTREL EXCHANGE · TRADING 25 ⬡' : '⚓ DOCKED — KESTREL EXCHANGE · NEEDS 25 ⬡ TO TRADE', px + 14, py + 218);
    try { ctx.letterSpacing = '0px'; } catch { /* older engines: no tracking */ }
  }

  // Upgrades, bottom-left: what Data buys, and what is already fitted.
  const ux = 16;
  const uh = 104;
  const uy = VIEW.height - uh - 16;
  const uw = 318;
  panel(ctx, ux, uy, uw, uh);
  sectionTitle(ctx, ux + 14, uy + 25, 'UPGRADES — SPEND DATA');
  UPGRADES.forEach((u, i) => {
    const ry = uy + 48 + i * 21;
    const owned = world.upgrades[u.id];
    const afford = world.data >= u.cost;
    // A filled state chip: green FITTED, amber price, grey when out of reach.
    ctx.fillStyle = owned ? '#1d5c3a' : afford ? '#8a5a17' : 'rgba(255, 255, 255, 0.08)';
    ctx.beginPath();
    ctx.roundRect(ux + uw - 76, ry - 11, 62, 16, 8);
    ctx.fill();
    ctx.fillStyle = owned ? '#b9ffd2' : afford ? '#ffe1a8' : PALETTE.muted;
    ctx.font = '800 10px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(owned ? '✓ FITTED' : `${u.cost} ⬡ DATA`, ux + uw - 45, ry + 1);
    ctx.textAlign = 'left';
    ctx.fillStyle = owned ? 'rgba(123, 227, 168, 0.18)' : afford ? 'rgba(255, 180, 84, 0.22)' : 'rgba(255, 255, 255, 0.07)';
    ctx.beginPath();
    ctx.roundRect(ux + 14, ry - 11, 19, 16, 4);
    ctx.fill();
    ctx.fillStyle = owned ? PALETTE.good : PALETTE.text;
    ctx.font = '800 11.5px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(u.key, ux + 23.5, ry + 1);
    ctx.textAlign = 'left';
    ctx.fillStyle = owned ? PALETTE.good : afford ? PALETTE.text : PALETTE.muted;
    ctx.font = '800 11.5px ' + FONT;
    ctx.fillText(u.name, ux + 42, ry + 1);
    ctx.font = '10.5px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(u.blurb, ux + 152, ry + 1);
  });

  // Event banners, top centre: thick-bordered, loud, impossible to miss.
  if (world.event && world.event.type === 'storm') {
    const flash = 0.6 + 0.4 * Math.sin(world.time * 7);
    const label = '⚠  SOLAR STORM — HULL AT RISK  ⚠';
    ctx.font = '800 15px ' + FONT;
    try { ctx.letterSpacing = '2px'; } catch { /* older engines: no tracking */ }
    const bw = ctx.measureText(label).width + 56;
    const bx = (VIEW.width - bw) / 2;
    ctx.fillStyle = `rgba(80, 16, 8, ${0.62 + 0.25 * flash})`;
    ctx.strokeStyle = `rgba(255, 122, 90, ${0.55 + 0.45 * flash})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(bx, 16, bw, 44, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffd9c9';
    ctx.textAlign = 'center';
    ctx.fillText(label, VIEW.width / 2, 44);
    try { ctx.letterSpacing = '0px'; } catch { /* older engines: no tracking */ }
    ctx.textAlign = 'left';
  } else if (world.beacon) {
    const label = '✦  DISTRESS BEACON — ANSWER IT FOR SALVAGE  ✦';
    ctx.font = '800 14px ' + FONT;
    try { ctx.letterSpacing = '1.6px'; } catch { /* older engines: no tracking */ }
    const bw = ctx.measureText(label).width + 56;
    const bx = (VIEW.width - bw) / 2;
    ctx.fillStyle = 'rgba(6, 50, 44, 0.78)';
    ctx.strokeStyle = 'rgba(46, 230, 200, 0.8)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(bx, 16, bw, 44, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#c9fff2';
    ctx.textAlign = 'center';
    ctx.fillText(label, VIEW.width / 2, 44);
    try { ctx.letterSpacing = '0px'; } catch { /* older engines: no tracking */ }
    ctx.textAlign = 'left';
  }

  // Discovery log, the captain's page down the right side.
  const entries = world.log.slice(-6);
  const panelW = 356;
  const panelX = VIEW.width - panelW - 16;
  panel(ctx, panelX, 16, panelW, 36 + entries.length * 34);
  sectionTitle(ctx, panelX + 14, 38, 'DISCOVERY LOG');
  ctx.strokeStyle = 'rgba(255, 180, 84, 0.25)';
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
  sectionTitle(ctx, mapX + 12, mapY + 19, 'SECTOR MAP');
  const ix = mapX + 12;
  const iy = mapY + 26;
  const iw = mapW - 24;
  const ih = mapH - 38;
  ctx.strokeStyle = 'rgba(255, 180, 84, 0.13)';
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
  ctx.strokeStyle = 'rgba(255, 180, 84, 0.28)';
  ctx.strokeRect(ix, iy, iw, ih);
  const cam = cameraFor(world);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.30)';
  ctx.strokeRect(
    ix + (cam.x / SECTOR.width) * iw, iy + (cam.y / SECTOR.height) * ih,
    (cam.w / SECTOR.width) * iw, (cam.h / SECTOR.height) * ih
  );
  for (const body of world.bodies) {
    const bx = ix + (body.x / SECTOR.width) * iw;
    const by = iy + (body.y / SECTOR.height) * ih;
    if (body.kind === 'exchange') {
      // The Exchange is infrastructure, not a target: an amber diamond.
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#ffd98f';
      ctx.fillRect(-3.2, -3.2, 6.4, 6.4);
      ctx.restore();
      continue;
    }
    ctx.fillStyle = body.charted ? PALETTE.good : body.kind === 'monolith' ? '#3ef2c8' : PALETTE.accent;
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
  if (world.beacon) {
    const bx = ix + (world.beacon.x / SECTOR.width) * iw;
    const by = iy + (world.beacon.y / SECTOR.height) * ih;
    ctx.strokeStyle = `rgba(46, 230, 200, ${0.5 + 0.5 * Math.sin(world.time * 5)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(bx, by, 5.5, 0, TAU);
    ctx.stroke();
  }
  // PIP, a teal speck glued to the ship's white one.
  const sx = ix + (world.ship.x / SECTOR.width) * iw;
  const sy = iy + (world.ship.y / SECTOR.height) * ih;
  ctx.fillStyle = '#2ee6c8';
  ctx.beginPath();
  ctx.arc(sx - 5, sy - 4, 2.1, 0, TAU);
  ctx.fill();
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
  const hint = 'W thrust · A/D turn · S brake · SHIFT boost · E scan · 1/2/3 buy upgrades · click: set nav mark';
  ctx.font = '12.5px ' + FONT;
  const hw = ctx.measureText(hint).width + 36;
  const hx = (VIEW.width - hw) / 2;
  ctx.fillStyle = 'rgba(4, 16, 12, 0.66)';
  ctx.strokeStyle = 'rgba(255, 180, 84, 0.18)';
  ctx.beginPath();
  ctx.roundRect(hx, VIEW.height - 38, hw, 26, 13);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'center';
  ctx.fillText(hint, VIEW.width / 2, VIEW.height - 20.5);
  ctx.textAlign = 'left';
}

/* ------------------------------------------------------------------ */
/* Title and end screens                                               */
/* ------------------------------------------------------------------ */

function veil(ctx, world, title, lines, accent, prompt) {
  const shade = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  shade.addColorStop(0, 'rgba(3, 10, 7, 0.42)');
  shade.addColorStop(0.55, 'rgba(3, 10, 7, 0.58)');
  shade.addColorStop(1, 'rgba(2, 7, 5, 0.82)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = '700 12.5px ' + FONT;
  try { ctx.letterSpacing = '5px'; } catch { /* older engines: no tracking */ }
  ctx.fillText('I S V   V E L A   ·   S E C T O R   S U R V E Y', VIEW.width / 2, 168);
  const tg = ctx.createLinearGradient(0, 196, 0, 268);
  tg.addColorStop(0, '#fffaf0');
  tg.addColorStop(0.55, '#ffe3b0');
  tg.addColorStop(1, accent);
  ctx.font = '800 76px ' + FONT;
  try { ctx.letterSpacing = '4px'; } catch { /* older engines: no tracking */ }
  ctx.shadowColor = accent;
  ctx.shadowBlur = 30;
  ctx.fillStyle = tg;
  ctx.fillText(title, VIEW.width / 2, 262);
  ctx.shadowBlur = 0;
  try { ctx.letterSpacing = '0px'; } catch { /* older engines: no tracking */ }
  const rule = ctx.createLinearGradient(VIEW.width / 2 - 190, 0, VIEW.width / 2 + 190, 0);
  rule.addColorStop(0, 'rgba(255, 180, 84, 0)');
  rule.addColorStop(0.5, 'rgba(255, 180, 84, 0.85)');
  rule.addColorStop(1, 'rgba(255, 180, 84, 0)');
  ctx.fillStyle = rule;
  ctx.fillRect(VIEW.width / 2 - 190, 284, 380, 2);
  ctx.font = '17px ' + FONT;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
  ctx.shadowBlur = 6;
  lines.forEach((line, i) => {
    ctx.fillStyle = i === 0 ? PALETTE.text : PALETTE.muted;
    ctx.fillText(line, VIEW.width / 2, 330 + i * 29);
  });
  ctx.shadowBlur = 0;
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
  if (!R) init();
  if (R.nebulaeBuiltFor !== world) buildNebulae(world);
  syncScene(world, screen);
  R.renderer.render(R.scene, R.camera);

  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  if (world.event && world.event.type === 'storm' && screen === SCREEN_PLAY) drawStormStatic(ctx, world);
  drawVignette(ctx);

  if (screen !== SCREEN_TITLE) drawHud(ctx, world);

  if (screen === SCREEN_TITLE) {
    veil(ctx, world, 'VELA DEEP', [
      'A survey of the Vela Deep sector, one tank of fuel at a time.',
      'Chart all ten bodies: ember world, ocean world, a derelict, a comet — and the Monolith.',
      'PIP rides your wing. Thrust drifts — brake before the ring, hold E to scan, skim Ostro to refuel, dock at the Kestrel Exchange to trade.'
    ], '#ffb454', 'PRESS ENTER TO LAUNCH');
  } else if (screen === SCREEN_OVER) {
    if (world.status === 'won') {
      veil(ctx, world, 'CHART COMPLETE', [
        `All ten bodies charted. Survey data banked: ${world.data}.`,
        'The Vela turns for home with her name on the chart — and PIP takes a bow.'
      ], PALETTE.good, 'PRESS R TO FLY THE SECTOR AGAIN');
    } else {
      veil(ctx, world, 'MISSION LOST', [
        world.lostReason,
        `Bodies charted: ${world.chartedCount} of ${world.bodies.length - 1} · Data banked: ${world.data}.`
      ], PALETTE.bad, 'PRESS R TO FLY THE SECTOR AGAIN');
    }
  }
}

export { BODIES };
