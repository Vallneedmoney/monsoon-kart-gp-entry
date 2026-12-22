// input.js — keyboard driving (WASD/arrows, SHIFT drift, E item) plus mouse:
// click menu buttons, click during a race to fire the held item, and hold the
// mouse button to steer toward the cursor as an alternative control scheme.

export const keys = new Set();
export const mouse = { x: 0, y: 0, down: false, clicked: null };

export function attachInput(canvas, onKey) {
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) onKey(e.code);
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('mousedown', () => {
    mouse.down = true;
    mouse.clicked = { x: mouse.x, y: mouse.y };
  });
  window.addEventListener('mouseup', () => { mouse.down = false; });
}

export function playerInput(player, camera) {
  const up = keys.has('KeyW') || keys.has('ArrowUp');
  const down = keys.has('KeyS') || keys.has('ArrowDown');
  const left = keys.has('KeyA') || keys.has('ArrowLeft');
  const right = keys.has('KeyD') || keys.has('ArrowRight');
  let steer = (right ? 1 : 0) - (left ? 1 : 0);
  // Mouse steering: hold the button and the kart turns toward the cursor.
  if (mouse.down && camera && player) {
    const wx = camera.x + (mouse.x - camera.w / 2) / camera.zoom;
    const wy = camera.y + (mouse.y - camera.h / 2) / camera.zoom;
    let d = Math.atan2(wy - player.y, wx - player.x) - player.angle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    steer = Math.max(-1, Math.min(1, d * 1.8));
  }
  return {
    throttle: up ? 1 : down ? -1 : 0,
    steer,
    drift: keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Space'),
  };
}

export function takeClick() {
  const c = mouse.clicked;
  mouse.clicked = null;
  return c;
}

export function hitBox(boxes, click) {
  if (!click) return null;
  const box = boxes.find((b) => click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h);
  return box ? box.id : null;
}
