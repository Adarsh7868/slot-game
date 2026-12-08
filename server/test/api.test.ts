import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { gameConfig } from '../src/config.js';
import { hashServerSeed } from '../src/game/rng.js';

let server: Server;
let base: string;

beforeAll(async () => {
  server = createApp(new Map(), gameConfig).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
});

afterAll(() => {
  server.close();
});

async function call(method: string, path: string, body?: unknown, playerId?: string) {
  const res = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', ...(playerId && { 'x-player-id': playerId }) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: (await res.json()) as any };
}

describe('API', () => {
  it('returns the whole machine: reels, lines, pays and RTP', async () => {
    const { body } = await call('GET', '/config');
    expect(body.reels).toHaveLength(5);
    expect(body.paylines).toHaveLength(10);
    expect(body.linePays.seven).toEqual([50, 200, 750]);
    expect(body.rtp).toBeGreaterThan(0.95);
    expect(body.betLevelsCents).toContain(100);
  });

  it('session → spin → rotate → the revealed seed matches the hash', async () => {
    const session = (await call('POST', '/session', {})).body;
    expect(session.seed.serverSeed).toBeUndefined();

    const spinBody = { requestId: 'api-test-1', betCents: 100 };
    const first = (await call('POST', '/spins', spinBody, session.playerId)).body;
    expect(first.spin).toMatchObject({ nonce: 0, serverSeed: null, serverSeedHash: session.seed.serverSeedHash });
    expect(first.spin.grid).toHaveLength(5);
    expect(first.spin.grid[0]).toHaveLength(3);

    const retry = (await call('POST', '/spins', spinBody, session.playerId)).body;
    expect(retry.spin.id).toBe(first.spin.id);
    expect(retry.balanceCents).toBe(first.balanceCents);

    const rotated = (await call('POST', '/seeds/rotate', { clientSeed: 'my-seed' }, session.playerId)).body;
    expect(hashServerSeed(rotated.previousSeed.serverSeed)).toBe(session.seed.serverSeedHash);
    expect(rotated.seed).toMatchObject({ clientSeed: 'my-seed', nonce: 0 });

    const history = (await call('GET', '/spins', undefined, session.playerId)).body;
    expect(history.spins[0].serverSeed).toBe(rotated.previousSeed.serverSeed);
  });

  it('returns 401 for an unknown player', async () => {
    const res = await call('POST', '/spins', { requestId: 'whatever1', betCents: 100 }, 'nope');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('SESSION_EXPIRED');
  });

  it('validates the request body', async () => {
    const { playerId } = (await call('POST', '/session', {})).body;
    const res = await call('POST', '/spins', { requestId: 'bad-input', betCents: 1.5 }, playerId);
    expect(res.status).toBe(400);
  });
});
