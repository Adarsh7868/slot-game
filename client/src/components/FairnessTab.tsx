import { useState } from 'react';
import { randomSeed } from '../fairness';
import type { GameConfig, RevealedSeed, Seed } from '../types';
import { Verifier } from './Verifier';

interface Props {
  config: GameConfig;
  seed: Seed;
  previousSeed: RevealedSeed | null;
  onRotate: (clientSeed: string) => void;
}

export function FairnessTab({ config, seed, previousSeed, onRotate }: Props) {
  const [clientSeed, setClientSeed] = useState(randomSeed);

  return (
    <div className="fairness">
      <section>
        <h3>Current seeds</h3>
        <p className="muted small">
          The server seed stays secret while you play, but you can see its hash now, so it can't be changed later.
        </p>
        <dl className="kv">
          <dt>Server seed hash</dt>
          <dd>{seed.serverSeedHash}</dd>
          <dt>Client seed</dt>
          <dd>{seed.clientSeed}</dd>
          <dt>Nonce</dt>
          <dd>{seed.nonce}</dd>
        </dl>
        <form
          className="rotate"
          onSubmit={(e) => {
            e.preventDefault();
            onRotate(clientSeed);
            setClientSeed(randomSeed());
          }}
        >
          <input
            className="input"
            aria-label="New client seed"
            value={clientSeed}
            onChange={(e) => setClientSeed(e.target.value)}
            required
            maxLength={64}
            pattern="[!-~]+"
            title="Letters, numbers and symbols, no spaces"
          />
          <button className="btn">Rotate seeds</button>
        </form>
      </section>

      <section>
        <h3>Previous seeds</h3>
        {previousSeed ? (
          <dl className="kv">
            <dt>Server seed</dt>
            <dd>{previousSeed.serverSeed}</dd>
            <dt>Server seed hash</dt>
            <dd>{previousSeed.serverSeedHash}</dd>
            <dt>Client seed</dt>
            <dd>{previousSeed.clientSeed}</dd>
            <dt>Spins made</dt>
            <dd>{previousSeed.nonce}</dd>
          </dl>
        ) : (
          <p className="muted small">Nothing here yet. Rotate your seeds to reveal the current server seed.</p>
        )}
      </section>

      <section className="full">
        <h3>Verify a spin</h3>
        <Verifier
          key={previousSeed?.serverSeed}
          config={config}
          serverSeed={previousSeed?.serverSeed}
          clientSeed={previousSeed?.clientSeed}
        />
      </section>
    </div>
  );
}
