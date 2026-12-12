// render.js — everything the player sees on the canvas: the maze walls, the
// floor the lantern has revealed, the lit trail behind the walker, the ember
// keys, the exit gate and the walker itself. Drawing only; no game rules here.
import { PALETTE, FEEL } from './config.js';
import { isSeen } from './fog.js';

// computeLayout — fit the maze into the window under the HUD bar, centred in
// the space left of the minimap's gutter so the two never overlap.
export function computeLayout(maze, width, height, reserveW = 0) {
  const availW = width - FEEL.pad * 2 - reserveW;
  const availH = height - FEEL.hudHeight - FEEL.pad * 2 - FEEL.bottomPad;
  const tile = Math.max(8, Math.floor(Math.min(availW / maze.cols, availH / maze.rows)));
  const boardW = tile * maze.cols;
  const boardH = tile * maze.rows;
  return {
    tile,
    boardW,
    boardH,
    originX: Math.round(Math.max(FEEL.pad, (width - reserveW - boardW) / 2)),
    originY: Math.round(FEEL.hudHeight + Math.max(FEEL.pad, (height - FEEL.hudHeight - boardH) / 2)),
  };
}

export function cellCenter(layout, col, row) {
  return { x: layout.originX + (col + 0.5) * layout.tile, y: layout.originY + (row + 0.5) * layout.tile };
}

export function pointToCell(layout, maze, px, py) {
  const col = Math.floor((px - layout.originX) / layout.tile);
  const row = Math.floor((py - layout.originY) / layout.tile);
  if (col < 0 || row < 0 || col >= maze.cols || row >= maze.rows) return null;
  return { col, row };
}

function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

export function walkerPoint(layout, player) {
  const a = cellCenter(layout, player.fromCol, player.fromRow);
  const b = cellCenter(layout, player.col, player.row);
  const t = easeInOut(player.glide);
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

export function drawGame(ctx, state, width, height) {
  ctx.clearRect(0, 0, width, height);
  drawBackdrop(ctx, width, height);
  const layout = state.layout;
  drawFloors(ctx, state, layout);
  drawWalls(ctx, state, layout);
  drawTrail(ctx, state, layout);
  drawExit(ctx, state, layout);
  drawKeys(ctx, state, layout);
  drawWalker(ctx, state, layout);
  drawVignette(ctx, width, height);
}

function drawBackdrop(ctx, width, height) {
  const g = ctx.createLinearGradient(0, 0, 0, height);
  g.addColorStop(0, '#0b0a10');
  g.addColorStop(1, '#060507');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
}

function drawFloors(ctx, state, layout) {
  const { maze, fog } = state;
  const t = layout.tile;
  for (const cell of maze.cells) {
    const x = layout.originX + cell.col * t;
    const y = layout.originY + cell.row * t;
    if (!isSeen(fog, cell)) {
      ctx.fillStyle = PALETTE.void;
      ctx.fillRect(x, y, t, t);
      continue;
    }
    const walked = fog.walked[cell.row * maze.cols + cell.col] === 1;
    ctx.fillStyle = walked ? PALETTE.floorLit : PALETTE.floorSeen;
    ctx.fillRect(x, y, t, t);
  }
  // A faint dotted grid over the unknown, so the shape of the maze reads even
  // where the lantern has not been.
  ctx.fillStyle = PALETTE.voidGrid;
  const step = Math.max(18, t);
  for (let y = layout.originY; y < layout.originY + layout.boardH; y += step) {
    for (let x = layout.originX; x < layout.originX + layout.boardW; x += step) {
      ctx.fillRect(x, y, 2, 2);
    }
  }
}

// Walls are drawn from the revealed cells only: an edge shows once a cell on
// one side of it has been seen.
function drawWalls(ctx, state, layout) {
  const { maze, fog } = state;
  const t = layout.tile;
  const w = Math.max(3, Math.round(t * 0.15));
  const edges = [
    { wall: 'n', x: 0, y: 0, ew: t, eh: w },
    { wall: 's', x: 0, y: t - w, ew: t, eh: w },
    { wall: 'w', x: 0, y: 0, ew: w, eh: t },
    { wall: 'e', x: t - w, y: 0, ew: w, eh: t },
  ];
  for (const cell of maze.cells) {
    if (!isSeen(fog, cell)) continue;
    const x = layout.originX + cell.col * t;
    const y = layout.originY + cell.row * t;
    for (const e of edges) {
      if (!cell[e.wall]) continue;
      ctx.fillStyle = PALETTE.wall;
      ctx.fillRect(x + e.x, y + e.y, e.ew, e.eh);
      ctx.fillStyle = PALETTE.wallEdge;
      if (e.wall === 'n') ctx.fillRect(x + e.x, y + e.y, e.ew, Math.max(1, w * 0.32));
      else if (e.wall === 'w') ctx.fillRect(x + e.x, y + e.y, Math.max(1, w * 0.32), e.eh);
      else if (e.wall === 's') ctx.fillRect(x + e.x, y + e.y + e.eh - Math.max(1, w * 0.3), e.ew, Math.max(1, w * 0.3));
      else ctx.fillRect(x + e.x + e.ew - Math.max(1, w * 0.3), y + e.y, Math.max(1, w * 0.3), e.eh);
    }
  }
}

// The trail: a glowing line through the cells the walker has stood on, oldest
// and coolest at the tail, hottest under the walker.
function drawTrail(ctx, state, layout) {
  const order = state.fog.walkOrder;
  if (order.length === 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = PALETTE.trail;
  ctx.shadowBlur = Math.max(8, layout.tile * 0.5);
  for (let i = 0; i < order.length; i++) {
    const a = order[i];
    const p = cellCenter(layout, a.col, a.row);
    const heat = order.length === 1 ? 1 : i / (order.length - 1);
    ctx.strokeStyle = heat > 0.72 ? PALETTE.trailHot : PALETTE.trail;
    ctx.globalAlpha = 0.35 + heat * 0.5;
    ctx.lineWidth = Math.max(3, layout.tile * (0.16 + heat * 0.18));
    const b = order[i + 1];
    if (b && Math.abs(b.col - a.col) + Math.abs(b.row - a.row) === 1) {
      const q = cellCenter(layout, b.col, b.row);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(2, layout.tile * 0.08), 0, Math.PI * 2);
    ctx.fillStyle = heat > 0.72 ? PALETTE.trailHot : PALETTE.trail;
    ctx.fill();
  }
  ctx.restore();
}

function drawExit(ctx, state, layout) {
  const { maze, exitOpen } = state;
  const p = cellCenter(layout, maze.exit.col, maze.exit.row);
  const t = layout.tile;
  const pulse = 0.5 + 0.5 * Math.sin(state.time * 4);
  ctx.save();
  ctx.shadowBlur = t * 0.9;
  ctx.shadowColor = exitOpen ? PALETTE.exitGlow : PALETTE.exitLocked;
  ctx.fillStyle = exitOpen ? PALETTE.exitOpen : PALETTE.exitLocked;
  ctx.globalAlpha = exitOpen ? 0.85 : 0.6;
  ctx.beginPath();
  ctx.arc(p.x, p.y, t * (0.3 + (exitOpen ? pulse * 0.12 : 0)), 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  // The gate itself: an arch with bars while it is locked.
  const gw = t * 0.56;
  const gh = t * 0.72;
  ctx.fillStyle = exitOpen ? PALETTE.exitGlow : PALETTE.wallEdge;
  ctx.fillRect(p.x - gw / 2, p.y - gh / 2, gw, gh);
  ctx.fillStyle = exitOpen ? '#2a0c04' : PALETTE.floorSeen;
  ctx.fillRect(p.x - gw / 2 + 3, p.y - gh / 2 + 3, gw - 6, gh - 6);
  if (!exitOpen) {
    ctx.fillStyle = PALETTE.exitLocked;
    for (let i = 0; i < 3; i++) ctx.fillRect(p.x - gw / 2 + 5 + i * (gw - 10) / 3, p.y - gh / 2 + 3, 3, gh - 6);
  }
  ctx.restore();
  // The word that keeps the exit worth hunting for (hidden on the win card).
  if (state.phase === 'won') return;
  ctx.save();
  ctx.font = `${Math.max(10, Math.round(t * 0.32))}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = exitOpen ? PALETTE.exitGlow : PALETTE.hudDim;
  ctx.fillText(exitOpen ? 'GATE OPEN' : 'THE GATE', p.x, p.y - gh / 2 - 6);
  ctx.restore();
}

function drawKeys(ctx, state, layout) {
  const t = layout.tile;
  for (const k of state.keys) {
    if (k.taken) continue;
    const p = cellCenter(layout, k.col, k.row);
    const flick = 0.8 + 0.2 * Math.sin(state.time * 9 + k.col * 2.1 + k.row);
    ctx.save();
    ctx.shadowBlur = t * 0.8;
    ctx.shadowColor = PALETTE.keyGlow;
    ctx.fillStyle = PALETTE.key;
    const r = t * 0.2 * flick;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - r * 1.6);
    ctx.quadraticCurveTo(p.x + r * 1.2, p.y, p.x, p.y + r * 1.4);
    ctx.quadraticCurveTo(p.x - r * 1.2, p.y, p.x, p.y - r * 1.6);
    ctx.fill();
    ctx.fillStyle = PALETTE.keyGlow;
    ctx.beginPath();
    ctx.arc(p.x, p.y + r * 0.1, r * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawWalker(ctx, state, layout) {
  const p = walkerPoint(layout, state.player);
  const t = layout.tile;
  ctx.save();
  // The lantern: a warm pool of light under the walker.
  const glow = ctx.createRadialGradient(p.x, p.y, t * 0.1, p.x, p.y, t * 3.6);
  glow.addColorStop(0, 'rgba(255,196,110,0.34)');
  glow.addColorStop(0.5, 'rgba(255,140,50,0.14)');
  glow.addColorStop(1, 'rgba(255,120,30,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, t * 3.6, 0, Math.PI * 2);
  ctx.fill();
  // The walker: a bright ember with a rim.
  ctx.shadowBlur = t * 0.9;
  ctx.shadowColor = PALETTE.playerRim;
  ctx.fillStyle = PALETTE.playerRim;
  ctx.beginPath();
  ctx.arc(p.x, p.y, t * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.player;
  ctx.beginPath();
  ctx.arc(p.x, p.y, t * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.playerCore;
  ctx.beginPath();
  ctx.arc(p.x - t * 0.04, p.y - t * 0.04, t * 0.09, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawVignette(ctx, width, height) {
  const g = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.32, width / 2, height / 2, Math.max(width, height) * 0.72);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.62)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
}
