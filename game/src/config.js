// config.js — one place for the game's numbers and colours.
// Ember Labyrinth: a lantern-lit maze. The level list makes each maze bigger and
// asks for more ember keys, so the run turns from a stroll into a search.

export const GAME_TITLE = 'Ember Labyrinth';

// Four hand-tuned stages. cols/rows are in maze cells; keys is how many ember
// keys the exit gate waits for; name is the stage banner.
export const LEVELS = [
  { cols: 11, rows: 9, keys: 2, name: 'The First Ascent' },
  { cols: 15, rows: 11, keys: 3, name: 'Hall of Cinders' },
  { cols: 19, rows: 13, keys: 3, name: 'The Deeper Kiln' },
  { cols: 23, rows: 15, keys: 4, name: 'The Ember Heart' },
];

// The lantern palette: everything is drawn from these few warm tones so the
// exit stays findable against the dark.
export const PALETTE = {
  void: '#08070b',        // cells the player has not seen yet
  voidGrid: '#101018',    // faint dotted grid over the unknown
  wall: '#241a17',
  wallEdge: '#3d2b23',
  wallGlow: '#5a3a2a',
  floorSeen: '#150f0c',
  floorLit: '#241812',
  floorNear: '#2e1f15',
  trail: '#ff7a1a',
  trailHot: '#ffc04d',
  player: '#ffd27a',
  playerCore: '#fff6dc',
  playerRim: '#ff9a3c',
  exitLocked: '#5f2413',
  exitOpen: '#ff3b1f',
  exitGlow: '#ffae5a',
  key: '#ffcf5a',
  keyGlow: '#fff2b0',
  keySpent: '#5b4a2a',
  hudBg: 'rgba(9,7,5,0.74)',
  hudLine: '#3a2a20',
  hudText: '#f6e6ca',
  hudDim: '#b79c78',
  hudHot: '#ffc04d',
  minimapBg: 'rgba(7,6,5,0.86)',
  minimapEdge: '#4a3524',
  mapSeen: '#4a3520',
  winBg: 'rgba(6,4,3,0.86)',
  winTitle: '#ffc857',
  winText: '#f0dcc0',
};

// Movement and camera feel.
export const FEEL = {
  moveSeconds: 0.11,     // seconds to glide from one cell to the next
  keyRepeatSeconds: 0.14,// held-key walk cadence
  revealRadius: 1,       // cells revealed around the player (walls included)
  hudHeight: 74,         // pixels reserved at the top for the status bar
  pad: 20,               // pixels of breathing room around the maze
  bottomPad: 46,         // room under the maze for the control hint line
  minimapMax: 190,       // longest side of the minimap, in pixels
};

// Deterministic seeds used by the screenshot hooks (and reachable by hand).
export const SHOT_SEEDS = { start: 7, play: 12, mid: 21, end: 34 };
