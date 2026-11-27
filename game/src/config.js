// Cendrawasih Sky Courier — tuning constants.
// One place for every number the flight model, missions and world agree on,
// so the game can be re-balanced without hunting through the code.

export const CONFIG = {
  // World
  worldSize: 2400,
  oceanLevel: 0,
  seed: 20261127,

  // Flight model
  maxSpeed: 88, // m/s, level at full throttle
  stallSpeed: 24, // m/s, below this the wing stops flying
  takeoffSpeed: 27, // m/s, wheels leave the strip
  maxLandingSpeed: 60, // m/s, faster than this on touchdown = damage
  maxSinkRate: 7, // m/s downward at touchdown, harder = damage
  throttleAccel: 11, // m/s^2 at full throttle
  dragLinear: 0.012,
  dragQuadratic: 0.0011,
  pitchRate: 0.85, // rad/s at full elevator
  rollRate: 1.5, // rad/s at full aileron
  maxBank: 0.95, // rad, about 54 degrees
  maxPitchUp: 0.55,
  maxPitchDown: -0.5,
  turnAuthority: 0.55, // yaw rate per radian of bank, scaled by speed

  // Fuel and damage
  fuelCapacity: 100,
  fuelBurnIdle: 0.12, // per second
  fuelBurnFull: 0.75, // per second at full throttle
  hardLandingDamage: 25,
  bellyLandingDamage: 40,

  // Missions
  ringRadius: 9,
  ringPoints: 100,
  deliveryPoints: 300,
  ringTimeBonus: 600,
  hopTimeBonus: 900,
  stormFuelStart: 28,

  // Camera
  chaseDistance: 13,
  chaseHeight: 4.5,
  chaseLookAhead: 18,
  cameraSmooth: 5,
  fov: 70,
  fovSpeedBoost: 8,
};
