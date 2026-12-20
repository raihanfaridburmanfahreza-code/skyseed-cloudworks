// 6-DOF flight dynamics: Wet Runway Grip (+45% braking dist), Damage-Alters-Flight (WING roll drift,
// TAIL yaw oscillation, GEAR drag/bounce), true G-load Accelerated Stall, and strict AGL=0 touchdown sync.

const KTS_PER_MPS = 1.94384, MPS_PER_KTS = 1 / KTS_PER_MPS, FT_PER_M = 3.28084, GRAVITY = 9.81;

export function createFlightState(aircraft, spawn = {}) {
  const spdKts = spawn.speedKts ?? aircraft.cruiseKts, spdMps = spdKts * MPS_PER_KTS, hdg = spawn.headingRad ?? 0;
  const onG = Boolean(spawn.onGround);
  return {
    aircraftId: aircraft.id, x: spawn.x ?? 0, y: spawn.y ?? 145, z: spawn.z ?? 520,
    vx: Math.sin(hdg) * spdMps, vy: spawn.vy ?? 0, vz: -Math.cos(hdg) * spdMps,
    heading: hdg, pitch: spawn.pitch ?? 0, roll: spawn.roll ?? 0, pitchRate: 0, rollRate: 0, yawRate: 0,
    throttle: spawn.throttle ?? 0.68, flaps: spawn.flaps ?? 0, speedMps: spdMps, iasKts: spdKts,
    vsiMps: spawn.vy ?? 0, vsiKts: (spawn.vy ?? 0) * KTS_PER_MPS, aglMeters: onG ? 0 : 80,
    mslFeet: Math.round((spawn.y ?? 145) * FT_PER_M), aglFeet: onG ? 0 : 260,
    fuel: spawn.fuel ?? aircraft.fuelMax, fuelMax: aircraft.fuelMax, hull: spawn.hull ?? aircraft.hullMax, hullMax: aircraft.hullMax,
    flares: spawn.flares ?? aircraft.flaresMax, flaresMax: aircraft.flaresMax,
    stallWarning: false, stalled: false, onGround: onG, landed: false, crashed: false, propAngle: 0,
    gLoad: 1 / Math.max(0.28, Math.cos(spawn.roll ?? 0)), inRainTurbulence: false, runwayWetness: spawn.runwayWetness ?? 0,
    aeroEffects: { rollDrift: 0, yawOsc: 0, gearDrag: 0, label: 'NOMINAL TRIM' },
    zones: { gear: { health: 100, status: 'OK' }, wing: { health: 100, status: 'OK' }, tail: { health: 100, status: 'OK' } },
    lastImpact: null,
  };
}

export const getBaseStallKts = (aircraft, flaps) => (flaps >= 0.25 ? aircraft.stallFlapsKts : aircraft.stallCleanKts);
export function getAcceleratedStallKts(aircraft, flaps, rollRad, wingHealth = 100) {
  const gLoad = 1 / Math.max(0.28, Math.cos(Math.abs(rollRad)));
  const base = getBaseStallKts(aircraft, flaps);
  return { base, gLoad, eff: base * Math.sqrt(Math.max(1, gLoad)) * (1 + Math.max(0, 1 - wingHealth / 100) * 0.12) };
}
export const getZoneStatus = (h) => (h >= 72 ? 'OK' : h >= 36 ? 'WARN' : 'FAIL');

export function applyZoneDamage(state, zone, amount, aircraft) {
  const z = state.zones[zone]; if (!z) return;
  z.health = Math.max(0, Math.round(z.health - amount / Math.max(0.65, aircraft.armorFactor)));
  z.status = getZoneStatus(z.health);
  state.hull = Math.max(0, Math.min(state.hullMax, ((state.zones.gear.health + state.zones.wing.health + state.zones.tail.health) / 300) * state.hullMax));
}

export function computeAeroDamageEffects(zones, elapsed) {
  const wd = Math.max(0, (85 - zones.wing.health) / 85), td = Math.max(0, (85 - zones.tail.health) / 85), gd = Math.max(0, (85 - zones.gear.health) / 85);
  const tags = [];
  if (wd > 0.05) tags.push('WING ROLL DRIFT');
  if (td > 0.05) tags.push('TAIL YAW OSC');
  if (gd > 0.05) tags.push('GEAR +DRAG');
  return { rollDrift: wd * 0.34, yawOsc: Math.sin(elapsed * 5.2) * td * 0.26, gearDrag: gd * 6.4, label: tags.length ? tags.join(' · ') : 'NOMINAL TRIM' };
}

export function stepFlightPhysics(state, ctrl, craft, world, wind, wet, elapsed, dt) {
  state.runwayWetness = wet;
  state.aeroEffects = computeAeroDamageEffects(state.zones, elapsed);
  if (state.crashed) {
    state.speedMps *= Math.max(0, 1 - dt * 2.5); state.iasKts = state.speedMps * KTS_PER_MPS;
    state.vsiMps = state.vsiKts = state.aglMeters = state.aglFeet = 0; return { event: null };
  }
  const td = (ctrl.throttleUp ? 1 : 0) - (ctrl.throttleDown ? 1 : 0);
  if (td !== 0) state.throttle = Math.max(0, Math.min(1, state.throttle + td * dt * 0.55));
  if (state.fuel <= 0.01) { state.fuel = 0; state.throttle = Math.max(0, state.throttle - dt * 1.4); }

  const burn = (state.onGround ? craft.fuelBurnBase * 0.25 : craft.fuelBurnBase + (craft.fuelBurnFull - craft.fuelBurnBase) * (0.35 * state.throttle + 0.65 * state.throttle * state.throttle)) * (1 + state.aeroEffects.gearDrag * 0.025);
  state.fuel = Math.max(0, state.fuel - burn * dt);

  const sAuth = Math.max(0.32, Math.min(1.25, state.iasKts / craft.cruiseKts));
  const wAuth = 0.52 + 0.48 * (state.zones.wing.health / 100), tAuth = 0.52 + 0.48 * (state.zones.tail.health / 100);
  state.rollRate += (ctrl.roll * craft.rollRate * sAuth * wAuth + (state.onGround ? 0 : state.aeroEffects.rollDrift) - state.rollRate) * Math.min(1, dt * 6.5);
  state.pitchRate += (ctrl.pitch * craft.pitchRate * sAuth * tAuth - state.pitchRate) * Math.min(1, dt * 6);
  state.yawRate += (ctrl.yaw * 0.72 * tAuth + (state.onGround ? 0 : state.aeroEffects.yawOsc) - state.yawRate) * Math.min(1, dt * 5);

  state.roll = Math.max(-1.18, Math.min(1.18, state.roll + state.rollRate * dt));
  if (Math.abs(ctrl.roll) < 0.05 && !state.onGround && state.aeroEffects.rollDrift === 0) state.roll *= Math.max(0, 1 - dt * 0.45);
  state.pitch = Math.max(-0.58, Math.min(0.54, state.pitch + state.pitchRate * dt));
  if (Math.abs(ctrl.pitch) < 0.05 && !state.onGround) state.pitch += (0.02 - state.pitch) * Math.min(1, dt * 0.55);

  const hydroSlip = state.onGround && wet > 0.35 && state.iasKts > 38 ? Math.sin(elapsed * 3.8) * wet * 0.12 : 0;
  state.heading = (state.heading + (Math.sin(state.roll) * craft.turnRate * 0.88 * (0.65 + 0.35 * wAuth) + state.yawRate + hydroSlip) * dt + Math.PI * 2) % (Math.PI * 2);

  const st = getAcceleratedStallKts(craft, state.flaps, state.roll, state.zones.wing.health);
  state.gLoad = st.gLoad;
  const drag = 0.0044 * state.speedMps * state.speedMps + (state.flaps * 11.5 + state.aeroEffects.gearDrag) * 0.22 + Math.abs(Math.sin(state.roll)) * 0.76;
  const gBrake = state.onGround ? (ctrl.brake ? 14.5 : 3.4) / (1 + wet * 0.45) : 0;
  state.speedMps = Math.max(state.onGround ? 0 : 12, Math.min(craft.maxKts * MPS_PER_KTS * 1.12, state.speedMps + ((state.fuel > 0 ? state.throttle * craft.maxThrust * 0.38 : 0) - drag - Math.sin(state.pitch) * GRAVITY * 0.78 - gBrake) * dt));
  state.iasKts = state.speedMps * KTS_PER_MPS;

  state.stallWarning = !state.onGround && state.iasKts < st.eff + 6.5;
  state.stalled = !state.onGround && state.iasKts < st.eff;
  let climbSin = Math.sin(state.pitch);
  if (state.stalled) { const def = Math.min(1, (st.eff - state.iasKts) / 14); climbSin = Math.min(climbSin, -0.26 - 0.32 * def); state.pitch = Math.max(-0.5, state.pitch - dt * 0.45 * def); }
  else climbSin -= Math.max(0, 0.96 - (Math.min(1.25, (state.iasKts / Math.max(20, st.eff)) ** 1.65) + state.flaps * 0.16)) * 0.36;
  climbSin = Math.max(-0.82, Math.min(0.72, climbSin));

  const cVy = Math.max(-state.speedMps * 0.92, Math.min(state.speedMps * 0.85, state.speedMps * climbSin + (state.inRainTurbulence ? -1.4 : 0)));
  const hSpd = Math.sqrt(Math.max(0, state.speedMps * state.speedMps - cVy * cVy));
  state.vx = Math.sin(state.heading) * hSpd + (wind?.x || 0); state.vz = -Math.cos(state.heading) * hSpd + (wind?.z || 0);
  state.vy = state.onGround ? Math.max(0, cVy) : cVy;
  state.x = Math.max(-(world.halfSize - 120), Math.min(world.halfSize - 120, state.x + state.vx * dt));
  state.z = Math.max(-(world.halfSize - 120), Math.min(world.halfSize - 120, state.z + state.vz * dt));
  state.y = Math.min(540, state.y + state.vy * dt);

  state.speedMps = Math.hypot(hSpd, state.vy); state.iasKts = state.speedMps * KTS_PER_MPS;
  state.vsiMps = state.vy; state.vsiKts = state.vy * KTS_PER_MPS;
  state.propAngle = (state.propAngle + dt * (18 + state.throttle * 42)) % (Math.PI * 2);

  const gY = world.getTerrainHeight(state.x, state.z), wh = 1.95;
  state.aglMeters = Math.max(0, state.y - gY - wh); state.mslFeet = Math.round(state.y * FT_PER_M);
  state.aglFeet = state.onGround ? 0 : Math.round(state.aglMeters * FT_PER_M);

  if (state.y <= gY + wh + 0.08) {
    const onRwy = world.isOnRunway(state.x, state.z), sink = Math.abs(Math.min(0, state.vsiMps)), bank = Math.abs((state.roll * 180) / Math.PI), align = world.getRunwayAlignmentDeg(state.heading);
    const safe = onRwy && sink <= 6.2 && bank <= 18 && align <= 28 && state.iasKts <= craft.cruiseKts * 1.15;
    if (safe) {
      const first = !state.onGround;
      if (first && state.zones.gear.health < 75 && sink > 2) { state.y = gY + wh + 0.6; state.vy = Math.min(4.2, sink * 0.55); applyZoneDamage(state, 'gear', 14, craft); return { event: 'gear_bounce' }; }
      state.y = gY + wh; state.onGround = true; state.aglMeters = state.aglFeet = state.vy = state.vsiMps = state.vsiKts = 0;
      state.roll *= 0.68; state.pitch = Math.max(-0.02, Math.min(0.1, state.pitch));
      if (first) {
        if (sink > 3.5) applyZoneDamage(state, 'gear', (sink - 3) * 11, craft);
        state.lastImpact = { type: 'touchdown', onRunway: true, sinkMps: sink, vsiKts: -sink * KTS_PER_MPS, totalKts: Math.max(state.iasKts, sink * KTS_PER_MPS + 4), bankDeg: bank, pitchDeg: (state.pitch * 180) / Math.PI, headingErrorDeg: align, flaps: state.flaps, stalled: state.stalled, gLoad: state.gLoad, runwayWetness: wet };
        return { event: 'touchdown', impact: state.lastImpact };
      }
      if (state.iasKts < 14 && state.throttle < 0.15 && !state.landed) { state.landed = true; return { event: 'landed', impact: state.lastImpact }; }
    } else if (!state.onGround) {
      state.y = gY + wh; state.aglMeters = state.aglFeet = 0; state.crashed = true;
      applyZoneDamage(state, 'gear', 80, craft); applyZoneDamage(state, 'wing', bank > 16 ? 88 : 56, craft); applyZoneDamage(state, 'tail', sink > 5 ? 66 : 40, craft);
      state.lastImpact = { type: 'crash', onRunway: onRwy, sinkMps: sink, vsiKts: -sink * KTS_PER_MPS, totalKts: Math.max(state.iasKts, sink * KTS_PER_MPS + 1.5), bankDeg: bank, pitchDeg: (state.pitch * 180) / Math.PI, headingErrorDeg: align, flaps: state.flaps, stalled: state.stalled, gLoad: state.gLoad, runwayWetness: wet };
      return { event: 'crash', impact: state.lastImpact };
    }
  } else state.onGround = false;
  return { event: null };
}
