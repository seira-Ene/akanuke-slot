import { totalOf } from './game';
import { ageOf, GOAL_TURN } from './life';
import type { LifeResult } from './result';
import { accidentStory, lifeStory } from './story';
import {
  mapStatIds,
  STAT_IDS,
  type ChanceLevel,
  type GameState,
  type MissionResult,
  type SpinGains,
  type SpinRecord,
  type StatId,
  type Stats,
} from './types';

/**
 * 成長アルバム：終えた人生（周）の記録と、各年齢の成長の軌跡。
 * 称号・★・順位は resultOf（アプリ）が計算した値を残す。軌跡はその周のスピンの記録から作る。
 */

/** 終えた人生 1 つぶんの記録（1 周 1 件） */
export interface LifeRecord {
  /** 何周目か（0 始まり） */
  readonly cycle: number;
  /** 30 歳のステータス */
  readonly stats: Stats;
  readonly strong: StatId;
  readonly weak: StatId;
  readonly title: string;
  readonly stars: number;
  readonly total: number;
  readonly peerRank: number;
  /** ゴールして次の人生を始めた日時（ISO）。ゴールしたまま始め直していない人生は null */
  readonly finishedAt: string | null;
}

/** 30 歳でゴールした状態とリザルトから、アルバムに残す記録を作る */
export function lifeRecordOf(state: GameState, result: LifeResult, finishedAt: string | null): LifeRecord {
  if (state.turn < GOAL_TURN) throw new Error('30 歳でゴールした人生だけをアルバムに残せます');
  return {
    cycle: state.cycle,
    stats: state.stats,
    strong: state.strong,
    weak: state.weak,
    title: result.title,
    stars: result.stars,
    total: result.total,
    peerRank: result.peerRank,
    finishedAt,
  };
}

/** 2 歳ごとの成長の 1 コマ */
export interface LifeStep {
  /** このスピンのあとの年齢（2〜30） */
  readonly age: number;
  /** このスピンのあとの総合垢抜け値 */
  readonly total: number;
  /** このスピンで伸びた総合値（ミッションのごほうびを含む） */
  readonly gain: number;
  readonly gains: SpinGains;
  /** その 2 年の成長ストーリー */
  readonly story: string;
  /** BAD のマスがあった回のアクシデント（なければ null） */
  readonly accident: string | null;
  readonly chance: ChanceLevel | null;
  readonly missionResult: MissionResult | null;
  readonly bonus: number;
}

export interface LifeTrack {
  /** 0 歳の総合値（0 歳からの記録がそろっていなければ null） */
  readonly startTotal: number | null;
  /** 年齢の若い順 */
  readonly steps: readonly LifeStep[];
}

/**
 * 30 歳のステータスから、スピンの記録を新しい順に逆にたどって、各年齢の総合値を出す。
 * 記録は 30 歳（最後の回）から切れ目なく続いている分だけ使う（途中が欠けていたら、そこより前は出さない）。
 * ステータスは上限（999）・下限（0）で止まるので、そこに届いたステータスがあると、それより前の値は少しずれる（ふつうは届かない）
 */
export function lifeTrack(finalStats: Stats, spins: readonly SpinRecord[], categoryOrder: readonly StatId[]): LifeTrack {
  const byTurn = new Map(spins.map((s) => [s.turn, s]));
  const reversed: LifeStep[] = [];
  let after: Stats = finalStats;
  let turn = GOAL_TURN - 1;
  for (; turn >= 0; turn--) {
    const s = byTurn.get(turn);
    if (s === undefined) break;
    const before = mapStatIds((id) => Math.max(0, after[id] - s.gains[id].delta - s.bonus));
    const age = ageOf(turn + 1);
    reversed.push({
      age,
      total: totalOf(after),
      gain: totalOf(after) - totalOf(before),
      gains: s.gains,
      story: lifeStory(s.gains, categoryOrder, age).line,
      accident: accidentStory(s.gains, categoryOrder, age)?.line ?? null,
      chance: s.chance,
      missionResult: s.missionResult,
      bonus: s.bonus,
    });
    after = before;
  }
  return { startTotal: turn < 0 ? totalOf(after) : null, steps: reversed.reverse() };
}

/** その人生でいちばん高かったステータス（同じなら STAT_IDS の順で先のもの） */
export function bestStatOf(stats: Stats): StatId {
  return STAT_IDS.reduce((best, id) => (stats[id] > stats[best] ? id : best), STAT_IDS[0]);
}

/** アルバムの並び：新しい周が先。ゴールしたまま始め直していない今の人生があれば、いちばん上 */
export function albumOf(saved: readonly LifeRecord[], current: LifeRecord | null): LifeRecord[] {
  const others = saved.filter((l) => current === null || l.cycle !== current.cycle);
  return [...(current ? [current] : []), ...[...others].sort((a, b) => b.cycle - a.cycle)];
}
