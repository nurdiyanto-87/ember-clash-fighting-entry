// Ember Clash — keyboard input. Two players share one keyboard, so the
// bindings are fixed per player and the module tracks both "held" state
// (for walking / blocking) and edge-triggered "just pressed" actions
// (jump / attacks), which the game loop consumes once per frame.
export const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
  light: 'KeyF', heavy: 'KeyG', special: 'KeyH',
};

export const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
  light: 'KeyK', heavy: 'KeyL', special: 'Semicolon',
};

const MENU_KEYS = {
  start: ['Enter', 'Space'],
  cpuToggle: ['KeyC'],
  mute: ['KeyM'],
  restart: ['KeyR'],
  back: ['Escape'],
};

const held = new Set();
const pressedQueue = []; // codes pressed since the last frame, in order
let anyKeyAt = 0; // timestamp of the most recent keydown, for attract mode

export function bindInput() {
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) {
      event.preventDefault(); // stop the page scrolling on arrows/space
    }
    held.add(event.code);
    pressedQueue.push(event.code);
    anyKeyAt = performance.now();
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  window.addEventListener('blur', () => {
    held.clear();
  });
}

export function isHeld(code) {
  return held.has(code);
}

/** True if the key was pressed since the last frame was consumed. */
export function wasPressed(code) {
  return pressedQueue.includes(code);
}

/** True if any of the given codes was pressed since the last frame. */
export function anyPressed(codes) {
  return codes.some((code) => pressedQueue.includes(code));
}

/** Direction -1/0/+1 for a player's left/right keys. */
export function moveDir(keys) {
  const left = held.has(keys.left) ? 1 : 0;
  const right = held.has(keys.right) ? 1 : 0;
  return right - left;
}

/** Read a player's intent for this frame: held movement + edge actions. */
export function readPlayer(keys) {
  return {
    dir: moveDir(keys),
    jump: wasPressed(keys.jump),
    block: held.has(keys.block),
    light: wasPressed(keys.light),
    heavy: wasPressed(keys.heavy),
    special: wasPressed(keys.special),
  };
}

/** Read the menu-level keys (start / toggle / mute / restart / back). */
export function readMenu() {
  return {
    start: anyPressed(MENU_KEYS.start),
    cpuToggle: anyPressed(MENU_KEYS.cpuToggle),
    mute: anyPressed(MENU_KEYS.mute),
    restart: anyPressed(MENU_KEYS.restart),
    back: anyPressed(MENU_KEYS.back),
  };
}

/** Clear the per-frame pressed queue; called once per game frame. */
export function endFrame() {
  pressedQueue.length = 0;
}

/** Milliseconds since any key was last pressed (attract-mode timing). */
export function idleMs() {
  return performance.now() - anyKeyAt;
}

/** Test hook: pretend a key was pressed (used by the headless play-test). */
export function injectKey(code) {
  held.add(code);
  pressedQueue.push(code);
}

/** Test hook: pretend a key was released. */
export function releaseKey(code) {
  held.delete(code);
}
