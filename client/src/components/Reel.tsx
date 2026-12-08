import { useLayoutEffect, useRef, useState } from 'react';
import type { SymbolId } from '../types';
import { SymbolIcon } from './SymbolIcon';

interface Props {
  strip: SymbolId[];
  stop: number;
  rows: number;
  spinId: string | null; // changes once per spin, starts a new spin
  durationMs: number;
  winRows: Set<number> | null; // rows on this reel that are part of a win, null = no wins to show
}

const visible = (strip: SymbolId[], stop: number, rows: number) =>
  Array.from({ length: rows }, (_, row) => strip[(stop + row) % strip.length]);

// One reel. To spin, it lines up a tall column: the new symbols on top, then
// symbols from the real strip, then the old symbols at the bottom. The column
// starts scrolled to the bottom and slides down until the new symbols show.
export function Reel({ strip, stop, rows, spinId, durationMs, winRows }: Props) {
  const [view, setView] = useState({ id: spinId, stop, cells: visible(strip, stop, rows), phase: 'idle' });
  const column = useRef<HTMLDivElement>(null);

  if (view.id !== spinId) {
    const travel = Math.round(durationMs / 45); // about the same speed on every reel
    const filler = Array.from({ length: travel }, (_, i) => strip[(stop + rows + i) % strip.length]);
    setView({
      id: spinId,
      stop,
      cells: [...visible(strip, stop, rows), ...filler, ...visible(strip, view.stop, rows)],
      phase: 'spinning',
    });
  }

  useLayoutEffect(() => {
    if (view.phase !== 'spinning' || !column.current) return;
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const n = view.cells.length;
    const animation = column.current.animate(
      [{ transform: `translateY(-${((n - rows) / n) * 100}%)` }, { transform: 'translateY(0)' }],
      { duration: reduceMotion ? 0 : durationMs, easing: 'cubic-bezier(0.25, 0.1, 0.2, 1)' },
    );
    const id = view.id;
    animation.onfinish = () =>
      setView((v) => (v.id === id ? { ...v, cells: v.cells.slice(0, rows), phase: 'settled' } : v));
    return () => animation.cancel();
  }, [view.id, view.phase, view.cells.length, rows, durationMs]);

  const showWins = view.phase !== 'spinning' && winRows !== null;

  return (
    <div className={`reel ${view.phase}`}>
      <div className="reel-column" ref={column} style={{ height: `${(view.cells.length / rows) * 100}%` }}>
        {view.cells.map((symbol, i) => (
          <div key={i} className={`cell ${showWins ? (winRows.has(i) ? 'win' : 'dim') : ''}`}>
            <SymbolIcon symbol={symbol} />
          </div>
        ))}
      </div>
    </div>
  );
}
