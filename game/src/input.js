// Responsive keyboard & mouse flight control mapper with instant restart [R], pause [P/Esc], flaps [F], camera [C], and fleet [1-3].

export function createFlightInput(canvas, callbacks) {
  const keys = new Set();
  let mouseSteerActive = false;
  let mouseRoll = 0;
  let mousePitch = 0;

  function onKeyDown(e) {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
    callbacks.onGesture?.();
    if (!keys.has(e.code)) {
      if (e.code === 'Space') callbacks.onFireFlare?.();
      if (e.code === 'KeyC') callbacks.onToggleCamera?.();
      if (e.code === 'KeyF') callbacks.onToggleFlaps?.();
      if (e.code === 'KeyR') callbacks.onRestart?.();
      if (e.code === 'KeyP' || e.code === 'Escape') callbacks.onTogglePause?.();
      if (e.code === 'KeyM') callbacks.onToggleMute?.();
      if (e.code === 'KeyV') callbacks.onToggleShake?.();
      if (e.code === 'Digit1') callbacks.onSelectAircraft?.(0);
      if (e.code === 'Digit2') callbacks.onSelectAircraft?.(1);
      if (e.code === 'Digit3') callbacks.onSelectAircraft?.(2);
    }
    keys.add(e.code);
  }

  function onKeyUp(e) {
    keys.delete(e.code);
  }

  function onMouseMove(e) {
    if (!mouseSteerActive) return;
    const rect = canvas.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
    mouseRoll = Math.abs(nx) > 0.08 ? Math.max(-1, Math.min(1, nx * 1.15)) : 0;
    mousePitch = Math.abs(ny) > 0.08 ? Math.max(-1, Math.min(1, -ny * 1.15)) : 0;
  }

  function onMouseDown(e) {
    if (e.target !== canvas) return;
    callbacks.onGesture?.();
    if (e.button === 0) {
      callbacks.onFireFlare?.();
    } else if (e.button === 2) {
      mouseSteerActive = !mouseSteerActive;
      if (!mouseSteerActive) {
        mouseRoll = 0;
        mousePitch = 0;
      }
    }
  }

  function onContextMenu(e) {
    if (e.target === canvas) e.preventDefault();
  }

  function onWheel(e) {
    if (e.target !== canvas) return;
    e.preventDefault();
    callbacks.onThrottleNudge?.(e.deltaY < 0 ? 0.06 : -0.06);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('contextmenu', onContextMenu);
  canvas.addEventListener('wheel', onWheel, { passive: false });

  function sampleControls() {
    const kPitch =
      (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) -
      (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
    const kRoll =
      (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) -
      (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    const kYaw = (keys.has('KeyE') ? 1 : 0) - (keys.has('KeyQ') ? 1 : 0);
    return {
      pitch: kPitch !== 0 ? kPitch : mousePitch,
      roll: kRoll !== 0 ? kRoll : mouseRoll,
      yaw: kYaw,
      throttleUp: keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Equal'),
      throttleDown: keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('Minus'),
      brake: keys.has('KeyB'),
    };
  }

  return { sampleControls };
}
