import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import type { GameConfig } from './config.js';
import { HttpError } from './errors.js';
import { exactRtp } from './game/rtp.js';
import { LINE_PAYS, PAYLINES, REEL_STRIPS, ROWS, SCATTER_PAYS, gridFromStops, maxWinMultiplier } from './game/slots.js';
import { rotateSeeds } from './seeds.js';
import { spin } from './spins.js';
import { createPlayer, type Player, type SeedPair, type Spin, type Store } from './store.js';

const spinSchema = z.object({
  requestId: z.string().min(8).max(64),
  betCents: z.number().int().positive(),
});

const rotateSchema = z.object({
  clientSeed: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .regex(/^[\x21-\x7E]+$/, 'Client seed can only use letters, numbers and symbols (no spaces)')
    .optional(),
});

function parse<S extends z.ZodType>(schema: S, body: unknown): z.output<S> {
  const result = schema.safeParse(body ?? {});
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new HttpError(400, 'INVALID_INPUT', `${issue?.path.join('.')}: ${issue?.message}`);
  }
  return result.data;
}

// What the client gets to see. The active server seed is never sent.
const seedInfo = (seed: SeedPair) => ({
  serverSeedHash: seed.serverSeedHash,
  clientSeed: seed.clientSeed,
  nonce: seed.nonce,
});

const spinInfo = (s: Spin) => ({
  id: s.id,
  createdAt: s.createdAt,
  betCents: s.betCents,
  stops: s.stops,
  grid: gridFromStops(s.stops),
  lineWins: s.lineWins,
  scatterCount: s.scatterCount,
  scatterPay: s.scatterPay,
  multiplier: s.winLineUnits / PAYLINES.length,
  payoutCents: s.payoutCents,
  profitCents: s.payoutCents - s.betCents,
  serverSeedHash: s.seed.serverSeedHash,
  clientSeed: s.seed.clientSeed,
  nonce: s.nonce,
  serverSeed: s.seed.revealed ? s.seed.serverSeed : null,
});

export function createRoutes(store: Store, game: GameConfig) {
  const router = Router();

  // The whole machine is public: anyone can check the odds and re-run a spin.
  const rtp = exactRtp();
  const machine = {
    ...game,
    rows: ROWS,
    reels: REEL_STRIPS,
    paylines: PAYLINES,
    linePays: LINE_PAYS,
    scatterPays: SCATTER_PAYS,
    maxWinMultiplier: maxWinMultiplier(),
    rtp: rtp.rtp,
    lineRtp: rtp.lineRtp,
    scatterRtp: rtp.scatterRtp,
  };

  const auth: RequestHandler = (req, res, next) => {
    const player = store.get(req.header('x-player-id') ?? '');
    if (!player) throw new HttpError(401, 'SESSION_EXPIRED', 'Session not found');
    res.locals.player = player;
    next();
  };

  router.get('/config', (_req, res) => {
    res.json(machine);
  });

  // Resume a guest player, or create one with a demo balance.
  router.post('/session', (req, res) => {
    let player = store.get(String(req.body?.playerId ?? ''));
    if (!player) {
      player = createPlayer(game.startingBalanceCents);
      store.set(player.id, player);
    }
    res.json({
      playerId: player.id,
      balanceCents: player.balanceCents,
      seed: seedInfo(player.seed),
      previousSeed: player.previousSeed && { ...seedInfo(player.previousSeed), serverSeed: player.previousSeed.serverSeed },
      stats: player.stats,
    });
  });

  router.post('/spins', auth, (req, res) => {
    const player: Player = res.locals.player;
    const result = spin(player, parse(spinSchema, req.body), game);
    res.json({ spin: spinInfo(result), balanceCents: player.balanceCents, seed: seedInfo(player.seed), stats: player.stats });
  });

  router.get('/spins', auth, (_req, res) => {
    const player: Player = res.locals.player;
    res.json({ spins: player.spins.map(spinInfo) });
  });

  router.post('/seeds/rotate', auth, (req, res) => {
    const player: Player = res.locals.player;
    const { clientSeed } = parse(rotateSchema, req.body);
    rotateSeeds(player, clientSeed);
    const previous = player.previousSeed!;
    res.json({ previousSeed: { ...seedInfo(previous), serverSeed: previous.serverSeed }, seed: seedInfo(player.seed) });
  });

  router.post('/wallet/refill', auth, (_req, res) => {
    const player: Player = res.locals.player;
    player.balanceCents = Math.max(player.balanceCents, game.startingBalanceCents);
    res.json({ balanceCents: player.balanceCents });
  });

  router.use(() => {
    throw new HttpError(404, 'NOT_FOUND', 'Not found');
  });

  return router;
}
