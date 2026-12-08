import type { SymbolId } from '../types';

const EMOJI: Partial<Record<SymbolId, string>> = {
  cherry: '🍒',
  lemon: '🍋',
  orange: '🍊',
  grapes: '🍇',
  bell: '🔔',
  diamond: '💎',
  scatter: '⭐',
};

export const SYMBOL_NAMES: Record<SymbolId, string> = {
  cherry: 'Cherry',
  lemon: 'Lemon',
  orange: 'Orange',
  grapes: 'Grapes',
  bell: 'Bell',
  diamond: 'Diamond',
  seven: 'Seven',
  wild: 'Wild',
  scatter: 'Scatter',
};

export function SymbolIcon({ symbol }: { symbol: SymbolId }) {
  if (symbol === 'seven') return <span className="sym sym-seven" title="Seven">7</span>;
  if (symbol === 'wild') return <span className="sym sym-wild" title="Wild">WILD</span>;
  return (
    <span className={`sym sym-emoji ${symbol === 'scatter' ? 'sym-scatter' : ''}`} title={SYMBOL_NAMES[symbol]}>
      {EMOJI[symbol]}
    </span>
  );
}
