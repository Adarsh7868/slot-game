import { describe, expect, it } from 'vitest';
import { createFastRng } from '../src/game/rng.js';
import { exactRtp, scatterDistribution, simulate } from '../src/game/rtp.js';
import {
  LINES,
  PAYLINES,
  REELS,
  REEL_STRIPS,
  ROWS,
  SYMBOLS,
  evaluateGrid,
  evaluateLine,
  gridFromStops,
  payoutCents,
  stopFromFloat,
  type Grid,
  type SymbolId,
} from '../src/game/slots.js';

const line = (codes: string) => {
  const map: Record<string, SymbolId> = { C: 'cherry', L: 'lemon', B: 'bell', W: 'wild', S: 'scatter', '7': 'seven' };
  return [...codes].map((c) => map[c]);
};

// grid[reel][row] from 3 rows written left to right
const grid = (...rows: string[]): Grid =>
  Array.from({ length: REELS }, (_, reel) => rows.map((row) => line(row)[reel]));

describe('reels', () => {
  it('has 5 strips that use every symbol', () => {
    expect(REEL_STRIPS).toHaveLength(REELS);
    for (const strip of REEL_STRIPS) {
      expect(new Set(strip)).toEqual(new Set(SYMBOLS));
    }
  });

  it('never shows two scatters on the same reel', () => {
    for (const strip of REEL_STRIPS) {
      strip.forEach((s, i) => {
        if (s !== 'scatter') return;
        for (let d = 1; d < ROWS; d++) expect(strip[(i + d) % strip.length]).not.toBe('scatter');
      });
    }
  });

  it('maps [0, 1) onto every stop', () => {
    expect(stopFromFloat(0, 0)).toBe(0);
    expect(stopFromFloat(0.99999999, 0)).toBe(REEL_STRIPS[0].length - 1);
  });

  it('shows 3 symbols per reel and wraps around the end of the strip', () => {
    const last = REEL_STRIPS.map((s) => s.length - 1);
    const g = gridFromStops(last);
    g.forEach((column, reel) => {
      const strip = REEL_STRIPS[reel];
      expect(column).toEqual([strip[strip.length - 1], strip[0], strip[1]]);
    });
    expect(() => gridFromStops([0, 0, 0, 0])).toThrow();
    expect(() => gridFromStops([0, 0, 0, 0, 999])).toThrow();
  });

  it('has 10 different paylines', () => {
    expect(new Set(PAYLINES.map((l) => l.join())).size).toBe(LINES);
  });
});

describe('line wins', () => {
  it('pays 3, 4 and 5 in a row from the left', () => {
    expect(evaluateLine(line('CCCLB'))).toEqual({ symbol: 'cherry', count: 3, pay: 5 });
    expect(evaluateLine(line('CCCCB'))).toEqual({ symbol: 'cherry', count: 4, pay: 20 });
    expect(evaluateLine(line('77777'))).toEqual({ symbol: 'seven', count: 5, pay: 750 });
  });

  it('does not pay 2 in a row or matches that skip reel 1', () => {
    expect(evaluateLine(line('CCLLL'))).toBeNull();
    expect(evaluateLine(line('LCCCC'))).toBeNull();
  });

  it('wild stands in for other symbols', () => {
    expect(evaluateLine(line('WCCLB'))).toEqual({ symbol: 'cherry', count: 3, pay: 5 });
    expect(evaluateLine(line('CWCWC'))).toEqual({ symbol: 'cherry', count: 5, pay: 60 });
  });

  it('pays the higher of the wild win and the substituted win', () => {
    expect(evaluateLine(line('WWWCC'))).toEqual({ symbol: 'wild', count: 3, pay: 100 }); // not 5 cherries (60)
    expect(evaluateLine(line('WWW77'))).toEqual({ symbol: 'seven', count: 5, pay: 750 }); // not 3 wilds (100)
    expect(evaluateLine(line('WWWWW'))).toEqual({ symbol: 'wild', count: 5, pay: 1000 });
  });

  it('scatter breaks a line and does not pay on it', () => {
    expect(evaluateLine(line('SSSSS'))).toBeNull();
    expect(evaluateLine(line('CCSCC'))).toBeNull();
    expect(evaluateLine(line('WWWSC'))).toEqual({ symbol: 'wild', count: 3, pay: 100 });
  });
});

describe('evaluateGrid', () => {
  it('checks every payline', () => {
    const r = evaluateGrid(grid('CCCLB', 'LLLLL', 'BBLCC'));
    expect(r.lineWins.map((w) => [w.line, w.symbol, w.count])).toEqual([
      [0, 'lemon', 5], // middle row
      [1, 'cherry', 3], // top row
    ]);
    expect(r.winLineUnits).toBe(60 + 5);
  });

  it('pays scatters anywhere, times the total bet', () => {
    const r = evaluateGrid(grid('SLCBL', 'CBSLC', 'LCBLS'));
    expect(r.lineWins).toEqual([]);
    expect(r).toMatchObject({ scatterCount: 3, scatterPay: 2, winLineUnits: 2 * LINES });
  });

  it('pays the bet × win exactly', () => {
    expect(payoutCents(100, 65)).toBe(650); // 1.00 bet, 6.5x
    expect(payoutCents(10, 5)).toBe(5); // 0.10 bet, 3 cherries on one line
  });
});

describe('RTP', () => {
  it('is about 96%', () => {
    const { rtp, lineRtp, scatterRtp } = exactRtp();
    expect(rtp).toBeCloseTo(lineRtp + scatterRtp, 12);
    expect(rtp).toBeGreaterThan(0.955);
    expect(rtp).toBeLessThan(0.965);
  });

  it('scatter odds add up to 1', () => {
    expect(scatterDistribution().reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
  });

  it('simulation lands close to the exact value', () => {
    const r = simulate(200_000, createFastRng());
    expect(Math.abs(r.measuredRtp - r.exactRtp)).toBeLessThan(5 * r.stdError);
    expect(r.hitRate).toBeGreaterThan(0.2);
  });
});
