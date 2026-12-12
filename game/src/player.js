// player.js — the explorer: grid movement, the step counter, the ember keys,
// and the click-to-walk router that turns a clicked tile into a route.
import { DIRS, openNeighbour, openNeighbours, pathBetween, cellIndex, inBounds } from './maze.js';
import { FEEL } from './config.js';

export function createPlayer(cell) {
  return {
    col: cell.col,
    row: cell.row,
    steps: 0,
    // Glide animation between two cells.
    fromCol: cell.col,
    fromRow: cell.row,
    glide: 1,            // 0..1 along the current step (1 = settled)
    facing: 'east',
    path: [],            // queued cells from a click
    keysHeld: 0,
  };
}

export function playerCell(player) {
  return { col: player.col, row: player.row };
}

// tryMove — one grid step in a direction name or object. Returns true when the
// player actually moved (a wall or the grid edge returns false).
export function tryMove(maze, player, dir) {
  const d = typeof dir === 'string' ? DIRS.find((x) => x.name === dir) : dir;
  if (!d) return false;
  const cell = maze.cells[cellIndex(maze, player.col, player.row)];
  const next = openNeighbour(maze, cell, d);
  if (!next) return false;
  return beginStep(player, next, d.name);
}

function beginStep(player, next, facing) {
  player.fromCol = player.col;
  player.fromRow = player.row;
  player.col = next.col;
  player.row = next.row;
  player.glide = 0;
  player.facing = facing;
  return true;
}

// advanceGlide — move the glide animation forward by dt; run the arrival hook
// once the player settles on the new cell.
export function advanceGlide(player, dt, onArrive) {
  if (player.glide >= 1) return false;
  player.glide = Math.min(1, player.glide + dt / FEEL.moveSeconds);
  if (player.glide >= 1) {
    player.steps++;
    if (onArrive) onArrive({ col: player.col, row: player.row });
    return true;
  }
  return false;
}

export function isMoving(player) {
  return player.glide < 1;
}

// setPath — queue a route (from pathBetween) for click-to-walk.
export function setPath(player, path) {
  player.path = path.slice();
}

export function planPath(maze, from, to) {
  if (!inBounds(maze, to.col, to.row)) return [];
  return pathBetween(maze, from, to);
}

// followPath — take the next queued step when the player is settled. Returns
// true when a step was started.
export function followPath(maze, player) {
  if (isMoving(player) || player.path.length === 0) return false;
  const next = player.path.shift();
  const dx = next.col - player.col;
  const dy = next.row - player.row;
  const facing = dx === 1 ? 'east' : dx === -1 ? 'west' : dy === 1 ? 'south' : 'north';
  return beginStep(player, next, facing);
}

// collectKeys — swallow any not-yet-taken key on the player's cell.
export function collectKeys(player, keys) {
  let got = 0;
  for (const k of keys) {
    if (!k.taken && k.col === player.col && k.row === player.row) {
      k.taken = true;
      player.keysHeld++;
      got++;
    }
  }
  return got;
}

export function allKeysHeld(player, keys) {
  return keys.length > 0 && keys.every((k) => k.taken);
}

export function atExit(maze, player) {
  return player.col === maze.exit.col && player.row === maze.exit.row;
}
