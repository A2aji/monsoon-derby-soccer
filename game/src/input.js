// Monsoon Derby — keyboard and mouse input. One job: turn raw device events
// into a clean per-frame intent the game loop can read.
export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, down: false, downAt: 0, clicked: false, clickX: 0, clickY: 0 };

  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ShiftLeft: 'sprint', ShiftRight: 'sprint',
    Space: 'shoot', KeyJ: 'shoot',
    KeyX: 'pass', KeyK: 'pass',
    Enter: 'confirm', NumpadEnter: 'confirm',
    KeyP: 'pause', Escape: 'pause',
    KeyM: 'mute',
  };

  function onKeyDown(e) {
    const action = KEYMAP[e.code];
    if (!action) return;
    if (['up', 'down', 'left', 'right', 'shoot'].includes(action)) e.preventDefault();
    if (!e.repeat) keys.add(action);
    if (action === 'confirm' || action === 'pause' || action === 'mute') {
      keys.add(`edge:${action}`);
    }
  }
  function onKeyUp(e) {
    const action = KEYMAP[e.code];
    if (action) keys.delete(action);
  }
  function onMouseMove(e) {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
  }
  function onMouseDown(e) {
    onMouseMove(e);
    mouse.down = true;
    mouse.downAt = performance.now();
  }
  function onMouseUp(e) {
    onMouseMove(e);
    mouse.down = false;
    mouse.clicked = true;
    mouse.clickX = mouse.x;
    mouse.clickY = mouse.y;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    keys, mouse,
    axis() {
      let x = 0;
      let y = 0;
      if (keys.has('left')) x -= 1;
      if (keys.has('right')) x += 1;
      if (keys.has('up')) y -= 1;
      if (keys.has('down')) y += 1;
      if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
      return { x, y };
    },
    sprinting() { return keys.has('sprint'); },
    charging() { return keys.has('shoot') || mouse.down; },
    // One-shot edge: true once per press, then cleared by the caller.
    edge(action) {
      if (keys.has(`edge:${action}`)) { keys.delete(`edge:${action}`); return true; }
      return false;
    },
    consumeClick() {
      if (mouse.clicked) {
        mouse.clicked = false;
        return { x: mouse.clickX, y: mouse.clickY };
      }
      return null;
    },
  };
}
