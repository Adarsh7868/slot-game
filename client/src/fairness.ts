const encode = (text: string) => new TextEncoder().encode(text);
const toHex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');

// Same steps as the server, done in the browser with Web Crypto,
// so you don't have to trust the server to check its own spins.
export async function verifyStops(serverSeed: string, clientSeed: string, nonce: number, reelLengths: number[]) {
  const hash = toHex(await crypto.subtle.digest('SHA-256', encode(serverSeed)));
  const key = await crypto.subtle.importKey('raw', encode(serverSeed), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
  ]);
  const reels = await Promise.all(
    reelLengths.map(async (length, reel) => {
      const hmac = toHex(await crypto.subtle.sign('HMAC', key, encode(`${clientSeed}-${nonce}-${reel}`)));
      const float = parseInt(hmac.slice(0, 13), 16) / 2 ** 52;
      return { hmac, float, stop: Math.min(length - 1, Math.floor(float * length)) };
    }),
  );
  return { hash, reels };
}

export function randomSeed() {
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}
