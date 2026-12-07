// Keyboard and mouse input. Keys are read every frame; one-shot actions
// (shoot release, pass, pause, restart, confirm) are queued and taken once.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_PASS = 8;
export const ACTION_MUTE = 16;

const MOVE_KEYS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  let shootHeld = false;
  let shootTime = 0;

  function onKeyDown(event) {
    if (event.repeat) return;
    held.add(event.code);
    if (event.code === 'Space' || event.code === 'Enter') {
      actions |= ACTION_CONFIRM;
      if (event.code === 'Space') shootHeld = true;
      event.preventDefault();
    } else if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    else if (event.code === 'KeyR') actions |= ACTION_RESTART;
    else if (event.code === 'KeyX') actions |= ACTION_PASS;
    else if (event.code === 'KeyM') actions |= ACTION_MUTE;
    if (MOVE_KEYS[event.code] || event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
  }

  function onKeyUp(event) {
    held.delete(event.code);
    if (event.code === 'Space') shootHeld = false;
  }

  function onMouseDown(event) {
    actions |= ACTION_CONFIRM;
    if (canvas) canvas.focus?.();
    event.preventDefault();
  }

  function onBlur() {
    held.clear();
    shootHeld = false;
    shootTime = 0;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  if (canvas) canvas.addEventListener('mousedown', onMouseDown);

  return {
    /** Normalised move vector from WASD / arrow keys. */
    direction() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const d = MOVE_KEYS[code];
        if (d) {
          x += d[0];
          y += d[1];
        }
      }
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len };
    },
    /** True while Shift is held: sprint, which drains stamina. */
    sprinting() {
      return held.has('ShiftLeft') || held.has('ShiftRight');
    },
    /** True while Space is held: the shot is charging. */
    shootCharging() {
      return shootHeld;
    },
    /** Charge time in seconds; reset by takeShoot(). */
    shootCharge() {
      return shootTime;
    },
    /** Advance the charge clock; call once per frame with the frame time. */
    tickShoot(dt) {
      if (shootHeld) shootTime += dt;
    },
    /** Take the queued one-shot actions; the shoot release is reported here too. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** If Space was just released, returns its charge (0..1) and resets it. */
    takeShoot() {
      if (!shootHeld && shootTime > 0) {
        const power = Math.min(1, shootTime / 0.8);
        shootTime = 0;
        return power;
      }
      return 0;
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      if (canvas) canvas.removeEventListener('mousedown', onMouseDown);
    },
  };
}
