// Cendrawasih Sky Courier — the three missions.
// Each mission has a different goal so the game rewards different
// flying: ring discipline, fuel-aware island hopping, and one careful
// landing. The director owns objectives, scoring and the debrief data;
// the plane and world stay dumb about why they are flying.

import * as THREE from 'three';
import { CONFIG } from './config.js';
import { RING_COURSE, STRIPS } from './world.js';

export const MISSION_LIST = [
  {
    id: 'ring-run',
    name: 'Ring Run',
    blurb: 'Thread 8 golden rings through the volcano valley, then bring her home.',
    bestKey: 'cendrawasih-best-ring-run',
  },
  {
    id: 'island-hop',
    name: 'Island Hop',
    blurb: 'Deliver the mail to Palm Bay and Coral Point, then home. Watch the fuel.',
    bestKey: 'cendrawasih-best-island-hop',
  },
  {
    id: 'storm-landing',
    name: 'Storm Landing',
    blurb: 'One landing on the lit coastal strip — crosswind, rain, low fuel. Make it soft.',
    bestKey: 'cendrawasih-best-storm-landing',
  },
];

function loadBest(key) {
  try {
    const value = window.localStorage.getItem(key);
    return value == null ? null : Number(value);
  } catch (error) {
    return null;
  }
}

function saveBest(key, score) {
  try {
    const old = loadBest(key);
    if (old == null || score > old) window.localStorage.setItem(key, String(score));
    return Math.max(old || 0, score);
  } catch (error) {
    return score;
  }
}

export class MissionDirector {
  constructor(plane, world, audio) {
    this.plane = plane;
    this.world = world;
    this.audio = audio;
    this.active = null;
    this.elapsed = 0;
    this.score = 0;
    this.ringsPassed = 0;
    this.deliveries = 0;
    this.nextDelivery = 0;
    this.finished = false;
    this.landingReport = null;
    this.clockText = '00:00';
  }

  get nextRingIndex() {
    if (!this.active || this.active.id !== 'ring-run') return -1;
    return this.ringsPassed < RING_COURSE.length ? this.ringsPassed : -1;
  }

  get objectiveText() {
    if (!this.active) return '';
    if (this.active.id === 'ring-run') {
      return `Ring Run — fly through ring ${Math.min(this.ringsPassed + 1, 8)} of 8`;
    }
    if (this.active.id === 'island-hop') {
      const stops = ['Palm Bay Strip', 'Coral Point Strip', 'Cendrawasih Field'];
      return `Island Hop — deliver to ${stops[this.nextDelivery]} (${this.deliveries}/3)`;
    }
    return 'Storm Landing — land on Cendrawasih Field';
  }

  bestScores() {
    return MISSION_LIST.map((m) => ({
      name: m.name,
      score: loadBest(m.bestKey) ?? '—',
    }));
  }

  start(id) {
    const mission = MISSION_LIST.find((m) => m.id === id) || MISSION_LIST[0];
    this.active = mission;
    this.elapsed = 0;
    this.score = 0;
    this.ringsPassed = 0;
    this.deliveries = 0;
    this.nextDelivery = 0;
    this.finished = false;
    this.landingReport = null;
    this.plane.reset();
    if (mission.id === 'ring-run') {
      this.plane.position.set(250, 9.1, 150);
      this.plane.yaw = 0;
      this.plane.fuel = CONFIG.fuelCapacity;
    } else if (mission.id === 'island-hop') {
      this.plane.position.set(250, 9.1, 150);
      this.plane.yaw = 0;
      this.plane.fuel = 62;
    } else {
      // Storm: already airborne, 1.4 km out, low fuel, gear down.
      this.plane.position.set(-950, 165, 150);
      this.plane.yaw = 0;
      this.plane.pitch = -0.06;
      this.plane.speed = 52;
      this.plane.throttle = 0.45;
      this.plane.airborne = true;
      this.plane.fuel = CONFIG.stormFuelStart;
      this.plane.gearDown = true;
    }
    return mission;
  }

  // Called every frame while flying. Returns a debrief object when the
  // mission ends, otherwise null. Events come from the flight model.
  update(dt, event) {
    if (!this.active || this.finished) return null;
    this.elapsed += dt;
    const minutes = Math.floor(this.elapsed / 60);
    const seconds = Math.floor(this.elapsed % 60);
    this.clockText = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

    if (event && event.type === 'crash') {
      this.finished = true;
      return this.buildDebrief(false, `Crashed — ${event.reason}`);
    }
    if (this.plane.fuel <= 0 && this.plane.airborne && this.plane.speed < 8) {
      this.finished = true;
      return this.buildDebrief(false, 'Out of fuel — forced landing short of the strip');
    }

    if (this.active.id === 'ring-run') return this.updateRingRun(event);
    if (this.active.id === 'island-hop') return this.updateIslandHop(event);
    return this.updateStormLanding(event);
  }

  updateRingRun(event) {
    // Ring pass: close to the next ring's centre.
    if (this.ringsPassed < RING_COURSE.length) {
      const spot = RING_COURSE[this.ringsPassed];
      const dx = this.plane.position.x - spot.x;
      const dy = this.plane.position.y - spot.y;
      const dz = this.plane.position.z - spot.z;
      if (Math.sqrt(dx * dx + dy * dy + dz * dz) < CONFIG.ringRadius) {
        this.ringsPassed++;
        this.score += CONFIG.ringPoints;
        this.audio.ringChime();
        if (this.ringsPassed >= RING_COURSE.length) {
          const timeBonus = Math.max(0, CONFIG.ringTimeBonus - Math.floor(this.elapsed * 2));
          this.score += timeBonus;
          this.finished = true;
          return this.buildDebrief(true, 'All 8 rings — valley run complete', [
            ['Rings flown', '8 / 8'],
            ['Time', this.clockText],
            ['Time bonus', `+${timeBonus}`],
            ['Fuel left', `${Math.round(this.plane.fuel)}%`],
          ]);
        }
      }
    }
    return null;
  }

  updateIslandHop(event) {
    if (event && event.type === 'landed') {
      const target = ['palm', 'coral', 'home'][this.nextDelivery];
      if (event.strip.id === target) {
        this.deliveries++;
        this.nextDelivery++;
        this.score += CONFIG.deliveryPoints;
        this.audio.landingThunk();
        if (this.deliveries >= 3) {
          const timeBonus = Math.max(0, CONFIG.hopTimeBonus - Math.floor(this.elapsed * 2));
          this.score += timeBonus;
          this.finished = true;
          return this.buildDebrief(true, 'All mail delivered — welcome home', [
            ['Deliveries', '3 / 3'],
            ['Time', this.clockText],
            ['Time bonus', `+${timeBonus}`],
            ['Fuel left', `${Math.round(this.plane.fuel)}%`],
          ]);
        }
      }
    }
    return null;
  }

  updateStormLanding(event) {
    if (event && event.type === 'landed') {
      this.landingReport = {
        speed: Math.round(event.speed * 1.94384),
        centreline: Math.abs(Math.round(event.across)),
        sink: Math.round(-event.verticalSpeed * 196.85),
        belly: !!event.belly,
      };
      const r = this.landingReport;
      let points = 500;
      if (r.speed > 75) points -= 120;
      if (r.centreline > 8) points -= 100;
      if (r.sink > 600) points -= 150;
      if (r.belly) points -= 200;
      points = Math.max(50, points);
      this.score += points;
      this.audio.landingThunk();
      this.finished = true;
      const soft = r.sink <= 600 && r.centreline <= 8 && !r.belly;
      return this.buildDebrief(soft, soft ? 'Beautiful landing — the mail is safe' : 'Down, but it was rough', [
        ['Touchdown speed', `${r.speed} kt`],
        ['Centreline offset', `${r.centreline} m`],
        ['Sink rate', `${r.sink} fpm`],
        ['Gear', r.belly ? 'UP — belly landing' : 'Down'],
        ['Landing score', `+${points}`],
      ]);
    }
    return null;
  }

  buildDebrief(success, subtitle, extraRows = []) {
    const best = saveBest(this.active.bestKey, this.score);
    const rows = [
      ['Mission', this.active.name],
      ['Time', this.clockText],
      ...extraRows,
    ];
    if (success) this.audio.successJingle();
    return {
      title: success ? 'Mission complete' : 'Mission failed',
      subtitle,
      rows,
      score: this.score,
      best,
    };
  }
}
