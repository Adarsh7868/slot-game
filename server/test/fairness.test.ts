import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { gameConfig } from '../src/config.js';
import { hashServerSeed, provablyFairFloat } from '../src/game/rng.js';
import { REEL_STRIPS, evaluateGrid, gridFromStops } from '../src/game/slots.js';
import { rotateSeeds } from '../src/seeds.js';
import { spin } from '../src/spins.js';
import { createPlayer } from '../src/store.js';

describe('provably fair', () => {
  it('uses SHA-256 for the seed hash', () => {
    expect(hashServerSeed('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('takes the first 52 bits of HMAC_SHA256(serverSeed, "clientSeed-nonce-reel")', () => {
    const hmac = createHmac('sha256', 'server').update('client-7-3').digest('hex');
    expect(provablyFairFloat('server', 'client', 7, 3)).toBe(parseInt(hmac.slice(0, 13), 16) / 2 ** 52);
  });

  it('every spin can be recomputed after the server seed is revealed', () => {
    const player = createPlayer(gameConfig.startingBalanceCents);
    const committedHash = player.seed.serverSeedHash;

    for (let i = 0; i < 20; i++) spin(player, { requestId: `request-${i}`, betCents: 100 }, gameConfig);
    rotateSeeds(player);
    const revealed = player.previousSeed!;

    expect(hashServerSeed(revealed.serverSeed)).toBe(committedHash);
    for (const s of player.spins) {
      const stops = REEL_STRIPS.map((strip, reel) =>
        Math.floor(provablyFairFloat(revealed.serverSeed, s.seed.clientSeed, s.nonce, reel) * strip.length),
      );
      expect(stops).toEqual(s.stops);
      expect(evaluateGrid(gridFromStops(stops)).winLineUnits).toBe(s.winLineUnits);
    }
    expect(player.spins.map((s) => s.nonce).sort((a, b) => a - b)).toEqual([...Array(20).keys()]);
  });
});
