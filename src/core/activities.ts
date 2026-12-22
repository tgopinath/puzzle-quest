/* Three newer puzzle types, each tuned for touch:
   - Spot the difference (Color Kingdom): two picture grids, tap what changed.
   - Mini sudoku (Logic Island): 4×4 and 6×6 picture sudoku with one unique answer.
   - Connect the dots (Number Galaxy): tap the dots in order to draw a hidden picture. */
import type { Rng } from './rng';
import type { Difficulty } from './types';

/* ---------- Spot the difference ---------- */

export interface SpotData { cols: number; rows: number; left: string[]; right: string[]; diffs: number[]; theme: string }

const SPOT_THEMES: Record<string, string[]> = {
  garden: ['🌷', '🌻', '🌼', '🐝', '🦋', '🐞', '🍄', '🌿', '🐌', '🌳'],
  ocean: ['🐟', '🐠', '🐙', '🦀', '🐚', '🐬', '🐳', '🦑', '🪸', '🐢'],
  farm: ['🐄', '🐷', '🐔', '🐑', '🐴', '🦆', '🌾', '🚜', '🥕', '🐐'],
  space: ['🚀', '🌙', '⭐', '🪐', '☄️', '🛸', '👽', '🌍', '🛰️', '🌟'],
  toys: ['🧸', '🪀', '🎈', '🪁', '🎲', '🧩', '🚂', '🎨', '🥁', '⚽'],
  food: ['🍎', '🍌', '🍇', '🍓', '🧀', '🥕', '🍪', '🍩', '🥦', '🍉'],
  forest: ['🦊', '🐻', '🦉', '🐿️', '🦔', '🌲', '🍂', '🍄', '🐇', '🦌'],
  weather: ['☀️', '🌧️', '⛅', '🌈', '❄️', '⛄', '☂️', '🌪️', '⚡', '🌤️'],
};
export const SPOT_THEME_NAMES = Object.keys(SPOT_THEMES);

const SPOT_SIZE: Record<Difficulty, { cols: number; rows: number; diffs: number }> = {
  1: { cols: 3, rows: 3, diffs: 2 },
  2: { cols: 3, rows: 4, diffs: 3 },
  3: { cols: 4, rows: 4, diffs: 4 },
  4: { cols: 4, rows: 5, diffs: 5 },
  5: { cols: 5, rows: 5, diffs: 6 },
};

export function genSpot(d: Difficulty, rng: Rng, support: boolean) {
  const { cols, rows } = SPOT_SIZE[d];
  const diffCount = support ? Math.max(2, SPOT_SIZE[d].diffs - 1) : SPOT_SIZE[d].diffs;
  const theme = rng.pick(SPOT_THEME_NAMES);
  const set = SPOT_THEMES[theme];
  // Easier levels change things into something from a different theme, so the change stands out.
  const others = SPOT_THEME_NAMES.filter((t) => t !== theme).flatMap((t) => SPOT_THEMES[t]).filter((e) => !set.includes(e));
  const cells = cols * rows;
  const left = Array.from({ length: cells }, () => rng.pick(set));
  // avoid three identical neighbours in a row so the picture stays varied
  for (let i = 2; i < cells; i++) {
    if (i % cols >= 2 && left[i] === left[i - 1] && left[i] === left[i - 2]) left[i] = set[(set.indexOf(left[i]) + 1) % set.length];
  }
  const diffs = rng.shuffle(Array.from({ length: cells }, (_, i) => i)).slice(0, diffCount).sort((a, b) => a - b);
  const right = left.slice();
  for (const i of diffs) {
    const pool = d <= 2 ? others : set;
    let e = rng.pick(pool);
    let guard = 0;
    while (e === left[i] && guard++ < 20) e = rng.pick(pool);
    if (e === left[i]) e = set[(set.indexOf(left[i]) + 1) % set.length];
    right[i] = e;
  }
  return {
    instruction: `Find ${diffCount} differences! Tap what changed in the pictures.`,
    expectedSec: diffCount * (5 + d * 2) + 6,
    mistakeTolerance: Math.max(2, diffCount),
    payload: { kind: 'spot' as const, data: { cols, rows, left, right, diffs, theme } },
  };
}

/* ---------- Mini sudoku ---------- */

export interface SudokuData { n: number; boxW: number; boxH: number; symbols: string[]; givens: (number | null)[]; solution: number[] }

const SUDOKU_SETS: string[][] = [
  ['🍎', '🍌', '🍇', '🍊', '🍓', '🍉'],
  ['🐶', '🐱', '🐰', '🐸', '🐼', '🦊'],
  ['🔴', '🔵', '🟡', '🟢', '🟣', '🟠'],
  ['⭐', '🌙', '☀️', '☁️', '🌈', '❄️'],
  ['🚗', '🚌', '🚲', '🚂', '✈️', '🚀'],
  ['🌷', '🌻', '🌵', '🍄', '🌲', '🍀'],
  ['1', '2', '3', '4', '5', '6'],
];

const SUDOKU_LEVEL: Record<Difficulty, { n: 4 | 6; blanks: number }> = {
  1: { n: 4, blanks: 4 },
  2: { n: 4, blanks: 6 },
  3: { n: 4, blanks: 9 },
  4: { n: 6, blanks: 14 },
  5: { n: 6, blanks: 20 },
};

export const sudokuBox = (n: number) => (n === 4 ? { boxW: 2, boxH: 2 } : { boxW: 3, boxH: 2 });

/** Can symbol v go at cell i of grid g (ignoring the cell itself)? */
export function sudokuFits(g: (number | null)[], n: number, i: number, v: number): boolean {
  const { boxW, boxH } = sudokuBox(n);
  const r = Math.floor(i / n), c = i % n;
  const br = r - (r % boxH), bc = c - (c % boxW);
  for (let k = 0; k < n; k++) {
    if (k !== c && g[r * n + k] === v) return false;
    if (k !== r && g[k * n + c] === v) return false;
  }
  for (let y = br; y < br + boxH; y++) for (let x = bc; x < bc + boxW; x++) {
    const j = y * n + x;
    if (j !== i && g[j] === v) return false;
  }
  return true;
}

/** Number of solutions, stopping at `limit`. */
export function countSudokuSolutions(givens: (number | null)[], n: number, limit = 2): number {
  const g = givens.slice();
  let count = 0;
  const solve = (): void => {
    if (count >= limit) return;
    const i = g.indexOf(null);
    if (i === -1) { count++; return; }
    for (let v = 0; v < n; v++) {
      if (sudokuFits(g, n, i, v)) { g[i] = v; solve(); g[i] = null; if (count >= limit) return; }
    }
  };
  solve();
  return count;
}

function fullSudoku(n: number, rng: Rng): number[] {
  const { boxW, boxH } = sudokuBox(n);
  // Base pattern, then shuffle digits, rows inside bands, bands, columns inside stacks and stacks.
  const base = (r: number, c: number) => (boxW * (r % boxH) + Math.floor(r / boxH) + c) % n;
  const digits = rng.shuffle(Array.from({ length: n }, (_, i) => i));
  const bands = rng.shuffle(Array.from({ length: n / boxH }, (_, i) => i));
  const rows = bands.flatMap((b) => rng.shuffle(Array.from({ length: boxH }, (_, i) => b * boxH + i)));
  const stacks = rng.shuffle(Array.from({ length: n / boxW }, (_, i) => i));
  const cols = stacks.flatMap((s) => rng.shuffle(Array.from({ length: boxW }, (_, i) => s * boxW + i)));
  const out: number[] = [];
  for (const r of rows) for (const c of cols) out.push(digits[base(r, c)]);
  return out;
}

export function genSudoku(d: Difficulty, rng: Rng, support: boolean) {
  const { n, blanks: want } = SUDOKU_LEVEL[d];
  const blanks = support ? Math.max(3, want - 3) : want;
  const { boxW, boxH } = sudokuBox(n);
  const setIdx = d <= 2 ? rng.int(0, SUDOKU_SETS.length - 2) : rng.int(0, SUDOKU_SETS.length - 1); // numbers only from Medium up
  const symbols = rng.shuffle(SUDOKU_SETS[setIdx]).slice(0, n);
  const solution = fullSudoku(n, rng);
  const givens: (number | null)[] = solution.slice();
  let removed = 0;
  for (const i of rng.shuffle(Array.from({ length: n * n }, (_, k) => k))) {
    if (removed >= blanks) break;
    const keep = givens[i];
    givens[i] = null;
    if (countSudokuSolutions(givens, n) === 1) removed++;
    else givens[i] = keep;
  }
  return {
    instruction: n === 4
      ? 'Fill the grid! Each row, column and box has every picture once.'
      : 'Fill the grid! Each row, column and box of 6 has every picture once.',
    expectedSec: removed * (5 + d) + 8,
    mistakeTolerance: Math.max(2, Math.ceil(removed / 3)),
    payload: { kind: 'sudoku' as const, data: { n, boxW, boxH, symbols, givens, solution } },
  };
}

/* ---------- Connect the dots ---------- */

export interface DotsData { figure: string; emoji: string; color: string; points: [number, number][]; labels: string[]; rule: string }

type Pt = [number, number];

function starPts(k = 5): Pt[] {
  return Array.from({ length: k * 2 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / k;
    const r = i % 2 ? 19 : 42;
    return [50 + r * Math.cos(a), 52 + r * Math.sin(a)] as Pt;
  });
}
function heartPts(): Pt[] {
  return Array.from({ length: 12 }, (_, i) => {
    const t = (i / 12) * Math.PI * 2;
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    return [50 + x * 2.5, 46 - y * 2.5] as Pt;
  });
}

/** Closed outlines on a 0..100 board. Each one is drawn by joining its corners in order. */
export const FIGURES: { id: string; emoji: string; color: string; pts: Pt[]; /** most dots before they get too close to tap */ max?: number }[] = [
  { id: 'star', emoji: '⭐', color: '#FFD43B', pts: starPts() },
  { id: 'heart', emoji: '❤️', color: '#FF6B6B', pts: heartPts() },
  { id: 'house', emoji: '🏠', color: '#FFA8A8', pts: [[20, 88], [20, 46], [50, 14], [80, 46], [80, 88]] },
  { id: 'fish', emoji: '🐟', color: '#4DABF7', pts: [[12, 50], [34, 30], [62, 30], [78, 46], [92, 28], [92, 72], [78, 54], [62, 70], [34, 70]] },
  { id: 'boat', emoji: '⛵', color: '#74C0FC', pts: [[12, 62], [44, 62], [44, 10], [88, 62], [74, 84], [26, 84]] },
  { id: 'tree', emoji: '🎄', color: '#51CF66', pts: [[50, 8], [72, 36], [62, 36], [82, 62], [56, 62], [56, 90], [44, 90], [44, 62], [18, 62], [38, 36], [28, 36]] },
  { id: 'rocket', emoji: '🚀', color: '#B197FC', pts: [[50, 6], [64, 28], [64, 66], [80, 86], [60, 78], [40, 78], [20, 86], [36, 66], [36, 28]], max: 13 },
  { id: 'crown', emoji: '👑', color: '#FAB005', pts: [[14, 80], [14, 30], [32, 52], [50, 22], [68, 52], [86, 30], [86, 80]] },
  { id: 'gem', emoji: '💎', color: '#3BC9DB', pts: [[30, 20], [70, 20], [88, 42], [50, 88], [12, 42]] },
  { id: 'moon', emoji: '🌙', color: '#FFE066', pts: [[58, 10], [36, 18], [22, 38], [22, 62], [36, 82], [58, 90], [44, 74], [38, 50], [44, 26]], max: 13 },
  { id: 'kite', emoji: '🪁', color: '#F783AC', pts: [[50, 8], [80, 40], [50, 92], [20, 40]] },
  { id: 'trophy', emoji: '🏆', color: '#FCC419', pts: [[22, 12], [78, 12], [74, 40], [58, 56], [58, 72], [72, 88], [28, 88], [42, 72], [42, 56], [26, 40]] },
  { id: 'arrow', emoji: '➡️', color: '#63E6BE', pts: [[10, 38], [56, 38], [56, 16], [92, 50], [56, 84], [56, 62], [10, 62]] },
  { id: 'umbrella', emoji: '☂️', color: '#9775FA', pts: [[10, 52], [22, 28], [50, 14], [78, 28], [90, 52], [54, 52], [54, 84], [46, 84], [46, 52]] },
];

const DOT_COUNT: Record<Difficulty, number> = { 1: 6, 2: 10, 3: 13, 4: 16, 5: 20 };
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** Add points along the longest edges until the outline has n dots (corners are always kept). */
function subdivide(pts: Pt[], n: number): Pt[] {
  // each edge i -> i+1 gets parts[i] segments
  const len = pts.map((p, i) => { const q = pts[(i + 1) % pts.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]); });
  const parts = pts.map(() => 1);
  let total = pts.length;
  while (total < n) {
    let best = 0;
    for (let i = 1; i < pts.length; i++) if (len[i] / parts[i] > len[best] / parts[best]) best = i;
    parts[best]++;
    total++;
  }
  const out: Pt[] = [];
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length];
    for (let k = 0; k < parts[i]; k++) {
      const t = k / parts[i];
      out.push([Math.round((p[0] + (q[0] - p[0]) * t) * 10) / 10, Math.round((p[1] + (q[1] - p[1]) * t) * 10) / 10]);
    }
  });
  return out;
}

export function genDots(d: Difficulty, rng: Rng, support: boolean) {
  const n = support ? Math.max(5, DOT_COUNT[d] - 3) : DOT_COUNT[d];
  const fig = rng.pick(FIGURES.filter((f) => f.pts.length <= n && n <= (f.max ?? 99)));
  let pts = subdivide(fig.pts, n);
  // Variety: start corner, direction, and (for shapes that are not symmetric) a mirror image.
  if (rng.next() < 0.5) pts = pts.map(([x, y]) => [100 - x, y] as Pt);
  if (rng.next() < 0.5) pts = [pts[0], ...pts.slice(1).reverse()];
  const start = rng.int(0, pts.length - 1);
  pts = [...pts.slice(start), ...pts.slice(0, start)];

  let labels: string[];
  let rule: string;
  if (d <= 2) { labels = pts.map((_, i) => String(i + 1)); rule = 'Count up from 1'; }
  else if (d === 3) {
    const s = rng.int(1, 11);
    labels = pts.map((_, i) => String(s + i)); rule = `Start at ${s} and count up`;
  } else if (d === 4) {
    const step = rng.pick([2, 2, 3]);
    labels = pts.map((_, i) => String(step * (i + 1))); rule = `Count by ${step}s`;
  } else {
    const mode = rng.pick(['5', '10', 'abc', 'down']);
    if (mode === 'abc') { labels = pts.map((_, i) => LETTERS[i]); rule = 'Follow the ABC'; }
    else if (mode === 'down') { labels = pts.map((_, i) => String(pts.length - i)); rule = `Count down from ${pts.length}`; }
    else { const step = Number(mode); labels = pts.map((_, i) => String(step * (i + 1))); rule = `Count by ${step}s`; }
  }
  return {
    instruction: `Connect the dots in order to find the hidden picture! ${rule}.`,
    expectedSec: Math.round(n * (1.6 + d * 0.5) + 6),
    mistakeTolerance: Math.max(2, Math.ceil(n / 4)),
    payload: { kind: 'dots' as const, data: { figure: fig.id, emoji: fig.emoji, color: fig.color, points: pts, labels, rule } },
  };
}
