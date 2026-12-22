import { useEffect, useState } from 'react';
import { sfx } from '../audio';
import { sudokuFits } from '../core/activities';
import type { SudokuData } from '../core/generators';
import { useBoardSize } from './useBoardSize';
import type { GameApi } from './shared';

export default function Sudoku({ data, api }: { data: SudokuData; api: GameApi }) {
  const { n, boxW, boxH, symbols, givens, solution } = data;
  const [grid, setGrid] = useState<(number | null)[]>(() => givens.slice());
  const firstEmpty = (g: (number | null)[], from = 0) => {
    for (let k = 0; k < g.length; k++) { const i = (from + k) % g.length; if (g[i] === null) return i; }
    return -1;
  };
  const [sel, setSel] = useState<number>(() => firstEmpty(givens));
  const [bad, setBad] = useState<number | null>(null);
  const [hint, setHint] = useState<number | null>(null);
  const board = useBoardSize(0.48, 420);
  const blanks = givens.filter((g) => g === null).length;

  useEffect(() => {
    if (!api.hintTick) return;
    const i = sel >= 0 && grid[sel] === null ? sel : firstEmpty(grid);
    if (i < 0) return;
    setSel(i);
    setHint(solution[i]);
    const t = setTimeout(() => setHint(null), 2500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api.hintTick]);

  const put = (v: number) => {
    if (api.paused || sel < 0 || grid[sel] !== null) return;
    if (solution[sel] === v) {
      sfx.place();
      const g = grid.slice();
      g[sel] = v;
      setGrid(g);
      setHint(null);
      const done = blanks - g.filter((x) => x === null).length;
      api.progress(done, blanks);
      const next = firstEmpty(g, sel + 1);
      setSel(next);
      if (next < 0) setTimeout(api.solved, 600);
    } else {
      sfx.wrong();
      api.mistake();
      setBad(v);
      setTimeout(() => setBad(null), 450);
    }
  };

  const cell = Math.floor(board / n);
  const fs = Math.round(cell * (symbols[0].length <= 1 ? 0.5 : 0.56));
  return (
    <div className="sdk">
      <div className="sdk-grid" style={{ gridTemplateColumns: `repeat(${n}, ${cell}px)`, gridAutoRows: `${cell}px`, fontSize: fs }} role="grid" aria-label={`${n} by ${n} picture sudoku`}>
        {grid.map((v, i) => {
          const r = Math.floor(i / n), c = i % n;
          const cls = [
            'sdk-cell',
            givens[i] !== null ? 'given' : v !== null ? 'filled' : 'empty',
            sel === i ? 'sel' : '',
            c % boxW === boxW - 1 && c < n - 1 ? 'bx' : '',
            r % boxH === boxH - 1 && r < n - 1 ? 'by' : '',
          ].join(' ');
          return (
            <button key={i} className={cls} role="gridcell" onClick={() => { if (givens[i] === null && v === null) setSel(i); }} aria-label={v !== null ? symbols[v] : `Empty, row ${r + 1} column ${c + 1}`} aria-selected={sel === i}>
              {v !== null ? symbols[v] : ''}
            </button>
          );
        })}
      </div>
      <div className="sdk-pal" role="group" aria-label="Pick a picture">
        {symbols.map((s, v) => {
          const clash = api.guidance === 'strong' && sel >= 0 && !sudokuFits(grid, n, sel, v);
          return (
            <button key={v} className={`sdk-sym${bad === v ? ' shake' : ''}${hint === v ? ' glow' : ''}${clash ? ' dim' : ''}`} onClick={() => put(v)} aria-label={s}>
              {s}
            </button>
          );
        })}
      </div>
      <p className="subtle center-text">Tap an empty square, then tap the picture that fits.</p>
    </div>
  );
}
