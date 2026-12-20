// Real world-scale fuel-reach contour solver projected directly onto the valley floor around RWY 09.

export const WORLD_KM_PER_METER = 0.005; // Consistent tactical scale: 200 world meters = 1.0 km

export function computeFuelRange(flight, aircraft, runwayCenter, wind = { x: 0, z: 0 }) {
  const thr = Math.max(0.18, flight.throttle);
  const thrSq = thr * thr;
  const gearTax = 1 + (flight.aeroEffects?.gearDrag || 0) * 0.025;
  const burnRate = (aircraft.fuelBurnBase + (aircraft.fuelBurnFull - aircraft.fuelBurnBase) * (0.35 * thr + 0.65 * thrSq)) * gearTax;

  const ecoThr = 0.48;
  const ecoBurn = (aircraft.fuelBurnBase + (aircraft.fuelBurnFull - aircraft.fuelBurnBase) * (0.35 * ecoThr + 0.65 * ecoThr * ecoThr)) * gearTax;

  const enduranceSec = flight.fuel / Math.max(0.15, burnRate);
  const ecoEnduranceSec = flight.fuel / Math.max(0.15, ecoBurn);

  const airspeedMps = Math.max(26, flight.speedMps);
  const ecoSpeedMps = aircraft.cruiseKts * 0.46;

  // Directly tied to real world distance traveled before dry tanks (capped within valley basin)
  const rangeScale = 0.19;
  const currentRangeMeters = Math.min(920, Math.max(85, enduranceSec * airspeedMps * rangeScale));
  const ecoRangeMeters = Math.min(1150, Math.max(105, ecoEnduranceSec * ecoSpeedMps * rangeScale));

  const dxRwy = runwayCenter.x - flight.x;
  const dzRwy = runwayCenter.z - flight.z;
  const distToRunwayMeters = Math.hypot(dxRwy, dzRwy);

  const windOffsetX = wind.x * enduranceSec * 0.12;
  const windOffsetZ = wind.z * enduranceSec * 0.12;
  const effectiveDistMeters = Math.hypot(dxRwy - windOffsetX, dzRwy - windOffsetZ);
  const marginMeters = currentRangeMeters - effectiveDistMeters;
  const inReach = marginMeters >= 0;

  const rangeKm = currentRangeMeters * WORLD_KM_PER_METER;
  const distRwyKm = distToRunwayMeters * WORLD_KM_PER_METER;
  const gainKm = Math.max(0.2, (ecoRangeMeters - currentRangeMeters) * WORLD_KM_PER_METER);

  let statusTag = 'RWY 09 IN REACH';
  let severity = 'ok';
  if (!inReach) {
    statusTag = `RWY 09 · THROTTLE BACK +${gainKm.toFixed(1)} KM`;
    severity = 'danger';
  } else if (marginMeters < 140 || flight.throttle > 0.84) {
    statusTag = `RWY 09 · THROTTLE BACK +${gainKm.toFixed(1)} KM`;
    severity = 'warn';
  }

  return {
    centerX: flight.x + windOffsetX,
    centerZ: flight.z + windOffsetZ,
    radiusMeters: currentRangeMeters,
    ecoRadiusMeters: ecoRangeMeters,
    distToRunwayMeters,
    marginMeters,
    inReach,
    rangeKm,
    distRwyKm,
    gainKm,
    statusTag,
    severity,
  };
}
