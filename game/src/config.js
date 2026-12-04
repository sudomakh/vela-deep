// Vela Deep — tuning and content in one place. The view is a fixed 1280x720 logical
// canvas; the sector the ship flies in is much larger and the camera follows.

export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step: 60 updates a second at any display rate. */
export const STEP = 1 / 60;

/** The sector, in world units. The ship starts near its centre. */
export const SECTOR = { width: 4200, height: 3000 };

export const SHIP = {
  radius: 11,
  thrust: 165,          // units per second squared, main drive
  boostThrust: 300,     // with the afterburner held
  turnRate: 3.6,        // radians per second
  brakeRate: 2.1,       // velocity damping per second while braking
  startHull: 100,
  hitDamage: 16,        // hull lost on an asteroid strike
  invulnerableFor: 1.4, // seconds of grace after a strike
};

export const FUEL = {
  max: 100,
  thrustBurn: 1.45,  // per second of main drive
  boostBurn: 3.6,    // per second of afterburner
  scoopRate: 16,     // per second skimmed from the gas giant's rim
  podAmount: 24,     // per fuel pod collected
  strandedGrace: 2.5 // seconds adrift on empty before the mission is lost
};

export const SCAN = {
  range: 150,   // hold position inside this ring of a body to chart it
  seconds: 2.6, // of held scan to finish
};

export const PODS = 6;
export const ASTEROIDS = 26;
export const STARS = 420;

/**
 * The seven bodies worth reaching. Positions are fractions of the sector so the
 * chart reads the same at any sector size. `data` is what a finished scan pays.
 */
export const BODIES = [
  {
    name: 'Cindral', kind: 'ember', fx: 0.16, fy: 0.22, radius: 64, data: 40,
    log: 'Cindral charted: a slow ember world, its night side stitched with lava seams. The crew votes to never land.'
  },
  {
    name: 'Thaleia', kind: 'ocean', fx: 0.78, fy: 0.16, radius: 58, data: 45,
    log: 'Thaleia charted: one ocean, no shores. Something under the swell is keeping time with our sonar.'
  },
  {
    name: 'Ostro', kind: 'giant', fx: 0.55, fy: 0.52, radius: 104, data: 35,
    log: 'Ostro charted: a banded giant with a hydrogen rim thin enough to skim. The scoop crews cheer up.'
  },
  {
    name: 'Mirra', kind: 'ice', fx: 0.86, fy: 0.62, radius: 44, data: 50,
    log: 'Mirra charted: an ice moon over a buried sea. Drill telemetry says the ice is younger than it should be.'
  },
  {
    name: 'Kestrel Hulk', kind: 'station', fx: 0.3, fy: 0.72, radius: 40, data: 60,
    log: 'Kestrel Hulk charted: a derelict station, cold for a century. Its beacon still spells one word: WAIT.'
  },
  {
    name: 'The Pale Comet', kind: 'comet', fx: 0.1, fy: 0.55, radius: 30, data: 55,
    log: 'The Pale Comet charted: it is shedding glass, not ice. Samples go in the vault, gloves stay on.'
  },
  {
    name: 'Anvil Prime', kind: 'forge', fx: 0.68, fy: 0.86, radius: 70, data: 65,
    log: 'Anvil Prime charted: a forge world of iron rain. The last survey on the chart — the Vela is famous now.'
  }
];

export const PALETTE = {
  space: '#05070f',
  nebulaA: 'rgba(64, 42, 120, 0.20)',
  nebulaB: 'rgba(16, 78, 110, 0.18)',
  nebulaC: 'rgba(120, 44, 66, 0.14)',
  hull: '#e8eef7',
  accent: '#ffb454',
  good: '#7be3a8',
  bad: '#ff7a6b',
  panel: 'rgba(10, 16, 30, 0.78)',
  panelEdge: 'rgba(140, 180, 255, 0.35)',
  text: '#eef2fa',
  muted: '#93a3bd'
};

export const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';
