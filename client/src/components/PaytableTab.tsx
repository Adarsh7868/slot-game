import type { GameConfig, LineSymbol } from '../types';
import { money, percent } from '../utils';
import { LINE_COLORS } from './SlotMachine';
import { SYMBOL_NAMES, SymbolIcon } from './SymbolIcon';

const ORDER: LineSymbol[] = ['wild', 'seven', 'diamond', 'bell', 'grapes', 'orange', 'lemon', 'cherry'];

export function PaytableTab({ config, betCents }: { config: GameConfig; betCents: number }) {
  const lines = config.paylines.length;
  const lineBet = betCents / lines;

  return (
    <div className="paytable">
      <p className="muted small">
        Wins at your current bet of {money(betCents)} ({lines} lines × {money(lineBet)}). Lines pay left to right from
        the first reel, and only the highest win on each line counts.
      </p>

      <div className="pays">
        {ORDER.map((symbol) => (
          <div key={symbol} className="pay-card">
            <div className="pay-symbol">
              <SymbolIcon symbol={symbol} />
            </div>
            <div>
              <strong>{SYMBOL_NAMES[symbol]}</strong>
              {[2, 1, 0].map((i) => (
                <div key={i} className="pay-row">
                  <span>{i + 3}</span> {money(config.linePays[symbol][i] * lineBet)}
                </div>
              ))}
              {symbol === 'wild' && <p className="muted small">Stands in for every symbol except ⭐.</p>}
            </div>
          </div>
        ))}
        <div className="pay-card">
          <div className="pay-symbol">
            <SymbolIcon symbol="scatter" />
          </div>
          <div>
            <strong>Scatter</strong>
            {[2, 1, 0].map((i) => (
              <div key={i} className="pay-row">
                <span>{i + 3}</span> {money(config.scatterPays[i] * betCents)}
              </div>
            ))}
            <p className="muted small">Pays anywhere on the screen, × total bet.</p>
          </div>
        </div>
      </div>

      <h4>Paylines</h4>
      <div className="lines">
        {config.paylines.map((rows, line) => (
          <div key={line} className="line-card">
            <div className="line-grid" style={{ gridTemplateColumns: `repeat(${rows.length}, 1fr)` }}>
              {Array.from({ length: config.rows }, (_, row) =>
                rows.map((lineRow, reel) => (
                  <span
                    key={`${reel}-${row}`}
                    style={lineRow === row ? { background: LINE_COLORS[line % LINE_COLORS.length] } : undefined}
                  />
                )),
              )}
            </div>
            <span className="muted small">{line + 1}</span>
          </div>
        ))}
      </div>

      <h4>Return to player</h4>
      <p className="muted small">
        The machine pays back {percent(config.rtp)} of everything bet in the long run: {percent(config.lineRtp)} from
        line wins and {percent(config.scatterRtp)} from scatters. This is calculated exactly from the reel strips
        below, not estimated. The biggest possible win is {config.maxWinMultiplier.toLocaleString('en-US')}× the bet.
      </p>
      <div className="strips">
        {config.reels.map((strip, reel) => (
          <div key={reel} className="strip">
            <span className="muted small">Reel {reel + 1}</span>
            <div>
              {strip.map((symbol, i) => (
                <SymbolIcon key={i} symbol={symbol} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
