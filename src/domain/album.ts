import { totalOf } from './game';
import { DEFAULT_HEROINE, type HeroineId } from './heroine';
import { ageOf, GOAL_TURN } from './life';
import { OLD_PEER_LABEL, PEER_LABEL } from './ranking';
import { OLD_STAR_SCALE, STAR_SCALE, type LifeResult } from './result';
import { accidentStory, lifeStory } from './story';
import { slipTurnOf } from './timeslip';
import {
  mapStatIds,
  STAT_IDS,
  type ChanceLevel,
  type GameState,
  type Loop,
  type MissionResult,
  type SlipGrade,
  type SpinGains,
  type SpinRecord,
  type StatId,
  type Stats,
  type TimeSlip,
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
  /** ★の段階の数。第 7 週に終えた人生は 5（★1〜5・同世代 41 億人中）、第 8 週からは 10（★1〜10・同世代 100 万人中）。数を換算せず、そのときの段階のまま見せる */
  readonly starScale: StarScale;
  readonly total: number;
  readonly peerRank: number;
  /** ゴールして次の人生を始めた日時（ISO）。ゴールしたまま始め直していない人生は null */
  readonly finishedAt: string | null;
  /** その人生のヒロイン（第 7 週までの人生は brown） */
  readonly heroine: HeroineId;
  /** 30 歳のタイムスリップ抽選で過去に戻った人生なら、その種類（なければ null） */
  readonly timeSlip: TimeSlip | null;
}

export type StarScale = typeof OLD_STAR_SCALE | typeof STAR_SCALE;

/** その人生の順位が「同世代何人中」だったか（★5 段階の人生は 41 億人中） */
export function peerLabelOf(life: Pick<LifeRecord, 'starScale'>): string {
  return life.starScale === OLD_STAR_SCALE ? OLD_PEER_LABEL : PEER_LABEL;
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
    starScale: STAR_SCALE,
    total: result.total,
    peerRank: result.peerRank,
    finishedAt,
    heroine: state.heroine,
    timeSlip: state.timeSlip,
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
  /** 確変中に回した回か・PREMIUM の回か */
  readonly kakuhen: boolean;
  readonly premium: boolean;
  /** どちらの道のりの回か（タイムスリップで戻ったあとは 1） */
  readonly loop: Loop;
  /** ⚡ 覚醒ゾーンの回か */
  readonly awakening: boolean;
  /** 30 歳に届いた回のタイムスリップ抽選の結果（ほかの回は null） */
  readonly timeSlip: SlipGrade | null;
}

export interface LifeTrack {
  /** 0 歳の総合値（0 歳からの記録がそろっていなければ null） */
  readonly startTotal: number | null;
  /** 回した順（年齢の若い順。タイムスリップした人生は、30 歳のあとに戻った年齢からの 2 回目の道のりが続く） */
  readonly steps: readonly LifeStep[];
}

/**
 * 30 歳のステータスから、スピンの記録を新しい順に逆にたどって、各年齢の総合値を出す。
 * 記録は 30 歳（最後の回）から切れ目なく続いている分だけ使う（途中が欠けていたら、そこより前は出さない）。
 * ステータスは上限（999）・下限（0）で止まるので、そこに届いたステータスがあると、それより前の値は少しずれる（ふつうは届かない）。
 * タイムスリップした人生は、1 回目の道のり（0〜30 歳）のあとに、戻った年齢からの 2 回目の道のりが続く
 */
export function lifeTrack(
  finalStats: Stats,
  spins: readonly SpinRecord[],
  categoryOrder: readonly StatId[],
  heroine: HeroineId = DEFAULT_HEROINE,
): LifeTrack {
  const keyOf = (loop: Loop, turn: number) => `${loop}-${turn}`;
  const byKey = new Map(spins.map((s) => [keyOf(s.loop, s.turn), s]));
  // 回した順の (道のり, turn)
  const order: [Loop, number][] = Array.from({ length: GOAL_TURN }, (_, t): [Loop, number] => [0, t]);
  const slip = byKey.get(keyOf(0, GOAL_TURN - 1))?.timeSlip ?? null;
  if (slip === 'gold' || slip === 'rainbow') {
    for (let t = slipTurnOf(slip); t < GOAL_TURN; t++) order.push([1, t]);
  }
  const reversed: LifeStep[] = [];
  let after: Stats = finalStats;
  let i = order.length - 1;
  for (; i >= 0; i--) {
    const [loop, turn] = order[i] ?? [0, 0];
    const s = byKey.get(keyOf(loop, turn));
    if (s === undefined) break;
    const before = mapStatIds((id) => Math.max(0, after[id] - s.gains[id].delta - s.bonus));
    const age = ageOf(turn + 1);
    reversed.push({
      age,
      total: totalOf(after),
      gain: totalOf(after) - totalOf(before),
      gains: s.gains,
      story: lifeStory(s.gains, categoryOrder, age, heroine).line,
      accident: accidentStory(s.gains, categoryOrder, age, heroine)?.line ?? null,
      chance: s.chance,
      missionResult: s.missionResult,
      bonus: s.bonus,
      kakuhen: s.kakuhen,
      premium: s.premium,
      loop: s.loop,
      awakening: s.awakening,
      timeSlip: s.timeSlip,
    });
    after = before;
  }
  return { startTotal: i < 0 ? totalOf(after) : null, steps: reversed.reverse() };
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
