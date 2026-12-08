import { useEffect, useState } from 'react';
import { verifyStops } from '../fairness';
import type { GameConfig } from '../types';
import { evaluateGrid, gridFromStops, multiplierText, winningCells } from '../utils';
import { MiniGrid } from './MiniGrid';

interface Props {
  config: GameConfig;
  serverSeed?: string;
  clientSeed?: string;
  nonce?: number;
  expectedHash?: string;
  expectedStops?: number[];
  expectedMultiplier?: number;
  readOnly?: boolean;
}

type Result = Awaited<ReturnType<typeof verifyStops>>;

export function Verifier(props: Props) {
  const { config } = props;
  const [serverSeed, setServerSeed] = useState(props.serverSeed ?? '');
  const [clientSeed, setClientSeed] = useState(props.clientSeed ?? '');
  const [nonce, setNonce] = useState(String(props.nonce ?? 0));
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    if (!serverSeed || !clientSeed || nonce === '') {
      setResult(null);
      return;
    }
    let cancelled = false;
    verifyStops(
      serverSeed,
      clientSeed,
      Number(nonce),
      config.reels.map((strip) => strip.length),
    ).then(
      (r) => !cancelled && setResult(r),
      () => setResult(null), // Web Crypto needs https or localhost
    );
    return () => {
      cancelled = true;
    };
  }, [serverSeed, clientSeed, nonce, config]);

  const stops = result?.reels.map((r) => r.stop);
  const grid = stops && gridFromStops(config, stops);
  const outcome = grid && evaluateGrid(config, grid);

  return (
    <div>
      {!props.readOnly && (
        <div className="verify-inputs">
          <input
            className="input"
            placeholder="Server seed"
            value={serverSeed}
            onChange={(e) => setServerSeed(e.target.value.trim())}
          />
          <input
            className="input"
            placeholder="Client seed"
            value={clientSeed}
            onChange={(e) => setClientSeed(e.target.value.trim())}
          />
          <input
            className="input"
            placeholder="Nonce"
            inputMode="numeric"
            value={nonce}
            onChange={(e) => setNonce(e.target.value.replace(/\D/g, ''))}
          />
        </div>
      )}

      {result && stops && grid && outcome ? (
        <>
          <dl className="kv">
            <dt>SHA-256(server seed)</dt>
            <dd>
              {result.hash} {props.expectedHash && <Check ok={result.hash === props.expectedHash} />}
            </dd>
            {result.reels.map((r, reel) => (
              <Reel key={reel} reel={reel} hmac={r.hmac} float={r.float} stop={r.stop} length={config.reels[reel].length} />
            ))}
            <dt>Stops</dt>
            <dd>
              <strong>{stops.join(', ')}</strong>{' '}
              {props.expectedStops && <Check ok={stops.join() === props.expectedStops.join()} />}
            </dd>
            <dt>Win</dt>
            <dd>
              <strong>{outcome.multiplier > 0 ? multiplierText(outcome.multiplier) : 'none'}</strong>{' '}
              {props.expectedMultiplier !== undefined && <Check ok={outcome.multiplier === props.expectedMultiplier} />}
            </dd>
          </dl>
          <MiniGrid grid={grid} highlight={winningCells(config, grid, outcome.lineWins)} />
        </>
      ) : (
        <p className="muted small">Enter a revealed server seed, a client seed and a nonce.</p>
      )}
    </div>
  );
}

function Reel(props: { reel: number; hmac: string; float: number; stop: number; length: number }) {
  return (
    <>
      <dt>
        Reel {props.reel + 1}: HMAC(…-{props.reel})
      </dt>
      <dd>
        {props.hmac}
        <br />
        <span className="muted">
          {props.float.toFixed(10)} × {props.length} → stop {props.stop}
        </span>
      </dd>
    </>
  );
}

function Check({ ok }: { ok: boolean }) {
  return <span className={ok ? 'win' : 'lose'}>{ok ? '✓ matches' : '✗ does not match'}</span>;
}
