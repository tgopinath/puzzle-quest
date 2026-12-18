import { describe, expect, it } from 'vitest';
import { generatePuzzle } from './generators';
import { STORIES, WORDS } from './letters';
import type { Difficulty } from './types';

describe('Letter Land', () => {
  it('every level makes valid rounds: the answer is one of the options, options are unique', () => {
    for (const d of [1, 2, 3, 4, 5] as Difficulty[]) {
      for (let s = 0; s < 60; s++) {
        const p = generatePuzzle('letters', d, `t${d}-${s}`);
        expect(p.payload.kind).toBe('letters');
        if (p.payload.kind !== 'letters') continue;
        for (const r of p.payload.data.rounds) {
          const keys = r.options.map((o) => o.key);
          expect(new Set(keys).size).toBe(keys.length);
          expect(keys).toContain(r.answer);
        }
      }
    }
  });
  it('the missing letter really is missing from the shown word', () => {
    for (let s = 0; s < 40; s++) {
      const p = generatePuzzle('letters', 4, `m${s}`);
      if (p.payload.kind !== 'letters') continue;
      for (const r of p.payload.data.rounds) expect(r.prompt).toContain('_');
    }
  });
  it('words and stories have Spanish', () => {
    for (const w of WORDS) expect(w.es.length).toBeGreaterThan(2);
    for (const s of STORIES) for (const pg of s.pages) { expect(pg.en.length).toBeGreaterThan(3); expect(pg.es.length).toBeGreaterThan(3); }
  });
});
