// Clean aviation HUD: zero collisions with compass, rounded integers, zero double-instruments in Cockpit view,
// RWY 09 RANGE / touchdown status pill, Crash Audit card, and Scenic Dam Debrief with 48% target tick.

import * as THREE from '../vendor/three.min.js';
import { AIRCRAFT_FLEET, CAMPAIGN_META } from './aircraft-fleet.js';

export function createInstrumentsHud(callbacks) {
  const byId = (id) => document.getElementById(id);
  const el = {
    compassWrap: byId('compass-wrap'),
    compassTape: byId('compass-tape'),
    hdgValue: byId('hdg-value'),
    missionPill: byId('mission-pill'),
    chainPill: byId('chain-pill'),
    fuelRangePill: byId('fuel-range-pill'),
    avionicsStrip: byId('avionics-strip'),
    iasVal: byId('ias-val'),
    aglVal: byId('agl-val'),
    mslVal: byId('msl-val'),
    thrVal: byId('thr-val'),
    flapsVal: byId('flaps-val'),
    fuelBar: byId('fuel-bar'),
    fuelPct: byId('fuel-pct'),
    hullBar: byId('hull-bar'),
    hullPct: byId('hull-pct'),
    flaresVal: byId('flares-val'),
    damVal: byId('dam-val'),
    firesVal: byId('fires-val'),
    craftSelect: byId('craft-selector'),
    fleetFooter: byId('fleet-footer'),
    skyMarker: byId('sky-marker'),
    rwyMarker: byId('rwy-marker'),
    popupStack: byId('popup-stack'),
    touchdownBanner: byId('touchdown-banner'),
    crashModal: byId('crash-modal'),
    debriefModal: byId('debrief-modal'),
    pauseModal: byId('pause-modal'),
    stallAlert: byId('stall-alert'),
  };

  if (el.fleetFooter) el.fleetFooter.textContent = CAMPAIGN_META.footerLine;

  function renderAircraftSelector(activeId) {
    if (!el.craftSelect) return;
    el.craftSelect.innerHTML = AIRCRAFT_FLEET.map(
      (c, idx) =>
        `<button class="craft-btn ${c.id === activeId ? 'active' : ''}" data-idx="${idx}" style="--craft-accent:${c.livery.hudAccent}">
          <span class="craft-key">${idx + 1}</span>
          <span class="craft-name">${c.name}</span>
          <span class="craft-tag">${c.shortClass} · ${c.flaresMax} FLR</span>
        </button>`,
    ).join('');
    el.craftSelect.querySelectorAll('.craft-btn').forEach((btn) => {
      btn.addEventListener('click', () => callbacks.onSelectAircraft?.(Number(btn.dataset.idx)));
    });
  }

  function renderCompass(headingRad) {
    if (!el.compassTape || !el.hdgValue) return;
    const hdgDeg = ((headingRad * 180) / Math.PI + 360) % 360;
    el.hdgValue.textContent = String(Math.round(hdgDeg) % 360).padStart(3, '0');
    const pxPerDeg = 2.55;
    const ticks = [];
    const baseTick = Math.floor(hdgDeg / 15) * 15;
    for (let off = -90; off <= 90; off += 15) {
      const deg = (baseTick + off + 360) % 360;
      const diff = ((deg - hdgDeg + 540) % 360) - 180;
      const px = diff * pxPerDeg;
      const underPill = Math.abs(px) < 46;
      let lbl = '';
      if (deg === 0) lbl = 'N';
      else if (deg === 90) lbl = 'E';
      else if (deg === 180) lbl = 'S';
      else if (deg === 270) lbl = 'W';
      else if (deg % 30 === 0) lbl = String(deg).padStart(3, '0');
      ticks.push(
        `<div class="tick ${deg % 30 === 0 ? 'major' : 'minor'}" style="transform:translateX(${px.toFixed(1)}px)">
          <span class="tick-bar"></span>${!underPill && lbl ? `<span class="tick-lbl">${lbl}</span>` : ''}
        </div>`,
      );
    }
    el.compassTape.innerHTML = ticks.join('');
  }

  const projVec = new THREE.Vector3();
  function projectMarker(markerEl, worldPos, camera, labelText, subText, w, h, visible) {
    if (!markerEl) return;
    if (!visible) { markerEl.style.display = 'none'; return; }
    projVec.copy(worldPos).project(camera);
    if (projVec.z > 1) { markerEl.style.display = 'none'; return; }
    const sx = (projVec.x * 0.5 + 0.5) * w;
    const sy = (-projVec.y * 0.5 + 0.5) * h;
    if (sx < 40 || sx > w - 40 || sy < 58 || sy > h - 125) {
      markerEl.style.display = 'none';
      return;
    }
    markerEl.style.display = 'flex';
    markerEl.style.left = `${Math.round(sx)}px`;
    markerEl.style.top = `${Math.round(sy)}px`;
    markerEl.innerHTML = `<span class="m-dot"></span><span class="m-txt"><strong>${labelText}</strong><em>${subText}</em></span>`;
  }

  const popups = [];
  function pushPopup(text, tone = 'good') {
    popups.push({ text, tone, ttl: 2.2 });
    if (popups.length > 2) popups.shift();
    renderPopups();
  }
  function tickPopups(dt) {
    let ch = false;
    for (let i = popups.length - 1; i >= 0; i--) {
      popups[i].ttl -= dt;
      if (popups[i].ttl <= 0) { popups.splice(i, 1); ch = true; }
    }
    if (ch) renderPopups();
  }
  function renderPopups() {
    if (el.popupStack) el.popupStack.innerHTML = popups.map((p) => `<div class="score-pop ${p.tone}">${p.text}</div>`).join('');
  }
  function clearPopups() { popups.length = 0; renderPopups(); }

  function showTouchdownBanner(audit) {
    if (!el.touchdownBanner) return;
    if (!audit) { el.touchdownBanner.style.display = 'none'; return; }
    el.touchdownBanner.style.display = 'flex';
    el.touchdownBanner.innerHTML = `
      <div class="td-grade">TOUCHDOWN: GRADE ${audit.grade}</div>
      <div class="td-meta">${audit.aircraftName} · ${audit.totalKts} KT · VSI -${Math.abs(audit.sinkMps).toFixed(1)} m/s · ${audit.bankDeg}° BANK · FLAPS ${audit.flapsPct}%</div>
    `;
  }

  function showCrashModal(audit) {
    if (!el.crashModal) return;
    if (!audit) { el.crashModal.style.display = 'none'; return; }
    el.crashModal.style.display = 'block';
    el.crashModal.innerHTML = `
      <div class="audit-head"><span class="audit-badge">CRASH AUDIT</span><span class="audit-craft">${audit.aircraftName}</span></div>
      <div class="audit-cause">${audit.primaryCause}</div>
      <div class="audit-grid">
        <div class="audit-cell"><span>TOTAL AIRSPEED</span><strong>${audit.totalKts} KT</strong></div>
        <div class="audit-cell"><span>VERTICAL VSI</span><strong>${audit.vsiKts} KT (${-audit.sinkMps} m/s)</strong></div>
        <div class="audit-cell"><span>BANK / PITCH</span><strong>${audit.bankDeg}° / ${audit.pitchDeg}°</strong></div>
        <div class="audit-cell"><span>FLAPS CONFIG</span><strong>${audit.flapsPct}%</strong></div>
      </div>
      <div class="audit-stall"><strong>Stall Envelope:</strong> ${audit.stallDetail}</div>
      <div class="audit-zones">
        <span class="z-chip ${audit.zones.gear.toLowerCase()}">GEAR: ${audit.zones.gear}</span>
        <span class="z-chip ${audit.zones.wing.toLowerCase()}">WING: ${audit.zones.wing}</span>
        <span class="z-chip ${audit.zones.tail.toLowerCase()}">TAIL: ${audit.zones.tail}</span>
      </div>
      <div class="audit-fix"><strong>Fix:</strong> ${audit.fix}</div>
      <div class="audit-actions"><button id="btn-crash-retry" class="primary-btn">Fly Again [R]</button></div>
    `;
    byId('btn-crash-retry')?.addEventListener('click', () => callbacks.onRestart?.());
  }

  function showDebriefModal(summary) {
    if (!el.debriefModal) return;
    if (!summary) { el.debriefModal.style.display = 'none'; return; }
    el.debriefModal.style.display = 'block';
    el.debriefModal.innerHTML = `
      <div class="debrief-head">
        <div>
          <div class="debrief-kicker">SUNCREST ARCH DAM · SORTIE ${summary.sortieNumber}/${summary.totalSorties}</div>
          <h2>SORTIE COMPLETE</h2>
        </div>
        <div class="grade-pill">LANDING ${summary.landingGrade}</div>
      </div>
      <div class="debrief-metrics">
        <div class="metric-row">
          <div class="metric-top"><span>Dam Reservoir</span><strong>${Math.round(summary.damLevelPct)}% / ${summary.damTargetPct}%</strong></div>
          <div class="bar-track">
            <div class="bar-fill cyan" style="width:${Math.min(100, summary.damLevelPct).toFixed(0)}%"></div>
            <div class="bar-tick" style="left:${summary.damTargetPct}%"></div>
          </div>
        </div>
        <div class="metric-row">
          <div class="metric-top"><span>Fuel Remaining</span><strong>${Math.round(summary.fuelPct)}%</strong></div>
          <div class="bar-track"><div class="bar-fill amber" style="width:${Math.min(100, summary.fuelPct).toFixed(0)}%"></div></div>
        </div>
        <div class="metric-row">
          <div class="metric-top"><span>Airframe Hull</span><strong>${Math.round(summary.hullPct)}%</strong></div>
          <div class="bar-track"><div class="bar-fill green" style="width:${Math.min(100, summary.hullPct).toFixed(0)}%"></div></div>
        </div>
      </div>
      <div class="debrief-stats">
        <div><span>Fires Out</span><strong>${summary.firesOut}/${summary.firesTotal}</strong></div>
        <div><span>Rain Walls</span><strong>${summary.rainWalls}</strong></div>
        <div><span>Aircraft</span><strong>${summary.aircraftName}</strong></div>
        <div><span>Sortie Score</span><strong>${summary.score.toLocaleString('en-US')}</strong></div>
      </div>
      <div class="fleet-recap">
        <div class="fleet-recap-title">CAMPAIGN FLEET · 24 SORTIES · 4 BIOMES · 12 UPGRADES</div>
        <div class="fleet-recap-grid">
          ${AIRCRAFT_FLEET.map((c) => `<div class="fleet-mini ${c.id === summary.aircraftId ? 'active' : ''}"><strong>${c.name}</strong><span>${c.shortClass} · ${c.flaresMax} Flares</span></div>`).join('')}
        </div>
      </div>
      <div class="debrief-actions">
        <button id="btn-debrief-fly" class="primary-btn">Fly Again [R]</button>
        <button id="btn-debrief-next" class="secondary-btn">Next Sortie</button>
      </div>
    `;
    byId('btn-debrief-fly')?.addEventListener('click', () => callbacks.onRestart?.());
    byId('btn-debrief-next')?.addEventListener('click', () => callbacks.onNextSortie?.());
  }

  function setPaused(paused, muted, shakeEnabled) {
    if (!el.pauseModal) return;
    el.pauseModal.style.display = paused ? 'block' : 'none';
    if (!paused) return;
    el.pauseModal.innerHTML = `
      <h2>FLIGHT PAUSED</h2>
      <p class="pause-sub">W/S Pitch · A/D Bank · Q/E Rudder · Shift/Ctrl Throttle · F Flaps · Space Flare · C Camera · 1/2/3 Fleet</p>
      <div class="pause-actions">
        <button id="btn-resume" class="primary-btn">Resume [P]</button>
        <button id="btn-pause-restart" class="secondary-btn">Restart [R]</button>
        <button id="btn-pause-mute" class="secondary-btn">Audio: ${muted ? 'Muted' : 'On'} [M]</button>
        <button id="btn-pause-shake" class="secondary-btn">Shake: ${shakeEnabled ? 'On' : 'Off'} [V]</button>
      </div>
    `;
    byId('btn-resume')?.addEventListener('click', () => callbacks.onTogglePause?.());
    byId('btn-pause-restart')?.addEventListener('click', () => callbacks.onRestart?.());
    byId('btn-pause-mute')?.addEventListener('click', () => callbacks.onToggleMute?.());
    byId('btn-pause-shake')?.addEventListener('click', () => callbacks.onToggleShake?.());
  }

  function update(flight, aircraft, fireState, fuelRange, cameraMode, mission, camera, viewport, modeFlags = {}) {
    renderCompass(flight.heading);

    const isCockpit = cameraMode === 'cockpit';
    const hideAvionics = isCockpit || modeFlags.hideHudForDebrief || flight.crashed;
    if (el.avionicsStrip) el.avionicsStrip.style.display = hideAvionics ? 'none' : 'flex';
    if (el.craftSelect) el.craftSelect.style.display = hideAvionics ? 'none' : 'flex';
    if (el.chainPill) el.chainPill.style.display = hideAvionics ? 'none' : 'flex';
    if (el.fuelRangePill) el.fuelRangePill.style.display = (modeFlags.hideHudForDebrief || flight.crashed) ? 'none' : 'flex';
    if (el.missionPill) el.missionPill.style.display = modeFlags.hideHudForDebrief ? 'none' : 'flex';
    // Hide bottom fleet footer in Cockpit & Debrief so it NEVER overlaps cockpit dials!
    if (el.fleetFooter) el.fleetFooter.style.display = (modeFlags.hideHudForDebrief || isCockpit) ? 'none' : 'block';
    if (el.compassWrap) el.compassWrap.style.display = modeFlags.hideHudForDebrief ? 'none' : 'flex';

    // Compact top-left pill: guaranteed >80px clear gap before compass tape in ALL shots!
    if (el.missionPill) {
      el.missionPill.innerHTML = `<span class="pill-brand">SKYSEED</span><span class="pill-sep">·</span><span>${aircraft.name}</span><span class="pill-sep">·</span><span>SORTIE ${mission.sortieNumber}</span>`;
    }

    if (el.fuelRangePill && fuelRange) {
      if (isCockpit && modeFlags.touchdownActive) {
        el.fuelRangePill.className = 'range-pill ok';
        el.fuelRangePill.innerHTML = `<span class="range-dot"></span><span>ON RWY 09 · TOUCHDOWN</span>`;
      } else {
        el.fuelRangePill.className = `range-pill ${fuelRange.severity}`;
        el.fuelRangePill.innerHTML = `<span class="range-dot"></span><span>${fuelRange.statusTag}</span><span class="range-km">(${fuelRange.distRwyKm.toFixed(1)} KM)</span>`;
      }
    }

    if (el.chainPill) {
      el.chainPill.innerHTML = `<span class="ch-step">1. AgI FLARE</span><span class="ch-arr">→</span><span class="ch-step">2. RAIN WALL</span><span class="ch-arr">→</span><span class="ch-step">3. FIRE OUT &amp; DAM +${Math.max(12, Math.round(fireState.damLevelPct - 24))}%</span>`;
    }

    if (!hideAvionics) {
      el.iasVal.textContent = `${Math.round(flight.iasKts)} KT`;
      el.aglVal.textContent = `${Math.round(flight.aglFeet)} FT`;
      el.mslVal.textContent = `${Math.round(flight.mslFeet)} FT`;
      el.thrVal.textContent = `${Math.round(flight.throttle * 100)}%`;
      el.flapsVal.textContent = flight.flaps >= 0.25 ? '50%' : '0%';
      const fPct = Math.round((flight.fuel / Math.max(1, flight.fuelMax)) * 100);
      const hPct = Math.round((flight.hull / Math.max(1, flight.hullMax)) * 100);
      el.fuelBar.style.width = `${fPct}%`;
      el.fuelPct.textContent = `${fPct}%`;
      el.hullBar.style.width = `${hPct}%`;
      el.hullPct.textContent = `${hPct}%`;
      el.flaresVal.textContent = `${flight.flares}/${flight.flaresMax}`;
      el.damVal.textContent = `${Math.round(fireState.damLevelPct)}%/${fireState.damTargetPct}%`;
      el.firesVal.textContent = `${fireState.extinguishedCount}/${fireState.totalFires}`;
    }

    if (el.stallAlert) {
      el.stallAlert.style.display = flight.stallWarning && !flight.crashed && !modeFlags.hideHudForDebrief ? 'block' : 'none';
    }

    const showMarkers = !modeFlags.hideHudForDebrief && !flight.crashed && !isCockpit;
    const targetFire = fireState.fires[0];
    if (targetFire) {
      const distKm = (Math.hypot(targetFire.x - flight.x, targetFire.z - flight.z) * 0.0045).toFixed(1);
      projectMarker(el.skyMarker, new THREE.Vector3(targetFire.x, 154, targetFire.z), camera, targetFire.label, `${distKm} KM`, viewport.w, viewport.h, showMarkers);
    }
    const rwyDistKm = (Math.hypot(mission.runwayCenter.x - flight.x, mission.runwayCenter.z - flight.z) * 0.0045).toFixed(1);
    projectMarker(el.rwyMarker, new THREE.Vector3(mission.runwayCenter.x, 48, mission.runwayCenter.z), camera, 'RWY 09', `${rwyDistKm} KM`, viewport.w, viewport.h, showMarkers);
  }

  return { renderAircraftSelector, pushPopup, tickPopups, clearPopups, showTouchdownBanner, showCrashModal, showDebriefModal, setPaused, update };
}
