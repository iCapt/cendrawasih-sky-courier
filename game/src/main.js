// Cendrawasih Sky Courier — bootstrap, game loop, state machine.
// States: menu -> flying -> paused / debrief. Shot mode (?shot=...)
// freezes the flight model and frames a staged scene for screenshots.
// A small window.__game API exposes state for automated play-testing.

import * as THREE from 'three';
import { CONFIG } from './config.js';
import { createWorld, heightAt, stripAt } from './world.js';
import { Aircraft } from './aircraft.js';
import { Hud } from './hud.js';
import { Input } from './input.js';
import { SynthAudio } from './audio.js';
import { Weather } from './weather.js';
import { MissionDirector, MISSION_LIST } from './missions.js';
import { applyShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shotId = params.get('shot');
const seedParam = Number(params.get('seed') || 1);

const errors = [];
window.addEventListener('error', (event) => {
  errors.push(String(event.message || event.error || 'unknown error'));
});
window.addEventListener('unhandledrejection', (event) => {
  errors.push(`unhandled rejection: ${String(event.reason)}`);
});

// ---- Renderer / scene / camera ----
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.getElementById('game-canvas').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(
  CONFIG.fov,
  window.innerWidth / window.innerHeight,
  0.5,
  9000,
);
camera.position.set(380, 30, 200);

// ---- Systems ----
const world = createWorld(scene);
const plane = new Aircraft(scene);
const hud = new Hud(document);
const input = new Input(document, window);
const audio = new SynthAudio();
const weather = new Weather(scene);
const missions = new MissionDirector(plane, world, audio);

// ---- State ----
let state = 'menu';
let selectedMission = 'ring-run';
let cameraOverride = null;
let framesRendered = 0;
let time = 0;

const clock = new THREE.Clock();

function buildMissionCards() {
  const list = document.getElementById('mission-list');
  list.innerHTML = '';
  for (const mission of MISSION_LIST) {
    const card = document.createElement('button');
    card.className = 'mission-card';
    card.dataset.mission = mission.id;
    card.innerHTML = `<b>${mission.name}</b><span>${mission.blurb}</span>`;
    card.addEventListener('click', () => {
      selectedMission = mission.id;
      for (const other of list.children) other.classList.toggle('selected', other === card);
    });
    if (mission.id === selectedMission) card.classList.add('selected');
    list.appendChild(card);
  }
}

function startMission(id) {
  weather.setCalm();
  const mission = missions.start(id);
  if (mission.id === 'storm-landing') weather.setStorm(true);
  hud.hideMenu();
  hud.hideDebrief();
  hud.setVisible(true);
  hud.setObjective(missions.objectiveText);
  hud.toast(`${mission.name} — ${mission.blurb}`);
  state = 'flying';
}

function backToMenu() {
  state = 'menu';
  weather.setCalm();
  hud.setVisible(false);
  hud.showMenu(missions.bestScores());
  hud.setPaused(false);
}

function showDebrief(debrief) {
  state = 'debrief';
  hud.showDebrief(debrief);
  hud.setVisible(true);
}

// ---- Menu wiring (mouse owns the menus) ----
buildMissionCards();
input.bindButton('btn-fly', () => startMission(selectedMission));
input.bindButton('btn-fly-again', () => startMission(missions.active ? missions.active.id : selectedMission));
input.bindButton('btn-menu', () => backToMenu());
input.bindButton('btn-resume', () => {
  state = 'flying';
  hud.setPaused(false);
});
input.bindButton('btn-quit', () => backToMenu());
input.bindButton('btn-mute', () => {
  audio.setMuted(!audio.muted);
  document.getElementById('btn-mute').textContent = audio.muted ? '🔇 Sound off' : '🔊 Sound on';
});
input.onFirstGesture = () => audio.ensure();
input.onPauseKey = () => {
  if (state === 'flying') {
    state = 'paused';
    hud.setPaused(true);
  } else if (state === 'paused') {
    state = 'flying';
    hud.setPaused(false);
  }
};
input.onRestartKey = () => {
  if (state === 'flying' || state === 'paused' || state === 'debrief') {
    startMission(missions.active ? missions.active.id : selectedMission);
  }
};
input.onMuteKey = () => {
  audio.setMuted(!audio.muted);
  document.getElementById('btn-mute').textContent = audio.muted ? '🔇 Sound off' : '🔊 Sound on';
};

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---- Chase camera: smooth, never fights the pilot ----
const cameraTarget = new THREE.Vector3();
const cameraDesired = new THREE.Vector3();

function updateCamera(dt) {
  if (cameraOverride) {
    camera.position.copy(cameraOverride.cameraPos);
    camera.lookAt(cameraOverride.cameraLook);
    return;
  }
  const forward = plane.forwardVector();
  const up = new THREE.Vector3(0, 1, 0);
  cameraDesired.copy(plane.position)
    .addScaledVector(forward, -CONFIG.chaseDistance)
    .addScaledVector(up, CONFIG.chaseHeight);
  // Keep the camera out of the terrain.
  const ground = heightAt(cameraDesired.x, cameraDesired.z);
  cameraDesired.y = Math.max(cameraDesired.y, ground + 3);
  const smooth = 1 - Math.exp(-CONFIG.cameraSmooth * dt);
  camera.position.lerp(cameraDesired, smooth);
  cameraTarget.copy(plane.position).addScaledVector(forward, CONFIG.chaseLookAhead);
  camera.lookAt(cameraTarget);
  const targetFov = CONFIG.fov + (plane.speed / CONFIG.maxSpeed) * CONFIG.fovSpeedBoost;
  if (Math.abs(camera.fov - targetFov) > 0.05) {
    camera.fov += (targetFov - camera.fov) * Math.min(1, 2 * dt);
    camera.updateProjectionMatrix();
  }
}

// ---- Target arrow: points at the next ring / strip ----
function updateTargetArrow() {
  let target = null;
  if (state !== 'flying') {
    hud.setTargetArrow(0, false);
    return;
  }
  if (missions.active && missions.active.id === 'ring-run' && missions.nextRingIndex >= 0) {
    const ring = missions.nextRingIndex;
    target = { x: world.rings[ring].position.x, y: world.rings[ring].position.y, z: world.rings[ring].position.z };
  } else if (missions.active && missions.active.id === 'island-hop') {
    const strip = ['palm', 'coral', 'home'][missions.nextDelivery];
    const found = world.strips.find((s) => s.id === strip);
    if (found) target = { x: found.x, y: 20, z: found.z };
  } else if (missions.active && missions.active.id === 'storm-landing') {
    target = { x: 350, y: 10, z: 150 };
  }
  if (!target) {
    hud.setTargetArrow(0, false);
    return;
  }
  const toTarget = new THREE.Vector3(target.x - plane.position.x, target.y - plane.position.y, target.z - plane.position.z);
  const projected = toTarget.clone().project(camera);
  const onScreen = projected.z < 1 && Math.abs(projected.x) < 0.9 && Math.abs(projected.y) < 0.85;
  if (onScreen) {
    hud.setTargetArrow(0, false);
    return;
  }
  // Bearing of the target relative to the plane's heading.
  const bearing = Math.atan2(-toTarget.z, toTarget.x);
  const relative = bearing - plane.yaw;
  hud.setTargetArrow((relative * 180) / Math.PI - 90, true);
}

// ---- Main loop ----
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  time += dt;

  if (state === 'flying') {
    const wind = weather.windAt(time);
    const event = plane.update(dt, input, wind, heightAt, stripAt);
    const debrief = missions.update(dt, event);
    hud.setObjective(missions.objectiveText);
    if (debrief) showDebrief(debrief);
    audio.update(plane.throttle, plane.speed, plane.airborne);
    weather.update(dt, time, camera.position);
    world.update(dt, time, missions.nextRingIndex);
    updateCamera(dt);
    updateTargetArrow();
    hud.update(plane, missions, wind, time);
  } else if (state === 'shot') {
    world.update(dt, time, missions.nextRingIndex);
    weather.update(dt, time, camera.position);
    updateCamera(dt);
    hud.update(plane, missions, weather.windAt(time), time);
  } else {
    // Menu / paused / debrief: idle scene, slow orbit for the menu backdrop.
    world.update(dt, time, -1);
    if (state === 'menu') {
      const angle = time * 0.03;
      camera.position.set(
        350 + Math.cos(angle) * 420,
        150 + Math.sin(time * 0.05) * 20,
        150 + Math.sin(angle) * 420,
      );
      camera.lookAt(-200, 90, -200);
    }
  }

  renderer.render(scene, camera);
  framesRendered++;
  if (state === 'shot' && framesRendered >= 4 && !window.__shotReady) {
    window.__shotReady = true;
  }
}

// ---- Shot mode / menu start ----
if (shotId) {
  cameraOverride = applyShot({ plane, missions, weather, hud }, shotId);
  plane.syncVisual();
  state = 'shot';
  hud.setObjective(missions.objectiveText);
  window.__shotReady = false;
} else {
  hud.setVisible(false);
  hud.showMenu(missions.bestScores());
}

animate();

// ---- Test API (used by the automated play-test, not by players) ----
window.__game = {
  get state() { return state; },
  get errors() { return errors; },
  plane,
  missions,
  world,
  weather,
  heightAt,
  stripAt,
  startMission,
  backToMenu,
  teleport(x, y, z, yaw = 0) {
    plane.position.set(x, y, z);
    plane.yaw = yaw;
    plane.speed = 0;
    plane.airborne = true;
  },
  setFuel(value) { plane.fuel = value; },
  snapshot() {
    return {
      state,
      position: { x: plane.position.x, y: plane.position.y, z: plane.position.z },
      speed: plane.speed,
      speedKnots: plane.speedKnots,
      altitudeFeet: plane.altitudeFeet,
      heading: Math.round(plane.headingDegrees),
      throttle: plane.throttle,
      fuel: plane.fuel,
      airborne: plane.airborne,
      ringsPassed: missions.ringsPassed,
      deliveries: missions.deliveries,
      score: missions.score,
      hudAlt: document.getElementById('hud-alt').textContent,
      hudSpd: document.getElementById('hud-spd').textContent,
      hudHdg: document.getElementById('hud-hdg').textContent,
      errors: errors.slice(),
    };
  },
};
