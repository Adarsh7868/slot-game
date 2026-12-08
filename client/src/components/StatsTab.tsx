import type { Spin, Stats } from '../types';
import { money, percent, signedMoney } from '../utils';

interface Props {
  stats: Stats;
  spins: Spin[];
  rtp: number;
}

export function StatsTab({ stats, spins, rtp }: Props) {
  const profit = stats.paidOutCents - stats.wageredCents;
  const yourRtp = stats.wageredCents > 0 ? stats.paidOutCents / stats.wageredCents : null;

  return (
    <div>
      <div className="stats">
        <div>
          <span>Spins</span>
          <strong>{stats.spins}</strong>
        </div>
        <div>
          <span>Wins</span>
          <strong>
            {stats.wins}
            {stats.spins > 0 && <small className="muted"> ({percent(stats.wins / stats.spins)})</small>}
          </strong>
        </div>
        <div>
          <span>Wagered</span>
          <strong>{money(stats.wageredCents)}</strong>
        </div>
        <div>
          <span>Biggest win</span>
          <strong>{money(stats.biggestWinCents)}</strong>
        </div>
        <div>
          <span>Profit</span>
          <strong className={profit > 0 ? 'win' : profit < 0 ? 'lose' : ''}>{signedMoney(profit)}</strong>
        </div>
        <div>
          <span>Your RTP</span>
          <strong>{yourRtp === null ? '-' : percent(yourRtp)}</strong>
        </div>
      </div>

      <h4>Profit over your last {spins.length} spins</h4>
      <ProfitChart spins={spins} />

      <p className="muted small">
        The machine's RTP is {percent(rtp)}, so in the long run it keeps {percent(1 - rtp)} of what's bet. Slots
        swing a lot more than dice: many "wins" pay back less than the bet, and most of the RTP comes from rare
        bigger hits. Your own RTP can sit far from {percent(rtp)} for thousands of spins.
      </p>
    </div>
  );
}

function ProfitChart({ spins }: { spins: Spin[] }) {
  if (spins.length < 2) return <p className="muted small">Play a few rounds to see the chart.</p>;

  let total = 0;
  const points = [0, ...[...spins].reverse().map((s) => (total += s.profitCents))];
  const min = Math.min(...points);
  const range = Math.max(...points) - min || 1;
  const x = (i: number) => (i / (points.length - 1)) * 100;
  const y = (v: number) => 95 - ((v - min) / range) * 90;

  return (
    <svg className="chart" viewBox="0 0 100 100" preserveAspectRatio="none">
      <line x1="0" x2="100" y1={y(0)} y2={y(0)} stroke="#3a4560" vectorEffect="non-scaling-stroke" />
      <polyline
        points={points.map((v, i) => `${x(i)},${y(v)}`).join(' ')}
        fill="none"
        stroke="var(--accent)"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
