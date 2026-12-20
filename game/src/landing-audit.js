// Physics-consistent touchdown grading (with Wet Runway grip credit) and G-load Accelerated Stall Crash Audit.

import { getAcceleratedStallKts } from './flight-physics.js';
import { getWetBrakingPenaltyPct } from './weather-seeding.js';

export function evaluateLandingAudit(impact, aircraft) {
  const sinkMps = Math.abs(impact.sinkMps);
  const vsiKts = Math.abs(impact.vsiKts);
  const totalKts = Math.max(impact.totalKts, vsiKts + 2.0);
  const bankDeg = Math.abs(impact.bankDeg);
  const alignDeg = Math.abs(impact.headingErrorDeg);
  const flapsPct = Math.round((impact.flaps || 0) * 100);
  const wetPct = Math.round((impact.runwayWetness || 0) * 100);
  const brakePenaltyPct = getWetBrakingPenaltyPct(impact.runwayWetness || 0);

  let grade = 'S';
  let scoreBonus = 500 + (wetPct >= 50 ? 150 : 0);
  let note = wetPct >= 40
    ? `Grease touchdown on wet RWY 09 (WET ${wetPct}%, +${brakePenaltyPct}% braking rollout controlled).`
    : 'Centerline grease landing on RWY 09 with optimal approach energy.';

  if (sinkMps > 4.2 || bankDeg > 11 || alignDeg > 16) {
    grade = 'C'; scoreBonus = 150;
    note = 'Firm touchdown near gear limit — flare earlier with Flaps 50%.';
  } else if (sinkMps > 2.8 || bankDeg > 6.5 || alignDeg > 9) {
    grade = 'B'; scoreBonus = 280;
    note = 'Safe rollout with minor lateral drift — align PAPI 2W/2R earlier.';
  } else if (sinkMps > 1.7 || bankDeg > 3.2 || alignDeg > 4.5) {
    grade = 'A'; scoreBonus = 400;
    note = 'Clean stabilized approach and soft main-gear touchdown.';
  }

  return {
    type: 'landing', grade, scoreBonus, aircraftName: aircraft.name,
    totalKts: Math.round(totalKts), vsiKts: -Math.round(vsiKts), sinkMps: Number(sinkMps.toFixed(1)),
    bankDeg: Number(bankDeg.toFixed(1)), alignDeg: Number(alignDeg.toFixed(1)), flapsPct,
    wetPct, brakePenaltyPct, note,
  };
}

export function evaluateCrashAudit(impact, aircraft, zones) {
  const sinkMps = Math.abs(impact.sinkMps);
  const vsiKts = Math.abs(impact.vsiKts);
  const totalKts = Math.max(impact.totalKts, vsiKts + 2.0);
  const bankDeg = Math.abs(impact.bankDeg);
  const bankRad = (bankDeg * Math.PI) / 180;
  const pitchDeg = Number(impact.pitchDeg.toFixed(1));
  const flapsPct = Math.round((impact.flaps || 0) * 100);

  // Exact physics accelerated stall: V_s_eff = V_s_base * sqrt(max(1, 1 / cos(roll)))
  const cleanAcc = getAcceleratedStallKts(aircraft, 0, bankRad, 100);
  const flapsAcc = getAcceleratedStallKts(aircraft, 0.5, bankRad, 100);
  const gLoad = Number(cleanAcc.gLoad.toFixed(2));
  const cleanEff = Math.round(cleanAcc.eff);
  const flapsEff = Math.round(flapsAcc.eff);
  const activeEff = flapsPct >= 25 ? flapsEff : cleanEff;

  let primaryCause = 'High-Energy Terrain Impact';
  let stallDetail = `${Math.round(totalKts)} kt vs ${activeEff} kt stall @ ${gLoad.toFixed(2)}G`;
  let fix = 'Hold 58+ kt over ridges, deploy Flaps 50% on final, and align with RWY 09 PAPI 2W/2R.';

  if (totalKts < activeEff + 2 || impact.stalled) {
    primaryCause = flapsPct >= 25 ? 'Flaps-50% Accelerated Stall' : 'Clean-Wing Accelerated Stall';
    stallDetail = flapsPct >= 25
      ? `${Math.round(totalKts)} kt < ${flapsEff} kt accel. flaps stall @ ${gLoad.toFixed(2)}G (Clean: ${cleanEff} kt)`
      : `${Math.round(totalKts)} kt < ${cleanEff} kt accel. clean stall @ ${gLoad.toFixed(2)}G (Flaps 50%: ${flapsEff} kt)`;
    const levelFlapsStall = Math.round(aircraft.stallFlapsKts * 1.03);
    fix = flapsPct < 25
      ? `Cut bank < 20° (load 1.06G), deploy Flaps 50% [F] (stall → ${levelFlapsStall} kt), hold 56+ kt.`
      : `Roll wings level (< 15°) to drop load from ${gLoad.toFixed(2)}G to 1.0G and add 65% throttle.`;
  } else if (bankDeg > 20) {
    primaryCause = 'Excessive Bank Wing-Strike';
    fix = 'Level wings under 15 deg bank below 150 ft AGL and use gentle rudder [Q/E] onto RWY 09.';
  } else if (sinkMps > 6.0) {
    primaryCause = 'Excessive Sink Rate on Approach';
    fix = 'Keep descent under -12 kt (-6 m/s), track PAPI 2W/2R glideslope, and flare gently.';
  } else if (!impact.onRunway) {
    primaryCause = 'Off-Runway Forced Impact';
    fix = 'Track the amber RWY 09 RANGE contour ring and throttle back to 48% early enough to glide home.';
  }

  return {
    type: 'crash', title: 'CRASH AUDIT', primaryCause, aircraftName: aircraft.name,
    totalKts: Math.round(totalKts), vsiKts: -Math.round(vsiKts), sinkMps: Number(sinkMps.toFixed(1)),
    bankDeg: Number(bankDeg.toFixed(1)), pitchDeg, flapsPct, gLoad,
    cleanStallEff: cleanEff, flapsStallEff: flapsEff, stallDetail, fix,
    zones: { gear: zones.gear.status, wing: zones.wing.status, tail: zones.tail.status },
    aeroNote: 'WING FAIL → roll drift · TAIL FAIL → yaw osc · GEAR FAIL → drag',
  };
}
