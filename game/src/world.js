// Cendrawasih Sky Courier — the volcanic archipelago.
// One warm sunset palette across everything: orange sky, purple haze,
// teal ocean, green islands, black-sand volcano. The terrain is a seeded
// heightfield, so heightAt(x, z) is the single source of truth for both the
// visible mesh and the flight model's ground collisions.

import * as THREE from 'three';
import { CONFIG } from './config.js';
import { mulberry32, valueNoise2D, randomPointInDisc } from './random.js';

// Island bumps: Gaussian hills. The volcano is a separate sharp cone.
const ISLANDS = [
  { x: 350, z: 150, amp: 55, radius: 430 }, // home island, main airstrip
  { x: -700, z: 700, amp: 46, radius: 300 }, // palm island, strip A
  { x: 700, z: -650, amp: 40, radius: 280 }, // strip B island
  { x: 150, z: -750, amp: 18, radius: 150 },
  { x: -250, z: 850, amp: 16, radius: 140 },
  { x: 900, z: 350, amp: 14, radius: 130 },
];

const VOLCANO = { x: -600, z: -500, height: 250, radius: 380, crater: 70 };

// Airstrips: flat pads blended into the terrain. heading is radians,
// 0 = east (+x). length/width in metres.
export const STRIPS = [
  { id: 'home', name: 'Cendrawasih Field', x: 350, z: 150, heading: 0, length: 230, width: 26, elev: 8 },
  { id: 'palm', name: 'Palm Bay Strip', x: -700, z: 700, heading: 0.6, length: 190, width: 22, elev: 7 },
  { id: 'coral', name: 'Coral Point Strip', x: 700, z: -650, heading: -0.5, length: 190, width: 22, elev: 7 },
];

// Ring course: a valley run from the home strip, around the volcano,
// and back toward the coast. y is altitude above sea level.
export const RING_COURSE = [
  { x: 180, y: 95, z: 60 },
  { x: -120, y: 120, z: -80 },
  { x: -380, y: 150, z: -300 },
  { x: -520, y: 185, z: -480 },
  { x: -330, y: 160, z: -680 },
  { x: -40, y: 130, z: -720 },
  { x: 260, y: 105, z: -480 },
  { x: 430, y: 75, z: -180 },
];

function gaussFalloff(distance, radius) {
  const t = Math.max(0, 1 - (distance * distance) / (radius * radius));
  return t * t;
}

// Height of the land at (x, z). Seabed is -6; land rises above 0.
export function heightAt(x, z) {
  let h = -6;
  for (const island of ISLANDS) {
    const dx = x - island.x;
    const dz = z - island.z;
    h += island.amp * gaussFalloff(Math.sqrt(dx * dx + dz * dz), island.radius);
  }
  // Volcano cone with a crater dip at the top.
  const vdx = x - VOLCANO.x;
  const vdz = z - VOLCANO.z;
  const vd = Math.sqrt(vdx * vdx + vdz * vdz);
  const cone = Math.max(0, 1 - vd / VOLCANO.radius);
  h += VOLCANO.height * Math.pow(cone, 1.35);
  if (vd < VOLCANO.crater) h -= 42 * (1 - vd / VOLCANO.crater);
  // Gentle rolling noise so the ground is never a perfect smooth dome.
  h += (valueNoise2D(x / 180, z / 180, CONFIG.seed) - 0.5) * 7;
  h += (valueNoise2D(x / 70, z / 70, CONFIG.seed + 5) - 0.5) * 3;
  // Flatten the ground under each airstrip so wheels sit level.
  for (const strip of STRIPS) {
    const dx = x - strip.x;
    const dz = z - strip.z;
    const d = Math.sqrt(dx * dx + dz * dz);
    const blend = 1 - Math.min(1, Math.max(0, (d - 90) / 90));
    const flat = blend * blend * (3 - 2 * blend);
    h = h * (1 - flat) + strip.elev * flat;
  }
  return h;
}

// True when (x, z) is over a strip's paved rectangle, and how far
// off its centreline the point is (metres, signed).
export function stripAt(x, z) {
  for (const strip of STRIPS) {
    const dx = x - strip.x;
    const dz = z - strip.z;
    const along = dx * Math.cos(strip.heading) + dz * Math.sin(strip.heading);
    const across = -dx * Math.sin(strip.heading) + dz * Math.cos(strip.heading);
    if (Math.abs(along) <= strip.length / 2 && Math.abs(across) <= strip.width / 2) {
      return { strip, along, across };
    }
  }
  return null;
}

function terrainColor(height, slope) {
  // Sunset palette, by altitude and steepness.
  if (height < 2.5) return new THREE.Color(0xc9a06a); // wet sand
  if (height < 5) return new THREE.Color(0xd9b380); // dry sand
  if (slope > 0.55) return new THREE.Color(0x6e5a4c); // steep rock
  if (height < 60) return new THREE.Color(0x5da355); // lowland green
  if (height < 120) return new THREE.Color(0x4a8a48); // jungle
  if (height < 190) return new THREE.Color(0x88775f); // high rock
  return new THREE.Color(0x63504a); // black-sand volcano top
}

export function createWorld(scene) {
  const rng = mulberry32(CONFIG.seed);
  const group = new THREE.Group();
  scene.add(group);

  // ---- Sky dome: gradient shader, orange horizon to indigo zenith ----
  const skyMaterial = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
    uniforms: {
      horizon: { value: new THREE.Color(0xff9a52) },
      mid: { value: new THREE.Color(0xb45a8a) },
      zenith: { value: new THREE.Color(0x2a1e4f) },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 horizon;
      uniform vec3 mid;
      uniform vec3 zenith;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 low = mix(horizon, mid, smoothstep(0.0, 0.25, h));
        vec3 col = mix(low, zenith, smoothstep(0.2, 0.75, h));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(4200, 24, 16), skyMaterial);
  group.add(sky);

  // ---- Sun disc low in the west, plus a soft glow ----
  const sunDir = new THREE.Vector3(-0.75, 0.22, -0.45).normalize();
  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(110, 32),
    new THREE.MeshBasicMaterial({ color: 0xffd27a, fog: false }),
  );
  sun.position.copy(sunDir).multiplyScalar(3900);
  sun.lookAt(0, 0, 0);
  group.add(sun);
  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(260, 32),
    new THREE.MeshBasicMaterial({
      color: 0xff8c42, fog: false, transparent: true, opacity: 0.35,
    }),
  );
  glow.position.copy(sunDir).multiplyScalar(3880);
  glow.lookAt(0, 0, 0);
  group.add(glow);

  // ---- Lights: low warm sun, purple sky fill, faint ambient ----
  // The sun sets in the west, so the camera-facing slopes are the shadow
  // side; a warm fill from the south-east (sunset bounce off the sea)
  // keeps them readable instead of black.
  const sunLight = new THREE.DirectionalLight(0xffb36b, 2.0);
  sunLight.position.copy(sunDir).multiplyScalar(1200);
  group.add(sunLight);
  const bounce = new THREE.DirectionalLight(0xff9a6b, 0.55);
  bounce.position.set(1200, 500, 1200);
  group.add(bounce);
  group.add(new THREE.HemisphereLight(0x8a5fb0, 0x33504a, 1.0));
  group.add(new THREE.AmbientLight(0x402060, 0.7));
  scene.fog = new THREE.Fog(0xcf7a55, 700, 3800);

  // ---- Terrain heightfield, vertex-coloured, flat shaded ----
  const size = CONFIG.worldSize;
  const segments = 110;
  const terrainGeo = new THREE.PlaneGeometry(size, size, segments, segments);
  terrainGeo.rotateX(-Math.PI / 2);
  const positions = terrainGeo.attributes.position;
  const colors = new Float32Array(positions.count * 3);
  const color = new THREE.Color();
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const z = positions.getZ(i);
    const h = heightAt(x, z);
    positions.setY(i, h);
    // Slope from a small forward sample, for the rock colour.
    const slope = Math.abs(heightAt(x + 6, z) - h) / 6 + Math.abs(heightAt(x, z + 6) - h) / 6;
    color.copy(terrainColor(h, slope));
    // Slight per-vertex variation so the facets read.
    const jitter = 0.94 + valueNoise2D(x / 31, z / 31, CONFIG.seed + 11) * 0.12;
    colors[i * 3] = color.r * jitter;
    colors[i * 3 + 1] = color.g * jitter;
    colors[i * 3 + 2] = color.b * jitter;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();
  const terrain = new THREE.Mesh(
    terrainGeo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, flatShading: true }),
  );
  group.add(terrain);

  // ---- Ocean: teal, glossy, sun glint from the directional light ----
  const ocean = new THREE.Mesh(
    new THREE.PlaneGeometry(7000, 7000),
    new THREE.MeshPhongMaterial({
      color: 0x0d5f6e, specular: 0xffc27a, shininess: 110,
      transparent: true, opacity: 0.94,
    }),
  );
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = 0;
  group.add(ocean);

  // ---- Volcano smoke: grey puffs that rise, grow and fade in a loop ----
  const smokeMaterial = new THREE.MeshStandardMaterial({
    color: 0x8a7a72, transparent: true, opacity: 0.4, roughness: 1,
  });
  const smokeGeo = new THREE.SphereGeometry(1, 10, 8);
  const smokePuffs = [];
  for (let i = 0; i < 10; i++) {
    const puff = new THREE.Mesh(smokeGeo, smokeMaterial.clone());
    puff.userData.phase = i / 10;
    group.add(puff);
    smokePuffs.push(puff);
  }

  // ---- Palms: trunks + frond fans, seeded, clear of the strips ----
  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.5, 8, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7a5230, roughness: 1 });
  const frondGeo = new THREE.ConeGeometry(2.6, 5.5, 4);
  frondGeo.scale(1, 1, 0.22);
  const frondMat = new THREE.MeshStandardMaterial({ color: 0x2f7a34, roughness: 1, flatShading: true });
  const palms = [];
  let placed = 0;
  let guard = 0;
  while (placed < 34 && guard < 600) {
    guard++;
    const p = randomPointInDisc(rng, 1050);
    const x = p.x;
    const z = p.z;
    const h = heightAt(x, z);
    if (h < 4 || h > 42) continue;
    if (stripAt(x, z)) continue;
    const palm = new THREE.Group();
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 4;
    trunk.rotation.z = (rng() - 0.5) * 0.25;
    palm.add(trunk);
    for (let f = 0; f < 5; f++) {
      const frond = new THREE.Mesh(frondGeo, frondMat);
      frond.position.y = 8.4;
      frond.rotation.y = (f / 5) * Math.PI * 2 + rng() * 0.4;
      frond.rotation.z = Math.PI / 2 - 0.5;
      frond.translateY(1.4);
      palm.add(frond);
    }
    palm.position.set(x, h - 0.3, z);
    palm.rotation.y = rng() * Math.PI * 2;
    group.add(palm);
    palms.push(palm);
    placed++;
  }

  // ---- Villages: small houses with warm lit windows near the coast ----
  const houseMat = new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.9 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xa34a2a, roughness: 0.9, flatShading: true });
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0x332211, emissive: 0xffc36b, emissiveIntensity: 1.6,
  });
  const villages = [
    { x: 480, z: 330, count: 7 },
    { x: -580, z: 560, count: 6 },
    { x: 620, z: -520, count: 5 },
  ];
  for (const village of villages) {
    for (let i = 0; i < village.count; i++) {
      const p = randomPointInDisc(rng, 55);
      const x = village.x + p.x;
      const z = village.z + p.z;
      const h = heightAt(x, z);
      if (h < 3) continue;
      const house = new THREE.Group();
      const walls = new THREE.Mesh(new THREE.BoxGeometry(7, 4.5, 6), houseMat);
      walls.position.y = 2.25;
      house.add(walls);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(5.4, 3, 4), roofMat);
      roof.position.y = 6;
      roof.rotation.y = Math.PI / 4;
      house.add(roof);
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, 0.2), windowMat);
      win.position.set(0, 2.2, 3.1);
      house.add(win);
      house.position.set(x, h - 0.2, z);
      house.rotation.y = rng() * Math.PI * 2;
      group.add(house);
    }
  }

  // ---- Airstrips: dark asphalt pads, edge lights, windsock ----
  const stripMeshes = [];
  const asphaltMat = new THREE.MeshStandardMaterial({ color: 0x2b2b30, roughness: 0.95 });
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xf5f0dc });
  const lightMat = new THREE.MeshStandardMaterial({
    color: 0x111111, emissive: 0xffb347, emissiveIntensity: 2.2,
  });
  for (const strip of STRIPS) {
    const pad = new THREE.Group();
    const asphalt = new THREE.Mesh(new THREE.BoxGeometry(strip.length, 0.6, strip.width), asphaltMat);
    asphalt.position.y = 0.3;
    pad.add(asphalt);
    const centreline = new THREE.Mesh(new THREE.BoxGeometry(strip.length * 0.9, 0.15, 1.2), lineMat);
    centreline.position.y = 0.65;
    pad.add(centreline);
    for (let s = -1; s <= 1; s += 2) {
      for (let i = 0; i < 8; i++) {
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.9, 8, 6), lightMat);
        const along = -strip.length / 2 + (i / 7) * strip.length;
        lamp.position.set(along, 1, s * (strip.width / 2 + 3));
        pad.add(lamp);
      }
    }
    // Windsock: pole + orange cone pointing into the wind.
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25, 0.25, 12, 6),
      new THREE.MeshStandardMaterial({ color: 0xdddddd, roughness: 0.6 }),
    );
    pole.position.set(-strip.length / 2 + 12, 6, strip.width / 2 + 8);
    pad.add(pole);
    const sock = new THREE.Mesh(
      new THREE.ConeGeometry(1.1, 5, 8),
      new THREE.MeshStandardMaterial({ color: 0xff6a2a, roughness: 0.8 }),
    );
    sock.rotation.z = Math.PI / 2 - 0.25;
    sock.position.set(-strip.length / 2 + 15, 11.4, strip.width / 2 + 8);
    pad.add(sock);
    pad.position.set(strip.x, strip.elev, strip.z);
    pad.rotation.y = -strip.heading;
    group.add(pad);
    stripMeshes.push(pad);
  }

  // ---- Rings: golden toruses on the course, with a beacon on the next ----
  const ringGeo = new THREE.TorusGeometry(CONFIG.ringRadius, 0.8, 10, 28);
  const ringMatGold = new THREE.MeshStandardMaterial({
    color: 0xffb020, emissive: 0xff9a00, emissiveIntensity: 1.1,
    metalness: 0.7, roughness: 0.3,
  });
  const ringMatDone = new THREE.MeshStandardMaterial({
    color: 0x2fae8f, emissive: 0x1f8f74, emissiveIntensity: 0.5,
    metalness: 0.5, roughness: 0.4,
  });
  const rings = RING_COURSE.map((spot) => {
    const ring = new THREE.Mesh(ringGeo, ringMatGold.clone());
    ring.position.set(spot.x, spot.y, spot.z);
    ring.rotation.y = rng() * Math.PI; // face roughly along the course
    group.add(ring);
    return ring;
  });
  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(1.4, 1.4, 110, 8, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffc36b, transparent: true, opacity: 0.15,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }),
  );
  group.add(beacon);

  // ---- Clouds: soft pink-white puffs drifting with the wind ----
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffd9c2, transparent: true, opacity: 0.5, roughness: 1,
  });
  const clouds = [];
  for (let i = 0; i < 12; i++) {
    const cloud = new THREE.Group();
    const puffs = 3 + Math.floor(rng() * 3);
    for (let j = 0; j < puffs; j++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(14 + rng() * 16, 8, 6), cloudMat);
      puff.position.set((j - puffs / 2) * 22 + rng() * 8, rng() * 6, rng() * 10 - 5);
      puff.scale.y = 0.45;
      cloud.add(puff);
    }
    cloud.position.set((rng() - 0.5) * 2200, 260 + rng() * 160, (rng() - 0.5) * 2200);
    group.add(cloud);
    clouds.push(cloud);
  }

  let elapsed = 0;

  function update(dt, time, nextRingIndex) {
    elapsed += dt;
    // Smoke rises from the crater, grows and fades.
    for (const puff of smokePuffs) {
      const cycle = (elapsed * 0.045 + puff.userData.phase) % 1;
      puff.position.set(
        VOLCANO.x + Math.sin(cycle * 9 + puff.userData.phase * 20) * 14,
        235 + cycle * 170,
        VOLCANO.z + Math.cos(cycle * 7 + puff.userData.phase * 16) * 14,
      );
      const scale = 9 + cycle * 34;
      puff.scale.set(scale, scale * 0.8, scale);
      puff.material.opacity = 0.42 * (1 - cycle);
    }
    // Clouds drift east, slowly.
    for (const cloud of clouds) {
      cloud.position.x += dt * 2.2;
      if (cloud.position.x > 1300) cloud.position.x = -1300;
    }
    // Next ring pulses; passed rings go teal.
    rings.forEach((ring, i) => {
      if (i < nextRingIndex) {
        ring.material = ringMatDone;
        ring.scale.setScalar(1);
      } else if (i === nextRingIndex) {
        ring.material = ringMatGold;
        ring.scale.setScalar(1 + Math.sin(time * 3.2) * 0.07);
        beacon.position.set(ring.position.x, ring.position.y + 55, ring.position.z);
        beacon.visible = true;
      } else {
        ring.material = ringMatGold;
        ring.scale.setScalar(1);
      }
    });
    if (nextRingIndex < 0 || nextRingIndex >= rings.length) beacon.visible = false;
  }

  return { group, heightAt, rings, strips: STRIPS, update };
}
