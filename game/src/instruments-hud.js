// Aviation HUD: edge-masked compass, Wet Runway + Aero Trim badges, RWY 09 RANGE marker,
// strict AGL=0 Touchdown banner, G-load Crash Audit, and 1-line Debrief overlay.

import * as THREE from '../vendor/three.min.js';
import { AIRCRAFT_FLEET, CAMPAIGN_META } from './aircraft-fleet.js';
import { getWetBrakingPenaltyPct } from './weather-seeding.js';

export function createInstrumentsHud(callbacks) {
  const $ = (id) => document.getElementById(id);
  const el = {
    cw: $('compass-wrap'), ct: $('compass-tape'), hv: $('hdg-value'), mp: $('mission-pill'),
    cp: $('chain-pill'), wp: $('wet-pill'), fp: $('fuel-range-pill'), av: $('avionics-strip'),
    ias: $('ias-val'), agl: $('agl-val'), msl: $('msl-val'), thr: $('thr-val'), flp: $('flaps-val'),
    fb: $('fuel-bar'), fpct: $('fuel-pct'), hb: $('hull-bar'), hpct: $('hull-pct'),
    flr: $('flares-val'), dam: $('dam-val'), fir: $('fires-val'), cs: $('craft-selector'),
    ff: $('fleet-footer'), sm: $('sky-marker'), rm: $('rwy-marker'), rgm: $('range-marker'),
    ps: $('popup-stack'), tb: $('touchdown-banner'), cm: $('crash-modal'), dm: $('debrief-modal'),
    pm: $('pause-modal'), sa: $('stall-alert'),
  };
  if (el.ff) el.ff.textContent = CAMPAIGN_META.footerLine;

  function renderAircraftSelector(activeId) {
    if (!el.cs) return;
    el.cs.innerHTML = AIRCRAFT_FLEET.map((c, i) => `<button class="craft-btn ${c.id === activeId ? 'active' : ''}" data-idx="${i}" style="--craft-accent:${c.livery.hudAccent}"><span class="craft-key">${i + 1}</span><span class="craft-name">${c.name}</span><span class="craft-tag">${c.shortClass} · ${c.flaresMax} FLR</span></button>`).join('');
    el.cs.querySelectorAll('.craft-btn').forEach((b) => b.addEventListener('click', () => callbacks.onSelectAircraft?.(Number(b.dataset.idx))));
  }

  function renderCompass(rad) {
    if (!el.ct || !el.hv) return;
    const hdg = ((rad * 180) / Math.PI + 360) % 360;
    el.hv.textContent = String(Math.round(hdg) % 360).padStart(3, '0');
    const base = Math.floor(hdg / 15) * 15, out = [];
    for (let o = -75; o <= 75; o += 15) {
      const deg = (base + o + 360) % 360, px = (((deg - hdg + 540) % 360) - 180) * 2.45;
      const hide = Math.abs(px) < 46 || Math.abs(px) > 132;
      const lbl = deg === 0 ? 'N' : deg === 90 ? 'E' : deg === 180 ? 'S' : deg === 270 ? 'W' : deg % 30 === 0 ? String(deg).padStart(3, '0') : '';
      out.push(`<div class="tick ${deg % 30 === 0 ? 'major' : 'minor'}" style="transform:translateX(${px.toFixed(1)}px)"><span class="tick-bar"></span>${!hide && lbl ? `<span class="tick-lbl">${lbl}</span>` : ''}</div>`);
    }
    el.ct.innerHTML = out.join('');
  }

  const pv = new THREE.Vector3();
  function proj(m, pos, cam, l, sub, w, h, vis) {
    if (!m) return;
    if (!vis || !pos) { m.style.display = 'none'; return; }
    pv.copy(pos).project(cam);
    const sx = (pv.x * 0.5 + 0.5) * w, sy = (-pv.y * 0.5 + 0.5) * h;
    if (pv.z > 1 || sx < 44 || sx > w - 44 || sy < 56 || sy > h - 122) { m.style.display = 'none'; return; }
    m.style.display = 'flex'; m.style.left = `${Math.round(sx)}px`; m.style.top = `${Math.round(sy)}px`;
    m.innerHTML = `<span class="m-dot"></span><span class="m-txt"><strong>${l}</strong>${sub ? `<em>${sub}</em>` : ''}</span>`;
  }

  const pops = [];
  const drawPops = () => { if (el.ps) el.ps.innerHTML = pops.map((p) => `<div class="score-pop ${p.t}">${p.x}</div>`).join(''); };
  function pushPopup(x, t = 'good') { pops.push({ x, t, ttl: 2.2 }); if (pops.length > 2) pops.shift(); drawPops(); }
  function tickPopups(dt) { let ch = false; for (let i = pops.length - 1; i >= 0; i--) { pops[i].ttl -= dt; if (pops[i].ttl <= 0) { pops.splice(i, 1); ch = true; } } if (ch) drawPops(); }
  function clearPopups() { pops.length = 0; drawPops(); }

  function showTouchdownBanner(audit, flight) {
    if (!el.tb) return;
    if (!audit || (flight && (!flight.onGround || Math.round(flight.aglFeet) !== 0))) { el.tb.style.display = 'none'; return; }
    el.tb.style.display = 'flex';
    const wi = audit.wetPct >= 25 ? ` · WET RWY +${audit.brakePenaltyPct}% BRAKE` : '';
    el.tb.innerHTML = `<div class="td-grade">TOUCHDOWN: GRADE ${audit.grade}</div><div class="td-meta">${audit.aircraftName} · AGL 0 FT · ${audit.totalKts} KT · VSI -${Math.abs(audit.sinkMps).toFixed(1)} m/s · FLAPS ${audit.flapsPct}%${wi}</div>`;
  }

  function showCrashModal(a) {
    if (!el.cm) return;
    if (!a) { el.cm.style.display = 'none'; return; }
    el.cm.style.display = 'block';
    el.cm.innerHTML = `<div class="audit-head"><span class="audit-badge">CRASH AUDIT</span><span class="audit-craft">${a.aircraftName}</span></div><div class="audit-cause">${a.primaryCause}</div><div class="audit-grid"><div class="audit-cell"><span>TOTAL AIRSPEED</span><strong>${a.totalKts} KT</strong></div><div class="audit-cell"><span>VERTICAL VSI</span><strong>${a.vsiKts} KT (${-a.sinkMps} m/s)</strong></div><div class="audit-cell"><span>BANK / G-LOAD</span><strong>${a.bankDeg}° / ${a.gLoad.toFixed(2)}G</strong></div><div class="audit-cell"><span>FLAPS CONFIG</span><strong>${a.flapsPct}%</strong></div></div><div class="audit-stall"><strong>Stall Envelope:</strong> ${a.stallDetail}</div><div class="audit-zones"><span class="z-chip ${a.zones.gear.toLowerCase()}">GEAR: ${a.zones.gear}</span><span class="z-chip ${a.zones.wing.toLowerCase()}">WING: ${a.zones.wing}</span><span class="z-chip ${a.zones.tail.toLowerCase()}">TAIL: ${a.zones.tail}</span></div><div class="audit-aero">${a.aeroNote}</div><div class="audit-fix"><strong>Fix:</strong> ${a.fix}</div><div class="audit-actions"><button id="btn-crash-retry" class="primary-btn">Fly Again [R]</button></div>`;
    $('btn-crash-retry')?.addEventListener('click', () => callbacks.onRestart?.());
  }

  function showDebriefModal(s) {
    if (!el.dm) return;
    if (!s) { el.dm.style.display = 'none'; return; }
    el.dm.style.display = 'block';
    const wp = Math.round((s.runwayWetness || 0) * 100), bp = getWetBrakingPenaltyPct(s.runwayWetness || 0);
    el.dm.innerHTML = `<div class="debrief-head"><div><div class="debrief-kicker">${s.damName || 'SUNCREST ARCH DAM'} · SORTIE ${s.sortieNumber}/${s.totalSorties}</div><h2>SORTIE COMPLETE</h2></div><div class="grade-pill">LANDING ${s.landingGrade}</div></div><div class="debrief-metrics"><div class="metric-row"><div class="metric-top"><span>Dam Reservoir</span><strong>${Math.round(s.damLevelPct)}% / ${s.damTargetPct}%</strong></div><div class="bar-track"><div class="bar-fill cyan" style="width:${Math.min(100, s.damLevelPct).toFixed(0)}%"></div><div class="bar-tick" style="left:${s.damTargetPct}%"></div></div></div><div class="metric-row"><div class="metric-top"><span>Fuel Remaining</span><strong>${Math.round(s.fuelPct)}%</strong></div><div class="bar-track"><div class="bar-fill amber" style="width:${Math.min(100, s.fuelPct).toFixed(0)}%"></div></div></div><div class="metric-row"><div class="metric-top"><span>Airframe Hull</span><strong>${Math.round(s.hullPct)}%</strong></div><div class="bar-track"><div class="bar-fill green" style="width:${Math.min(100, s.hullPct).toFixed(0)}%"></div></div></div></div><div class="debrief-wet-banner">RWY 09: <strong>WET ${wp}% (+${bp}% BRAKE)</strong> · AERO TRIM: <strong>${s.aeroTrim || 'NOMINAL'}</strong></div><div class="debrief-stats"><div><span>Fires Out</span><strong>${s.firesOut}/${s.firesTotal}</strong></div><div><span>Rain Walls</span><strong>${s.rainWalls}</strong></div><div><span>Aircraft</span><strong class="nowrap">${s.aircraftName}</strong></div><div><span>Sortie Score</span><strong>${s.score.toLocaleString('en-US')}</strong></div></div><div class="fleet-recap"><div class="fleet-recap-title">CAMPAIGN FLEET · 24 SORTIES · 4 BIOMES · 12 UPGRADES</div><div class="fleet-recap-grid">${AIRCRAFT_FLEET.map((c) => `<div class="fleet-mini ${c.id === s.aircraftId ? 'active' : ''}"><strong>${c.name}</strong><span>${c.shortClass} · ${c.flaresMax} Flares</span></div>`).join('')}</div></div><div class="debrief-actions"><button id="btn-debrief-fly" class="primary-btn">Fly Again [R]</button><button id="btn-debrief-next" class="secondary-btn">Next Sortie</button></div>`;
    $('btn-debrief-fly')?.addEventListener('click', () => callbacks.onRestart?.());
    $('btn-debrief-next')?.addEventListener('click', () => callbacks.onNextSortie?.());
  }

  function setPaused(p, muted, shake) {
    if (!el.pm) return;
    el.pm.style.display = p ? 'block' : 'none';
    if (!p) return;
    el.pm.innerHTML = `<h2>FLIGHT PAUSED</h2><p class="pause-sub">W/S Pitch · A/D Bank · Q/E Rudder · Shift/Ctrl Throttle · F Flaps · Space Flare · C Camera · 1/2/3 Fleet</p><div class="pause-actions"><button id="btn-resume" class="primary-btn">Resume [P]</button><button id="btn-pause-restart" class="secondary-btn">Restart [R]</button><button id="btn-pause-mute" class="secondary-btn">Audio: ${muted ? 'Muted' : 'On'} [M]</button><button id="btn-pause-shake" class="secondary-btn">Shake: ${shake ? 'On' : 'Off'} [V]</button></div>`;
    $('btn-resume')?.addEventListener('click', () => callbacks.onTogglePause?.());
    $('btn-pause-restart')?.addEventListener('click', () => callbacks.onRestart?.());
    $('btn-pause-mute')?.addEventListener('click', () => callbacks.onToggleMute?.());
    $('btn-pause-shake')?.addEventListener('click', () => callbacks.onToggleShake?.());
  }

  function update(flight, craft, fs, fr, mode, mission, cam, vp, flags = {}) {
    renderCompass(flight.heading);
    const ck = mode === 'cockpit', hideAv = ck || flags.hideHudForDebrief || flight.crashed;
    el.av.style.display = hideAv ? 'none' : 'flex';
    el.cs.style.display = hideAv ? 'none' : 'flex';
    el.cp.style.display = hideAv ? 'none' : 'flex';
    el.wp.style.display = (flags.hideHudForDebrief || flight.crashed) ? 'none' : 'flex';
    el.fp.style.display = (flags.hideHudForDebrief || flight.crashed) ? 'none' : 'flex';
    el.mp.style.display = flags.hideHudForDebrief ? 'none' : 'flex';
    el.ff.style.display = (flags.hideHudForDebrief || ck || flight.crashed) ? 'none' : 'block';
    el.cw.style.display = flags.hideHudForDebrief ? 'none' : 'flex';
    el.mp.innerHTML = `<span class="pill-brand">SKYSEED</span><span class="pill-sep">·</span><span>${craft.name}</span><span class="pill-sep">·</span><span>SORTIE ${mission.sortieNumber}</span>`;

    const wp = Math.round((flight.runwayWetness || 0) * 100), bp = getWetBrakingPenaltyPct(flight.runwayWetness || 0);
    const at = flight.aeroEffects?.label !== 'NOMINAL TRIM' ? ` · ${flight.aeroEffects.label}` : '';
    el.wp.innerHTML = `<span>RWY 09: <strong>WET ${wp}%</strong> · +${bp}% BRAKING DIST${at}</span>`;
    if (fr) {
      el.fp.className = ck && flight.onGround ? 'range-pill ok' : `range-pill ${fr.severity}`;
      el.fp.innerHTML = ck && flight.onGround ? `<span class="range-dot"></span><span>ON RWY 09 · ROLLOUT</span>` : `<span class="range-dot"></span><span>${fr.statusTag}</span><span class="range-km">(${fr.distRwyKm.toFixed(1)} KM)</span>`;
    }
    el.cp.innerHTML = `<span class="ch-step">1. AgI FLARE</span><span class="ch-arr">→</span><span class="ch-step">2. RAIN WALL</span><span class="ch-arr">→</span><span class="ch-step">3. FIRE OUT, DAM &amp; WET RWY</span>`;

    if (!hideAv) {
      el.ias.textContent = `${Math.round(flight.iasKts)} KT`;
      el.agl.textContent = `${Math.round(flight.aglFeet)} FT`;
      el.msl.textContent = `${Math.round(flight.mslFeet)} FT`;
      el.thr.textContent = `${Math.round(flight.throttle * 100)}%`;
      el.flp.textContent = flight.flaps >= 0.25 ? '50%' : '0%';
      const fP = Math.round((flight.fuel / Math.max(1, flight.fuelMax)) * 100), hP = Math.round((flight.hull / Math.max(1, flight.hullMax)) * 100);
      el.fb.style.width = `${fP}%`; el.fpct.textContent = `${fP}%`; el.hb.style.width = `${hP}%`; el.hpct.textContent = `${hP}%`;
      el.flr.textContent = `${flight.flares}/${flight.flaresMax}`; el.dam.textContent = `${Math.round(fs.damLevelPct)}%/${fs.damTargetPct}%`;
      el.fir.textContent = `${fs.extinguishedCount}/${fs.totalFires}`;
    }
    el.sa.style.display = flight.stallWarning && !flight.crashed && !flags.hideHudForDebrief ? 'block' : 'none';
    const sm = !flags.hideHudForDebrief && !flight.crashed && !ck;
    const tf = fs.fires[0];
    if (tf) proj(el.sm, new THREE.Vector3(tf.x + 36, 188, tf.z), cam, tf.label, `${(Math.hypot(tf.x - flight.x, tf.z - flight.z) * 0.005).toFixed(1)} KM`, vp.w, vp.h, sm);
    proj(el.rm, new THREE.Vector3(mission.runwayCenter.x, 48, mission.runwayCenter.z), cam, 'RWY 09', `${(Math.hypot(mission.runwayCenter.x - flight.x, mission.runwayCenter.z - flight.z) * 0.005).toFixed(1)} KM`, vp.w, vp.h, sm);
    proj(el.rgm, flags.rangeLabelWorldPos, cam, 'RWY 09 RANGE', `${fr ? fr.rangeKm.toFixed(1) : '1.0'} KM`, vp.w, vp.h, sm);
  }

  return { renderAircraftSelector, pushPopup, tickPopups, clearPopups, showTouchdownBanner, showCrashModal, showDebriefModal, setPaused, update };
}
