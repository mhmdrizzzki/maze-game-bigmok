// fog.js — the map that fills in as you go. Two layers are kept:
//   seen   cells the lantern has revealed (their floor and nearby walls show)
//   walked cells the player has actually stood on, in order (the glowing trail)
import { openNeighbours } from './maze.js';
import { cellIndex, inBounds } from './maze.js';

export function createFog(maze) {
  const n = maze.cols * maze.rows;
  return {
    cols: maze.cols,
    rows: maze.rows,
    seen: new Uint8Array(n),
    walked: new Uint8Array(n),
    walkOrder: [],       // trail cells, oldest first
    revealedCount: 0,
    totalCells: n,
  };
}

export function isSeen(fog, cell) {
  return inBounds({ cols: fog.cols, rows: fog.rows }, cell.col, cell.row) && fog.seen[cellIndex(fog, cell.col, cell.row)] === 1;
}

export function markWalked(fog, cell) {
  const idx = cellIndex(fog, cell.col, cell.row);
  if (fog.walked[idx] !== 1) {
    fog.walked[idx] = 1;
    fog.walkOrder.push({ col: cell.col, row: cell.row });
  }
}

// revealAround — lift the fog on the player's cell and every neighbour it can
// reach in one step, so the walls that border the corridor show too.
export function revealAround(fog, maze, cell) {
  const here = cellIndex(fog, cell.col, cell.row);
  if (fog.seen[here] !== 1) {
    fog.seen[here] = 1;
    fog.revealedCount++;
  }
  for (const n of openNeighbours(maze, cell)) {
    const idx = cellIndex(fog, n.col, n.row);
    if (fog.seen[idx] !== 1) {
      fog.seen[idx] = 1;
      fog.revealedCount++;
    }
  }
}

export function exploredPercent(fog) {
  return fog.revealedCount / fog.totalCells;
}

// revealAll — the win screen lifts the whole map so the run reads as a solved
// maze rather than a half-seen one.
export function revealAll(fog) {
  fog.seen.fill(1);
  fog.revealedCount = fog.totalCells;
}
