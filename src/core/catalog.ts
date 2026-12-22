/* The activity library: every puzzle type has a fixed, numbered set of levels per difficulty.
   Level k of a type is always the same puzzle (seed `<type>:<difficulty>:<n>`), and the list only
   keeps puzzles whose content differs from every earlier one, so the count is real and repeatable. */
import { generatePuzzle, type GenOpts, type Item, type Puzzle, type PuzzleData } from './generators';
import { STORIES } from './letters';
import type { CategoryId, Difficulty } from './types';
import { CATEGORY_IDS } from './types';

export const DIFFICULTIES: Difficulty[] = [1, 2, 3, 4, 5];

/** Most levels a type keeps per difficulty. Types with a smaller pool of distinct puzzles keep fewer. */
export const LEVELS_PER_DIFFICULTY = 60;
/** Give up looking for new puzzles after this many duplicates in a row. */
const MAX_MISSES = 400;

const look = (x: Item | null | undefined) => (x ? `${x.emoji ?? ''}${x.text ?? ''}${x.shape ?? ''}${x.color ?? ''}` : '_');

/** What makes two puzzles "the same activity". Shuffles alone do not count as new. */
export function signature(p: PuzzleData): string {
  switch (p.kind) {
    case 'jigsaw': return `${p.data.theme}:${p.data.rows}x${p.data.cols}`;
    case 'memory': return p.data.cards.filter((c) => c.id.endsWith('a')).map((c) => c.face).sort().join('');
    case 'arrange': return `${p.data.title}:${p.data.steps.map((s) => s.label).join('|')}`;
    case 'maze': return `${p.data.w}:${p.data.walls.join('')}:${p.data.rocks.join(',')}:${p.data.stars.join(',')}`;
    case 'shapes': return [...p.data.pieces.map((x) => `${x.kind}${x.color}${x.startRot}`).sort(), ...p.data.outlines.filter((o) => !o.pieceId).map((o) => o.kind).sort()].join('|');
    case 'spot': return `${p.data.cols}x${p.data.rows}:${p.data.left.join('')}:${p.data.diffs.map((i) => p.data.right[i]).join('')}:${p.data.diffs.join(',')}`;
    case 'sudoku': return `${p.data.symbols.join('')}:${p.data.givens.map((g) => (g === null ? '.' : g)).join('')}`;
    case 'dots': return `${p.data.figure}:${p.data.labels.join(',')}:${p.data.points.map((q) => q.join(',')).join(' ')}`;
    default: return p.data.rounds.map((r) => `${r.prompt}=${look(r.options.find((o) => o.key === r.answer))}[${r.options.map(look).sort().join(',')}]${(r.sequence ?? r.visual ?? []).map(look).join('')}`).join('/');
  }
}

const levelSeed = (c: CategoryId, d: Difficulty, n: number) => `${c}:${d}:${n}`;
const cache = new Map<string, string[]>();

/** Seeds of the levels of one type at one difficulty, in play order. */
export function levelSeeds(c: CategoryId, d: Difficulty): string[] {
  const key = `${c}:${d}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const seen = new Set<string>();
  const seeds: string[] = [];
  let misses = 0;
  for (let n = 0; seeds.length < LEVELS_PER_DIFFICULTY && misses < MAX_MISSES; n++) {
    const seed = levelSeed(c, d, n);
    const sig = signature(generatePuzzle(c, d, seed).payload);
    if (seen.has(sig)) { misses++; continue; }
    misses = 0;
    seen.add(sig);
    seeds.push(seed);
  }
  cache.set(key, seeds);
  return seeds;
}

/** Number of levels a type has at one difficulty. */
export const levelCount = (c: CategoryId, d: Difficulty) => levelSeeds(c, d).length;

/** The puzzle for level `index` (0-based, wraps around) of a type at a difficulty. */
export function puzzleForLevel(c: CategoryId, d: Difficulty, index: number, opts: GenOpts = {}): Puzzle & { level: number; levels: number } {
  const seeds = levelSeeds(c, d);
  const i = ((index % seeds.length) + seeds.length) % seeds.length;
  const p = generatePuzzle(c, d, seeds[i], opts);
  return { ...p, id: `${c}-${d}-L${i + 1}`, level: i + 1, levels: seeds.length };
}

/** Full breakdown of the library. Builds every catalog, so keep it out of hot paths. */
export function activityBreakdown() {
  const types = CATEGORY_IDS.map((c) => {
    const perDifficulty = DIFFICULTIES.map((d) => levelCount(c, d));
    return { category: c, perDifficulty, total: perDifficulty.reduce((s, n) => s + n, 0) };
  });
  const puzzles = types.reduce((s, t) => s + t.total, 0);
  return { types, puzzles, stories: STORIES.length, total: puzzles + STORIES.length };
}

/** Kept in step with activityBreakdown() by a test, so screens can show it without building catalogs. */
export const ACTIVITY_TOTAL = 3190;
