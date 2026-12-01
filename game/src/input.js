// Dewdrop Acres: keyboard and mouse. The loop reads keys every frame and drains the click
// and action queues; main.js always takes the key actions first, then the clicks, so a tool
// key pressed in the same frame as a click applies to that click.
export const ACTION_CONFIRM = 1;
export const ACTION_END_DAY = 2;
export const ACTION_RESTART = 4;
export const ACTION_TOOL_HOE = 8;
export const ACTION_TOOL_PLANT = 16;
export const ACTION_TOOL_WATER = 32;
export const ACTION_TOOL_HARVEST = 64;

const KEY_ACTIONS = {
  Space: ACTION_CONFIRM,
  Enter: ACTION_CONFIRM,
  KeyE: ACTION_END_DAY,
  KeyN: ACTION_END_DAY,
  KeyR: ACTION_RESTART,
  Digit1: ACTION_TOOL_HOE,
  Digit2: ACTION_TOOL_PLANT,
  Digit3: ACTION_TOOL_WATER,
  Digit4: ACTION_TOOL_HARVEST,
};

const MOVE_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

/** Track keys and clicks on `canvas`; callers drain the queues once a frame. */
export function createInput(canvas) {
  const down = new Set();
  const actions = [];
  const clicks = [];
  let mouse = { x: 0, y: 0 };

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    down.add(event.code);
    const action = KEY_ACTIONS[event.code];
    if (action !== undefined) {
      actions.push(action);
      event.preventDefault();
    } else if (MOVE_KEYS[event.code]) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => down.delete(event.code));
  window.addEventListener('blur', () => down.clear());

  canvas.addEventListener('mousemove', (event) => {
    mouse = canvasPoint(event);
  });
  canvas.addEventListener('mousedown', (event) => {
    mouse = canvasPoint(event);
    clicks.push({ ...mouse });
    event.preventDefault();
  });

  return {
    /** The held movement direction, normalised (-1/0/1 each way). */
    direction() {
      let x = 0;
      let y = 0;
      for (const code of down) {
        const move = MOVE_KEYS[code];
        if (move) {
          x += move[0];
          y += move[1];
        }
      }
      const len = Math.hypot(x, y) || 1;
      return { x: x / len, y: y / len };
    },
    /** Key actions queued since the last frame (tool keys, confirm, end day, restart). */
    takeActions() {
      return actions.splice(0, actions.length);
    },
    /** Mouse clicks queued since the last frame, in canvas coordinates. */
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
    /** Where the mouse is right now, in canvas coordinates. */
    mouse() {
      return mouse;
    },
  };
}
