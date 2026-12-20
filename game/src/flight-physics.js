// 6-DOF atmospheric flight dynamics with throttle discipline, stall envelope, wind drift, and 3-zone airframe damage.

const KTS_PER_MPS = 1.94384;
const MPS_PER_KTS = 1 / KTS_PER_MPS;
const FT_PER_M = 3.28084;
const GRAVITY = 9.81;

export function createFlightState(aircraft, spawn = {}) {
  const startSpeedKts = spawn.speedKts ?? aircraft.cruiseKts;
  const speedMps = startSpeedKts * MPS_PER_KTS;
  const headingRad = spawn.headingRad ?? 0;
  return {
    aircraftId: aircraft.id,
    x: spawn.x ?? 0,
    y: spawn.y ?? 145,
    z: spawn.z ?? 520,
    vx: Math.sin(headingRad) * speedMps,
    vy: spawn.vy ?? 0,
    vz: -Math.cos(headingRad) * speedMps,
    heading: headingRad, // 0 = North (-Z), PI/2 = East (+X)
    pitch: spawn.pitch ?? 0,
    roll: spawn.roll ?? 0,
    pitchRate: 0,
    rollRate: 0,
    yawRate: 0,
    throttle: spawn.throttle ?? 0.68,
    flaps: spawn.flaps ?? 0, // 0 = clean, 0.5 = approach 50%
    speedMps,
    iasKts: startSpeedKts,
    vsiMps: spawn.vy ?? 0,
    vsiKts: (spawn.vy ?? 0) * KTS_PER_MPS,
    aglMeters: 80,
    mslFeet: Math.round((spawn.y ?? 145) * FT_PER_M),
    aglFeet: 260,
    fuel: spawn.fuel ?? aircraft.fuelMax,
    fuelMax: aircraft.fuelMax,
    hull: spawn.hull ?? aircraft.hullMax,
    hullMax: aircraft.hullMax,
    flares: spawn.flares ?? aircraft.flaresMax,
    flaresMax: aircraft.flaresMax,
    stallWarning: false,
    stalled: false,
    onGround: false,
    landed: false,
    crashed: false,
    propAngle: 0,
    gLoad: 1.0,
    inRainTurbulence: false,
    zones: {
      gear: { health: 100, status: 'OK' },
      wing: { health: 100, status: 'OK' },
      tail: { health: 100, status: 'OK' },
    },
    lastImpact: null,
  };
}

export function getStallSpeedKts(aircraft, flaps) {
  return flaps >= 0.25 ? aircraft.stallFlapsKts : aircraft.stallCleanKts;
}

export function getZoneStatus(health) {
  if (health >= 70) return 'OK';
  if (health >= 35) return 'WARN';
  return 'FAIL';
}

export function applyZoneDamage(state, zone, amount, aircraft) {
  const scaled = amount / Math.max(0.65, aircraft.armorFactor);
  const z = state.zones[zone];
  if (!z) return;
  z.health = Math.max(0, Math.round(z.health - scaled));
  z.status = getZoneStatus(z.health);
  const avg = (state.zones.gear.health + state.zones.wing.health + state.zones.tail.health) / 3;
  state.hull = Math.max(0, Math.min(state.hullMax, (avg / 100) * state.hullMax));
}

export function stepFlightPhysics(state, controls, aircraft, world, weatherWind, dt) {
  if (state.crashed) {
    state.speedMps *= Math.max(0, 1 - dt * 2.5);
    state.iasKts = state.speedMps * KTS_PER_MPS;
    state.vsiMps = 0;
    state.vsiKts = 0;
    return { event: null };
  }

  // Throttle response with smooth lag
  const thrDelta = (controls.throttleUp ? 1 : 0) - (controls.throttleDown ? 1 : 0);
  if (thrDelta !== 0) {
    state.throttle = Math.max(0, Math.min(1, state.throttle + thrDelta * dt * 0.55));
  }
  if (state.fuel <= 0.01) {
    state.fuel = 0;
    state.throttle = Math.max(0, state.throttle - dt * 1.4);
  }

  // Fuel consumption curve: throttling back sharply extends range
  const thrCurve = state.throttle * state.throttle;
  const burnPerSec = state.onGround
    ? aircraft.fuelBurnBase * 0.25
    : aircraft.fuelBurnBase + (aircraft.fuelBurnFull - aircraft.fuelBurnBase) * (0.35 * state.throttle + 0.65 * thrCurve);
  state.fuel = Math.max(0, state.fuel - burnPerSec * dt);

  // Control authority scales with airspeed & wing/tail integrity
  const speedAuthority = Math.max(0.32, Math.min(1.25, state.iasKts / aircraft.cruiseKts));
  const wingAuth = 0.55 + 0.45 * (state.zones.wing.health / 100);
  const tailAuth = 0.55 + 0.45 * (state.zones.tail.health / 100);

  const targetRollRate = controls.roll * aircraft.rollRate * speedAuthority * wingAuth;
  const targetPitchRate = controls.pitch * aircraft.pitchRate * speedAuthority * tailAuth;
  const targetYawRate = controls.yaw * 0.72 * tailAuth;

  // Inertial smoothing on roll & pitch
  const dampRoll = Math.min(1, dt * 6.5);
  const dampPitch = Math.min(1, dt * 6.0);
  state.rollRate += (targetRollRate - state.rollRate) * dampRoll;
  state.pitchRate += (targetPitchRate - state.pitchRate) * dampPitch;
  state.yawRate += (targetYawRate - state.yawRate) * Math.min(1, dt * 5.0);

  state.roll = Math.max(-1.18, Math.min(1.18, state.roll + state.rollRate * dt));
  if (Math.abs(controls.roll) < 0.05 && !state.onGround) {
    state.roll *= Math.max(0, 1 - dt * 0.45);
  }
  state.pitch = Math.max(-0.58, Math.min(0.54, state.pitch + state.pitchRate * dt));
  if (Math.abs(controls.pitch) < 0.05 && !state.onGround) {
    state.pitch += (0.02 - state.pitch) * Math.min(1, dt * 0.55);
  }

  // Coordinated bank-to-turn heading change
  const bankTurn = Math.sin(state.roll) * aircraft.turnRate * 0.88 * (0.65 + 0.35 * wingAuth);
  state.heading = (state.heading + (bankTurn + state.yawRate) * dt + Math.PI * 2) % (Math.PI * 2);

  // Longitudinal speed: thrust vs drag + gravity component on pitch
  const stallKts = getStallSpeedKts(aircraft, state.flaps);
  const flapDrag = state.flaps * 11.5;
  const bankDrag = Math.abs(Math.sin(state.roll)) * 4.2;
  const thrustAccel = state.fuel > 0 ? state.throttle * aircraft.maxThrust : 0;
  const maxMps = aircraft.maxKts * MPS_PER_KTS;
  const aeroDrag = 0.0044 * state.speedMps * state.speedMps + flapDrag * 0.22 + bankDrag * 0.18;
  const pitchGravity = -Math.sin(state.pitch) * GRAVITY * 0.78;
  const groundBrake = state.onGround ? (controls.brake ? 14.5 : 3.2) : 0;

  let nextSpeed = state.speedMps + (thrustAccel * 0.38 - aeroDrag + pitchGravity - groundBrake) * dt;
  nextSpeed = Math.max(state.onGround ? 0 : 12, Math.min(maxMps * 1.12, nextSpeed));
  state.speedMps = nextSpeed;
  state.iasKts = state.speedMps * KTS_PER_MPS;

  // Stall envelope & vertical velocity (guarantees |vsi| <= total speed!)
  state.stallWarning = !state.onGround && state.iasKts < stallKts + 7;
  state.stalled = !state.onGround && state.iasKts < stallKts;

  const liftFactor = Math.min(1.25, (state.iasKts / Math.max(20, stallKts)) ** 1.65) * Math.cos(state.roll * 0.85);
  const flapLiftBonus = state.flaps * 0.16;
  let climbSin = Math.sin(state.pitch);
  if (state.stalled) {
    const stallDeficit = Math.min(1, (stallKts - state.iasKts) / 14);
    climbSin = Math.min(climbSin, -0.26 - 0.32 * stallDeficit);
    state.pitch = Math.max(-0.5, state.pitch - dt * 0.45 * stallDeficit);
  } else {
    const sinkBias = Math.max(0, 0.96 - (liftFactor + flapLiftBonus)) * 0.36;
    climbSin -= sinkBias;
  }

  // Clamp climbSin so vertical speed NEVER exceeds total speed (physics consistency!)
  climbSin = Math.max(-0.82, Math.min(0.72, climbSin));
  const horizCos = Math.sqrt(Math.max(0.08, 1 - climbSin * climbSin));

  const windX = weatherWind ? weatherWind.x : 0;
  const windZ = weatherWind ? weatherWind.z : 0;
  const rainSink = state.inRainTurbulence ? -1.4 : 0;

  const rawVy = state.speedMps * climbSin + rainSink;
  const clampedVy = Math.max(-state.speedMps * 0.92, Math.min(state.speedMps * 0.85, rawVy));
  const horizSpeed = Math.sqrt(Math.max(0, state.speedMps * state.speedMps - clampedVy * clampedVy)) || state.speedMps * horizCos;

  state.vx = Math.sin(state.heading) * horizSpeed + windX;
  state.vz = -Math.cos(state.heading) * horizSpeed + windZ;
  state.vy = state.onGround ? Math.max(0, clampedVy) : clampedVy;

  state.x += state.vx * dt;
  state.y += state.vy * dt;
  state.z += state.vz * dt;

  // Keep inside valley operational basin softly
  const bound = world.halfSize - 120;
  state.x = Math.max(-bound, Math.min(bound, state.x));
  state.z = Math.max(-bound, Math.min(bound, state.z));
  state.y = Math.min(540, state.y);

  // Recompute total airspeed & VSI consistently so total_kts >= abs(vsi_kts) ALWAYS
  const totalMps = Math.hypot(horizSpeed, state.vy);
  state.speedMps = totalMps;
  state.iasKts = totalMps * KTS_PER_MPS;
  state.vsiMps = state.vy;
  state.vsiKts = state.vy * KTS_PER_MPS;
  state.gLoad = 1 / Math.max(0.35, Math.cos(state.roll));
  state.propAngle = (state.propAngle + dt * (18 + state.throttle * 42)) % (Math.PI * 2);

  const groundY = world.getTerrainHeight(state.x, state.z);
  state.aglMeters = Math.max(0, state.y - groundY - 2.1);
  state.mslFeet = Math.round(state.y * FT_PER_M);
  state.aglFeet = Math.round(state.aglMeters * FT_PER_M);

  // Ground / runway contact check
  if (state.y <= groundY + 2.15) {
    const onRunway = world.isOnRunway(state.x, state.z);
    const sinkMps = Math.abs(Math.min(0, state.vsiMps));
    const bankDeg = Math.abs((state.roll * 180) / Math.PI);
    const headingErrorDeg = world.getRunwayAlignmentDeg(state.heading);

    state.y = groundY + 2.15;

    const safeTouchdown =
      onRunway &&
      sinkMps <= 6.2 &&
      bankDeg <= 18 &&
      headingErrorDeg <= 28 &&
      state.iasKts <= aircraft.cruiseKts * 1.12;

    if (safeTouchdown) {
      const firstContact = !state.onGround;
      state.onGround = true;
      state.roll *= 0.7;
      state.pitch = Math.max(-0.04, Math.min(0.14, state.pitch));
      state.vy = 0;
      state.vsiMps = 0;
      state.vsiKts = 0;
      if (firstContact) {
        if (sinkMps > 3.6) applyZoneDamage(state, 'gear', (sinkMps - 3.2) * 11, aircraft);
        state.lastImpact = {
          type: 'touchdown',
          onRunway: true,
          sinkMps,
          vsiKts: -sinkMps * KTS_PER_MPS,
          totalKts: Math.max(state.iasKts, sinkMps * KTS_PER_MPS + 4),
          bankDeg,
          pitchDeg: (state.pitch * 180) / Math.PI,
          headingErrorDeg,
          flaps: state.flaps,
          stalled: state.stalled,
          stallCleanKts: aircraft.stallCleanKts,
          stallFlapsKts: aircraft.stallFlapsKts,
          fuelPct: (state.fuel / state.fuelMax) * 100,
          hullPct: (state.hull / state.hullMax) * 100,
        };
        return { event: 'touchdown', impact: state.lastImpact };
      }
      if (state.iasKts < 14 && state.throttle < 0.15 && !state.landed) {
        state.landed = true;
        return { event: 'landed', impact: state.lastImpact };
      }
    } else if (!state.onGround) {
      state.crashed = true;
      applyZoneDamage(state, 'gear', 78, aircraft);
      applyZoneDamage(state, 'wing', bankDeg > 16 ? 86 : 54, aircraft);
      applyZoneDamage(state, 'tail', sinkMps > 5 ? 64 : 38, aircraft);
      const totalKts = Math.max(state.iasKts, sinkMps * KTS_PER_MPS + 1.5);
      state.lastImpact = {
        type: 'crash',
        onRunway,
        sinkMps,
        vsiKts: -sinkMps * KTS_PER_MPS,
        totalKts,
        bankDeg,
        pitchDeg: (state.pitch * 180) / Math.PI,
        headingErrorDeg,
        flaps: state.flaps,
        stalled: state.stalled,
        stallCleanKts: aircraft.stallCleanKts,
        stallFlapsKts: aircraft.stallFlapsKts,
        fuelPct: (state.fuel / state.fuelMax) * 100,
        hullPct: (state.hull / state.hullMax) * 100,
      };
      return { event: 'crash', impact: state.lastImpact };
    }
  } else {
    state.onGround = false;
  }

  return { event: null };
}
