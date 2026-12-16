import { useMemo, useState } from 'react';
import { LEVELS } from '../core/difficulty';
import { generatePuzzle, N, E, S, W, type ChoiceData, type ChoiceRound, type Item, type MazeData } from '../core/generators';
import type { Child, Difficulty } from '../core/types';

// Printable activity sheets: mazes plus number and logic questions, made by the same seeded
// generators the app uses. A new seed gives a fresh sheet; nothing leaves the device.

const itemText = (i: Item) => i.emoji ?? i.text ?? i.label;

function MazeSvg({ m, size = 300 }: { m: MazeData; size?: number }) {
  const c = size / Math.max(m.w, m.h);
  const lines: string[] = [];
  m.walls.forEach((w, i) => {
    const x = (i % m.w) * c, y = Math.floor(i / m.w) * c;
    if (w & N) lines.push(`M${x} ${y}h${c}`);
    if (w & W) lines.push(`M${x} ${y}v${c}`);
    if (w & S) lines.push(`M${x} ${y + c}h${c}`);
    if (w & E) lines.push(`M${x + c} ${y}v${c}`);
  });
  const at = (i: number) => [(i % m.w) * c + c / 2, Math.floor(i / m.w) * c + c / 2];
  const mark = (i: number, t: string) => { const [x, y] = at(i); return <text key={t + i} x={x} y={y + c * 0.18} fontSize={c * 0.55} textAnchor="middle">{t}</text>; };
  return (
    <svg viewBox={`-4 -4 ${size + 8} ${size + 8}`} width={size} height={size} role="img" aria-label={`Maze ${m.w} by ${m.h}`}>
      <path d={lines.join('')} stroke="#222" strokeWidth={3} strokeLinecap="round" fill="none" />
      {mark(m.start, '🧭')}{mark(m.goal, '💎')}
      {m.rocks.map((r) => mark(r, '🪨'))}{m.stars.map((s) => mark(s, '⭐'))}
    </svg>
  );
}

function Question({ n, r }: { n: number; r: ChoiceRound }) {
  return (
    <div className="pq-q">
      <p><b>{n}.</b> {r.prompt}</p>
      {r.visual && <p className="pq-vis">{r.visual.map(itemText).join(' ')}</p>}
      {r.sequence && <p className="pq-vis">{r.sequence.map((s) => (s ? itemText(s) : '___')).join('  ')}</p>}
      <p className="pq-opts">{r.options.map((o) => <span key={o.key}>◯ {itemText(o)}</span>)}</p>
    </div>
  );
}

export function PrintablesTab({ child }: { child: Child }) {
  const [level, setLevel] = useState<Difficulty>(2);
  const [seed, setSeed] = useState(() => String(Date.now() % 100000));
  const sheet = useMemo(() => {
    const mazes = [0, 1].map((i) => (generatePuzzle('maze', level, `print-${seed}-m${i}`).payload as { data: MazeData }).data);
    const pick = (cat: 'number' | 'logic') => ((generatePuzzle(cat, level, `print-${seed}-${cat}`, { ageGroup: child.ageGroup }).payload as { data: ChoiceData }).data.rounds);
    // logic rounds with shapes/colours only don't print well in plain text; keep the ones that do
    const qs = [...pick('number'), ...pick('logic')].filter((r) => [...r.options, ...(r.visual ?? []), ...(r.sequence ?? []).filter(Boolean) as Item[]].every((i) => i.emoji || i.text)).slice(0, 6);
    return { mazes, qs };
  }, [level, seed, child.ageGroup]);

  return (
    <div className="col" style={{ gap: 16 }}>
      <div className="card pad no-print">
        <h2>🖨️ Printable puzzles</h2>
        <p className="muted">A sheet of mazes and number and thinking questions for {child.name}, for car journeys, waiting rooms or screen-free time. Each new sheet is different.</p>
        <div className="row wrap" style={{ gap: 8, marginTop: 12 }}>
          {([1, 2, 3, 4, 5] as Difficulty[]).map((d) => <button key={d} className={`btn sm ${level === d ? '' : 'ghost'}`} onClick={() => setLevel(d)}>{LEVELS[d].name}</button>)}
        </div>
        <div className="row wrap" style={{ gap: 8, marginTop: 12 }}>
          <button className="btn" onClick={() => window.print()}>Print this sheet</button>
          <button className="btn ghost" onClick={() => setSeed(String(Math.floor(Math.random() * 100000)))}>New sheet</button>
        </div>
      </div>
      <div className="print-sheet card pad">
        <div className="pq-head"><h2>Puzzle Quest · {child.name}</h2><span>{LEVELS[level].name} · sheet {seed}</span></div>
        <div className="pq-mazes">
          {sheet.mazes.map((m, i) => <figure key={i}><MazeSvg m={m} size={260} /><figcaption>Maze {i + 1}: draw a path from 🧭 to 💎{m.rocks.length ? ', going round the rocks' : ''}{m.stars.length ? ' and picking up the stars' : ''}.</figcaption></figure>)}
        </div>
        <div className="pq-qs">{sheet.qs.map((r, i) => <Question key={i} n={i + 1} r={r} />)}</div>
        <p className="pq-key">Answers: {sheet.qs.map((r, i) => `${i + 1}. ${itemText(r.options.find((o) => o.key === r.answer) ?? r.options[0])}`).join('   ')}</p>
      </div>
    </div>
  );
}
