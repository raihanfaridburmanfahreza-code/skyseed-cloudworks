// 6-DOF flight dynamics: Wet Runway Grip, Damage-Alters-Flight trim, G-load Stall, & AGL=0 touchdown sync.

const KTS_PER_MPS = 1.94384, MPS_PER_KTS = 1 / KTS_PER_MPS, FT_PER_M = 3.28084, GRAVITY = 9.81;

export function createFlightState(craft, sp = {}) {
  const kts = sp.speedKts ?? craft.cruiseKts, mps = kts * MPS_PER_KTS, h = sp.headingRad ?? 0, onG = Boolean(sp.onGround);
  return {
    aircraftId: craft.id, x: sp.x ?? 0, y: sp.y ?? 145, z: sp.z ?? 520, vx: Math.sin(h) * mps, vy: sp.vy ?? 0, vz: -Math.cos(h) * mps,
    heading: h, pitch: sp.pitch ?? 0, roll: sp.roll ?? 0, pitchRate: 0, rollRate: 0, yawRate: 0,
    throttle: sp.throttle ?? 0.68, flaps: sp.flaps ?? 0, speedMps: mps, iasKts: kts, vsiMps: sp.vy ?? 0, vsiKts: (sp.vy ?? 0) * KTS_PER_MPS,
    aglMeters: onG ? 0 : 80, mslFeet: Math.round((sp.y ?? 145) * FT_PER_M), aglFeet: onG ? 0 : 260,
    fuel: sp.fuel ?? craft.fuelMax, fuelMax: craft.fuelMax, hull: sp.hull ?? craft.hullMax, hullMax: craft.hullMax,
    flares: sp.flares ?? craft.flaresMax, flaresMax: craft.flaresMax,
    stallWarning: false, stalled: false, onGround: onG, landed: false, crashed: false, propAngle: 0,
    gLoad: 1 / Math.max(0.28, Math.cos(sp.roll ?? 0)), inRainTurbulence: false, runwayWetness: sp.runwayWetness ?? 0,
    aeroEffects: { rollDrift: 0, yawOsc: 0, gearDrag: 0, label: 'NOMINAL TRIM' },
    zones: { gear: { health: 100, status: 'OK' }, wing: { health: 100, status: 'OK' }, tail: { health: 100, status: 'OK' } },
    lastImpact: null,
  };
}

export const getBaseStallKts = (c, f) => (f >= 0.25 ? c.stallFlapsKts : c.stallCleanKts);
export function getAcceleratedStallKts(c, f, roll, wh = 100) {
  const gLoad = 1 / Math.max(0.28, Math.cos(Math.abs(roll))), base = getBaseStallKts(c, f);
  return { base, gLoad, eff: base * Math.sqrt(Math.max(1, gLoad)) * (1 + Math.max(0, 1 - wh / 100) * 0.12) };
}
export const getZoneStatus = (h) => (h >= 72 ? 'OK' : h >= 36 ? 'WARN' : 'FAIL');

export function applyZoneDamage(s, zone, amt, c) {
  const z = s.zones[zone]; if (!z) return;
  z.health = Math.max(0, Math.round(z.health - amt / Math.max(0.65, c.armorFactor))); z.status = getZoneStatus(z.health);
  s.hull = Math.max(0, Math.min(s.hullMax, ((s.zones.gear.health + s.zones.wing.health + s.zones.tail.health) / 300) * s.hullMax));
}

export function computeAeroDamageEffects(z, el) {
  const wd = Math.max(0, (85 - z.wing.health) / 85), td = Math.max(0, (85 - z.tail.health) / 85), gd = Math.max(0, (85 - z.gear.health) / 85), tags = [];
  if (wd > 0.05) tags.push('WING ROLL DRIFT'); if (td > 0.05) tags.push('TAIL YAW OSC'); if (gd > 0.05) tags.push('GEAR +DRAG');
  return { rollDrift: wd * 0.34, yawOsc: Math.sin(el * 5.2) * td * 0.26, gearDrag: gd * 6.4, label: tags.length ? tags.join(' · ') : 'NOMINAL TRIM' };
}

export function stepFlightPhysics(s, ctrl, c, world, wind, wet, el, dt) {
  s.runwayWetness = wet; s.aeroEffects = computeAeroDamageEffects(s.zones, el);
  if (s.crashed) { s.speedMps *= Math.max(0, 1 - dt * 2.5); s.iasKts = s.speedMps * KTS_PER_MPS; s.vsiMps = s.vsiKts = s.aglMeters = s.aglFeet = 0; return { event: null }; }
  const td = (ctrl.throttleUp ? 1 : 0) - (ctrl.throttleDown ? 1 : 0);
  if (td) s.throttle = Math.max(0, Math.min(1, s.throttle + td * dt * 0.55));
  if (s.fuel <= 0.01) { s.fuel = 0; s.throttle = Math.max(0, s.throttle - dt * 1.4); }
  const burn = (s.onGround ? c.fuelBurnBase * 0.25 : c.fuelBurnBase + (c.fuelBurnFull - c.fuelBurnBase) * (0.35 * s.throttle + 0.65 * s.throttle * s.throttle)) * (1 + s.aeroEffects.gearDrag * 0.025);
  s.fuel = Math.max(0, s.fuel - burn * dt);

  const sA = Math.max(0.32, Math.min(1.25, s.iasKts / c.cruiseKts)), wA = 0.52 + 0.48 * (s.zones.wing.health / 100), tA = 0.52 + 0.48 * (s.zones.tail.health / 100);
  s.rollRate += (ctrl.roll * c.rollRate * sA * wA + (s.onGround ? 0 : s.aeroEffects.rollDrift) - s.rollRate) * Math.min(1, dt * 6.5);
  s.pitchRate += (ctrl.pitch * c.pitchRate * sA * tA - s.pitchRate) * Math.min(1, dt * 6);
  s.yawRate += (ctrl.yaw * 0.72 * tA + (s.onGround ? 0 : s.aeroEffects.yawOsc) - s.yawRate) * Math.min(1, dt * 5);
  s.roll = Math.max(-1.18, Math.min(1.18, s.roll + s.rollRate * dt));
  if (Math.abs(ctrl.roll) < 0.05 && !s.onGround && !s.aeroEffects.rollDrift) s.roll *= Math.max(0, 1 - dt * 0.45);
  s.pitch = Math.max(-0.58, Math.min(0.54, s.pitch + s.pitchRate * dt));
  if (Math.abs(ctrl.pitch) < 0.05 && !s.onGround) s.pitch += (0.02 - s.pitch) * Math.min(1, dt * 0.55);

  const hydro = s.onGround && wet > 0.35 && s.iasKts > 38 ? Math.sin(el * 3.8) * wet * 0.12 : 0;
  s.heading = (s.heading + (Math.sin(s.roll) * c.turnRate * 0.88 * (0.65 + 0.35 * wA) + s.yawRate + hydro) * dt + Math.PI * 2) % (Math.PI * 2);

  const st = getAcceleratedStallKts(c, s.flaps, s.roll, s.zones.wing.health); s.gLoad = st.gLoad;
  const drag = 0.0044 * s.speedMps * s.speedMps + (s.flaps * 11.5 + s.aeroEffects.gearDrag) * 0.22 + Math.abs(Math.sin(s.roll)) * 0.76;
  const gBrake = s.onGround ? (ctrl.brake ? 14.5 : 3.4) / (1 + wet * 0.45) : 0;
  s.speedMps = Math.max(s.onGround ? 0 : 12, Math.min(c.maxKts * MPS_PER_KTS * 1.12, s.speedMps + ((s.fuel > 0 ? s.throttle * c.maxThrust * 0.38 : 0) - drag - Math.sin(s.pitch) * GRAVITY * 0.78 - gBrake) * dt));
  s.iasKts = s.speedMps * KTS_PER_MPS; s.stallWarning = !s.onGround && s.iasKts < st.eff + 6.5; s.stalled = !s.onGround && s.iasKts < st.eff;

  let cSin = Math.sin(s.pitch);
  if (s.stalled) { const def = Math.min(1, (st.eff - s.iasKts) / 14); cSin = Math.min(cSin, -0.26 - 0.32 * def); s.pitch = Math.max(-0.5, s.pitch - dt * 0.45 * def); }
  else cSin -= Math.max(0, 0.96 - (Math.min(1.25, (s.iasKts / Math.max(20, st.eff)) ** 1.65) + s.flaps * 0.16)) * 0.36;
  cSin = Math.max(-0.82, Math.min(0.72, cSin));

  const cVy = Math.max(-s.speedMps * 0.92, Math.min(s.speedMps * 0.85, s.speedMps * cSin + ((s.inRainTurbulence ? -1.4 : 0) + (wind?.turbBonus ? Math.sin(el * 7.3) * wind.turbBonus * 1.6 : 0)) * (c.turbMul || 1)));
  const hSpd = Math.sqrt(Math.max(0, s.speedMps * s.speedMps - cVy * cVy));
  s.vx = Math.sin(s.heading) * hSpd + (wind?.x || 0); s.vz = -Math.cos(s.heading) * hSpd + (wind?.z || 0); s.vy = s.onGround ? Math.max(0, cVy) : cVy;
  s.x = Math.max(-(world.halfSize - 120), Math.min(world.halfSize - 120, s.x + s.vx * dt));
  s.z = Math.max(-(world.halfSize - 120), Math.min(world.halfSize - 120, s.z + s.vz * dt));
  s.y = Math.min(540, s.y + s.vy * dt);
  s.speedMps = Math.hypot(hSpd, s.vy); s.iasKts = s.speedMps * KTS_PER_MPS; s.vsiMps = s.vy; s.vsiKts = s.vy * KTS_PER_MPS;
  s.propAngle = (s.propAngle + dt * (18 + s.throttle * 42)) % (Math.PI * 2);

  const gY = world.getTerrainHeight(s.x, s.z), wh = 1.95;
  s.aglMeters = Math.max(0, s.y - gY - wh); s.mslFeet = Math.round(s.y * FT_PER_M); s.aglFeet = s.onGround ? 0 : Math.round(s.aglMeters * FT_PER_M);

  if (s.y <= gY + wh + 0.08) {
    const onRwy = world.isOnRunway(s.x, s.z), sink = Math.abs(Math.min(0, s.vsiMps)), bank = Math.abs((s.roll * 180) / Math.PI), align = world.getRunwayAlignmentDeg(s.heading);
    const safe = onRwy && sink <= 6.2 * (c.glideTol || 1) && bank <= 18 && align <= 28 && s.iasKts <= c.cruiseKts * 1.15;
    if (safe) {
      const first = !s.onGround;
      if (first && s.zones.gear.health < 75 && sink > 2) { s.y = gY + wh + 0.6; s.vy = Math.min(4.2, sink * 0.55); applyZoneDamage(s, 'gear', 14, c); return { event: 'gear_bounce' }; }
      s.y = gY + wh; s.onGround = true; s.aglMeters = s.aglFeet = s.vy = s.vsiMps = s.vsiKts = 0; s.roll *= 0.68; s.pitch = Math.max(-0.02, Math.min(0.1, s.pitch));
      if (first) {
        if (sink > 3.5) applyZoneDamage(s, 'gear', (sink - 3) * 11, c);
        s.lastImpact = { type: 'touchdown', onRunway: true, sinkMps: sink, vsiKts: -sink * KTS_PER_MPS, totalKts: Math.max(s.iasKts, sink * KTS_PER_MPS + 4), bankDeg: bank, pitchDeg: (s.pitch * 180) / Math.PI, headingErrorDeg: align, flaps: s.flaps, stalled: s.stalled, gLoad: s.gLoad, runwayWetness: wet };
        return { event: 'touchdown', impact: s.lastImpact };
      }
      if (s.iasKts < 14 && s.throttle < 0.15 && !s.landed) { s.landed = true; return { event: 'landed', impact: s.lastImpact }; }
    } else if (!s.onGround) {
      s.y = gY + wh; s.aglMeters = s.aglFeet = 0; s.crashed = true;
      applyZoneDamage(s, 'gear', 80, c); applyZoneDamage(s, 'wing', bank > 16 ? 88 : 56, c); applyZoneDamage(s, 'tail', sink > 5 ? 66 : 40, c);
      s.lastImpact = { type: 'crash', onRunway: onRwy, sinkMps: sink, vsiKts: -sink * KTS_PER_MPS, totalKts: Math.max(s.iasKts, sink * KTS_PER_MPS + 1.5), bankDeg: bank, pitchDeg: (s.pitch * 180) / Math.PI, headingErrorDeg: align, flaps: s.flaps, stalled: s.stalled, gLoad: s.gLoad, runwayWetness: wet };
      return { event: 'crash', impact: s.lastImpact };
    }
  } else s.onGround = false;
  return { event: null };
}
