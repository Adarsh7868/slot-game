import {
  LINES,
  REELS,
  REEL_STRIPS,
  ROWS,
  SYMBOLS,
  evaluateGrid,
  evaluateLine,
  gridFromStops,
  scatterPayFor,
  stopFromFloat,
  type SymbolId,
} from './slots.js';
import type { FloatRng } from './rng.js';

// RTP = sum of P(outcome) × payout(outcome).
//
// Trying all 32^5 ≈ 33.5 million stop combinations would work but is slow, so
// we split the RTP into two exact parts:
//
// Lines: on any payline, the symbol on reel i is just a uniformly random
// position on strip i, and the reels are independent. So every line has the
// same expected pay, and we only need to go through the 9^5 symbol
// combinations, weighted by how often each symbol is on each strip.
// 10 lines × (expected pay per line × line bet) = expected pay × total bet.
//
// Scatters: for each reel, count how many of its stops show 0, 1, 2... scatters
// in the 3-row window, then combine the reels to get P(total scatters = k).

function symbolOdds(reel: number) {
  const strip = REEL_STRIPS[reel];
  const odds = new Map<SymbolId, number>();
  for (const s of strip) odds.set(s, (odds.get(s) ?? 0) + 1 / strip.length);
  return [...odds];
}

export function exactLineRtp() {
  const odds = Array.from({ length: REELS }, (_, reel) => symbolOdds(reel));
  const line: SymbolId[] = [];
  let rtp = 0;
  let hitRate = 0; // chance that one given line wins

  const walk = (reel: number, p: number) => {
    if (reel === REELS) {
      const win = evaluateLine(line);
      if (win) {
        rtp += p * win.pay;
        hitRate += p;
      }
      return;
    }
    for (const [symbol, q] of odds[reel]) {
      line[reel] = symbol;
      walk(reel + 1, p * q);
    }
  };
  walk(0, 1);
  return { rtp, hitRate };
}

// P(k scatters visible), k = 0..REELS*ROWS
export function scatterDistribution() {
  let dist = [1];
  for (const strip of REEL_STRIPS) {
    const perReel = Array<number>(ROWS + 1).fill(0);
    for (let stop = 0; stop < strip.length; stop++) {
      let k = 0;
      for (let row = 0; row < ROWS; row++) if (strip[(stop + row) % strip.length] === 'scatter') k++;
      perReel[k] += 1 / strip.length;
    }
    const next = Array<number>(dist.length + ROWS).fill(0);
    dist.forEach((a, i) => perReel.forEach((b, j) => (next[i + j] += a * b)));
    dist = next;
  }
  return dist;
}

export function exactScatterRtp() {
  return scatterDistribution().reduce((sum, p, k) => sum + p * scatterPayFor(k), 0);
}

export function exactRtp() {
  const lines = exactLineRtp();
  const scatter = exactScatterRtp();
  return { lineRtp: lines.rtp, scatterRtp: scatter, rtp: lines.rtp + scatter, lineHitRate: lines.hitRate };
}

// Share of the RTP paid by each symbol, for the paytable / README.
export function rtpBySymbol() {
  const result: Partial<Record<SymbolId, number>> = {};
  const odds = Array.from({ length: REELS }, (_, reel) => symbolOdds(reel));
  const line: SymbolId[] = [];
  const walk = (reel: number, p: number) => {
    if (reel === REELS) {
      const win = evaluateLine(line);
      if (win) result[win.symbol] = (result[win.symbol] ?? 0) + p * win.pay;
      return;
    }
    for (const [symbol, q] of odds[reel]) {
      line[reel] = symbol;
      walk(reel + 1, p * q);
    }
  };
  walk(0, 1);
  result.scatter = exactScatterRtp();
  return SYMBOLS.map((symbol) => ({ symbol, rtp: result[symbol] ?? 0 }));
}

// Monte Carlo: play `rounds` spins of 1 unit and measure how much comes back.
export function simulate(rounds: number, rng: FloatRng) {
  let paid = 0;
  let paidSquared = 0;
  let hits = 0;
  let maxWin = 0;

  for (let i = 0; i < rounds; i++) {
    const stops = Array.from({ length: REELS }, (_, reel) => stopFromFloat(rng(), reel));
    const win = evaluateGrid(gridFromStops(stops)).winLineUnits / LINES;
    paid += win;
    paidSquared += win * win;
    if (win > 0) hits++;
    if (win > maxWin) maxWin = win;
  }

  const mean = paid / rounds;
  const variance = paidSquared / rounds - mean * mean;
  return {
    measuredRtp: mean,
    exactRtp: exactRtp().rtp,
    hitRate: hits / rounds,
    stdError: Math.sqrt(variance / rounds),
    stdDev: Math.sqrt(variance),
    maxWin,
  };
}
