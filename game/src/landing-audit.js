// Physics-consistent touchdown grading and counterfactual crash audit (clean stall vs flaps 50% stall).

export function evaluateLandingAudit(impact, aircraft) {
  const sinkMps = Math.abs(impact.sinkMps);
  const vsiKts = Math.abs(impact.vsiKts);
  // Strict physical invariant: total airspeed magnitude >= vertical speed component
  const totalKts = Math.max(impact.totalKts, vsiKts + 2.0);
  const bankDeg = Math.abs(impact.bankDeg);
  const alignDeg = Math.abs(impact.headingErrorDeg);
  const flapsPct = Math.round((impact.flaps || 0) * 100);

  let grade = 'S';
  let scoreBonus = 500;
  let note = 'Centerline grease landing on RWY 09 with optimal approach energy.';

  if (sinkMps > 4.2 || bankDeg > 11 || alignDeg > 16) {
    grade = 'C';
    scoreBonus = 150;
    note = 'Firm touchdown near gear limit — flare 2 seconds earlier with Flaps 50%.';
  } else if (sinkMps > 2.8 || bankDeg > 6.5 || alignDeg > 9) {
    grade = 'B';
    scoreBonus = 280;
    note = 'Safe rollout with minor lateral drift — align PAPI 2W/2R earlier.';
  } else if (sinkMps > 1.7 || bankDeg > 3.2 || alignDeg > 4.5) {
    grade = 'A';
    scoreBonus = 400;
    note = 'Clean stabilized approach and soft main-gear touchdown.';
  }

  return {
    type: 'landing',
    grade,
    scoreBonus,
    aircraftName: aircraft.name,
    totalKts: Math.round(totalKts),
    vsiKts: -Math.round(vsiKts),
    sinkMps: Number(sinkMps.toFixed(1)),
    bankDeg: Number(bankDeg.toFixed(1)),
    alignDeg: Number(alignDeg.toFixed(1)),
    flapsPct,
    note,
  };
}

export function evaluateCrashAudit(impact, aircraft, zones) {
  const sinkMps = Math.abs(impact.sinkMps);
  const vsiKts = Math.abs(impact.vsiKts);
  // Strict physical invariant: total airspeed >= |VSI|
  const totalKts = Math.max(impact.totalKts, vsiKts + 2.0);
  const bankDeg = Math.abs(impact.bankDeg);
  const pitchDeg = Number(impact.pitchDeg.toFixed(1));
  const flapsPct = Math.round((impact.flaps || 0) * 100);

  const cleanStall = aircraft.stallCleanKts;
  const flapsStall = aircraft.stallFlapsKts;
  const activeStall = flapsPct >= 25 ? flapsStall : cleanStall;

  let primaryCause = 'High-Energy Terrain Impact';
  let stallDetail = `Airspeed ${Math.round(totalKts)} kt vs ${flapsPct >= 25 ? `Flaps 50% stall ${flapsStall} kt` : `Clean stall ${cleanStall} kt`}`;
  let fix = 'Hold 58+ kt over ridges, deploy Flaps 50% on final, and align with RWY 09 PAPI 2W/2R.';

  if (totalKts < activeStall + 2 || impact.stalled) {
    primaryCause = flapsPct >= 25 ? 'Flaps-50% Low-Airspeed Stall' : 'Clean-Wing Accelerated Stall';
    stallDetail = flapsPct >= 25
      ? `${Math.round(totalKts)} kt < Flaps 50% stall ${flapsStall} kt (Clean: ${cleanStall} kt)`
      : `${Math.round(totalKts)} kt < Clean stall ${cleanStall} kt (Flaps 50%: ${flapsStall} kt)`;
    fix = flapsPct < 25
      ? `Deploy Flaps 50% [F] to drop stall from ${cleanStall} kt to ${flapsStall} kt, reduce bank < 20 deg, and add 65% throttle.`
      : `Lower nose 5 deg to recover ${flapsStall + 12} kt before banking, and keep throttle >= 55% on final.`;
  } else if (bankDeg > 20) {
    primaryCause = 'Excessive Bank Wing-Strike';
    fix = `Level wings under 15 deg bank below 150 ft AGL and use gentle rudder [Q/E] for RWY 09 alignment.`;
  } else if (sinkMps > 6.0) {
    primaryCause = 'Excessive Sink Rate on Approach';
    fix = `Keep descent rate under -12 kt (-6 m/s), follow PAPI 2W/2R glideslope, and flare gently above runway threshold.`;
  } else if (!impact.onRunway) {
    primaryCause = 'Off-Runway Forced Impact';
    fix = `Track the amber RWY 09 RANGE contour ring and throttle back to 48% early enough to glide onto RWY 09.`;
  }

  return {
    type: 'crash',
    title: 'CRASH AUDIT',
    primaryCause,
    aircraftName: aircraft.name,
    totalKts: Math.round(totalKts),
    vsiKts: -Math.round(vsiKts),
    sinkMps: Number(sinkMps.toFixed(1)),
    bankDeg: Number(bankDeg.toFixed(1)),
    pitchDeg,
    flapsPct,
    cleanStallKts: cleanStall,
    flapsStallKts: flapsStall,
    stallDetail,
    fix,
    zones: {
      gear: zones.gear.status,
      wing: zones.wing.status,
      tail: zones.tail.status,
    },
  };
}
