// Procedural WebAudio soundscape: throttle-pitched prop hum, AgI flare hiss, rain wash, and combo chimes.

export function createFlightAudio() {
  let ctx = null, muted = false, engineOsc = null, engineSub = null, engineGain = null, rainGain = null;

  function unlock() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      ctx = new AudioCtx();
      engineGain = ctx.createGain(); engineGain.gain.value = 0; engineGain.connect(ctx.destination);
      const flt = ctx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 260; flt.connect(engineGain);
      engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 68; engineOsc.connect(flt); engineOsc.start();
      engineSub = ctx.createOscillator(); engineSub.type = 'triangle'; engineSub.frequency.value = 34; engineSub.connect(flt); engineSub.start();

      const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource(); noise.buffer = buf; noise.loop = true;
      const rf = ctx.createBiquadFilter(); rf.type = 'bandpass'; rf.frequency.value = 950;
      rainGain = ctx.createGain(); rainGain.gain.value = 0;
      noise.connect(rf); rf.connect(rainGain); rainGain.connect(ctx.destination); noise.start();
    } catch { ctx = null; }
  }

  function updateEngine(throttle, speedKts, inRain, paused, crashed) {
    if (!ctx || !engineGain) return;
    const t = ctx.currentTime;
    if (muted || paused || crashed) {
      engineGain.gain.setTargetAtTime(0, t, 0.08);
      if (rainGain) rainGain.gain.setTargetAtTime(0, t, 0.1);
      return;
    }
    const hz = 54 + throttle * 64 + Math.min(30, speedKts * 0.22);
    engineOsc.frequency.setTargetAtTime(hz, t, 0.06);
    engineSub.frequency.setTargetAtTime(hz * 0.5, t, 0.06);
    engineGain.gain.setTargetAtTime(0.04 + throttle * 0.055, t, 0.08);
    if (rainGain) rainGain.gain.setTargetAtTime(inRain ? 0.045 : 0, t, 0.15);
  }

  function tone(type, f0, f1, dur, vol, delay = 0) {
    if (muted || !ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.02);
    osc.connect(g); g.connect(ctx.destination); osc.start(t); osc.stop(t + dur + 0.03);
  }

  return {
    unlock,
    updateEngine,
    playFlareLaunch: () => tone('triangle', 520, 190, 0.18, 0.11),
    playComboChime: (combo = 1) => {
      const k = Math.pow(1.06, Math.min(6, combo - 1));
      [523.25, 659.25, 783.99].forEach((f, i) => tone('sine', f * k, f * k, 0.24, 0.08, i * 0.065));
    },
    playTouchdown: () => tone('sine', 160, 64, 0.12, 0.12),
    playCrash: () => tone('sawtooth', 115, 28, 0.36, 0.16),
    toggleMute: () => { muted = !muted; return muted; },
    isMuted: () => muted,
  };
}
