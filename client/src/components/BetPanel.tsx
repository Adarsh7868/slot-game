import { money, percent } from '../utils';

const AUTO_COUNTS = [10, 25, 50, 100];

interface Props {
  betCents: number;
  betLevels: number[];
  lines: number;
  onBet: (betCents: number) => void;
  problem: string;
  error: string;
  spinning: boolean;
  autoActive: boolean;
  autoLeft: number;
  onSpin: () => void;
  onAuto: (count: number) => void;
  onStopAuto: () => void;
  rtp: number;
  maxWinMultiplier: number;
}

export function BetPanel(props: Props) {
  const { betCents, betLevels, lines, onBet, problem, error, spinning, autoActive, autoLeft } = props;
  const index = betLevels.indexOf(betCents);
  const locked = spinning || autoActive;

  return (
    <div className="panel bet-panel">
      <div className="field">
        <span>Total bet</span>
        <div className="stepper">
          <button
            className="btn"
            aria-label="Lower bet"
            disabled={locked || index <= 0}
            onClick={() => onBet(betLevels[index - 1])}
          >
            −
          </button>
          <strong className="bet-value">{money(betCents)}</strong>
          <button
            className="btn"
            aria-label="Raise bet"
            disabled={locked || index >= betLevels.length - 1}
            onClick={() => onBet(betLevels[index + 1])}
          >
            +
          </button>
        </div>
        <p className="muted small">
          {lines} lines × {money(betCents / lines)}
        </p>
      </div>

      <button className="btn primary spin-btn" disabled={locked || !!problem} onClick={props.onSpin}>
        {spinning && !autoActive ? 'Spinning...' : 'Spin'}
      </button>

      <div className="field">
        <span>Auto spin</span>
        {autoActive ? (
          <button className="btn stop-btn" onClick={props.onStopAuto}>
            Stop ({autoLeft} left)
          </button>
        ) : (
          <div className="auto">
            {AUTO_COUNTS.map((count) => (
              <button key={count} className="btn" disabled={spinning || !!problem} onClick={() => props.onAuto(count)}>
                {count}
              </button>
            ))}
          </div>
        )}
      </div>

      {(problem || error) && <p className="error">{problem || error}</p>}

      <p className="muted small edge">
        RTP {percent(props.rtp)} · Max win {props.maxWinMultiplier.toLocaleString('en-US')}x
        <br />
        Press Space to spin
      </p>
    </div>
  );
}
