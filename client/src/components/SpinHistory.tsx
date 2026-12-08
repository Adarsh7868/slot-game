import type { Spin } from '../types';
import { money, multiplierText, signedMoney } from '../utils';
import { MiniGrid } from './MiniGrid';

export function SpinHistory({ spins, onVerify }: { spins: Spin[]; onVerify: (id: string) => void }) {
  if (spins.length === 0) return <p className="muted">No spins yet.</p>;

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th className="hide-mobile">Time</th>
            <th>Bet</th>
            <th>Result</th>
            <th className="hide-mobile">Win</th>
            <th>Profit</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {spins.map((spin) => (
            <tr key={spin.id}>
              <td className="hide-mobile muted">{new Date(spin.createdAt).toLocaleTimeString()}</td>
              <td>{money(spin.betCents)}</td>
              <td>
                <MiniGrid grid={spin.grid} />
              </td>
              <td className="hide-mobile">{spin.payoutCents > 0 ? multiplierText(spin.multiplier) : '-'}</td>
              <td className={spin.profitCents > 0 ? 'win' : spin.profitCents < 0 ? 'lose' : 'muted'}>{signedMoney(spin.profitCents)}</td>
              <td>
                <button className="link" onClick={() => onVerify(spin.id)}>
                  Verify
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
