import { LINES } from './game/slots.js';

export interface GameConfig {
  betLevelsCents: number[]; // the total bets a player can pick from
  maxProfitCents: number;
  startingBalanceCents: number;
}

export const port = Number(process.env.PORT ?? 4001);

export const gameConfig: GameConfig = {
  betLevelsCents: [10, 20, 50, 100, 200, 500, 1_000, 2_000, 5_000, 10_000], // 0.10 to 100.00
  maxProfitCents: 20_000_000, // 200,000.00
  startingBalanceCents: 100_000, // 1,000.00
};

// Every bet has to split evenly over the paylines, so the line bet is whole cents.
for (const level of gameConfig.betLevelsCents) {
  if (!Number.isInteger(level) || level <= 0 || level % LINES !== 0) {
    throw new Error(`bet level ${level} must be a positive multiple of ${LINES} cents`);
  }
}
