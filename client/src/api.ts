import type { GameConfig, RevealedSeed, Seed, Session, Spin, Stats } from './types';

export class ApiError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

let playerId = '';
export function setPlayerId(id: string) {
  playerId = id;
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch('/api' + path, {
      method,
      headers: { 'Content-Type': 'application/json', 'x-player-id': playerId },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('NETWORK', 'Could not reach the server');
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(data?.error?.code ?? 'ERROR', data?.error?.message ?? 'Request failed');
  }
  return data;
}

export const api = {
  config: () => request<GameConfig>('GET', '/config'),
  session: (id: string | null) => request<Session>('POST', '/session', { playerId: id }),
  spins: () => request<{ spins: Spin[] }>('GET', '/spins'),
  spin: (body: { requestId: string; betCents: number }) =>
    request<{ spin: Spin; balanceCents: number; seed: Seed; stats: Stats }>('POST', '/spins', body),
  rotateSeeds: (clientSeed: string) =>
    request<{ previousSeed: RevealedSeed; seed: Seed }>('POST', '/seeds/rotate', { clientSeed }),
  refill: () => request<{ balanceCents: number }>('POST', '/wallet/refill'),
};
