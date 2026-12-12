// main.js — the run itself: it builds a stage, drives the walker each frame,
// advances the stages as the keys come home and the gate opens, and draws the
// whole picture. It also answers the screenshot hooks (?shot=...&seed=...).
import { LEVELS, FEEL, GAME_TITLE } from './config.js';
import { carveMaze, placeKeys, pathBetween } from './maze.js';
import { createFog, revealAround, markWalked, revealAll } from './fog.js';
import { createPlayer, playerCell, tryMove, advanceGlide, isMoving, followPath, planPath, setPath, collectKeys, allKeysHeld, atExit } from './player.js';
import { computeLayout, drawGame, cellCenter } from './render.js';
import { drawHud, drawMinimap, drawToast, drawWin, drawStartCard, minimapMetrics } from './hud.js';
import { attachInput, currentDirection } from './input.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');

// --- the run ---------------------------------------------------------------

function seedFor(base, index) {
  return (base * 2654435761 + index * 40503) >>> 0;
}

export function newRun(seed) {
  const state = {
    seed: seed >>> 0,
    levelIndex: 0,
    elapsed: 0,
    time: 0,
    phase: 'intro',       // intro | playing | won
    repeat: 0,
    lastDir: null,
    toast: { text: '', life: 0 },
    input: {},
    layout: null,
    hoverCell: null,
    exitOpen: false,
    player: createPlayer({ col: 0, row: 0 }),
  };
  state.player.steps = 0;
  loadStage(state, 0, true);
  return state;
}

function showToast(state, text, life = 1.6) {
  state.toast = { text, life };
}

// loadStage — carve a fresh maze for the stage and reset the walker to its
// entrance, keeping the run's clock and step total.
function loadStage(state, index, first) {
  const stage = LEVELS[index];
  const maze = carveMaze(stage.cols, stage.rows, seedFor(state.seed, index + 1));
  const keys = placeKeys(maze, stage.keys);
  const fog = createFog(maze);
  const player = state.player;
  player.col = maze.start.col;
  player.row = maze.start.row;
  player.fromCol = maze.start.col;
  player.fromRow = maze.start.row;
  player.glide = 1;
  player.path = [];
  player.keysHeld = 0;

  state.maze = maze;
  state.keys = keys;
  state.fog = fog;
  state.levelIndex = index;
  state.exitOpen = false;
  state.lastDir = null;
  state.repeat = 0;
  revealAround(fog, maze, playerCell(player));
  markWalked(fog, playerCell(player));
  state.phase = first ? 'intro' : 'playing';
  if (!first) showToast(state, `Stage ${index + 1} — ${stage.name}`, 1.8);
}

function arrive(state, cell) {
  markWalked(state.fog, cell);
  revealAround(state.fog, state.maze, cell);
  const got = collectKeys(state.player, state.keys);
  const total = state.keys.length;
  if (got > 0) showToast(state, `Ember key ${state.player.keysHeld}/${total} found`);
  if (!state.exitOpen && allKeysHeld(state.player, state.keys)) {
    state.exitOpen = true;
    showToast(state, 'The gate burns open — run for it!', 2.2);
  }
  if (atExit(state.maze, state.player) && state.exitOpen) finishStage(state);
}

function finishStage(state) {
  if (state.levelIndex + 1 >= LEVELS.length) {
    state.phase = 'won';
    state.toast = { text: '', life: 0 };
    revealAll(state.fog);
    return;
  }
  loadStage(state, state.levelIndex + 1, false);
}

// --- each frame ------------------------------------------------------------

export function update(state, dt) {
  state.time += dt;
  if (state.toast.life > 0) state.toast.life -= dt;
  if (state.phase !== 'playing') return;

  state.elapsed += dt;
  const player = state.player;

  if (isMoving(player)) {
    advanceGlide(player, dt, (cell) => arrive(state, cell));
    return;
  }

  // A queued click-to-walk route wins over a held key, then a held key walks.
  if (player.path.length > 0) {
    followPath(state.maze, player);
    return;
  }
  const dir = currentDirection(state);
  if (dir) {
    if (dir !== state.lastDir) {
      state.lastDir = dir;
      state.repeat = 0;
      tryMove(state.maze, player, dir);
    } else {
      state.repeat += dt;
      if (state.repeat >= FEEL.keyRepeatSeconds) {
        state.repeat = 0;
        tryMove(state.maze, player, dir);
      }
    }
  } else {
    state.lastDir = null;
    state.repeat = 0;
  }
}

export function render(state) {
  const width = canvas.width;
  const height = canvas.height;
  const reserve = minimapMetrics(state.maze);
  state.layout = computeLayout(state.maze, width, height, reserve.w + reserve.pad * 2 + 24);
  drawGame(ctx, state, width, height);
  drawHover(ctx, state);
  drawHud(ctx, state, width);
  drawMinimap(ctx, state, width, height);
  drawToast(ctx, state, width);
  if (state.phase === 'intro') drawStartCard(ctx, state, width, height);
  if (state.phase === 'won') drawWin(ctx, state, width, height);
  updateStatus(state);
}

function drawHover(ctx, state) {
  if (!state.hoverCell || state.phase !== 'playing') return;
  const cell = state.hoverCell;
  const { maze, fog } = state;
  const seen = fog.seen[cell.row * maze.cols + cell.col] === 1;
  const c = cellCenter(state.layout, cell.col, cell.row);
  const t = state.layout.tile;
  ctx.save();
  ctx.strokeStyle = seen ? 'rgba(255,170,90,0.85)' : 'rgba(120,120,140,0.6)';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.strokeRect(c.x - t / 2 + 2, c.y - t / 2 + 2, t - 4, t - 4);
  ctx.restore();
}

function updateStatus(state) {
  const stage = LEVELS[state.levelIndex];
  statusLine.textContent =
    `${GAME_TITLE}. Stage ${state.levelIndex + 1} of ${LEVELS.length}, ${stage.name}. ` +
    `Steps ${state.player.steps}. Keys ${state.player.keysHeld} of ${state.keys.length}. Exit ${state.exitOpen ? 'open' : 'locked'}.`;
}

// --- screenshot hooks ------------------------------------------------------

// autoPlay walks the real solution a step at a time, with no animation, so the
// screenshot hooks photograph genuine play. It stops when the stage is cleared
// (a partial walk stops early too), so each call plays at most one stage.
function autoPlay(state, stepBudget, partial = false, stopAtKeys = false) {
  state.phase = 'playing';
  const startLevel = state.levelIndex;
  let budget = stepBudget;
  while (budget > 0 && state.levelIndex === startLevel && state.phase !== 'won') {
    const player = state.player;
    if (stopAtKeys && allKeysHeld(player, state.keys)) break;
    const untaken = state.keys.filter((k) => !k.taken);
    const target = allKeysHeld(player, state.keys) ? state.maze.exit : nearest(player, untaken) || state.maze.exit;
    const path = pathBetween(state.maze, playerCell(player), target);
    if (path.length === 0) break;
    const use = partial ? path.slice(0, budget) : path;
    if (use.length === 0) break;
    walkPath(state, use);
    budget -= use.length;
    if (use.length < path.length) break;
  }
}

function nearest(player, cells) {
  let best = null;
  let bestD = Infinity;
  for (const c of cells) {
    const d = Math.abs(c.col - player.col) + Math.abs(c.row - player.row);
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return best;
}

function walkPath(state, path) {
  const player = state.player;
  for (const cell of path) {
    player.fromCol = player.col;
    player.fromRow = player.row;
    player.col = cell.col;
    player.row = cell.row;
    player.glide = 1;
    player.steps++;
    state.elapsed += 0.42;
    arrive(state, cell);
    if (state.phase === 'won') return;
  }
}

function applyShotHook(state) {
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  if (!shot) return false;
  const wanted = Number(params.get('level') || 0);
  const budget = Number(params.get('steps') || 0);

  if (shot === 'start') {
    state.phase = 'playing';
    return true;
  }
  if (shot === 'cover') {
    // Play up to the chosen stage, gather every key there, then step up to the
    // open gate without crossing it: the strongest single frame of the game.
    state.phase = 'playing';
    const level = Math.max(0, Math.min(LEVELS.length - 1, wanted || LEVELS.length - 1));
    let guard = 0;
    while (state.levelIndex < level && state.phase !== 'won' && guard++ < 40) autoPlay(state, 4000);
    guard = 0;
    while (!allKeysHeld(state.player, state.keys) && guard++ < 40) autoPlay(state, 4000, false, true);
    const toGate = pathBetween(state.maze, playerCell(state.player), state.maze.exit);
    walkPath(state, toGate.slice(0, Math.max(0, toGate.length - 2)));
    return true;
  }
  if (shot === 'end') {
    state.phase = 'playing';
    let guard = 0;
    while (state.phase !== 'won' && guard++ < 40) autoPlay(state, 4000);
    state.phase = 'won';
    revealAll(state.fog);
    return true;
  }

  // 'play' or 'mid': advance to the requested stage, then walk some of it.
  const level = Math.max(0, Math.min(LEVELS.length - 1, wanted || (shot === 'mid' ? 2 : 1)));
  let guard = 0;
  while (state.levelIndex < level && state.phase !== 'won' && guard++ < 40) {
    autoPlay(state, 4000);
  }
  state.phase = 'playing';
  autoPlay(state, budget || (shot === 'mid' ? 120 : 60), true);
  return true;
}

// --- boot ------------------------------------------------------------------

function fitCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}

function boot() {
  fitCanvas();
  const params = new URLSearchParams(location.search);
  const seed = Number(params.get('seed')) || 7;
  const state = newRun(seed);
  window.__ember = state;

  attachInput(canvas, state, {
    onRestart: () => {
      Object.assign(state, newRun(((state.seed * 7 + 13) >>> 0) || 7));
    },
    onAnyKey: () => {
      if (state.phase === 'intro') state.phase = 'playing';
    },
    onPathTo: (cell) => {
      if (state.phase !== 'playing') return;
      const path = planPath(state.maze, playerCell(state.player), cell);
      if (path.length) setPath(state.player, path);
    },
  });

  window.addEventListener('resize', fitCanvas);

  const shotMode = applyShotHook(state);
  if (shotMode) {
    state.time = 1.25;      // a fixed instant, so pulses are repeatable
    render(state);
    window.__emberReady = true;
    return;
  }

  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(state, dt);
    render(state);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  window.__emberReady = true;
}

boot();
