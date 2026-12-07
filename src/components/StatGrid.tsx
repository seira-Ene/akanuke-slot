import { stopTime } from '../audio/schedule';
import { toRank } from '../domain/rank';
import type { Category, GameState } from '../domain/types';
import { StatPanel } from './StatPanel';

interface Props {
  categories: readonly Category[];
  game: GameState;
  /** 回した直後なら true */
  fresh: boolean;
  /** 最初のマスの成長値を出すまでの遅れ（秒）。以降は STOP_INTERVAL ごとに左上から順に出す */
  revealDelay: number;
}

/** 3 列 × 2 行のステータス */
export function StatGrid({ categories, game, fresh, revealDelay }: Props) {
  return (
    <ul aria-label="ステータス" className="grid grid-cols-3 gap-2.5">
      {categories.map((c, i) => (
        <StatPanel
          key={c.id}
          category={c}
          value={game.stats[c.id]}
          rank={toRank(game.stats[c.id])}
          gain={game.lastSpin?.gains[c.id]}
          affinity={game.strong === c.id ? 'strong' : game.weak === c.id ? 'weak' : null}
          fresh={fresh}
          revealDelayMs={Math.round(stopTime(i, revealDelay) * 1000)}
        />
      ))}
    </ul>
  );
}
