import { HttpError } from './errors.js';
import type { Player } from './store.js';

// Every money movement has a transaction id. If the same id shows up twice
// (e.g. a retried request) the second one does nothing.

export function debit(player: Player, txId: string, amountCents: number) {
  if (player.transactions.has(txId)) return;
  if (player.balanceCents < amountCents) {
    throw new HttpError(402, 'INSUFFICIENT_FUNDS', 'Not enough balance');
  }
  player.balanceCents -= amountCents;
  player.transactions.add(txId);
}

export function credit(player: Player, txId: string, amountCents: number) {
  if (player.transactions.has(txId)) return;
  player.balanceCents += amountCents;
  player.transactions.add(txId);
}
