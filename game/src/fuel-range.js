// Real-time fuel-reach contour solver projected directly onto the valley terrain around RWY 09.

export function computeFuelRange(flight, aircraft, runwayCenter, wind = { x: 0, z: 0 }) {
  const thr = Math.max(0.18, flight.throttle);
  const thrSq = thr * thr;
  const burnRate = aircraft.fuelBurnBase + (aircraft.fuelBurnFull - aircraft.fuelBurnBase) * (0.35 * thr + 0.65 * thrSq);

  // Economical throttle (0.48) benchmark for "THROTTLE BACK +X.X KM" advisory
  const ecoThr = 0.48;
  const ecoBurn = aircraft.fuelBurnBase + (aircraft.fuelBurnFull - aircraft.fuelBurnBase) * (0.35 * ecoThr + 0.65 * ecoThr * ecoThr);

  const enduranceSec = flight.fuel / Math.max(0.15, burnRate);
  const ecoEnduranceSec = flight.fuel / Math.max(0.15, ecoBurn);

  const airspeedMps = Math.max(26, flight.speedMps);
  const ecoSpeedMps = aircraft.cruiseKts * 0.46;

  // Map scale: 1 world meter = 0.0042 km tactical valley scale for clear readable range rings
  const currentRangeMeters = Math.min(1450, Math.max(90, enduranceSec * airspeedMps * 0.24));
  const ecoRangeMeters = Math.min(1650, Math.max(110, ecoEnduranceSec * ecoSpeedMps * 0.24));

  const dxRwy = runwayCenter.x - flight.x;
  const dzRwy = runwayCenter.z - flight.z;
  const distToRunwayMeters = Math.hypot(dxRwy, dzRwy);

  // Wind drift shifts the effective reach envelope downwind
  const windOffsetX = wind.x * enduranceSec * 0.14;
  const windOffsetZ = wind.z * enduranceSec * 0.14;

  const effectiveDistMeters = Math.hypot(dxRwy - windOffsetX, dzRwy - windOffsetZ);
  const marginMeters = currentRangeMeters - effectiveDistMeters;
  const inReach = marginMeters >= 0;

  const kmScale = 0.0045;
  const gainKm = Math.max(0.2, (ecoRangeMeters - currentRangeMeters) * kmScale);
  const rangeKm = currentRangeMeters * kmScale;
  const distRwyKm = distToRunwayMeters * kmScale;

  let statusTag = 'RWY 09 IN REACH';
  let severity = 'ok';
  if (!inReach) {
    statusTag = `RWY 09 · THROTTLE BACK +${gainKm.toFixed(1)} KM`;
    severity = 'danger';
  } else if (marginMeters < 140 || flight.throttle > 0.85) {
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
