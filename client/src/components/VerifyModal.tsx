import { useEffect } from 'react';
import type { GameConfig, Spin } from '../types';
import { money, multiplierText, winningCells } from '../utils';
import { MiniGrid } from './MiniGrid';
import { Verifier } from './Verifier';

interface Props {
  config: GameConfig;
  spin: Spin;
  onClose: () => void;
  onRotate: () => void;
}

export function VerifyModal({ config, spin, onClose, onRotate }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const won = spin.payoutCents > 0;

  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>Verify spin</h3>
          <button className="link" onClick={onClose}>
            Close
          </button>
        </div>

        <p>
          Bet {money(spin.betCents)},{' '}
          {won ? (
            <>
              won <strong className="win">{money(spin.payoutCents)}</strong> ({multiplierText(spin.multiplier)})
            </>
          ) : (
            <strong className="lose">no win</strong>
          )}
          .
        </p>

        {spin.serverSeed ? (
          <Verifier
            readOnly
            config={config}
            serverSeed={spin.serverSeed}
            clientSeed={spin.clientSeed}
            nonce={spin.nonce}
            expectedHash={spin.serverSeedHash}
            expectedStops={spin.stops}
            expectedMultiplier={spin.multiplier}
          />
        ) : (
          <>
            <MiniGrid grid={spin.grid} highlight={winningCells(config, spin.grid, spin.lineWins)} />
            <dl className="kv">
              <dt>Server seed hash</dt>
              <dd>{spin.serverSeedHash}</dd>
              <dt>Client seed</dt>
              <dd>{spin.clientSeed}</dd>
              <dt>Nonce</dt>
              <dd>{spin.nonce}</dd>
              <dt>Stops</dt>
              <dd>{spin.stops.join(', ')}</dd>
            </dl>
            <p className="muted small">
              The server seed for this spin is still secret because you're still playing with it. Rotate your seeds to
              reveal it and check the spin.
            </p>
            <button className="btn primary" onClick={onRotate}>
              Rotate seeds
            </button>
          </>
        )}
      </div>
    </div>
  );
}
