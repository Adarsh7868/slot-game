import type { GameConfig, Grid, LineSymbol, LineWin, SymbolId } from './types';

// Same slot math as the server (server/src/game/slots.ts). The browser uses it
// to re-check spins, so you don't have to trust the server's own answer.

export function gridFromStops(config: GameConfig, stops: number[]): Grid {
  return stops.map((stop, reel) => {
    const strip = config.reels[reel];
    return Array.from({ length: config.rows }, (_, row) => strip[(stop + row) % strip.length]);
  });
}

export function evaluateLine(config: GameConfig, symbols: SymbolId[]) {
  let wilds = 0;
  while (wilds < symbols.length && symbols[wilds] === 'wild') wilds++;

  let best: { symbol: LineSymbol; count: number; pay: number } | null = null;
  if (wilds >= 3) best = { symbol: 'wild', count: wilds, pay: config.linePays.wild[wilds - 3] };

  const first = symbols[wilds];
  if (first !== undefined && first !== 'scatter') {
    let count = wilds;
    while (count < symbols.length && (symbols[count] === first || symbols[count] === 'wild')) count++;
    if (count >= 3) {
      const pay = config.linePays[first][count - 3];
      if (!best || pay > best.pay) best = { symbol: first, count, pay };
    }
  }
  return best;
}

export function evaluateGrid(config: GameConfig, grid: Grid) {
  const lineWins: LineWin[] = [];
  config.paylines.forEach((rows, line) => {
    const win = evaluateLine(
      config,
      rows.map((row, reel) => grid[reel][row]),
    );
    if (win) lineWins.push({ line, ...win });
  });
  const scatterCount = grid.flat().filter((s) => s === 'scatter').length;
  const scatterPay = scatterCount >= 3 ? config.scatterPays[Math.min(scatterCount, 5) - 3] : 0;
  const lines = config.paylines.length;
  const multiplier = (lineWins.reduce((sum, w) => sum + w.pay, 0) + scatterPay * lines) / lines;
  return { lineWins, scatterCount, scatterPay, multiplier };
}

// "reel-row" keys of every cell that is part of a win
export function winningCells(config: GameConfig, grid: Grid, lineWins: LineWin[]) {
  const cells = new Set<string>();
  for (const win of lineWins) {
    for (let reel = 0; reel < win.count; reel++) cells.add(`${reel}-${config.paylines[win.line][reel]}`);
  }
  if (grid.flat().filter((s) => s === 'scatter').length >= 3) {
    grid.forEach((column, reel) => column.forEach((s, row) => s === 'scatter' && cells.add(`${reel}-${row}`)));
  }
  return cells;
}

export const money = (cents: number) =>
  (cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const signedMoney = (cents: number) => (cents > 0 ? '+' : cents < 0 ? '-' : '') + money(Math.abs(cents));

export const percent = (x: number) => (x * 100).toFixed(2) + '%';

export const multiplierText = (x: number) => (Number.isInteger(x) ? x.toFixed(0) : x.toFixed(2)) + 'x';
