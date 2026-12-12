// hud.js — the status bar (clock, step counter, keys, stage), the minimap that
// fills in as the walker explores, and the win card at the end of the run.
import { PALETTE, FEEL, LEVELS, GAME_TITLE } from './config.js';
import { exploredPercent } from './fog.js';

export function formatTime(seconds) {
  const s = Math.max(0, seconds);
  const m = Math.floor(s / 60);
  const rest = s - m * 60;
  const whole = Math.floor(rest);
  const tenth = Math.floor((rest - whole) * 10);
  return `${String(m).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${tenth}`;
}

export function drawHud(ctx, state, width) {
  const h = FEEL.hudHeight;
  ctx.save();
  roundRect(ctx, 12, 10, width - 24, h - 20, 14);
  ctx.fillStyle = PALETTE.hudBg;
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = PALETTE.hudLine;
  ctx.stroke();

  const midY = 10 + (h - 20) / 2;
  // Title and stage, left.
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText(GAME_TITLE.toUpperCase(), 30, midY - 6);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '13px system-ui, sans-serif';
  const stage = LEVELS[state.levelIndex];
  ctx.fillText(`Stage ${state.levelIndex + 1}/${LEVELS.length} — ${stage.name}`, 30, midY + 15);

  // The clock, the star of the row.
  ctx.textAlign = 'center';
  const cx = width / 2;
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('TIME', cx, midY - 16);
  ctx.fillStyle = PALETTE.hudHot;
  ctx.font = '700 34px ui-monospace, monospace';
  ctx.fillText(formatTime(state.elapsed), cx, midY + 15);

  // Steps, keys and explored share, right.
  ctx.textAlign = 'right';
  const right = width - 30;
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('STEPS', right - 150, midY - 16);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '700 26px ui-monospace, monospace';
  ctx.fillText(String(state.player.steps), right - 150, midY + 15);

  const total = state.keys.length;
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('EMBER KEYS', right, midY - 16);
  ctx.font = '700 26px ui-monospace, monospace';
  ctx.fillStyle = state.player.keysHeld >= total ? PALETTE.hudHot : PALETTE.hudText;
  ctx.fillText(`${state.player.keysHeld} / ${total}`, right, midY + 15);

  // A thin explored meter under the bar.
  const pct = exploredPercent(state.fog);
  ctx.fillStyle = PALETTE.hudLine;
  ctx.fillRect(30, h + 2, width - 60, 4);
  ctx.fillStyle = PALETTE.trail;
  ctx.fillRect(30, h + 2, (width - 60) * pct, 4);
  ctx.restore();
}

// minimapMetrics — the shared size of the minimap corner panel, so the board
// layout can leave room for it and the two never overlap.
export function minimapMetrics(maze) {
  const cell = Math.max(3, Math.floor(FEEL.minimapMax / Math.max(maze.cols, maze.rows)));
  return { cell, w: cell * maze.cols, h: cell * maze.rows, pad: 12 };
}

export function drawMinimap(ctx, state, width, height) {
  const { maze, fog } = state;
  const m = minimapMetrics(maze);
  const cell = m.cell;
  const w = m.w;
  const h = m.h;
  const pad = m.pad;
  const margin = 8;
  const x0 = width - w - pad * 2 - margin;
  const y0 = height - h - pad * 2 - margin;

  ctx.save();
  roundRect(ctx, x0, y0, w + pad * 2, h + pad * 2, 10);
  ctx.fillStyle = PALETTE.minimapBg;
  ctx.fill();
  ctx.strokeStyle = PALETTE.minimapEdge;
  ctx.lineWidth = 1;
  ctx.stroke();

  const ox = x0 + pad;
  const oy = y0 + pad;
  for (let r = 0; r < maze.rows; r++) {
    for (let c = 0; c < maze.cols; c++) {
      const idx = r * maze.cols + c;
      if (fog.seen[idx] !== 1) continue;
      ctx.fillStyle = fog.walked[idx] === 1 ? PALETTE.trail : PALETTE.mapSeen;
      ctx.fillRect(ox + c * cell, oy + r * cell, cell - 1, cell - 1);
    }
  }
  // Exit and keys as marks.
  ctx.fillStyle = state.exitOpen ? PALETTE.exitOpen : PALETTE.exitLocked;
  ctx.fillRect(ox + maze.exit.col * cell, oy + maze.exit.row * cell, cell, cell);
  for (const k of state.keys) {
    if (k.taken) continue;
    ctx.fillStyle = PALETTE.key;
    ctx.beginPath();
    ctx.arc(ox + (k.col + 0.5) * cell, oy + (k.row + 0.5) * cell, Math.max(1.6, cell * 0.32), 0, Math.PI * 2);
    ctx.fill();
  }
  // The walker.
  ctx.fillStyle = PALETTE.playerCore;
  ctx.beginPath();
  ctx.arc(ox + (state.player.col + 0.5) * cell, oy + (state.player.row + 0.5) * cell, Math.max(2, cell * 0.42), 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('MAP', x0 + pad, y0 + 2 + 1);
  ctx.restore();
}

// drawToast — a one-line notice that fades, used for "key found" and "gate open".
export function drawToast(ctx, state, width) {
  if (state.phase === 'won') return;
  if (!state.toast || state.toast.life <= 0) return;
  const alpha = Math.min(1, state.toast.life / 0.6);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudHot;
  ctx.fillText(state.toast.text, width / 2, FEEL.hudHeight + 40);
  ctx.restore();
}

export function drawWin(ctx, state, width, height) {
  ctx.save();
  ctx.fillStyle = PALETTE.winBg;
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.winTitle;
  ctx.font = '800 54px system-ui, sans-serif';
  ctx.fillText('YOU ESCAPED THE EMBER LABYRINTH', width / 2, height / 2 - 70);
  ctx.fillStyle = PALETTE.winText;
  ctx.font = '700 30px ui-monospace, monospace';
  ctx.fillText(`Time  ${formatTime(state.elapsed)}`, width / 2, height / 2 + 10);
  ctx.fillText(`Steps  ${state.player.steps}`, width / 2, height / 2 + 52);
  ctx.fillText(`Keys  ${state.player.keysHeld} / ${state.keys.length}`, width / 2, height / 2 + 94);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Press R or click to run it again', width / 2, height / 2 + 150);
  ctx.restore();
}

// drawStartCard — the brief card shown over stage one before the first step.
export function drawStartCard(ctx, state, width, height) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,4,3,0.72)';
  roundRect(ctx, width / 2 - 300, height / 2 - 120, 600, 200, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudLine;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudHot;
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText(GAME_TITLE, width / 2, height / 2 - 56);
  ctx.fillStyle = PALETTE.winText;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('A lantern-lit maze. Gather every ember key, then reach the burning gate.', width / 2, height / 2 - 6);
  ctx.fillText('Walk with W A S D or the arrow keys, or click a tile to walk there.', width / 2, height / 2 + 22);
  ctx.fillStyle = PALETTE.hudHot;
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillText('Press any key, or click, to begin.', width / 2, height / 2 + 62);
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
