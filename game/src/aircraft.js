// Cendrawasih Sky Courier — the mail plane and its flight model.
// The aircraft is built from primitives (it looks built, not drawn):
// cream fuselage, teal wings, orange accents, a spinning prop and a
// bird-of-paradise tail plume. The flight model is arcade-forgiving:
// throttle builds speed, pitch and bank steer, and a gentle auto-level
// keeps the camera from ever fighting the pilot.

import * as THREE from 'three';
import { CONFIG } from './config.js';

function buildPlaneMesh() {
  const group = new THREE.Group();
  const cream = new THREE.MeshStandardMaterial({ color: 0xf2e6c8, roughness: 0.55, metalness: 0.15 });
  const teal = new THREE.MeshStandardMaterial({ color: 0x2aa08c, roughness: 0.5, metalness: 0.25 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xe86a1e, roughness: 0.5, metalness: 0.2 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x22303c, roughness: 0.4, metalness: 0.4 });
  const glass = new THREE.MeshPhongMaterial({ color: 0x16283f, specular: 0x99ccff, shininess: 90 });

  // Fuselage: cylinder along +Z (nose forward) with a cone nose and tail.
  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.62, 5.2, 12), cream);
  fuselage.rotation.x = Math.PI / 2;
  group.add(fuselage);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.6, 12), orange);
  nose.rotation.x = Math.PI / 2;
  nose.position.z = 3.4;
  group.add(nose);
  const tailCone = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.8, 12), cream);
  tailCone.rotation.x = -Math.PI / 2;
  tailCone.position.z = -3.4;
  group.add(tailCone);

  // Main wing + orange tips, and a belly stripe.
  const wing = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.18, 2.3), teal);
  wing.position.set(0, 0.1, 0.4);
  group.add(wing);
  for (const side of [-1, 1]) {
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.2, 2.3), orange);
    tip.position.set(side * 5.45, 0.1, 0.4);
    group.add(tip);
  }
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 5.0), orange);
  stripe.position.set(0, -0.72, 0.2);
  group.add(stripe);

  // Tail: horizontal stabiliser + vertical fin.
  const stab = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.14, 1.15), teal);
  stab.position.set(0, 0.25, -3.9);
  group.add(stab);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.9, 1.5), orange);
  fin.position.set(0, 1.0, -3.9);
  group.add(fin);

  // Bird-of-paradise plume: two long orange tail feathers.
  for (const side of [-1, 1]) {
    const plume = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 3.2), orange);
    plume.position.set(side * 0.35, 0.45, -5.4);
    plume.rotation.y = side * 0.22;
    plume.rotation.x = 0.12;
    group.add(plume);
  }

  // Canopy: dark glass bubble the pilot flies from.
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.72, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), glass);
  canopy.scale.set(1, 0.75, 1.7);
  canopy.position.set(0, 0.55, 1.1);
  group.add(canopy);

  // Propeller: hub + two blades, spins with RPM.
  const prop = new THREE.Group();
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), dark);
  prop.add(hub);
  for (const side of [-1, 1]) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.6, 0.1), dark);
    blade.position.y = side * 1.3;
    prop.add(blade);
  }
  prop.position.z = 4.25;
  group.add(prop);

  // Landing gear: two legs + wheels (hidden when retracted).
  const gear = new THREE.Group();
  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.1, 6), dark);
    leg.position.set(side * 1.1, -0.95, 0.9);
    gear.add(leg);
    const wheel = new THREE.Mesh(wheelGeo, dark);
    wheel.position.set(side * 1.1, -1.5, 0.9);
    gear.add(wheel);
  }
  const tailWheel = new THREE.Mesh(wheelGeo, dark);
  tailWheel.scale.setScalar(0.55);
  tailWheel.position.set(0, -1.15, -3.2);
  gear.add(tailWheel);
  group.add(gear);

  // Navigation lights: red port, green starboard, white tail.
  const lightGeo = new THREE.SphereGeometry(0.14, 8, 6);
  const portLight = new THREE.Mesh(lightGeo, new THREE.MeshBasicMaterial({ color: 0xff2a2a }));
  portLight.position.set(-5.9, 0.1, 0.4);
  group.add(portLight);
  const starboardLight = new THREE.Mesh(lightGeo, new THREE.MeshBasicMaterial({ color: 0x2aff66 }));
  starboardLight.position.set(5.9, 0.1, 0.4);
  group.add(starboardLight);
  const tailLight = new THREE.Mesh(lightGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
  tailLight.position.set(0, 0.4, -4.35);
  group.add(tailLight);

  return { group, prop, gear };
}

export class Aircraft {
  constructor(scene) {
    const built = buildPlaneMesh();
    this.group = built.group;
    this.prop = built.prop;
    this.gear = built.gear;
    scene.add(this.group);
    this.reset();
  }

  reset() {
    this.position = new THREE.Vector3(350, 8.6, 150);
    this.yaw = 0; // heading, radians; 0 = east (+x)
    this.pitch = 0;
    this.roll = 0;
    this.speed = 0;
    this.throttle = 0;
    this.fuel = CONFIG.fuelCapacity;
    this.damage = 0;
    this.gearDown = true;
    this.airborne = false;
    this.verticalSpeed = 0;
    this.propAngle = 0;
    this.crashed = false;
    this.groundSpeed = 0;
    this.groundTime = 0;
  }

  get rpm() {
    return Math.round(this.throttle * 100 + this.speed * 0.4);
  }

  get headingDegrees() {
    // Compass heading: 0 = north (-z), 90 = east (+x).
    const deg = (90 - (this.yaw * 180) / Math.PI) % 360;
    return (deg + 360) % 360;
  }

  get altitudeFeet() {
    return Math.max(0, Math.round(this.position.y * 3.28084));
  }

  get speedKnots() {
    return Math.round(this.speed * 1.94384);
  }

  forwardVector() {
    return new THREE.Vector3(
      Math.cos(this.yaw) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      -Math.sin(this.yaw) * Math.cos(this.pitch),
    );
  }

  // Push the physics state into the visible model. Called every frame
  // by update(), and once by the screenshot staging (which freezes the
  // flight model, so update() never runs there).
  syncVisual() {
    this.prop.rotation.z = this.propAngle;
    this.gear.visible = this.gearDown;

    // Orient the mesh: build a basis from heading, pitch and bank.
    const up = new THREE.Vector3(0, 1, 0);
    const fwd = this.forwardVector().normalize();
    const right = new THREE.Vector3().crossVectors(fwd, up).normalize();
    const trueUp = new THREE.Vector3().crossVectors(right, fwd).normalize();
    const bankedUp = trueUp.clone().multiplyScalar(Math.cos(this.roll))
      .addScaledVector(right, Math.sin(this.roll)).normalize();
    const look = new THREE.Matrix4().lookAt(
      new THREE.Vector3(0, 0, 0), fwd.clone().negate(), bankedUp,
    );
    this.group.quaternion.setFromRotationMatrix(look);
    this.group.position.copy(this.position);
  }

  // One physics step. Returns an event object when something notable
  // happened this step ({type:'takeoff'|'landed'|'crash'|'stall', ...}),
  // otherwise null. Input is the live key state.
  update(dt, input, wind, heightAt, stripAt) {
    if (this.crashed) return null;
    let event = null;

    // Throttle: Shift up, Ctrl down. Dead fuel means no thrust.
    if (input.throttleUp) this.throttle = Math.min(1, this.throttle + 0.7 * dt);
    if (input.throttleDown) this.throttle = Math.max(0, this.throttle - 0.9 * dt);
    if (this.fuel <= 0) this.throttle = 0;

    // Speed: thrust minus drag.
    const thrust = this.throttle * CONFIG.throttleAccel;
    const drag = CONFIG.dragLinear * this.speed + CONFIG.dragQuadratic * this.speed * this.speed;
    this.speed = Math.max(0, this.speed + (thrust - drag) * dt);
    this.groundSpeed = this.speed;

    // Steering: elevator pitches, ailerons bank, bank turns the nose.
    const speedFactor = 0.45 + Math.min(1, this.speed / 70) * 0.55;
    if (this.airborne) {
      this.pitch += input.pitch * CONFIG.pitchRate * speedFactor * dt;
      this.pitch = Math.max(CONFIG.maxPitchDown, Math.min(CONFIG.maxPitchUp, this.pitch));
      const targetRoll = input.roll * CONFIG.maxBank;
      this.roll += (targetRoll - this.roll) * Math.min(1, 3.2 * dt);
      this.yaw += -Math.sin(this.roll) * CONFIG.turnAuthority * (this.speed / 55) * dt;
    } else {
      // On the ground: gentle steering, no pitch authority.
      this.pitch = 0;
      this.roll *= Math.max(0, 1 - 4 * dt);
      this.yaw += input.roll * 0.25 * dt * Math.min(1, this.speed / 20);
    }

    // Vertical speed: climb from pitch, plus extra sink when slow.
    // The forward vector already carries the pitch component, so only
    // the stall sink is added to y separately (never double-counted,
    // or the VSI would read half the true sink rate).
    const stallSink = this.airborne && this.speed < CONFIG.stallSpeed
      ? (this.speed - CONFIG.stallSpeed) * 0.45 : 0;
    this.verticalSpeed = Math.sin(this.pitch) * this.speed + stallSink;

    // Move: forward motion plus wind drift.
    const forward = this.forwardVector();
    this.position.addScaledVector(forward, this.speed * dt);
    this.position.x += wind.x * dt;
    this.position.z += wind.z * dt;
    this.position.y += stallSink * dt;

    // Fuel burn follows throttle.
    this.fuel = Math.max(
      0,
      this.fuel - (CONFIG.fuelBurnIdle + this.throttle * CONFIG.fuelBurnFull) * dt,
    );

    // Ground contact.
    const groundY = heightAt(this.position.x, this.position.z);
    const overStrip = stripAt(this.position.x, this.position.z);
    const onWater = groundY < 0.5;
    if (this.position.y <= groundY + 1.1 || (onWater && this.position.y <= 0.8)) {
      this.position.y = Math.max(groundY + 1.1, onWater ? 0.8 : groundY + 1.1);
      if (this.airborne) {
        const soft = this.verticalSpeed > -CONFIG.maxSinkRate;
        const level = Math.abs(this.roll) < 0.4;
        const slow = this.speed < CONFIG.maxLandingSpeed;
        if (overStrip && soft && level && slow) {
          this.airborne = false;
          event = {
            type: 'landed',
            strip: overStrip.strip,
            verticalSpeed: this.verticalSpeed,
            across: overStrip.across,
            speed: this.speed,
          };
          if (!this.gearDown) {
            this.damage += CONFIG.bellyLandingDamage;
            event.belly = true;
          }
          if (this.verticalSpeed < -5) this.damage += CONFIG.hardLandingDamage;
        } else {
          this.crashed = true;
          this.damage = 100;
          event = { type: 'crash', reason: onWater ? 'ditched in the sea' : 'terrain impact', verticalSpeed: this.verticalSpeed };
        }
      }
    }

    // Takeoff: fast enough and the wing lifts her on its own — no need
    // to know the pull-up key. Pulling back (W) climbs steeper.
    // The beat on the ground keeps a fresh touchdown from bouncing
    // straight back into the air and overwriting the landing.
    this.groundTime = this.airborne ? 0 : this.groundTime + dt;
    if (!this.airborne && !this.crashed) {
      if (this.speed > CONFIG.takeoffSpeed && input.throttleUp && this.groundTime > 0.3) {
        this.airborne = true;
        // Steep enough to climb out of the flattened bowl the home
        // strip sits in — the island rises ~20 m just past each end.
        this.pitch = Math.max(this.pitch, 0.2);
        event = { type: 'takeoff' };
      }
      // Rolling resistance on the ground.
      this.speed = Math.max(0, this.speed - (input.brake ? 14 : 2.2) * dt);
    }

    // Prop spin, then sync the visible model.
    this.propAngle += (this.throttle * 28 + this.speed * 0.35) * dt;
    this.syncVisual();

    return event;
  }
}
