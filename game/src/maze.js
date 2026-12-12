// maze.js — the maze itself: a grid of cells whose four walls are carved by a
// recursive backtracker, plus the helpers that place the keys and walk the grid.

import { makeRng, randInt, shuffle } from './rng.js';

// Directions as {name, dx, dy, wall, opposite}. Used by the carver and by the
// players' helpers, so the two never disagree about which wall joins two cells.
export const DIRS = [
  { name: 'north', dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { name: 'east', dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { name: 'south', dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { name: 'west', dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

export function cellIndex(maze, col, row) {
  return row * maze.cols + col;
}

export function inBounds(maze, col, row) {
  return col >= 0 && row >= 0 && col < maze.cols && row < maze.rows;
}

export function cellAt(maze, col, row) {
  return inBounds(maze, col, row) ? maze.cells[cellIndex(maze, col, row)] : null;
}

// A fresh grid: every cell walled on all four sides.
function blankGrid(cols, rows) {
  const cells = [];
  for (let i = 0; i < cols * rows; i++) cells.push({ n: true, e: true, s: true, w: true, col: i % cols, row: Math.floor(i / cols) });
  return cells;
}

// carveMaze — the recursive backtracker. Start in a cell, shuffle its
// neighbours, and each time step through an unvisited one knock down the wall
// between them; back up when a cell has no unvisited neighbour left.
export function carveMaze(cols, rows, seed) {
  const rng = makeRng(seed);
  const maze = { cols, rows, cells: blankGrid(cols, rows), seed };
  const visited = new Uint8Array(cols * rows);
  const stack = [cellIndex(maze, 0, 0)];
  visited[stack[0]] = 1;

  while (stack.length > 0) {
    const current = maze.cells[stack[stack.length - 1]];
    const picks = [];
    for (const d of DIRS) {
      const nc = current.col + d.dx;
      const nr = current.row + d.dy;
      if (inBounds(maze, nc, nr) && !visited[cellIndex(maze, nc, nr)]) picks.push({ d, nc, nr });
    }
    if (picks.length === 0) {
      stack.pop();
      continue;
    }
    const { d, nc, nr } = picks[randInt(rng, picks.length)];
    current[d.wall] = false;
    maze.cells[cellIndex(maze, nc, nr)][d.opposite] = false;
    visited[cellIndex(maze, nc, nr)] = 1;
    stack.push(cellIndex(maze, nc, nr));
  }

  maze.start = { col: 0, row: 0 };
  maze.exit = { col: cols - 1, row: rows - 1 };
  maze.rng = rng;
  return maze;
}

// deadEnds — cells walled on three sides. Keys go here so they reward a detour.
export function deadEnds(maze) {
  const out = [];
  for (const cell of maze.cells) {
    let open = 0;
    if (!cell.n) open++;
    if (!cell.e) open++;
    if (!cell.s) open++;
    if (!cell.w) open++;
    if (open === 1) out.push({ col: cell.col, row: cell.row });
    else if (open === 0) out.push({ col: cell.col, row: cell.row });
  }
  return out;
}

// placeKeys — scatter `count` keys over far-apart dead ends (a spread of
// candidate cells, shuffled by the seeded generator).
export function placeKeys(maze, count) {
  const rng = maze.rng;
  const candidates = shuffle(rng, deadEnds(maze)).filter(
    (c) => !(c.col === maze.start.col && c.row === maze.start.row) && !(c.col === maze.exit.col && c.row === maze.exit.row)
  );
  const keys = [];
  for (const c of candidates) {
    if (keys.length >= count) break;
    const tooClose = keys.some((k) => Math.abs(k.col - c.col) + Math.abs(k.row - c.row) < 2);
    if (!tooClose) keys.push({ col: c.col, row: c.row, taken: false });
  }
  // Fallback: if the maze had few dead ends, top up with any unused far cell.
  let guard = 0;
  while (keys.length < count && guard++ < 500) {
    const c = { col: randInt(rng, maze.cols), row: randInt(rng, maze.rows) };
    const clash = keys.some((k) => k.col === c.col && k.row === c.row);
    const onEnds = (c.col === maze.start.col && c.row === maze.start.row) || (c.col === maze.exit.col && c.row === maze.exit.row);
    if (!clash && !onEnds) keys.push({ col: c.col, row: c.row, taken: false });
  }
  return keys;
}

// openNeighbour — the cell reached by walking one step from `cell` in `dir`,
// or null when a wall stands in the way or the step leaves the grid.
export function openNeighbour(maze, cell, dir) {
  const d = typeof dir === 'string' ? DIRS.find((x) => x.name === dir) : dir;
  if (!d) return null;
  if (cell[d.wall]) return null;
  const nc = cell.col + d.dx;
  const nr = cell.row + d.dy;
  return inBounds(maze, nc, nr) ? maze.cells[cellIndex(maze, nc, nr)] : null;
}

// openNeighbours — every cell reachable in one step from `cell`.
export function openNeighbours(maze, cell) {
  const out = [];
  for (const d of DIRS) {
    const n = openNeighbour(maze, cell, d);
    if (n) out.push(n);
  }
  return out;
}

// pathBetween — breadth-first search through open passages. A perfect maze has
// a single simple route between two cells, so the first path found is the way.
export function pathBetween(maze, from, to) {
  const start = cellIndex(maze, from.col, from.row);
  const goal = cellIndex(maze, to.col, to.row);
  const prev = new Int32Array(maze.cols * maze.rows).fill(-1);
  const seen = new Uint8Array(maze.cols * maze.rows);
  const queue = [start];
  seen[start] = 1;
  for (let head = 0; head < queue.length; head++) {
    const at = queue[head];
    if (at === goal) break;
    const cell = maze.cells[at];
    for (const n of openNeighbours(maze, cell)) {
      const idx = cellIndex(maze, n.col, n.row);
      if (!seen[idx]) {
        seen[idx] = 1;
        prev[idx] = at;
        queue.push(idx);
      }
    }
  }
  if (!seen[goal]) return [];
  const path = [];
  for (let at = goal; at !== -1; at = prev[at]) path.push({ col: at % maze.cols, row: Math.floor(at / maze.cols) });
  path.reverse();
  path.shift(); // drop the starting cell; the walker is already there
  return path;
}
