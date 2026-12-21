// Procedural WebAudio soundscape: throttle-pitched prop hum, flare hiss, rain wash, and combo chimes.

export function createFlightAudio() {
  let ctx = null, muted = false, osc = null, sub = null, eGain = null, rGain = null;
  function unlock() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try {
      ctx = new AC(); eGain = ctx.createGain(); eGain.gain.value = 0; eGain.connect(ctx.destination);
      const flt = ctx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 260; flt.connect(eGain);
      osc = ctx.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = 68; osc.connect(flt); osc.start();
      sub = ctx.createOscillator(); sub.type = 'triangle'; sub.frequency.value = 34; sub.connect(flt); sub.start();
      const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const ns = ctx.createBufferSource(); ns.buffer = buf; ns.loop = true;
      const rf = ctx.createBiquadFilter(); rf.type = 'bandpass'; rf.frequency.value = 950;
      rGain = ctx.createGain(); rGain.gain.value = 0; ns.connect(rf); rf.connect(rGain); rGain.connect(ctx.destination); ns.start();
    } catch { ctx = null; }
  }
  function updateEngine(thr, kts, inRain, paused, crashed) {
    if (!ctx || !eGain) return; const t = ctx.currentTime;
    if (muted || paused || crashed) { eGain.gain.setTargetAtTime(0, t, 0.08); if (rGain) rGain.gain.setTargetAtTime(0, t, 0.1); return; }
    const hz = 54 + thr * 64 + Math.min(30, kts * 0.22);
    osc.frequency.setTargetAtTime(hz, t, 0.06); sub.frequency.setTargetAtTime(hz * 0.5, t, 0.06);
    eGain.gain.setTargetAtTime(0.04 + thr * 0.055, t, 0.08); if (rGain) rGain.gain.setTargetAtTime(inRain ? 0.045 : 0, t, 0.15);
  }
  function tone(type, f0, f1, dur, vol, delay = 0) {
    if (muted || !ctx) return; const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.02);
    o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + dur + 0.03);
  }
  return {
    unlock, updateEngine,
    playFlareLaunch: () => tone('triangle', 520, 190, 0.18, 0.11),
    playComboChime: (c = 1) => { const k = Math.pow(1.06, Math.min(6, c - 1)); [523.25, 659.25, 783.99].forEach((f, i) => tone('sine', f * k, f * k, 0.24, 0.08, i * 0.065)); },
    playTouchdown: () => tone('sine', 160, 64, 0.12, 0.12),
    playCrash: () => tone('sawtooth', 115, 28, 0.36, 0.16),
    toggleMute: () => { muted = !muted; return muted; }, isMuted: () => muted,
  };
}
