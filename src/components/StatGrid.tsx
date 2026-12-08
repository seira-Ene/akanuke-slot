import { toRank } from '../domain/rank';
import type { Category, GameState, StatId } from '../domain/types';
import { StatPanel } from './StatPanel';

/** 回している最中の表示（GameScreen が時間割りに沿って進める） */
export interface SpinShow {
  /** 回す前の状態（止まるまではこちらの値を出す） */
  readonly before: GameState;
  /** 保存が終わったら true。それまでは全マスが回り続ける */
  readonly saved: boolean;
  /** 左上から何マス止まったか */
  readonly stopped: number;
  /** お祝いの時刻を過ぎたら true（ランクアップの演出を出す） */
  readonly celebrated: boolean;
  readonly rankUps: readonly StatId[];
}

interface Props {
  categories: readonly Category[];
  game: GameState;
  /** この画面で回した直後なら、その回の表示。なければ静止表示 */
  show: SpinShow | null;
}

/** 3 列 × 2 行のステータス */
export function StatGrid({ categories, game, show }: Props) {
  return (
    <ul aria-label="ステータス" className="grid grid-cols-3 gap-2.5">
      {categories.map((c, i) => {
        const rolling = show !== null && (!show.saved || i >= show.stopped);
        const state = show !== null && rolling ? show.before : game;
        const value = state.stats[c.id];
        return (
          <StatPanel
            key={c.id}
            category={c}
            index={i}
            value={value}
            rank={toRank(value)}
            gain={game.lastSpin?.gains[c.id]}
            affinity={game.strong === c.id ? 'strong' : game.weak === c.id ? 'weak' : null}
            mode={rolling ? 'rolling' : 'stopped'}
            fresh={show !== null}
            rankUp={show !== null && show.celebrated && show.rankUps.includes(c.id)}
          />
        );
      })}
    </ul>
  );
}
