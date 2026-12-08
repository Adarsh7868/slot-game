import { randomUUID } from 'node:crypto';
import type { GameConfig } from './config.js';
import { HttpError } from './errors.js';
import { provablyFairFloat } from './game/rng.js';
import { REELS, evaluateGrid, gridFromStops, maxWinMultiplier, payoutCents, stopFromFloat } from './game/slots.js';
import type { Player, SeedPair, Spin } from './store.js';
import { credit, debit } from './wallet.js';

const MAX_HISTORY = 100;

export interface SpinRequest {
  requestId: string;
  betCents: number;
}

export function stopsFor(seed: Pick<SeedPair, 'serverSeed' | 'clientSeed'>, nonce: number) {
  return Array.from({ length: REELS }, (_, reel) =>
    stopFromFloat(provablyFairFloat(seed.serverSeed, seed.clientSeed, nonce, reel), reel),
  );
}

export function spin(player: Player, req: SpinRequest, game: GameConfig): Spin {
  // Same requestId again (e.g. the client retried) → return the spin we already made.
  const existing = player.spins.find((s) => s.requestId === req.requestId);
  if (existing) return existing;

  validate(player, req, game);

  const seed = player.seed;
  const nonce = seed.nonce;
  const stops = stopsFor(seed, nonce);
  const result = evaluateGrid(gridFromStops(stops));
  const payout = payoutCents(req.betCents, result.winLineUnits);

  const id = randomUUID();
  debit(player, `${id}:debit`, req.betCents);
  if (payout > 0) credit(player, `${id}:credit`, payout);
  seed.nonce++;

  const record: Spin = {
    id,
    requestId: req.requestId,
    createdAt: new Date().toISOString(),
    betCents: req.betCents,
    stops,
    ...result,
    payoutCents: payout,
    seed,
    nonce,
  };
  player.spins.unshift(record);
  if (player.spins.length > MAX_HISTORY) player.spins.pop();

  const stats = player.stats;
  stats.spins++;
  if (payout > 0) stats.wins++;
  stats.wageredCents += req.betCents;
  stats.paidOutCents += payout;
  stats.biggestWinCents = Math.max(stats.biggestWinCents, payout);

  return record;
}

function validate(player: Player, { betCents }: SpinRequest, game: GameConfig) {
  if (!game.betLevelsCents.includes(betCents)) {
    throw new HttpError(400, 'INVALID_BET', 'Pick one of the available bet sizes');
  }

  // Reject the bet instead of capping the win, otherwise players would get
  // a lower RTP than advertised on big wins.
  if (betCents * maxWinMultiplier() - betCents > game.maxProfitCents) {
    throw new HttpError(400, 'MAX_PROFIT_EXCEEDED', `Max profit per spin is ${money(game.maxProfitCents)}`);
  }

  if (betCents > player.balanceCents) {
    throw new HttpError(402, 'INSUFFICIENT_FUNDS', 'Not enough balance');
  }
}

const money = (cents: number) => (cents / 100).toFixed(2);
