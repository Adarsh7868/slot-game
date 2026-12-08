import { useEffect, useRef, useState } from 'react';
import { BetPanel } from './components/BetPanel';
import { FairnessTab } from './components/FairnessTab';
import { PaytableTab } from './components/PaytableTab';
import { SlotMachine } from './components/SlotMachine';
import { SpinHistory } from './components/SpinHistory';
import { StatsTab } from './components/StatsTab';
import { VerifyModal } from './components/VerifyModal';
import { randomSeed } from './fairness';
import { useSlotGame } from './useSlotGame';
import { money } from './utils';

type Tab = 'spins' | 'paytable' | 'fairness' | 'stats';

export default function App() {
  const game = useSlotGame();
  const [betCents, setBetCents] = useState(100);
  const [tab, setTab] = useState<Tab>('spins');
  const [verifyId, setVerifyId] = useState<string | null>(null);
  const spaceToSpin = useRef<() => void>(() => {});

  const { config, seed, stats } = game;

  let problem = '';
  if (config) {
    if (betCents * config.maxWinMultiplier - betCents > config.maxProfitCents) {
      problem = `Max profit per spin is ${money(config.maxProfitCents)}`;
    } else if (betCents > game.balance && !game.spinning) problem = 'Not enough balance';
  }
  const canSpin = !!config && !game.spinning && !game.autoActive && !problem;

  useEffect(() => {
    spaceToSpin.current = () => canSpin && game.spin(betCents);
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (e.code !== 'Space' || e.repeat || target.closest('input, button, select, textarea')) return;
      e.preventDefault();
      spaceToSpin.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (game.loadError) {
    return (
      <div className="center">
        <p>Could not connect to the server ({game.loadError}). Is it running?</p>
        <button className="btn" onClick={() => location.reload()}>
          Try again
        </button>
      </div>
    );
  }
  if (!config || !seed || !stats) return <div className="center muted">Loading...</div>;

  const verifySpin = game.spins.find((s) => s.id === verifyId);

  return (
    <div className="app">
      <header className="header">
        <h1>🎰 Fair Slots</h1>
        <div className="balance">
          Balance: <strong>{money(game.balance)}</strong>
          {game.balance < config.startingBalanceCents && !game.spinning && !game.autoActive && (
            <button className="link" onClick={game.refill}>
              Refill
            </button>
          )}
        </div>
      </header>

      <main className="top">
        <BetPanel
          betCents={betCents}
          betLevels={config.betLevelsCents}
          lines={config.paylines.length}
          onBet={setBetCents}
          problem={problem}
          error={game.error}
          spinning={game.spinning}
          autoActive={game.autoActive}
          autoLeft={game.autoLeft}
          onSpin={() => game.spin(betCents)}
          onAuto={(count) => game.startAuto(count, betCents)}
          onStopAuto={game.stopAuto}
          rtp={config.rtp}
          maxWinMultiplier={config.maxWinMultiplier}
        />
        <SlotMachine config={config} lastSpin={game.lastSpin} landed={game.landed} />
      </main>

      <section className="panel">
        <nav className="tabs">
          <button className={tab === 'spins' ? 'active' : ''} onClick={() => setTab('spins')}>
            My spins
          </button>
          <button className={tab === 'paytable' ? 'active' : ''} onClick={() => setTab('paytable')}>
            Paytable
          </button>
          <button className={tab === 'fairness' ? 'active' : ''} onClick={() => setTab('fairness')}>
            Fairness
          </button>
          <button className={tab === 'stats' ? 'active' : ''} onClick={() => setTab('stats')}>
            Stats
          </button>
        </nav>

        {tab === 'spins' && <SpinHistory spins={game.spins} onVerify={setVerifyId} />}
        {tab === 'paytable' && <PaytableTab config={config} betCents={betCents} />}
        {tab === 'fairness' && (
          <FairnessTab config={config} seed={seed} previousSeed={game.previousSeed} onRotate={game.rotateSeeds} />
        )}
        {tab === 'stats' && <StatsTab stats={stats} spins={game.spins} rtp={config.rtp} />}
      </section>

      {verifySpin && (
        <VerifyModal
          config={config}
          spin={verifySpin}
          onClose={() => setVerifyId(null)}
          onRotate={() => game.rotateSeeds(randomSeed())}
        />
      )}
    </div>
  );
}
