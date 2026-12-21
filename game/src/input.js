// Responsive keyboard & mouse flight controls: Start [Enter], Atlas [T], Flare [Space], Flaps [F], Cam [C], Fleet [1-3].

export function createFlightInput(canvas, cb) {
  const keys = new Set(); let mAct = false, mRoll = 0, mPitch = 0;
  const map = { Enter: 'onStartSortie', KeyT: 'onToggleAtlas', Space: 'onFireFlare', KeyC: 'onToggleCamera', KeyF: 'onToggleFlaps', KeyR: 'onRestart', KeyP: 'onTogglePause', Escape: 'onTogglePause', KeyM: 'onToggleMute', KeyV: 'onToggleShake' };
  window.addEventListener('keydown', (e) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    cb.onGesture?.();
    if (!keys.has(e.code)) {
      if (map[e.code]) cb[map[e.code]]?.();
      if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3') cb.onSelectAircraft?.(Number(e.code[5]) - 1);
    }
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('mousemove', (e) => {
    if (!mAct) return; const r = canvas.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1, ny = ((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1;
    mRoll = Math.abs(nx) > 0.08 ? Math.max(-1, Math.min(1, nx * 1.15)) : 0;
    mPitch = Math.abs(ny) > 0.08 ? Math.max(-1, Math.min(1, -ny * 1.15)) : 0;
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.target !== canvas) return; cb.onGesture?.();
    if (e.button === 0) cb.onFireFlare?.();
    else if (e.button === 2) { mAct = !mAct; if (!mAct) mRoll = mPitch = 0; }
  });
  canvas.addEventListener('contextmenu', (e) => { if (e.target === canvas) e.preventDefault(); });
  canvas.addEventListener('wheel', (e) => { if (e.target !== canvas) return; e.preventDefault(); cb.onThrottleNudge?.(e.deltaY < 0 ? 0.06 : -0.06); }, { passive: false });

  return {
    sampleControls() {
      const p = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
      const r = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
      return {
        pitch: p || mPitch, roll: r || mRoll, yaw: (keys.has('KeyE') ? 1 : 0) - (keys.has('KeyQ') ? 1 : 0),
        throttleUp: keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Equal'),
        throttleDown: keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('Minus'),
        brake: keys.has('KeyB'),
      };
    },
  };
}
