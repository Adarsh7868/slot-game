import { randomUUID } from 'node:crypto';
import type { LineWin } from './game/slots.js';
import { createSeedPair } from './seeds.js';

// Everything lives in memory, so it resets when the server restarts.

export interface SeedPair {
  serverSeed: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number; // number of spins made with this pair so far
  revealed: boolean;
}

export interface Spin {
  id: string;
  requestId: string;
  createdAt: string;
  betCents: number;
  stops: number[]; // one per reel
  lineWins: LineWin[];
  scatterCount: number;
  scatterPay: number;
  winLineUnits: number;
  payoutCents: number;
  seed: SeedPair;
  nonce: number;
}

export interface Stats {
  spins: number;
  wins: number; // spins that paid anything
  wageredCents: number;
  paidOutCents: number;
  biggestWinCents: number;
}

export interface Player {
  id: string;
  balanceCents: number;
  seed: SeedPair;
  previousSeed: SeedPair | null;
  spins: Spin[]; // newest first
  transactions: Set<string>; // wallet tx ids already processed
  stats: Stats;
}

export type Store = Map<string, Player>;

export function createPlayer(balanceCents: number): Player {
  return {
    id: randomUUID(),
    balanceCents,
    seed: createSeedPair(),
    previousSeed: null,
    spins: [],
    transactions: new Set(),
    stats: { spins: 0, wins: 0, wageredCents: 0, paidOutCents: 0, biggestWinCents: 0 },
  };
}
