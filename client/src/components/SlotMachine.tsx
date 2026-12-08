import { useEffect, useRef, useState } from 'react';
import type { GameConfig, Spin } from '../types';
import { reelMs } from '../useSlotGame';
import { money, multiplierText, winningCells } from '../utils';
import { Reel } from './Reel';
import { SymbolIcon } from './SymbolIcon';

export const LINE_COLORS = [
  '#ffcf4a', '#4f9dff', '#ff5c7a', '#3ddc84', '#c77dff',
  '#ff9f43', '#2ed1d1', '#f368e0', '#a3e635', '#f87171',
];

interface Props {
  config: GameConfig;
  lastSpin: Spin | null;
  landed: boolean;
}

const BIG_WIN = 20; // × bet

export function SlotMachine({ config, lastSpin, landed }: Props) {
  const rows = config.rows;
  const reelCount = config.reels.length;
  const lines = config.paylines.length;
  const stops = lastSpin?.stops ?? config.reels.map(() => 0);

  const won = !!lastSpin && landed && lastSpin.payoutCents > 0;
  const cells = won ? winningCells(config, lastSpin.grid, lastSpin.lineWins) : null;
  const shownWin = useCountUp(won ? lastSpin.payoutCents : 0, won ? 900 : 0);

  let banner = <span className="muted">{lines} lines · Wild substitutes · 3+ ⭐ pay anywhere</span>;
  if (lastSpin && !landed) banner = <span className="muted">Good luck!</span>;
  else if (lastSpin && won)
    banner = (
      <span className={`win-amount ${lastSpin.multiplier >= BIG_WIN ? 'big' : ''}`}>
        {lastSpin.multiplier >= BIG_WIN ? 'BIG WIN ' : 'WIN '}
        {money(Math.round(shownWin))}
        <small> ({multiplierText(lastSpin.multiplier)})</small>
      </span>
    );
  else if (lastSpin) banner = <span className="muted">No win this time</span>;

  return (
    <div className="panel machine">
      <div className="reels-frame">
        <div className="reels" style={{ aspectRatio: `${reelCount} / ${rows}` }}>
          {config.reels.map((strip, reel) => (
            <Reel
              key={reel}
              strip={strip}
              stop={stops[reel]}
              rows={rows}
              spinId={lastSpin?.id ?? null}
              durationMs={reelMs(reel)}
              winRows={
                cells && new Set(Array.from({ length: rows }, (_, row) => row).filter((row) => cells.has(`${reel}-${row}`)))
              }
            />
          ))}
        </div>

        {won && (
          <svg className="paylines" viewBox={`0 0 ${reelCount * 100} ${rows * 100}`} preserveAspectRatio="none">
            {lastSpin.lineWins.map((w) => (
              <polyline
                key={w.line}
                points={config.paylines[w.line].map((row, reel) => `${reel * 100 + 50},${row * 100 + 50}`).join(' ')}
                stroke={LINE_COLORS[w.line % LINE_COLORS.length]}
              />
            ))}
          </svg>
        )}
      </div>

      <div className="win-bar">{banner}</div>

      {won && (
        <ul className="win-list">
          {lastSpin.lineWins.map((w) => (
            <li key={w.line}>
              <span className="line-dot" style={{ background: LINE_COLORS[w.line % LINE_COLORS.length] }} />
              Line {w.line + 1}: {w.count} × <SymbolIcon symbol={w.symbol} />
              <strong>{money((w.pay * lastSpin.betCents) / lines)}</strong>
            </li>
          ))}
          {lastSpin.scatterPay > 0 && (
            <li>
              <span className="line-dot" />
              Scatter: {lastSpin.scatterCount} × <SymbolIcon symbol="scatter" />
              <strong>{money(lastSpin.scatterPay * lastSpin.betCents)}</strong>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

// Counts the win up from 0.
function useCountUp(value: number, ms: number) {
  const [shown, setShown] = useState(value);
  const frame = useRef(0);

  useEffect(() => {
    const start = performance.now();
    const tick = (now: number) => {
      const t = ms > 0 ? Math.min(1, (now - start) / ms) : 1;
      setShown(value * (1 - (1 - t) ** 3));
      if (t < 1) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
  }, [value, ms]);

  return shown;
}
