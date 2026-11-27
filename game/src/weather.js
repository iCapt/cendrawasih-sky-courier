// Cendrawasih Sky Courier — wind, gusts and rain.
// The wind is a base vector plus slow gusts, so every flight feels
// slightly different without ever becoming unfair. Rain is a points
// cloud that only the storm mission turns on.

import * as THREE from 'three';
import { CONFIG } from './config.js';

export class Weather {
  constructor(scene) {
    // Trade-wind base: gentle breeze from the north-west.
    this.baseWind = new THREE.Vector3(2.5, 0, 1.5);
    this.gustStrength = 1.6;
    this.rainIntensity = 0; // 0 = dry, 1 = storm
    this.time = 0;

    // Rain: 900 streaks in a box that follows the camera.
    const count = 900;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 260;
      positions[i * 3 + 1] = Math.random() * 130;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 260;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.rain = new THREE.Points(geo, new THREE.PointsMaterial({
      color: 0xaac4de, size: 0.9, transparent: true, opacity: 0.55,
    }));
    this.rain.visible = false;
    scene.add(this.rain);
    this.rainCount = count;
  }

  // Current wind vector at this moment (gusts breathe slowly).
  windAt(time) {
    const gust = Math.sin(time * 0.35) * 0.6 + Math.sin(time * 0.11 + 1.7) * 0.4;
    return new THREE.Vector3(
      this.baseWind.x + gust * this.gustStrength,
      0,
      this.baseWind.z + gust * this.gustStrength * 0.6,
    );
  }

  setStorm(storm) {
    this.rainIntensity = storm ? 1 : 0;
    this.baseWind.set(4.5, 0, -7.5); // crosswind from the south in a storm
    this.gustStrength = storm ? 4.2 : 1.6;
    this.rain.visible = storm;
  }

  setCalm() {
    this.rainIntensity = 0;
    this.baseWind.set(2.5, 0, 1.5);
    this.gustStrength = 1.6;
    this.rain.visible = false;
  }

  update(dt, time, cameraPosition) {
    this.time = time;
    if (!this.rain.visible) return;
    // Rain falls and recycles above the camera; the box follows it.
    const positions = this.rain.geometry.attributes.position;
    for (let i = 0; i < this.rainCount; i++) {
      let y = positions.getY(i) - dt * 85;
      if (y < 0) y += 130;
      positions.setY(i, y);
    }
    positions.needsUpdate = true;
    this.rain.position.set(cameraPosition.x, cameraPosition.y - 20, cameraPosition.z);
  }
}
