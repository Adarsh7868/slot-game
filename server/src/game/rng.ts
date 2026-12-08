import { createHash, createHmac, randomBytes } from 'node:crypto';

// Returns a float in [0, 1). The game math takes this as a parameter so the
// simulator can use a fast RNG while real spins use the provably fair one.
export type FloatRng = () => number;

export const generateServerSeed = () => randomBytes(32).toString('hex');
export const generateClientSeed = () => randomBytes(10).toString('hex');

export function hashServerSeed(serverSeed: string) {
  return createHash('sha256').update(serverSeed).digest('hex');
}

// One HMAC per reel: the message is "clientSeed-nonce-reel".
export function fairnessHmac(serverSeed: string, clientSeed: string, nonce: number, reel: number) {
  return createHmac('sha256', serverSeed).update(`${clientSeed}-${nonce}-${reel}`).digest('hex');
}

// First 13 hex chars of the HMAC = 52 bits, which fits exactly in a double.
export function provablyFairFloat(serverSeed: string, clientSeed: string, nonce: number, reel: number) {
  const hex = fairnessHmac(serverSeed, clientSeed, nonce, reel);
  return parseInt(hex.slice(0, 13), 16) / 2 ** 52;
}

// Fast RNG for simulations: reads random bytes in big chunks and builds 52-bit floats.
export function createFastRng(): FloatRng {
  let buf = randomBytes(64 * 1024);
  let i = 0;
  return () => {
    if (i + 8 > buf.length) {
      buf = randomBytes(64 * 1024);
      i = 0;
    }
    const high = buf.readUInt32BE(i) & 0xfffff; // 20 bits
    const low = buf.readUInt32BE(i + 4); // 32 bits
    i += 8;
    return (high * 2 ** 32 + low) / 2 ** 52;
  };
}
