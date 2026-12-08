export type SymbolId = 'cherry' | 'lemon' | 'orange' | 'grapes' | 'bell' | 'diamond' | 'seven' | 'wild' | 'scatter';
export type LineSymbol = Exclude<SymbolId, 'scatter'>;
export type Grid = SymbolId[][]; // grid[reel][row]

export interface GameConfig {
  betLevelsCents: number[];
  maxProfitCents: number;
  startingBalanceCents: number;
  rows: number;
  reels: SymbolId[][];
  paylines: number[][];
  linePays: Record<LineSymbol, [number, number, number]>; // × line bet, for 3/4/5
  scatterPays: [number, number, number]; // × total bet, for 3/4/5
  maxWinMultiplier: number;
  rtp: number;
  lineRtp: number;
  scatterRtp: number;
}

export interface Seed {
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
}

export interface RevealedSeed extends Seed {
  serverSeed: string;
}

export interface Stats {
  spins: number;
  wins: number;
  wageredCents: number;
  paidOutCents: number;
  biggestWinCents: number;
}

export interface LineWin {
  line: number;
  symbol: LineSymbol;
  count: number;
  pay: number; // × line bet
}

export interface Spin {
  id: string;
  createdAt: string;
  betCents: number;
  stops: number[];
  grid: Grid;
  lineWins: LineWin[];
  scatterCount: number;
  scatterPay: number;
  multiplier: number; // total win ÷ total bet
  payoutCents: number;
  profitCents: number;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  serverSeed: string | null; // null until the seed pair is rotated
}

export interface Session {
  playerId: string;
  balanceCents: number;
  seed: Seed;
  previousSeed: RevealedSeed | null;
  stats: Stats;
}
