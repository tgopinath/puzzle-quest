import { describe, expect, it } from 'vitest';
import { countSudokuSolutions, sudokuFits } from './activities';
import { ACTIVITY_TOTAL, activityBreakdown, DIFFICULTIES, levelSeeds, puzzleForLevel, signature } from './catalog';
import { generatePuzzle, type Puzzle } from './generators';
import { STORIES } from './letters';
import { CATEGORY_IDS, type CategoryId } from './types';
import { CATEGORY_META, categoriesOf, worldFor, WORLDS } from './worlds';

/** Every catalog level of a type, at every difficulty, plus its gentler "support" version. */
function* allLevels(c: CategoryId): Generator<Puzzle> {
  for (const d of DIFFICULTIES) for (const seed of levelSeeds(c, d)) {
    yield generatePuzzle(c, d, seed);
    yield generatePuzzle(c, d, seed, { support: true });
  }
}

describe('spot the difference', () => {
  it('every level has real, separate differences and nothing else changed', () => {
    let n = 0;
    for (const p of allLevels('spot')) {
      if (p.payload.kind !== 'spot') throw new Error('kind');
      const { cols, rows, left, right, diffs } = p.payload.data;
      expect(left.length).toBe(cols * rows);
      expect(right.length).toBe(cols * rows);
      expect(diffs.length).toBeGreaterThanOrEqual(2);
      expect(new Set(diffs).size).toBe(diffs.length);
      const changed = left.map((e, i) => (e !== right[i] ? i : -1)).filter((i) => i >= 0);
      expect(changed).toEqual(diffs);
      expect(p.instruction).toContain(String(diffs.length));
      n++;
    }
    expect(n).toBeGreaterThan(500);
  });
});

describe('mini sudoku', () => {
  it('every level has exactly one answer, and the stored answer is a valid sudoku', () => {
    for (const p of allLevels('sudoku')) {
      if (p.payload.kind !== 'sudoku') throw new Error('kind');
      const { n, givens, solution, symbols } = p.payload.data;
      expect(symbols.length).toBe(n);
      expect(new Set(symbols).size).toBe(n);
      for (let i = 0; i < n * n; i++) {
        expect(sudokuFits(solution, n, i, solution[i])).toBe(true);
        if (givens[i] !== null) expect(givens[i]).toBe(solution[i]);
      }
      const blanks = givens.filter((g) => g === null).length;
      expect(blanks).toBeGreaterThanOrEqual(3);
      expect(countSudokuSolutions(givens, n)).toBe(1);
    }
  });
  it('grows from 4×4 to 6×6 with more blanks', () => {
    const size = DIFFICULTIES.map((d) => { const p = puzzleForLevel('sudoku', d, 0).payload; return p.kind === 'sudoku' ? p.data.n : 0; });
    expect(size).toEqual([4, 4, 4, 6, 6]);
  });
});

describe('connect the dots', () => {
  it('every level has tappable, well-spaced dots with labels in order', () => {
    for (const p of allLevels('dots')) {
      if (p.payload.kind !== 'dots') throw new Error('kind');
      const { points, labels } = p.payload.data;
      expect(points.length).toBe(labels.length);
      expect(points.length).toBeGreaterThanOrEqual(5);
      expect(new Set(labels).size).toBe(labels.length);
      for (const [x, y] of points) { expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(100); expect(y).toBeGreaterThanOrEqual(0); expect(y).toBeLessThanOrEqual(100); }
      for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) {
        expect(Math.hypot(points[i][0] - points[j][0], points[i][1] - points[j][1])).toBeGreaterThanOrEqual(7);
      }
      const nums = labels.map(Number);
      if (nums.every((v) => !Number.isNaN(v))) {
        const step = nums[1] - nums[0];
        expect(step === 0).toBe(false);
        nums.forEach((v, i) => expect(v).toBe(nums[0] + i * step));
      } else {
        expect(labels.join('')).toBe('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.slice(0, labels.length));
      }
    }
  });
});

describe('activity library', () => {
  it('has at least 3,000 distinct activities, and the shown total is up to date', () => {
    const b = activityBreakdown();
    expect(b.total).toBeGreaterThanOrEqual(3000);
    expect(ACTIVITY_TOTAL).toBe(b.total);
    for (const t of b.types) for (const n of t.perDifficulty) expect(n).toBeGreaterThan(0);
  });
  it('no two levels of a type are the same puzzle, even across difficulties', () => {
    for (const c of CATEGORY_IDS) {
      const sigs = DIFFICULTIES.flatMap((d) => levelSeeds(c, d).map((s) => signature(generatePuzzle(c, d, s).payload)));
      expect(new Set(sigs).size).toBe(sigs.length);
    }
  });
  it('levels are fixed: the same level is always the same puzzle, and the list wraps', () => {
    for (const c of CATEGORY_IDS) {
      const a = puzzleForLevel(c, 3, 7), b = puzzleForLevel(c, 3, 7);
      expect(JSON.stringify(a)).toBe(JSON.stringify(b));
      expect(a.level).toBe(8);
      expect(puzzleForLevel(c, 3, 7 + a.levels).id).toBe(a.id);
    }
  });
  it('every puzzle type lives in exactly one world and has a name', () => {
    for (const c of CATEGORY_IDS) {
      expect(WORLDS.filter((w) => categoriesOf(w).includes(c)).length).toBe(1);
      expect(worldFor(c)).toBeTruthy();
      expect(CATEGORY_META[c].name.length).toBeGreaterThan(1);
    }
  });
});

describe('story books', () => {
  it('has at least 12 short books with unique ids, each page in English and Spanish', () => {
    expect(STORIES.length).toBeGreaterThanOrEqual(12);
    expect(new Set(STORIES.map((s) => s.id)).size).toBe(STORIES.length);
    for (const s of STORIES) {
      expect(s.pages.length).toBeGreaterThanOrEqual(4);
      expect(s.pages.length).toBeLessThanOrEqual(6);
      for (const pg of s.pages) { expect(pg.en.length).toBeLessThan(80); expect(pg.es.length).toBeGreaterThan(3); }
    }
  });
});
