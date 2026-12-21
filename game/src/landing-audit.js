// Physics-consistent touchdown grading (Wet Runway credit) and G-load Accelerated Stall Crash Audit.

import { getAcceleratedStallKts } from './flight-physics.js';
import { getWetBrakingPenaltyPct } from './weather-seeding.js';

export function evaluateLandingAudit(imp, craft) {
  const sink = Math.abs(imp.sinkMps), vsi = Math.abs(imp.vsiKts), tot = Math.max(imp.totalKts, vsi + 2);
  const bank = Math.abs(imp.bankDeg), align = Math.abs(imp.headingErrorDeg), flp = Math.round((imp.flaps || 0) * 100);
  const wetPct = Math.round((imp.runwayWetness || 0) * 100), bp = getWetBrakingPenaltyPct(imp.runwayWetness || 0);
  let grade = 'S', scoreBonus = 500 + (wetPct >= 50 ? 150 : 0);
  let note = wetPct >= 40 ? `Grease touchdown on wet RWY 09 (WET ${wetPct}%, +${bp}% braking rollout controlled).` : 'Centerline grease landing on RWY 09.';
  if (sink > 4.2 || bank > 11 || align > 16) { grade = 'C'; scoreBonus = 150; note = 'Firm touchdown — flare earlier with Flaps 50%.'; }
  else if (sink > 2.8 || bank > 6.5 || align > 9) { grade = 'B'; scoreBonus = 280; note = 'Safe rollout — align PAPI 2W/2R earlier.'; }
  else if (sink > 1.7 || bank > 3.2 || align > 4.5) { grade = 'A'; scoreBonus = 400; note = 'Clean stabilized approach and soft main-gear touchdown.'; }
  return { type: 'landing', grade, scoreBonus, aircraftName: craft.name, totalKts: Math.round(tot), vsiKts: -Math.round(vsi), sinkMps: Number(sink.toFixed(1)), bankDeg: Number(bank.toFixed(1)), alignDeg: Number(align.toFixed(1)), flapsPct: flp, wetPct, brakePenaltyPct: bp, note };
}

export function evaluateCrashAudit(imp, craft, zones) {
  const sink = Math.abs(imp.sinkMps), vsi = Math.abs(imp.vsiKts), tot = Math.max(imp.totalKts, vsi + 2);
  const bank = Math.abs(imp.bankDeg), bRad = (bank * Math.PI) / 180, pitchDeg = Number(imp.pitchDeg.toFixed(1)), flp = Math.round((imp.flaps || 0) * 100);
  const cAcc = getAcceleratedStallKts(craft, 0, bRad, 100), fAcc = getAcceleratedStallKts(craft, 0.5, bRad, 100);
  const gLoad = Number(cAcc.gLoad.toFixed(2)), cEff = Math.round(cAcc.eff), fEff = Math.round(fAcc.eff), act = flp >= 25 ? fEff : cEff;
  let primaryCause = 'High-Energy Terrain Impact', stallDetail = `${Math.round(tot)} kt vs ${act} kt stall @ ${gLoad.toFixed(2)}G`;
  let fix = 'Hold 58+ kt over ridges, deploy Flaps 50%, and track RWY 09 PAPI 2W/2R.';
  if (tot < act + 2 || imp.stalled) {
    primaryCause = flp >= 25 ? 'Flaps-50% Accelerated Stall' : 'Clean-Wing Accelerated Stall';
    stallDetail = flp >= 25 ? `${Math.round(tot)} kt < ${fEff} kt accel. flaps stall @ ${gLoad.toFixed(2)}G (Clean: ${cEff} kt)` : `${Math.round(tot)} kt < ${cEff} kt accel. clean stall @ ${gLoad.toFixed(2)}G (Flaps 50%: ${fEff} kt)`;
    fix = flp < 25 ? `Cut bank < 20° (1.06G), deploy Flaps 50% [F] (stall → ${Math.round(craft.stallFlapsKts * 1.03)} kt), hold 56+ kt.` : `Level wings (< 15°) from ${gLoad.toFixed(2)}G to 1.0G and add 65% throttle.`;
  } else if (bank > 20) { primaryCause = 'Excessive Bank Wing-Strike'; fix = 'Level wings < 15° below 150 ft AGL and use rudder [Q/E] onto RWY 09.'; }
  else if (sink > 6) { primaryCause = 'Excessive Sink Rate'; fix = 'Keep descent under -12 kt (-6 m/s) on PAPI 2W/2R and flare gently.'; }
  else if (!imp.onRunway) { primaryCause = 'Off-Runway Forced Impact'; fix = 'Track the amber RWY 09 RANGE contour and throttle back to 48% early.'; }
  return { type: 'crash', title: 'CRASH AUDIT', primaryCause, aircraftName: craft.name, totalKts: Math.round(tot), vsiKts: -Math.round(vsi), sinkMps: Number(sink.toFixed(1)), bankDeg: Number(bank.toFixed(1)), pitchDeg, flapsPct: flp, gLoad, cleanStallEff: cEff, flapsStallEff: fEff, stallDetail, fix, zones: { gear: zones.gear.status, wing: zones.wing.status, tail: zones.tail.status }, aeroNote: 'WING FAIL → roll drift · TAIL FAIL → yaw osc · GEAR FAIL → drag' };
}
