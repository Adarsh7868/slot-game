import { generateClientSeed, generateServerSeed, hashServerSeed } from './game/rng.js';
import type { Player, SeedPair } from './store.js';

export function createSeedPair(clientSeed = generateClientSeed()): SeedPair {
  const serverSeed = generateServerSeed();
  return { serverSeed, serverSeedHash: hashServerSeed(serverSeed), clientSeed, nonce: 0, revealed: false };
}

// Reveal the current server seed (so old spins can be checked) and start a new pair.
export function rotateSeeds(player: Player, clientSeed?: string) {
  player.seed.revealed = true;
  player.previousSeed = player.seed;
  player.seed = createSeedPair(clientSeed);
}
