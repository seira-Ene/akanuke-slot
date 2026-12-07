import { toRank } from '../domain/rank';
import type { Category, GameState } from '../domain/types';
import { StatPanel } from './StatPanel';

interface Props {
  categories: readonly Category[];
  game: GameState;
  /** 回した直後なら true */
  fresh: boolean;
}

/** 3 列 × 2 行のステータス */
export function StatGrid({ categories, game, fresh }: Props) {
  return (
    <ul aria-label="ステータス" className="grid grid-cols-3 gap-2.5">
      {categories.map((c) => (
        <StatPanel
          key={c.id}
          category={c}
          value={game.stats[c.id]}
          rank={toRank(game.stats[c.id])}
          gain={game.lastSpin?.gains[c.id]}
          affinity={game.strong === c.id ? 'strong' : game.weak === c.id ? 'weak' : null}
          fresh={fresh}
        />
      ))}
    </ul>
  );
}
