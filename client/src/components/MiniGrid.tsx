import type { Grid } from '../types';
import { SymbolIcon } from './SymbolIcon';

// Small read-only picture of a spin result.
export function MiniGrid({ grid, highlight }: { grid: Grid; highlight?: Set<string> }) {
  const rows = grid[0]?.length ?? 0;
  return (
    <div className="mini-grid" style={{ gridTemplateColumns: `repeat(${grid.length}, 1fr)` }}>
      {Array.from({ length: rows }, (_, row) =>
        grid.map((column, reel) => (
          <span key={`${reel}-${row}`} className={highlight?.has(`${reel}-${row}`) ? 'hit' : ''}>
            <SymbolIcon symbol={column[row]} />
          </span>
        )),
      )}
    </div>
  );
}
