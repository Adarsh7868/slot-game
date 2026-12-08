import { beforeEach, describe, expect, it } from 'vitest';
import { gameConfig as game } from '../src/config.js';
import { payoutCents } from '../src/game/slots.js';
import { spin, type SpinRequest } from '../src/spins.js';
import { createPlayer, type Player } from '../src/store.js';

let player: Player;
let n = 0;

const req = (over: Partial<SpinRequest> = {}): SpinRequest => ({
  requestId: `request-${++n}`,
  betCents: 100,
  ...over,
});

const errorCode = (fn: () => unknown) => {
  try {
    fn();
  } catch (err) {
    return (err as { code?: string }).code;
  }
  return 'no error';
};

beforeEach(() => {
  player = createPlayer(game.startingBalanceCents);
});

describe('spin', () => {
  it('takes the stake and pays the win', () => {
    const s = spin(player, req(), game);
    expect(s.payoutCents).toBe(payoutCents(100, s.winLineUnits));
    expect(player.balanceCents).toBe(game.startingBalanceCents - 100 + s.payoutCents);
  });

  it('does not charge twice for the same requestId', () => {
    const r = req();
    const first = spin(player, r, game);
    const balance = player.balanceCents;
    const second = spin(player, r, game);
    expect(second.id).toBe(first.id);
    expect(player.balanceCents).toBe(balance);
    expect(player.stats.spins).toBe(1);
  });

  it('uses a new nonce for every spin', () => {
    const a = spin(player, req(), game);
    const b = spin(player, req(), game);
    expect(b.nonce).toBe(a.nonce + 1);
  });

  it('keeps stats', () => {
    for (let i = 0; i < 50; i++) spin(player, req(), game);
    const paid = player.spins.reduce((sum, s) => sum + s.payoutCents, 0);
    const wins = player.spins.filter((s) => s.payoutCents > 0).length;
    const biggest = Math.max(...player.spins.map((s) => s.payoutCents));
    expect(player.stats).toMatchObject({
      spins: 50,
      wins,
      wageredCents: 5_000,
      paidOutCents: paid,
      biggestWinCents: biggest,
    });
  });

  it('only accepts the listed bet sizes', () => {
    expect(errorCode(() => spin(player, req({ betCents: 15 }), game))).toBe('INVALID_BET');
    expect(errorCode(() => spin(player, req({ betCents: 20_000 }), game))).toBe('INVALID_BET');
  });

  it('rejects bets that could win more than the max profit', () => {
    const strict = { ...game, maxProfitCents: 50_000 }; // 500.00
    expect(errorCode(() => spin(player, req({ betCents: 100 }), strict))).toBe('MAX_PROFIT_EXCEEDED');
    expect(errorCode(() => spin(player, req({ betCents: 10 }), strict))).toBe('no error');
  });

  it('rejects bets bigger than the balance', () => {
    player.balanceCents = 50;
    expect(errorCode(() => spin(player, req(), game))).toBe('INSUFFICIENT_FUNDS');
    expect(player.balanceCents).toBe(50);
  });
});
