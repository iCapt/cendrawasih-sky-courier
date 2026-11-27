// Cendrawasih Sky Courier — staged screenshot scenes.
// `?shot=cover|play|landing|end&seed=N` puts the game into a fixed,
// deterministic pose: the plane, the camera and the HUD are arranged
// so the shot shows the game at its best. Shot mode freezes the flight
// model (the plane holds its pose) while smoke, clouds and ring pulses
// keep animating, so every screenshot is reproducible.

import * as THREE from 'three';
import { CONFIG } from './config.js';
import { RING_COURSE } from './world.js';

function headingTo(from, to) {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  return Math.atan2(-dz, dx);
}

export function applyShot(game, shotId) {
  const { plane, missions, weather, hud } = game;
  hud.setVisible(true);
  hud.hideMenu();
  hud.hideDebrief();

  if (shotId === 'cover') {
    // Mid-flight through the valley, ring 3 dead ahead, volcano behind it.
    missions.start('ring-run');
    missions.ringsPassed = 2;
    const ring = RING_COURSE[2];
    const approach = new THREE.Vector3(ring.x + 42, ring.y + 2, ring.z + 38);
    plane.position.copy(approach);
    plane.yaw = headingTo(approach, ring);
    plane.pitch = 0.02;
    plane.roll = 0.12;
    plane.speed = 55;
    plane.throttle = 0.65;
    plane.airborne = true;
    plane.fuel = 78;
    const forward = plane.forwardVector();
    return {
      cameraPos: approach.clone().addScaledVector(forward, -17).add(new THREE.Vector3(0, 5.5, 0)),
      cameraLook: new THREE.Vector3(ring.x, ring.y - 4, ring.z),
    };
  }

  if (shotId === 'play') {
    // Banking turn over the home coast, palms and village below.
    missions.start('island-hop');
    plane.position.set(380, 68, 480);
    plane.yaw = headingTo({ x: 380, z: 480 }, { x: 480, z: 330 });
    plane.pitch = 0.0;
    plane.roll = 0.32;
    plane.speed = 52;
    plane.throttle = 0.6;
    plane.airborne = true;
    plane.fuel = 54;
    const forward = plane.forwardVector();
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
    return {
      cameraPos: plane.position.clone()
        .addScaledVector(forward, -15)
        .addScaledVector(right, -9)
        .add(new THREE.Vector3(0, 8, 0)),
      cameraLook: plane.position.clone().addScaledVector(forward, 22),
    };
  }

  if (shotId === 'landing') {
    // Final approach to the lit strip, gear down, rain falling.
    missions.start('storm-landing');
    weather.setStorm(true);
    plane.position.set(150, 38, 156);
    plane.yaw = 0;
    plane.pitch = -0.05;
    plane.roll = 0;
    plane.speed = 48;
    plane.throttle = 0.35;
    plane.airborne = true;
    plane.fuel = 22;
    plane.gearDown = true;
    const forward = plane.forwardVector();
    return {
      cameraPos: plane.position.clone().addScaledVector(forward, -17).add(new THREE.Vector3(0, 6.5, 0)),
      cameraLook: new THREE.Vector3(350, 10, 150),
    };
  }

  // 'end': mission debrief over a plane parked beside the strip at dusk.
  // The plane sits left of the debrief card, clear of it.
  missions.start('ring-run');
  missions.ringsPassed = 8;
  missions.score = 1240;
  missions.elapsed = 95;
  missions.clockText = '01:35';
  plane.position.set(300, 9.1, 165);
  plane.yaw = 0.28;
  plane.speed = 0;
  plane.throttle = 0;
  plane.airborne = false;
  plane.fuel = 41;
  const debrief = missions.buildDebrief(true, 'All 8 rings — valley run complete', [
    ['Rings flown', '8 / 8'],
    ['Time bonus', '+410'],
    ['Fuel left', '41%'],
  ]);
  hud.showDebrief(debrief);
  plane.syncVisual();
  return {
    cameraPos: new THREE.Vector3(330, 14, 170),
    cameraLook: new THREE.Vector3(-50, 100, -300),
    debrief,
  };
}
