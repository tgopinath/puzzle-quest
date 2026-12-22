import { useEffect, useState } from 'react';
import { sfx } from '../audio';
import type { SpotData } from '../core/generators';
import type { GameApi } from './shared';

/** Fit two grids: side by side on wide screens, one above the other on phones. */
function useSpotCell(cols: number, rows: number) {
  const calc = () => {
    const w = window.innerWidth, h = window.innerHeight;
    const side = w >= 640;
    const availW = side ? (Math.min(w, 1000) - 72) / 2 : Math.min(w, 520) - 40;
    const availH = side ? h - 260 : (h - 300) / 2;
    return Math.max(34, Math.floor(Math.min(availW / cols, availH / rows, 84)));
  };
  const [cell, setCell] = useState(calc);
  useEffect(() => {
    const on = () => setCell(calc());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cols, rows]);
  return cell;
}

export default function Spot({ data, api }: { data: SpotData; api: GameApi }) {
  const { cols, rows, left, right, diffs } = data;
  const [found, setFound] = useState<Set<number>>(new Set());
  const [miss, setMiss] = useState<number | null>(null);
  const [hint, setHint] = useState<number | null>(null);
  const cell = useSpotCell(cols, rows);

  useEffect(() => {
    if (!api.hintTick) return;
    const next = diffs.find((i) => !found.has(i));
    if (next === undefined) return;
    setHint(next);
    const t = setTimeout(() => setHint(null), 2200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api.hintTick]);

  const tap = (i: number) => {
    if (api.paused || found.has(i)) return;
    if (diffs.includes(i)) {
      sfx.place();
      const f = new Set(found).add(i);
      setFound(f);
      if (hint === i) setHint(null);
      api.progress(f.size, diffs.length);
      if (f.size === diffs.length) setTimeout(api.solved, 600);
    } else {
      sfx.wrong();
      api.mistake();
      setMiss(i);
      setTimeout(() => setMiss((m) => (m === i ? null : m)), 450);
    }
  };

  const grid = (cells: string[], side: 'a' | 'b') => (
    <div
      className="spot-grid"
      style={{ gridTemplateColumns: `repeat(${cols}, ${cell}px)`, gridAutoRows: `${cell}px`, fontSize: Math.round(cell * 0.62) }}
      role="group"
      aria-label={side === 'a' ? 'First picture' : 'Second picture'}
    >
      {cells.map((e, i) => (
        <button
          key={i}
          className={`spot-cell${found.has(i) ? ' found' : ''}${miss === i ? ' shake' : ''}${hint === i ? ' glow' : ''}`}
          onClick={() => tap(i)}
          aria-label={found.has(i) ? `Found: ${e}` : e}
        >
          {e}
        </button>
      ))}
    </div>
  );

  return (
    <div className="spot">
      <div className="spot-count" aria-live="polite">
        {diffs.map((d, k) => <span key={d} className={`spot-dot${k < found.size ? ' on' : ''}`} aria-hidden>{k < found.size ? '✔' : ''}</span>)}
        <span className="subtle">{found.size} of {diffs.length} found</span>
      </div>
      <div className="spot-pair">
        {grid(left, 'a')}
        {grid(right, 'b')}
      </div>
      {api.guidance === 'strong' && <p className="subtle center-text">Look at each row in both pictures. Tap anything that is not the same!</p>}
    </div>
  );
}
