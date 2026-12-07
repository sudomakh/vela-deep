// Vela Deep — the simulation. Everything that moves lives here and advances in
// fixed steps; the renderer only reads. The ship drifts on its momentum: thrust
// adds velocity, nothing takes it away but the brake, a planet's rim scoop or a
// collision. Chart every body before the tank runs dry.

import { ASTEROIDS, BODIES, EXCHANGE, FUEL, PODS, SCAN, SECTOR, SHIP, STARS, UPGRADES } from './config.js';
import { between, makeRandom, whole } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_CHARTED = 1;
export const EVENT_HIT = 2;
export const EVENT_POD = 4;
export const EVENT_SCOOP = 8;
export const EVENT_OVER = 16;
export const EVENT_WON = 32;
export const EVENT_BEACON = 64;
export const EVENT_STORM = 128;
export const EVENT_DOCKED = 256;

const TAU = Math.PI * 2;

function wrapAngle(a) {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
}

export class World {
  constructor(seed) {
    this.rng = makeRandom(seed);
    this.reset(seed);
  }

  reset(seed) {
    const rng = makeRandom(seed);
    this.rng = rng;
    this.time = 0;
    this.status = 'flying'; // 'flying' | 'won' | 'lost'
    this.lostReason = '';
    this.emptyFor = 0;
    this.fuel = FUEL.max;
    this.hull = SHIP.startHull;
    this.hullMax = SHIP.startHull;
    this.data = 0;
    this.chartedCount = 0;
    this.invulnerable = 0;
    this.scooping = false;
    this.scanTarget = -1;
    this.dockCooldown = 0;
    this.docked = false;
    this.nav = null; // {x, y} the player marked with the mouse

    // Upgrades bought with banked Data, and the sector's weather: a light
    // event system — solar storms that chew the hull, distress beacons that
    // pay whoever bothers to answer them. PIP narrates both, because PIP
    // narrates everything.
    this.upgrades = { engine: false, plating: false, scanner: false };
    this.event = null; // {type: 'storm'|'beacon', t} while one is live
    this.eventIn = between(rng, 40, 65); // seconds until the first one
    this.beacon = null; // {x, y, phase, reward: 'data'|'fuel'}
    this.stormTick = 0;

    this.ship = {
      x: SECTOR.width * 0.45,
      y: SECTOR.height * 0.38,
      vx: 26,
      vy: 10,
      angle: -0.6,
      thrusting: false,
      boosting: false
    };

    this.bodies = BODIES.map((def) => ({
      ...def,
      x: def.fx * SECTOR.width,
      y: def.fy * SECTOR.height,
      charted: false,
      scan: 0,
      phase: rng() * TAU
    }));

    this.stars = [];
    for (let i = 0; i < STARS; i += 1) {
      this.stars.push({
        x: rng() * SECTOR.width,
        y: rng() * SECTOR.height,
        r: between(rng, 0.6, 2.1),
        tw: between(rng, 0.35, 1)
      });
    }

    this.nebulae = [
      { x: SECTOR.width * 0.24, y: SECTOR.height * 0.3, r: 620, tone: 0 },
      { x: SECTOR.width * 0.72, y: SECTOR.height * 0.44, r: 760, tone: 1 },
      { x: SECTOR.width * 0.5, y: SECTOR.height * 0.82, r: 540, tone: 2 }
    ];

    this.pods = [];
    for (let i = 0; i < PODS; i += 1) {
      this.pods.push({
        x: between(rng, 200, SECTOR.width - 200),
        y: between(rng, 200, SECTOR.height - 200),
        taken: false,
        phase: rng() * TAU
      });
    }

    this.asteroids = [];
    for (let i = 0; i < ASTEROIDS; i += 1) {
      const speed = between(rng, 8, 30);
      const dir = rng() * TAU;
      this.asteroids.push({
        x: rng() * SECTOR.width,
        y: rng() * SECTOR.height,
        vx: Math.cos(dir) * speed,
        vy: Math.sin(dir) * speed,
        r: between(rng, 9, 24),
        spin: between(rng, -0.7, 0.7),
        angle: rng() * TAU,
        jag: Array.from({ length: 8 }, () => between(rng, 0.72, 1.18))
      });
    }

    this.log = [
      { t: 0, text: 'ISV Vela on station. Ten bodies on the chart, all of them blank.' },
      { t: 0, text: 'Hold E inside a body\'s ring to scan it. Skim Ostro\'s rim to scoop fuel.' },
      { t: 0, text: 'PIP, the survey drone, takes station off the port wing. PIP has opinions about everything.' }
    ];
    this.lastCharted = null;
  }

  /** The scan ring's reach, widened once the deep scanner is fitted. */
  get scanRange() {
    return SCAN.range + (this.upgrades.scanner ? 70 : 0);
  }

  /** Spend banked Data on an upgrade. Returns true when the sale went through. */
  buyUpgrade(id) {
    const def = UPGRADES.find((u) => u.id === id);
    if (!def || this.upgrades[id] || this.data < def.cost || this.status !== 'flying') return false;
    this.data -= def.cost;
    this.upgrades[id] = true;
    if (id === 'plating') {
      this.hullMax = 140;
      this.hull = Math.min(this.hullMax, this.hull + 40);
    }
    this.addLog(`Upgrade fitted: ${def.name} — ${def.blurb}. The Vela feels less like a rental already.`);
    return true;
  }

  addLog(text) {
    this.log.push({ t: this.time, text });
    if (this.log.length > 40) this.log.shift();
  }

  /** The uncharted body nearest a point, or null when the chart is complete. */
  nearestUncharted(x, y) {
    let best = null;
    let bestDist = Infinity;
    for (const body of this.bodies) {
      if (body.charted || body.kind === 'exchange') continue;
      const d = Math.hypot(body.x - x, body.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = body;
      }
    }
    return best;
  }

  /**
   * The sector's weather and its strays. Storms chew the hull a point at a
   * time; a distress beacon pays Data or fuel to whoever answers it before
   * it fades. PIP narrates both.
   */
  tickEvents(dt) {
    let events = EVENT_NONE;
    const ship = this.ship;

    if (this.beacon) {
      const d = Math.hypot(this.beacon.x - ship.x, this.beacon.y - ship.y);
      if (d < 55) {
        if (this.beacon.reward === 'data') {
          this.data += 30;
          this.addLog('Beacon answered: a survey cache, still warm. +30 Data, and a thank-you in old code.');
        } else {
          this.fuel = Math.min(FUEL.max, this.fuel + 22);
          this.addLog('Beacon answered: a fuel tender\'s last gift. +22 in the tank.');
        }
        events |= EVENT_BEACON;
        this.beacon = null;
        this.event = null;
        this.eventIn = between(this.rng, 45, 80);
        return events;
      }
    }

    if (this.event) {
      this.event.t -= dt;
      if (this.event.type === 'storm') {
        this.stormTick += dt;
        if (this.stormTick >= 1) {
          this.stormTick -= 1;
          this.hull -= 1.1;
          if (this.hull <= 0 && this.status === 'flying') {
            this.status = 'lost';
            this.lostReason = 'A solar storm worried the Vela\'s hull until it opened. The chart goes dark mid-sentence.';
            events |= EVENT_OVER;
          }
        }
      }
      if (this.event.t <= 0) {
        if (this.event.type === 'storm') this.addLog('The storm front passes. The hull stops singing.');
        else this.addLog('The distress beacon fades unanswered. PIP pretends not to sulk.');
        this.event = null;
        this.beacon = null;
        this.eventIn = between(this.rng, 45, 80);
      }
      return events;
    }

    this.eventIn -= dt;
    if (this.eventIn <= 0) {
      if (this.rng() < 0.5) {
        this.event = { type: 'storm', t: 12 };
        this.stormTick = 0;
        this.addLog('PIP spotted a solar storm front crossing the sector — charged grit, hull risk. Riding it out.');
        events |= EVENT_STORM;
      } else {
        let bx = 0;
        let by = 0;
        for (let tries = 0; tries < 12; tries += 1) {
          bx = between(this.rng, 260, SECTOR.width - 260);
          by = between(this.rng, 260, SECTOR.height - 260);
          if (Math.hypot(bx - ship.x, by - ship.y) > 420) break;
        }
        this.beacon = { x: bx, y: by, phase: this.rng() * Math.PI * 2, reward: this.rng() < 0.5 ? 'data' : 'fuel' };
        this.event = { type: 'beacon', t: 50 };
        this.addLog('PIP spotted a distress beacon blinking off the bow. Answer it before it fades.');
        events |= EVENT_BEACON;
      }
    }
    return events;
  }

  /**
   * Advance one fixed step. `input` is {turn, thrust, boost, brake, scan}.
   * Returns a bitmask of EVENT_* for the renderer and the sound of the moment.
   */
  step(dt, input) {
    if (this.status !== 'flying') return EVENT_NONE;
    let events = EVENT_NONE;
    const ship = this.ship;
    this.time += dt;
    if (this.invulnerable > 0) this.invulnerable -= dt;
    events |= this.tickEvents(dt);
    if (this.status !== 'flying') return events;

    // Steering and drive. Drift is the point: velocity stays until spent.
    ship.angle = wrapAngle(ship.angle + input.turn * SHIP.turnRate * dt);
    ship.thrusting = false;
    ship.boosting = false;
    if (input.thrust && this.fuel > 0) {
      const boosting = input.boost && this.fuel > 1;
      const drive = this.upgrades.engine ? 1.35 : 1;
      const power = (boosting ? SHIP.boostThrust : SHIP.thrust) * drive;
      ship.vx += Math.cos(ship.angle) * power * dt;
      ship.vy += Math.sin(ship.angle) * power * dt;
      this.fuel = Math.max(0, this.fuel - (boosting ? FUEL.boostBurn : FUEL.thrustBurn) * dt);
      ship.thrusting = true;
      ship.boosting = boosting;
    }
    if (input.brake) {
      const damp = Math.max(0, 1 - SHIP.brakeRate * dt);
      ship.vx *= damp;
      ship.vy *= damp;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;

    // The sector edge turns the ship around softly instead of ending the run.
    if (ship.x < SHIP.radius) { ship.x = SHIP.radius; ship.vx = Math.abs(ship.vx) * 0.6; }
    if (ship.y < SHIP.radius) { ship.y = SHIP.radius; ship.vy = Math.abs(ship.vy) * 0.6; }
    if (ship.x > SECTOR.width - SHIP.radius) { ship.x = SECTOR.width - SHIP.radius; ship.vx = -Math.abs(ship.vx) * 0.6; }
    if (ship.y > SECTOR.height - SHIP.radius) { ship.y = SECTOR.height - SHIP.radius; ship.vy = -Math.abs(ship.vy) * 0.6; }

    for (const rock of this.asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.angle += rock.spin * dt;
      if (rock.x < -30) rock.x = SECTOR.width + 30;
      if (rock.x > SECTOR.width + 30) rock.x = -30;
      if (rock.y < -30) rock.y = SECTOR.height + 30;
      if (rock.y > SECTOR.height + 30) rock.y = -30;
      const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
      if (d < rock.r + SHIP.radius && this.invulnerable <= 0) {
        this.hull -= SHIP.hitDamage;
        this.invulnerable = SHIP.invulnerableFor;
        const push = Math.atan2(ship.y - rock.y, ship.x - rock.x);
        ship.vx = Math.cos(push) * 130;
        ship.vy = Math.sin(push) * 130;
        events |= EVENT_HIT;
        this.addLog(`Asteroid strike — hull at ${Math.max(0, Math.round(this.hull))}%. The Vela rings like a bell.`);
        if (this.hull <= 0) {
          this.status = 'lost';
          this.lostReason = 'Hull breached by asteroid strikes. The Vela\'s chart dies with her.';
          events |= EVENT_OVER;
        }
      }
    }

    // Fuel pods drift where the last survey dropped them.
    for (const pod of this.pods) {
      if (pod.taken) continue;
      if (Math.hypot(pod.x - ship.x, pod.y - ship.y) < 30) {
        pod.taken = true;
        this.fuel = Math.min(FUEL.max, this.fuel + FUEL.podAmount);
        events |= EVENT_POD;
        this.addLog(`Fuel pod recovered: +${FUEL.podAmount} in the tank.`);
      }
    }

    // Scooping: ride the gas giant's rim band and the tank fills.
    this.scooping = false;
    const giant = this.bodies.find((b) => b.kind === 'giant');
    if (giant) {
      const d = Math.hypot(giant.x - ship.x, giant.y - ship.y);
      if (d > giant.radius - 6 && d < giant.radius + 74 && this.fuel < FUEL.max) {
        this.fuel = Math.min(FUEL.max, this.fuel + FUEL.scoopRate * dt);
        this.scooping = true;
        events |= EVENT_SCOOP;
      }
    }

    // Docking at the Kestrel Exchange: hold station alongside the ring and
    // the dock trades banked Data for fuel and hull plate, on a cooldown.
    this.docked = false;
    if (this.dockCooldown > 0) this.dockCooldown -= dt;
    const exchange = this.bodies.find((b) => b.kind === 'exchange');
    if (exchange) {
      const d = Math.hypot(exchange.x - ship.x, exchange.y - ship.y);
      if (d < exchange.radius + EXCHANGE.range) {
        this.docked = true;
        if (this.dockCooldown <= 0 && this.data >= EXCHANGE.dataCost
          && (this.fuel < FUEL.max - 2 || this.hull < this.hullMax - 2)) {
          this.data -= EXCHANGE.dataCost;
          this.fuel = Math.min(FUEL.max, this.fuel + EXCHANGE.fuelGain);
          this.hull = Math.min(this.hullMax, this.hull + EXCHANGE.hullGain);
          this.dockCooldown = EXCHANGE.cooldown;
          events |= EVENT_DOCKED;
          this.addLog(`Kestrel Exchange: ${EXCHANGE.dataCost} Data traded for fuel and plate. The dockmaster waves the Vela through like family.`);
        }
      }
    }

    // Scanning: hold inside one body's ring until the chart entry is written.
    this.scanTarget = -1;
    if (input.scan) {
      for (let i = 0; i < this.bodies.length; i += 1) {
        const body = this.bodies[i];
        if (body.charted || body.kind === 'exchange') continue;
        const d = Math.hypot(body.x - ship.x, body.y - ship.y);
        if (d < body.radius + this.scanRange) {
          this.scanTarget = i;
          body.scan += dt / SCAN.seconds;
          if (body.scan >= 1) {
            body.charted = true;
            body.scan = 1;
            this.chartedCount += 1;
            this.data += body.data;
            this.lastCharted = body;
            events |= EVENT_CHARTED;
            this.addLog(body.log);
            if (this.chartedCount === this.bodies.length - 1) {
              this.status = 'won';
              events |= EVENT_WON;
            }
          }
          break;
        }
      }
    }
    for (const body of this.bodies) {
      if (!body.charted && this.bodies.indexOf(body) !== this.scanTarget) {
        body.scan = Math.max(0, body.scan - dt / (SCAN.seconds * 2));
      }
    }

    // Adrift on an empty tank: the mission ends when the grace runs out.
    if (this.fuel <= 0 && !this.scooping) {
      this.emptyFor += dt;
      if (this.emptyFor > FUEL.strandedGrace && this.status === 'flying') {
        this.status = 'lost';
        this.lostReason = 'Out of fuel and adrift. The Vela sails on, silent, with her chart unfinished.';
        events |= EVENT_OVER;
      }
    } else {
      this.emptyFor = 0;
    }

    return events;
  }
}
