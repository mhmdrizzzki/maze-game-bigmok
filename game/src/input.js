// input.js — keyboard and mouse. Keys feed a held-direction list (so the last
// key pressed wins and holding a key keeps the walker moving); a click on a
// tile asks the router to walk there.
import { pointToCell } from './render.js';

const KEY_DIRS = {
  arrowup: 'north', w: 'north', k: 'north',
  arrowdown: 'south', s: 'south', j: 'south',
  arrowleft: 'west', a: 'west', h: 'west',
  arrowright: 'east', d: 'east', l: 'east',
};

export function attachInput(canvas, state, handlers) {
  const held = [];
  state.input.held = held;
  state.input.hoverCell = null;

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (key === 'r') {
      if (handlers.onRestart) handlers.onRestart();
      return;
    }
    const dir = KEY_DIRS[key];
    if (!dir) {
      if (handlers.onAnyKey) handlers.onAnyKey();
      return;
    }
    event.preventDefault();
    const at = held.indexOf(dir);
    if (at !== -1) held.splice(at, 1);
    held.push(dir);
    if (handlers.onAnyKey) handlers.onAnyKey();
  });

  window.addEventListener('keyup', (event) => {
    const dir = KEY_DIRS[event.key.toLowerCase()];
    if (!dir) return;
    const at = held.indexOf(dir);
    if (at !== -1) held.splice(at, 1);
  });

  window.addEventListener('blur', () => {
    held.length = 0;
  });

  canvas.addEventListener('mousemove', (event) => {
    const cell = pointToCell(state.layout, state.maze, event.clientX, event.clientY);
    state.input.hoverCell = cell;
  });

  canvas.addEventListener('mouseleave', () => {
    state.input.hoverCell = null;
  });

  canvas.addEventListener('click', (event) => {
    if (handlers.onAnyKey) handlers.onAnyKey();
    const cell = pointToCell(state.layout, state.maze, event.clientX, event.clientY);
    if (cell && handlers.onPathTo) handlers.onPathTo(cell);
  });
}

// currentDirection — the most recently pressed direction still held, or null.
export function currentDirection(state) {
  const held = state.input.held;
  return held && held.length ? held[held.length - 1] : null;
}

export function clearHeld(state) {
  if (state.input.held) state.input.held.length = 0;
}
