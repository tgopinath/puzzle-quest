import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { sfx } from '../audio';
import type { DotsData } from '../core/generators';
import { useBoardSize } from './useBoardSize';
import type { GameApi } from './shared';

const article = (w: string) => (/^[aeiou]/i.test(w) ? 'an' : 'a');
const HIT = 7; // touch radius around a dot, in board units (board is 100 wide)

/** Tap the dots in order, or slide a finger from dot to dot. */
export default function Dots({ data, api }: { data: DotsData; api: GameApi }) {
  const { points, labels } = data;
  const [done, setDone] = useState(1); // the first dot starts connected
  const [bad, setBad] = useState<number | null>(null);
  const [hint, setHint] = useState(false);
  const pressed = useRef(false);
  const svg = useRef<SVGSVGElement>(null);
  const size = useBoardSize(0.56, 500);
  const complete = done >= points.length;
  const cx = points.reduce((s, p) => s + p[0], 0) / points.length;
  const cy = points.reduce((s, p) => s + p[1], 0) / points.length;

  useEffect(() => { api.progress(0, points.length - 1); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!api.hintTick) return;
    setHint(true);
    const t = setTimeout(() => setHint(false), 2500);
    return () => clearTimeout(t);
  }, [api.hintTick]);

  const toBoard = (e: RPointerEvent) => {
    const el = svg.current;
    const m = el?.getScreenCTM();
    if (!el || !m) return null;
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return [pt.x, pt.y] as const;
  };
  const nearest = (x: number, y: number) => {
    let best = -1, dist = HIT;
    points.forEach(([px, py], i) => { const d = Math.hypot(px - x, py - y); if (d < dist) { dist = d; best = i; } });
    return best;
  };

  const reach = (i: number, tapped: boolean) => {
    if (api.paused || complete || i < 0) return;
    if (i === done) {
      sfx.place();
      const n = done + 1;
      setDone(n);
      setHint(false);
      api.progress(n - 1, points.length - 1);
      if (n >= points.length) setTimeout(api.solved, 900);
    } else if (tapped && i > done) {
      sfx.wrong();
      api.mistake();
      setBad(i);
      setTimeout(() => setBad((b) => (b === i ? null : b)), 450);
    }
  };

  const onDown = (e: RPointerEvent<SVGSVGElement>) => {
    const p = toBoard(e);
    if (!p) return;
    pressed.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    reach(nearest(p[0], p[1]), true);
  };
  const onMove = (e: RPointerEvent<SVGSVGElement>) => {
    if (!pressed.current) return;
    const p = toBoard(e);
    if (p) reach(nearest(p[0], p[1]), false);
  };
  const onUp = () => { pressed.current = false; };

  const path = points.slice(0, done).map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join(' ') + (complete ? ' Z' : '');
  const showNext = !complete && (hint || api.guidance === 'strong');

  return (
    <div className="dots">
      <svg
        ref={svg}
        className="dots-board"
        viewBox="-8 -8 116 116"
        width={size}
        height={size}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        role="img"
        aria-label={complete ? `You drew ${article(data.figure)} ${data.figure}!` : `Connect the dots. Next: ${labels[done]}`}
      >
        {complete && <path d={path} fill={data.color} opacity={0.35} className="dots-fill" />}
        <path d={path} fill="none" stroke="#5B4BDB" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
        {complete && <text x={cx} y={cy} fontSize={26} textAnchor="middle" dominantBaseline="central" className="dots-reveal">{data.emoji}</text>}
        {points.map(([x, y], i) => {
          // put the number just outside the outline
          const dx = x - cx, dy = y - cy, len = Math.hypot(dx, dy) || 1;
          const lx = x + (dx / len) * 5.8, ly = y + (dy / len) * 5.8;
          const state = i < done ? 'on' : i === done ? 'next' : 'off';
          return (
            <g key={i} className={`dot ${state}${bad === i ? ' bad' : ''}${showNext && i === done ? ' pulse' : ''}`}>
              <circle cx={x} cy={y} r={HIT} fill="transparent" />
              <circle cx={x} cy={y} r={2.3} className="dot-core" />
              {!complete && <text x={lx} y={ly} fontSize={labels[i].length > 2 ? 4.2 : 5} textAnchor="middle" dominantBaseline="central" className="dot-label">{labels[i]}</text>}
            </g>
          );
        })}
      </svg>
      <p className="subtle center-text">{complete ? `It’s ${article(data.figure)} ${data.figure}! ${data.emoji}` : `${data.rule}. Next: ${labels[done]}`}</p>
    </div>
  );
}
