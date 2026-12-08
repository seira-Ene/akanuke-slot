import type { Presentation } from '../domain/presentation';
import { isRankUp, toRank } from '../domain/rank';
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
  /** この回の演出（予告の色・ナビ・後告知で化けるマス） */
  readonly presentation: Presentation;
  /** 後告知の昇格が済んだら true（化けていたマスが本当のレアリティになる） */
  readonly promoted: boolean;
  /** ミッション達成のごほうびのうち、まだ値に足して見せていない分（帯が出たら 0） */
  readonly bonusPending: number;
  /** 逆転復活の回：一度目に止まったマスはハズレ目（ふつうの色・+??）に見せる。回り直したら false */
  readonly dud?: boolean;
}

interface Props {
  categories: readonly Category[];
  game: GameState;
  /** この画面で回した直後なら、その回の表示。なければ静止表示 */
  show: SpinShow | null;
}

/** 3 列 × 2 行のステータス */
export function StatGrid({ categories, game, show }: Props) {
  const anyRolling = show !== null && (!show.saved || show.stopped < categories.length);
  const flash = show !== null && anyRolling ? show.presentation.flash : null;
  return (
    <ul
      aria-label="ステータス"
      data-yokoku={flash ?? undefined}
      className={`-m-1.5 grid grid-cols-3 gap-x-2.5 gap-y-4 rounded-3xl short:gap-y-3 md:gap-x-3 lg:grid-cols-6 lg:gap-x-2 xl:gap-x-3 p-1.5 ${flash ? `yokoku-${flash} animate-yokoku motion-reduce:animate-none` : ''}`}
    >
      {categories.map((c, i) => {
        const rolling = show !== null && (!show.saved || i >= show.stopped);
        const disguise =
          show !== null && show.dud === true ? 'normal' : show !== null && !show.promoted ? show.presentation.disguise[c.id] : null;
        const hidden = !rolling && disguise !== null;
        const state = show !== null && (rolling || hidden) ? show.before : game;
        const value = state === game && show !== null ? game.stats[c.id] - show.bonusPending : state.stats[c.id];
        const gain = game.lastSpin?.gains[c.id];
        return (
          <StatPanel
            key={c.id}
            category={c}
            index={i}
            value={value}
            rank={toRank(value)}
            gain={gain && hidden && disguise ? { ...gain, rarity: disguise } : gain}
            affinity={game.strong === c.id ? 'strong' : game.weak === c.id ? 'weak' : null}
            mode={rolling ? 'rolling' : 'stopped'}
            fresh={show !== null}
            rankUp={show !== null && show.celebrated && show.rankUps.includes(c.id) && isRankUp(show.before.stats[c.id], value)}
            navi={show?.presentation.navi[c.id] ?? null}
            hidden={hidden}
            promoted={show !== null && show.dud !== true && show.promoted && show.presentation.disguise[c.id] !== null}
          />
        );
      })}
    </ul>
  );
}
