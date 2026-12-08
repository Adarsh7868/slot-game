import { useEffect, useRef, useState } from 'react';
import { ApiError, api, setPlayerId } from './api';
import type { GameConfig, RevealedSeed, Seed, Spin, Stats } from './types';

// Reel i spins for reelMs(i); they stop one after another, left to right.
const REEL_BASE_MS = 650;
const REEL_STAGGER_MS = 220;
export const reelMs = (reel: number) => REEL_BASE_MS + REEL_STAGGER_MS * reel;
const AUTO_PAUSE_MS = 350; // breather between auto spins (longer after a win)

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const newRequestId = () => crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now();

export function useSlotGame() {
  const [config, setConfig] = useState<GameConfig | null>(null);
  const [balance, setBalance] = useState(0);
  const [seed, setSeed] = useState<Seed | null>(null);
  const [previousSeed, setPreviousSeed] = useState<RevealedSeed | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [spins, setSpins] = useState<Spin[]>([]);
  const [lastSpin, setLastSpin] = useState<Spin | null>(null);
  const [landed, setLanded] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [autoLeft, setAutoLeft] = useState(0);
  const [autoActive, setAutoActive] = useState(false);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const started = useRef(false);
  const auto = useRef(0);

  async function startSession(id: string | null) {
    const session = await api.session(id);
    localStorage.setItem('slotsPlayerId', session.playerId);
    setPlayerId(session.playerId);
    setBalance(session.balanceCents);
    setSeed(session.seed);
    setPreviousSeed(session.previousSeed);
    setStats(session.stats);
    setSpins((await api.spins()).spins);
  }

  useEffect(() => {
    if (started.current) return; // StrictMode runs effects twice in dev
    started.current = true;
    Promise.all([api.config(), startSession(localStorage.getItem('slotsPlayerId'))])
      .then(([cfg]) => setConfig(cfg))
      .catch((err) => setLoadError(err.message));
  }, []);

  async function handleError(err: unknown) {
    if (err instanceof ApiError && err.code === 'SESSION_EXPIRED') {
      // The server keeps players in memory, so a restart forgets us.
      try {
        await startSession(null);
        setLastSpin(null);
        setError('The server restarted, so you got a new demo balance.');
      } catch {
        setError('Could not reach the server');
      }
    } else {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    }
  }

  // Returns the spin, or null if it failed.
  async function spin(betCents: number) {
    if (!config) return null;
    setSpinning(true);
    setError('');
    try {
      const res = await api.spin({ requestId: newRequestId(), betCents });
      setLanded(false);
      setLastSpin(res.spin);
      setBalance((b) => b - betCents); // the stake leaves straight away...
      await wait(reelMs(config.reels.length - 1) + 50); // let every reel stop
      setLanded(true);
      setBalance(res.balanceCents); // ...and the win arrives when the reels stop
      setSeed(res.seed);
      setStats(res.stats);
      setSpins((prev) => [res.spin, ...prev].slice(0, 100));
      return res.spin;
    } catch (err) {
      await handleError(err);
      return null;
    } finally {
      setSpinning(false);
    }
  }

  async function startAuto(count: number, betCents: number) {
    auto.current = count;
    setAutoLeft(count);
    setAutoActive(true);
    while (auto.current > 0) {
      auto.current--;
      setAutoLeft(auto.current);
      const result = await spin(betCents);
      if (!result) break;
      if (auto.current > 0) await wait(AUTO_PAUSE_MS + (result.payoutCents > 0 ? 600 : 0));
    }
    stopAuto();
  }

  function stopAuto() {
    auto.current = 0;
    setAutoLeft(0);
    setAutoActive(false);
  }

  async function rotateSeeds(clientSeed: string) {
    try {
      const res = await api.rotateSeeds(clientSeed);
      setPreviousSeed(res.previousSeed);
      setSeed(res.seed);
      // spins made with the old seeds can be verified now
      setSpins((prev) =>
        prev.map((s) =>
          s.serverSeedHash === res.previousSeed.serverSeedHash ? { ...s, serverSeed: res.previousSeed.serverSeed } : s,
        ),
      );
    } catch (err) {
      await handleError(err);
    }
  }

  async function refill() {
    try {
      setBalance((await api.refill()).balanceCents);
    } catch (err) {
      await handleError(err);
    }
  }

  return {
    config,
    balance,
    seed,
    previousSeed,
    stats,
    spins,
    lastSpin,
    landed,
    spinning,
    autoLeft,
    autoActive,
    error,
    loadError,
    spin,
    startAuto,
    stopAuto,
    rotateSeeds,
    refill,
  };
}
