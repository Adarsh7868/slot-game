// Prints the exact RTP and a Monte Carlo estimate.
//   npm run simulate
//   npm run simulate -- --rounds 5000000
import { parseArgs } from 'node:util';
import { createFastRng } from '../src/game/rng.js';
import { exactRtp, rtpBySymbol, scatterDistribution, simulate } from '../src/game/rtp.js';
import { REEL_STRIPS, maxWinMultiplier } from '../src/game/slots.js';

const { values } = parseArgs({
  options: {
    rounds: { type: 'string', default: '1000000' },
  },
});
const rounds = Number(values.rounds);

const pct = (x: number, digits = 3) => (x * 100).toFixed(digits) + '%';
const exact = exactRtp();

console.log(`Reel lengths ${REEL_STRIPS.map((s) => s.length).join(', ')} → ${REEL_STRIPS.reduce((n, s) => n * s.length, 1).toLocaleString('en-US')} possible spins\n`);

console.log('Exact RTP by symbol');
console.table(rtpBySymbol().map(({ symbol, rtp }) => ({ symbol, rtp: pct(rtp) })));
console.log(`Lines ${pct(exact.lineRtp)} + scatters ${pct(exact.scatterRtp)} = ${pct(exact.rtp)}`);

const scatters = scatterDistribution();
console.log(
  `Scatter odds: 3+ = 1 in ${Math.round(1 / scatters.slice(3).reduce((a, b) => a + b, 0))}, ` +
    `5 = 1 in ${Math.round(1 / (scatters[5] ?? 0)).toLocaleString('en-US')}\n`,
);

console.log(`Simulating ${rounds.toLocaleString('en-US')} spins...`);
const started = performance.now();
const r = simulate(rounds, createFastRng());
console.table({
  'exact RTP': pct(r.exactRtp),
  simulated: pct(r.measuredRtp),
  'std error': pct(r.stdError),
  'hit rate': pct(r.hitRate, 2),
  'std dev (× bet)': r.stdDev.toFixed(2),
  'biggest win (× bet)': r.maxWin.toFixed(1),
  'max possible (× bet)': maxWinMultiplier(),
});
console.log(`(${((performance.now() - started) / 1000).toFixed(1)}s)`);
