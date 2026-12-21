// Aviation HUD: Poster Title Screen, SEED FORECAST dilemma, masked compass, windshield rain streaks,
// strict AGL=0 Touchdown, G-load Crash Audit, and 216-Flight Campaign Atlas/Debrief.

import * as THREE from '../vendor/three.min.js';
import { AIRCRAFT_FLEET, CAMPAIGN_META } from './aircraft-fleet.js';
import { BIOMES, UPGRADES } from './missions.js';
import { WIND_MODES, FLIGHT_MATRIX } from './sortie-atlas.js';
import { getWetBrakingPenaltyPct } from './weather-seeding.js';

export function createInstrumentsHud(cb) {
  const $ = (id) => document.getElementById(id), el = {};
  [['po','poster-overlay'],['pFly','btn-poster-fly'],['pAtl','btn-poster-atlas'],['pCr','btn-poster-craft'],['pWn','btn-poster-wind'],['pStr','poster-strip'],['pTel','poster-telem'],
   ['rs','rain-streaks'],['cw','compass-wrap'],['ct','compass-tape'],['hv','hdg-value'],['mp','mission-pill'],['fc','forecast-card'],['wp','wet-pill'],['fp','fuel-range-pill'],
   ['av','avionics-strip'],['ias','ias-val'],['agl','agl-val'],['msl','msl-val'],['thr','thr-val'],['flp','flaps-val'],['fb','fuel-bar'],['fpct','fuel-pct'],['hb','hull-bar'],['hpct','hull-pct'],
   ['flr','flares-val'],['dam','dam-val'],['fir','fires-val'],['cs','craft-selector'],['ff','fleet-footer'],['sm','sky-marker'],['rm','rwy-marker'],['rgm','range-marker'],
   ['ps','popup-stack'],['tb','touchdown-banner'],['am','atlas-modal'],['cm','crash-modal'],['dm','debrief-modal'],['pm','pause-modal'],['sa','stall-alert']].forEach(([k, id]) => { el[k] = $(id); });
  if (el.ff) el.ff.textContent = CAMPAIGN_META.footerLine;
  if (el.pStr) el.pStr.textContent = CAMPAIGN_META.footerLine;
  el.pFly?.addEventListener('click', () => cb.onStartSortie?.());
  el.pAtl?.addEventListener('click', () => cb.onToggleAtlas?.());
  el.pCr?.addEventListener('click', () => cb.onCycleAircraft?.());
  el.pWn?.addEventListener('click', () => cb.onCycleWind?.());

  function showPoster(v, cr, wm, sn = 1) {
    if (!el.po) return; el.po.style.display = v ? 'block' : 'none';
    if (v && cr && wm) {
      const code = `GV-${String(sn).padStart(2, '0')}`;
      if (el.pCr) el.pCr.textContent = `${cr.name.toUpperCase()} · ${code} · ${wm.name}`;
      if (el.pWn) el.pWn.textContent = `WIND: ${wm.short} · SORTIE #${sn}/24`;
    }
  }

  function renderAircraftSelector(id) {
    if (!el.cs) return;
    el.cs.innerHTML = AIRCRAFT_FLEET.map((c, i) => `<button class="craft-btn ${c.id === id ? 'active' : ''}" data-idx="${i}" style="--craft-accent:${c.livery.hudAccent}"><span class="craft-key">${i + 1}</span><span class="craft-name">${c.name}</span><span class="craft-tag">${c.shortClass} · ${c.flaresMax} FLR</span></button>`).join('');
    el.cs.querySelectorAll('.craft-btn').forEach((b) => b.addEventListener('click', () => cb.onSelectAircraft?.(Number(b.dataset.idx))));
  }

  function renderCompass(rad) {
    if (!el.ct || !el.hv) return;
    const hdg = ((rad * 180) / Math.PI + 360) % 360; el.hv.textContent = String(Math.round(hdg) % 360).padStart(3, '0');
    const base = Math.floor(hdg / 15) * 15, cMap = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }, out = [];
    for (let o = -75; o <= 75; o += 15) {
      const deg = (base + o + 360) % 360, px = (((deg - hdg + 540) % 360) - 180) * 2.45;
      const lbl = cMap[deg] || (deg % 30 === 0 ? String(deg).padStart(3, '0') : '');
      out.push(`<div class="tick ${deg % 30 === 0 ? 'major' : 'minor'}" style="transform:translateX(${px.toFixed(1)}px)"><span class="tick-bar"></span>${Math.abs(px) >= 48 && Math.abs(px) <= 132 && lbl ? `<span class="tick-lbl">${lbl}</span>` : ''}</div>`);
    }
    el.ct.innerHTML = out.join('');
  }

  const pv = new THREE.Vector3();
  function proj(m, pos, cam, l, sub, w, h, vis) {
    if (!m) return; if (!vis || !pos) { m.style.display = 'none'; return; }
    pv.copy(pos).project(cam); const sx = (pv.x * 0.5 + 0.5) * w, sy = (-pv.y * 0.5 + 0.5) * h;
    if (pv.z > 1 || sx < 44 || sx > w - 44 || sy < 56 || sy > h - 126) { m.style.display = 'none'; return; }
    m.style.display = 'flex'; m.style.left = `${Math.round(sx)}px`; m.style.top = `${Math.round(sy)}px`;
    m.innerHTML = `<span class="m-dot"></span><span class="m-txt"><strong>${l}</strong>${sub ? `<em>${sub}</em>` : ''}</span>`;
  }

  const pops = [], drawPops = () => { if (el.ps) el.ps.innerHTML = pops.map((p) => `<div class="score-pop ${p.t}">${p.x}</div>`).join(''); };
  function pushPopup(x, t = 'good') { pops.push({ x, t, ttl: 2.2 }); if (pops.length > 2) pops.shift(); drawPops(); }
  function tickPopups(dt) { let ch = false; for (let i = pops.length - 1; i >= 0; i--) if ((pops[i].ttl -= dt) <= 0) { pops.splice(i, 1); ch = true; } if (ch) drawPops(); }
  function clearPopups() { pops.length = 0; drawPops(); }

  function showTouchdownBanner(a, fl) {
    if (!el.tb) return;
    if (!a || (fl && (!fl.onGround || Math.round(fl.aglFeet) !== 0))) { el.tb.style.display = 'none'; return; }
    el.tb.style.display = 'flex';
    const wi = a.wetPct >= 25 ? ` · WET RWY +${a.brakePenaltyPct}% BRAKE` : '';
    el.tb.innerHTML = `<div class="td-grade">TOUCHDOWN: GRADE ${a.grade}</div><div class="td-meta">${a.aircraftName} · AGL 0 FT · ${a.totalKts} KT · VSI -${Math.abs(a.sinkMps).toFixed(1)} m/s · FLAPS ${a.flapsPct}%${wi}</div>`;
  }

  function showCrashModal(a) {
    if (!el.cm) return; if (!a) { el.cm.style.display = 'none'; return; }
    el.cm.style.display = 'block';
    el.cm.innerHTML = `<div class="audit-head"><span class="audit-badge">CRASH AUDIT</span><span class="audit-craft">${a.aircraftName}</span></div><div class="audit-cause">${a.primaryCause}</div><div class="audit-grid"><div class="audit-cell"><span>TOTAL AIRSPEED</span><strong>${a.totalKts} KT</strong></div><div class="audit-cell"><span>VERT SPEED</span><strong>${a.vsiKts} KT (${-a.sinkMps} m/s)</strong></div><div class="audit-cell"><span>BANK / G-LOAD</span><strong>${a.bankDeg}° / ${a.gLoad.toFixed(2)}G</strong></div><div class="audit-cell"><span>FLAPS CONFIG</span><strong>${a.flapsPct}%</strong></div></div><div class="audit-stall"><strong>Stall Envelope:</strong> ${a.stallDetail}</div><div class="audit-zones"><span class="z-chip ${a.zones.gear.toLowerCase()}">GEAR: ${a.zones.gear}</span><span class="z-chip ${a.zones.wing.toLowerCase()}">WING: ${a.zones.wing}</span><span class="z-chip ${a.zones.tail.toLowerCase()}">TAIL: ${a.zones.tail}</span></div><div class="audit-aero">${a.aeroNote}</div><div class="audit-fix"><strong>Fix:</strong> ${a.fix}</div><div class="audit-actions"><button id="btn-crash-retry" class="primary-btn">Fly Again [R]</button></div>`;
    $('btn-crash-retry')?.addEventListener('click', () => cb.onRestart?.());
  }

  function showDebriefModal(s) {
    if (!el.dm) return; if (!s) { el.dm.style.display = 'none'; return; }
    el.dm.style.display = 'block';
    const wp = Math.round((s.runwayWetness || 0) * 100), bp = getWetBrakingPenaltyPct(s.runwayWetness || 0);
    const bHtml = BIOMES.map((b, i) => `<div class="biome-tile ${i === Math.floor((s.sortieNumber - 1) / 6) ? 'active' : ''}"><strong>${b.name.split(' ')[0]}</strong><span>S${i * 6 + 1}–S${i * 6 + 6}</span></div>`).join('');
    const fHtml = AIRCRAFT_FLEET.map((c) => `<div class="fleet-mini ${c.id === s.aircraftId ? 'active' : ''}"><strong>${c.name}</strong><span>${c.shortClass} · ${c.flaresMax} FLR</span></div>`).join('');
    const wHtml = WIND_MODES.map((w) => `<div class="w-chip ${w.name === s.windName ? 'active' : ''}">${w.short}</div>`).join('');
    const uHtml = UPGRADES.map((u, i) => `<div class="upg-pill ${u.id === s.upgradeId || i < 2 ? 'active' : ''}">${u.short}</div>`).join('');
    el.dm.innerHTML = `<div class="debrief-head"><div><div class="debrief-kicker">${s.damName} · SORTIE #${s.sortieNumber}/${s.totalSorties} · ${s.windName}</div><h2>SORTIE COMPLETE</h2></div><div class="grade-pill">LANDING ${s.landingGrade}</div></div><div class="debrief-metrics"><div class="metric-row"><div class="metric-top"><span>Dam Reservoir</span><strong>${Math.round(s.damLevelPct)}% / ${s.damTargetPct}%</strong></div><div class="bar-track"><div class="bar-fill cyan" style="width:${Math.min(100, s.damLevelPct).toFixed(0)}%"></div><div class="bar-tick" style="left:${s.damTargetPct}%"></div></div></div><div class="metric-row"><div class="metric-top"><span>Fuel</span><strong>${Math.round(s.fuelPct)}%</strong></div><div class="bar-track"><div class="bar-fill amber" style="width:${Math.min(100, s.fuelPct).toFixed(0)}%"></div></div></div><div class="metric-row"><div class="metric-top"><span>Hull</span><strong>${Math.round(s.hullPct)}%</strong></div><div class="bar-track"><div class="bar-fill green" style="width:${Math.min(100, s.hullPct).toFixed(0)}%"></div></div></div></div><div class="debrief-wet-banner">RWY 09: <strong>WET ${wp}% (+${bp}% BRAKE)</strong> · <em>${s.aeroTrim}</em> · 3-ZONE DAMAGE</div><div class="debrief-stats"><div><span>Fires Out</span><strong>${s.firesOut}/${s.firesTotal}</strong></div><div><span>Rain Walls</span><strong>${s.rainWalls}</strong></div><div><span>Aircraft</span><strong>${s.aircraftName}</strong></div><div><span>Score</span><strong>${s.score.toLocaleString('en-US')}</strong></div></div><div class="matrix-box"><div class="matrix-title"><span>CAMPAIGN BOARD · 24 SORTIES × 3 WINDS × 3 AIRCRAFT</span><span>${FLIGHT_MATRIX.totalFlights} FLIGHTS</span></div><div class="biome-grid">${bHtml}</div><div class="fleet-recap-grid">${fHtml}</div><div class="wind-row">${wHtml}</div><div class="upg-grid">${uHtml}</div></div><div class="debrief-actions"><button id="btn-debrief-fly" class="primary-btn">Fly Again [R]</button><button id="btn-debrief-next" class="secondary-btn">Next Sortie</button><button id="btn-debrief-atlas" class="secondary-btn">Atlas [T]</button></div>`;
    $('btn-debrief-fly')?.addEventListener('click', () => cb.onRestart?.());
    $('btn-debrief-next')?.addEventListener('click', () => cb.onNextSortie?.());
    $('btn-debrief-atlas')?.addEventListener('click', () => cb.onToggleAtlas?.());
  }

  function showAtlasModal(open, sel) {
    if (!el.am) return; el.am.style.display = open ? 'block' : 'none'; if (!open) return;
    const sB = Array.from({ length: 24 }, (_, i) => `<button class="s-btn ${i === sel.sortieIndex ? 'active' : ''}" data-s="${i}">GV-${String(i + 1).padStart(2, '0')} ${BIOMES[Math.floor(i / 6)].codePrefix}</button>`).join('');
    const cB = AIRCRAFT_FLEET.map((c, i) => `<button class="a-btn ${i === sel.aircraftIndex ? 'active' : ''}" data-c="${i}">${c.name} (${c.flaresMax} FLR)</button>`).join('');
    const wB = WIND_MODES.map((w, i) => `<button class="a-btn ${i === sel.windIndex ? 'active' : ''}" data-w="${i}">${w.short}</button>`).join('');
    const uB = UPGRADES.map((u) => `<button class="a-btn ${u.id === sel.upgradeId ? 'active' : ''}" data-u="${u.id}">${u.short} (${u.effect})</button>`).join('');
    el.am.innerHTML = `<div class="atlas-head"><div><h2>SKYSEED SORTIE ATLAS</h2><div class="atlas-sub">24 SORTIES × 3 WINDS × 3 AIRCRAFT = 216 FLIGHTS · 12 UPGRADES · 3-ZONE DAMAGE</div></div><button id="btn-atlas-close" class="secondary-btn" style="flex:0 0 auto">Close [T]</button></div><div class="atlas-sec"><div class="atlas-sec-lbl">24 SORTIES · 4 BIOMES</div><div class="sortie-grid">${sB}</div></div><div class="atlas-sec"><div class="atlas-sec-lbl">3 AIRCRAFT &amp; 3 WIND MODES</div><div class="fleet-recap-grid">${cB}</div><div class="wind-row">${wB}</div></div><div class="atlas-sec"><div class="atlas-sec-lbl">12 UPGRADES</div><div class="upg-grid">${uB}</div></div><div class="debrief-actions"><button id="btn-atlas-launch" class="primary-btn">Launch Selected Flight</button></div>`;
    [['s','sortieIndex',1],['c','aircraftIndex',1],['w','windIndex',1],['u','upgradeId',0]].forEach(([a, k, num]) => el.am.querySelectorAll(`[data-${a}]`).forEach((b) => b.addEventListener('click', () => cb.onPickAtlas?.({ [k]: num ? Number(b.dataset[a]) : b.dataset[a] }))));
    $('btn-atlas-close')?.addEventListener('click', () => cb.onToggleAtlas?.()); $('btn-atlas-launch')?.addEventListener('click', () => cb.onStartSortie?.());
  }

  function setPaused(p, m, sk) {
    if (!el.pm) return; el.pm.style.display = p ? 'block' : 'none'; if (!p) return;
    el.pm.innerHTML = `<h2>FLIGHT PAUSED</h2><p class="pause-sub">W/S Pitch · A/D Bank · Q/E Rudder · Shift/Ctrl Throttle · F Flaps · Space Flare · C Camera · T Atlas · 1/2/3 Fleet</p><div class="pause-actions"><button id="btn-resume" class="primary-btn">Resume [P]</button><button id="btn-pause-restart" class="secondary-btn">Restart [R]</button><button id="btn-pause-mute" class="secondary-btn">Audio: ${m ? 'Muted' : 'On'} [M]</button><button id="btn-pause-shake" class="secondary-btn">Shake: ${sk ? 'On' : 'Off'} [V]</button></div>`;
    $('btn-resume')?.addEventListener('click', () => cb.onTogglePause?.());
    $('btn-pause-restart')?.addEventListener('click', () => cb.onRestart?.());
    $('btn-pause-mute')?.addEventListener('click', () => cb.onToggleMute?.());
    $('btn-pause-shake')?.addEventListener('click', () => cb.onToggleShake?.());
  }

  function update(fl, cr, fs, fr, fc, mode, mis, cam, vp, flags = {}) {
    renderCompass(fl.heading);
    const isP = mode === 'poster', ck = mode === 'cockpit', hideAll = flags.hideHudForDebrief || isP, hideAv = ck || hideAll || fl.crashed;
    if (isP && el.pTel) {
      const hdgS = String(Math.round(((fl.heading * 180) / Math.PI + 360) % 360)).padStart(3, '0');
      el.pTel.innerHTML = `HDG <strong>${hdgS}</strong> · IAS <strong>${Math.round(fl.iasKts)} KT</strong> · AGL <strong>${Math.round(fl.aglFeet)} FT</strong> · FUEL <strong>${Math.round((fl.fuel / Math.max(1, fl.fuelMax)) * 100)}%</strong> · <em>RWY 09 WET ${Math.round((fl.runwayWetness || 0) * 100)}%</em>`;
    }
    if (el.rs) el.rs.style.display = ck && (fl.runwayWetness || 0) >= 0.55 ? 'block' : 'none';
    el.av.style.display = el.cs.style.display = el.fc.style.display = hideAv ? 'none' : 'flex';
    el.wp.style.display = el.fp.style.display = (hideAll || fl.crashed) ? 'none' : 'flex';
    el.mp.style.display = el.cw.style.display = hideAll ? 'none' : 'flex';
    el.ff.style.display = (hideAll || ck || fl.crashed) ? 'none' : 'block';
    el.mp.innerHTML = `<span class="pill-brand">SKYSEED</span><span class="pill-sep">·</span><span>${cr.name}</span><span class="pill-sep">·</span><span>${mis.sortieCode || 'GV-01'} · ${mis.windName}</span>`;

    const wp = Math.round((fl.runwayWetness || 0) * 100), bp = getWetBrakingPenaltyPct(fl.runwayWetness || 0);
    const at = fl.aeroEffects?.label !== 'NOMINAL TRIM' ? ` · ${fl.aeroEffects.label}` : '';
    el.wp.innerHTML = `<span>RWY 09: <strong>WET ${wp}%</strong> · +${bp}% BRAKING DIST${at}</span>`;
    if (fr) {
      el.fp.className = ck && fl.onGround ? 'range-pill ok' : `range-pill ${fr.severity}`;
      el.fp.innerHTML = ck && fl.onGround ? `<span class="range-dot"></span><span>ON RWY 09 · ROLLOUT</span>` : `<span class="range-dot"></span><span>${fr.statusTag}</span><span class="range-km">(${fr.distRwyKm.toFixed(1)} KM)</span>`;
    }
    if (fc && !hideAv) {
      el.fc.innerHTML = `<div class="fc-head"><span>SEED FORECAST · ${fc.sector}</span><span class="fc-tag">${fc.dilemma}</span></div><div class="fc-row"><span class="fc-gain">GAIN: DAM +${fc.damGainPct}% · FIRE -${fc.fireFronts}</span></div><div class="fc-row"><span class="fc-cost">COST: RWY 09 WET +${fc.wetGainPct}% (+${fc.brakeAddPct}% BRAKE)</span></div><div class="fc-sub">SILVER-IODIDE FLARE [Space] · or spare dry grip</div>`;
    }
    if (!hideAv) {
      el.ias.textContent = `${Math.round(fl.iasKts)} KT`; el.agl.textContent = `${Math.round(fl.aglFeet)} FT`; el.msl.textContent = `${Math.round(fl.mslFeet)} FT`;
      el.thr.textContent = `${Math.round(fl.throttle * 100)}%`; el.flp.textContent = fl.flaps >= 0.25 ? '50%' : '0%';
      const fP = Math.round((fl.fuel / Math.max(1, fl.fuelMax)) * 100), hP = Math.round((fl.hull / Math.max(1, fl.hullMax)) * 100);
      el.fb.style.width = `${fP}%`; el.fpct.textContent = `${fP}%`; el.hb.style.width = `${hP}%`; el.hpct.textContent = `${hP}%`;
      el.flr.textContent = `${fl.flares}/${fl.flaresMax}`; el.dam.textContent = `${Math.round(fs.damLevelPct)}%/${fs.damTargetPct}%`; el.fir.textContent = `${fs.extinguishedCount}/${fs.totalFires}`;
    }
    el.sa.style.display = fl.stallWarning && !fl.crashed && !hideAll ? 'block' : 'none';
    const sm = !hideAll && !fl.crashed && !ck, tf = fs.fires[0];
    if (tf) proj(el.sm, new THREE.Vector3(tf.x + 28, 190, tf.z), cam, tf.label, `${(Math.hypot(tf.x - fl.x, tf.z - fl.z) * 0.005).toFixed(1)} KM`, vp.w, vp.h, sm);
    proj(el.rm, new THREE.Vector3(mis.runwayCenter.x, 48, mis.runwayCenter.z), cam, 'RWY 09', `${(Math.hypot(mis.runwayCenter.x - fl.x, mis.runwayCenter.z - fl.z) * 0.005).toFixed(1)} KM`, vp.w, vp.h, sm);
    proj(el.rgm, flags.rangeLabelWorldPos, cam, 'RWY 09 RANGE', `${fr ? fr.rangeKm.toFixed(1) : '1.0'} KM`, vp.w, vp.h, sm);
  }

  return { showPoster, showAtlasModal, renderAircraftSelector, pushPopup, tickPopups, clearPopups, showTouchdownBanner, showCrashModal, showDebriefModal, setPaused, update };
}
