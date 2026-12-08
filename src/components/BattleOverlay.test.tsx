import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Art } from '../domain/art';
import type { Buildup } from '../domain/buildup';
import { BattleOverlay } from './BattleOverlay';

const battleOf = (outcome: 'win' | 'draw' | 'lose'): Buildup => ({
  kind: 'battle',
  text: 'なにかが始まる…！？',
  reveal: outcome === 'win' ? { logo: 'jackpot' } : null,
  level: 0,
  battle: { outcome, temptation: 'スマホ沼', resolve: '今日から変わるの！' },
});
const noArt: Art = { key: null, url: null, emoji: '👩', alt: '中高生のわたし' };

describe('誘惑 VS 垢抜けの決着', () => {
  it('負け：「誘惑に負けた…」でロゴは出ない', () => {
    render(<BattleOverlay buildup={battleOf('lose')} phase="result" art={noArt} logoUrl={null} onSkip={() => {}} />);
    expect(screen.getByTestId('battle-result')).toHaveTextContent('誘惑に負けた…');
    expect(screen.queryByTestId('buildup-reveal')).not.toBeInTheDocument();
  });

  it('引き分け：「引き分け…！」と小当たり止まり', () => {
    render(<BattleOverlay buildup={battleOf('draw')} phase="result" art={noArt} logoUrl={null} onSkip={() => {}} />);
    expect(screen.getByTestId('battle-result')).toHaveTextContent('引き分け…！');
    expect(screen.getByTestId('battle-result')).toHaveTextContent('小当たり止まり');
    expect(screen.queryByTestId('buildup-reveal')).not.toBeInTheDocument();
  });

  it('対峙している間は決着を出さない', () => {
    render(<BattleOverlay buildup={battleOf('win')} phase="vs" art={noArt} logoUrl={null} onSkip={() => {}} />);
    expect(screen.getByTestId('battle-temptation')).toHaveTextContent('スマホ沼');
    expect(screen.queryByTestId('battle-result')).not.toBeInTheDocument();
  });
});
