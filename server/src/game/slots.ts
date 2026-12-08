// Slot math. Pure functions, no I/O.
//
// 5 reels, 3 rows, 10 fixed paylines.
//
// Each reel is a fixed strip of symbols that wraps around. A spin picks one
// stop position per reel; the 3 visible symbols are strip[stop], strip[stop+1]
// and strip[stop+2] (top to bottom). Every stop is equally likely, so the odds
// of every result follow directly from the strips below.
//
// Line wins pay left to right, starting on reel 1, for 3, 4 or 5 matching
// symbols in a row. WILD stands in for every symbol except SCATTER. Only the
// highest win on each line is paid.
//
// SCATTER pays anywhere on the screen, as a multiple of the total bet.

export const REELS = 5;
export const ROWS = 3;

export const SYMBOLS = ['cherry', 'lemon', 'orange', 'grapes', 'bell', 'diamond', 'seven', 'wild', 'scatter'] as const;
export type SymbolId = (typeof SYMBOLS)[number];
export type LineSymbol = Exclude<SymbolId, 'scatter'>;

// One letter per symbol so the reel strips stay readable.
const CODES: Record<string, SymbolId> = {
  C: 'cherry',
  L: 'lemon',
  O: 'orange',
  G: 'grapes',
  B: 'bell',
  D: 'diamond',
  '7': 'seven',
  W: 'wild',
  S: 'scatter',
};

const parseStrip = (strip: string) =>
  [...strip].map((code) => {
    const symbol = CODES[code];
    if (!symbol) throw new Error(`unknown reel symbol: ${code}`);
    return symbol;
  });

// prettier-ignore
export const REEL_STRIPS: readonly (readonly SymbolId[])[] = [
  'CLOGCBLOC7GLSDOCLBGOCLWGODCLBOGS',
  'LCOBGLCDOWLGCO7LBSCOGLDWCLOGBCLO',
  'OCLGBOWCLDGOLC7SBOLCGWDOLCBGOLCS',
  'GCOLBGCWOL7CGDSOLCBGOWLCDOGCLBOC',
  'CLOGB7CLOSGDCLOBGWCLOGDCSLOBGCL7',
].map(parseStrip);

// Row (0 = top, 2 = bottom) used on each reel, left to right.
export const PAYLINES: readonly (readonly number[])[] = [
  [1, 1, 1, 1, 1],
  [0, 0, 0, 0, 0],
  [2, 2, 2, 2, 2],
  [0, 1, 2, 1, 0],
  [2, 1, 0, 1, 2],
  [0, 1, 1, 1, 0],
  [2, 1, 1, 1, 2],
  [1, 0, 0, 0, 1],
  [1, 2, 2, 2, 1],
  [0, 0, 1, 2, 2],
];
export const LINES = PAYLINES.length;

// Line pays as a multiple of the line bet (total bet / 10), for 3, 4 and 5 in a row.
export const LINE_PAYS: Record<LineSymbol, readonly [number, number, number]> = {
  cherry: [5, 20, 60],
  lemon: [5, 20, 60],
  orange: [10, 30, 100],
  grapes: [10, 40, 150],
  bell: [20, 75, 250],
  diamond: [30, 100, 400],
  seven: [50, 200, 750],
  wild: [100, 400, 1000],
};

// Scatter pays as a multiple of the total bet, for 3, 4 and 5 anywhere.
export const SCATTER_PAYS: readonly [number, number, number] = [2, 10, 50];

export type Grid = SymbolId[][]; // grid[reel][row]

export function stopFromFloat(p: number, reel: number) {
  const length = REEL_STRIPS[reel].length;
  return Math.min(length - 1, Math.floor(p * length));
}

export function gridFromStops(stops: readonly number[]): Grid {
  if (stops.length !== REELS) throw new RangeError(`expected ${REELS} stops, got ${stops.length}`);
  return stops.map((stop, reel) => {
    const strip = REEL_STRIPS[reel];
    if (!Number.isInteger(stop) || stop < 0 || stop >= strip.length) throw new RangeError(`invalid stop: ${stop}`);
    return Array.from({ length: ROWS }, (_, row) => strip[(stop + row) % strip.length]);
  });
}

export interface LineResult {
  symbol: LineSymbol;
  count: number; // 3..5, always counted from reel 1
  pay: number; // × line bet
}

// Best win on one line of 5 symbols, or null.
export function evaluateLine(symbols: readonly SymbolId[]): LineResult | null {
  let wilds = 0;
  while (wilds < symbols.length && symbols[wilds] === 'wild') wilds++;

  let best: LineResult | null = null;
  if (wilds >= 3) best = { symbol: 'wild', count: wilds, pay: LINE_PAYS.wild[wilds - 3] };

  const first = symbols[wilds];
  if (first !== undefined && first !== 'scatter') {
    let count = wilds;
    while (count < symbols.length && (symbols[count] === first || symbols[count] === 'wild')) count++;
    if (count >= 3) {
      const pay = LINE_PAYS[first as LineSymbol][count - 3];
      if (!best || pay > best.pay) best = { symbol: first as LineSymbol, count, pay };
    }
  }
  return best;
}

export interface LineWin extends LineResult {
  line: number; // index into PAYLINES
}

export interface SpinResult {
  lineWins: LineWin[];
  scatterCount: number;
  scatterPay: number; // × total bet
  // Total win in line-bet units (= tenths of the total bet with 10 lines).
  // Kept as an integer so the payout is a single round-down at the end.
  winLineUnits: number;
}

export function evaluateGrid(grid: Grid): SpinResult {
  const lineWins: LineWin[] = [];
  PAYLINES.forEach((rows, line) => {
    const win = evaluateLine(rows.map((row, reel) => grid[reel][row]));
    if (win) lineWins.push({ line, ...win });
  });

  const scatterCount = grid.flat().filter((s) => s === 'scatter').length;
  const scatterPay = scatterPayFor(scatterCount);
  const winLineUnits = lineWins.reduce((sum, w) => sum + w.pay, 0) + scatterPay * LINES;
  return { lineWins, scatterCount, scatterPay, winLineUnits };
}

export function scatterPayFor(count: number) {
  return count >= 3 ? SCATTER_PAYS[Math.min(count, 5) - 3] : 0;
}

// Bets are multiples of 10 cents, so the line bet is a whole number of cents
// and this division is exact. The round-down is only a safety net.
export function payoutCents(betCents: number, winLineUnits: number) {
  return Math.floor((betCents * winLineUnits) / LINES);
}

// The most a single spin could ever pay, × total bet: every line paying the top
// prize plus the top scatter prize. It can't actually happen with these strips,
// so it's a safe upper bound for the max profit check.
export function maxWinMultiplier() {
  const topLinePay = Math.max(...Object.values(LINE_PAYS).map((pays) => pays[2]));
  return topLinePay + SCATTER_PAYS[2];
}
