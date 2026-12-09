import { isAwakeningEntry } from './awakening';
import { cutInKindOf, type CutInKind } from './effects';
import { canSpin, isFinished, newGame, spin, totalOf } from './game';
import { isRankUp, RANK_MIN, type Rank } from './rank';
import { peerRank } from './ranking';
import { resultOf } from './result';
import { applyTimeSlip, pendingTimeSlipOf } from './timeslip';
import { STAT_IDS, type GameState, type MissionKind, type Rng, type SlipGrade } from './types';

/**
 * バランス確認用のシミュレーション（npm run sim と balance.test.ts で使う）。0 歳から 30 歳まで回し続ける。
 * 30 歳のタイムスリップ抽選に当たったら、戻った年齢からもう一度 30 歳まで回す（ゴール時の値は最後の 30 歳）
 */
export interface SimulationResult {
  readonly final: GameState;
  /** ゴール（30 歳）時に rank 以上のステータスの数 */
  countAtLeast(rank: Rank): number;
  readonly finalTotal: number;
  readonly finalPeerRank: number;
  /** 1 回目の道のりの各スピンのあと（2, 4, … 30 歳）の総合値と同世代順位（タイムスリップのあとの回は含めない） */
  readonly totalsBySpin: readonly number[];
  readonly peerRanksBySpin: readonly number[];
  /** 各スピン（タイムスリップのあとの回も）でランクが上がったステータスの数 */
  readonly rankUpsBySpin: readonly number[];
  /** 各スピン（タイムスリップのあとの回も）のカットイン（なしは null） */
  readonly cutIns: readonly (CutInKind | null)[];
  /** 回した回数（ふつうは 15。タイムスリップすると 18 か 20） */
  readonly spins: number;
  /** 1 回目に 30 歳に届いたときのタイムスリップ抽選の結果 */
  readonly slip: SlipGrade | null;
  /** 覚醒ゾーンに突入した回数と、覚醒ゾーンで回した回数 */
  readonly awakeningEntries: number;
  readonly awakeningSpins: number;
  /** 30 歳のリザルトの★（ゴールまで回したときだけ） */
  readonly stars: number | null;
  /** チャンスゾーンで回した回数 */
  readonly zones: number;
  /** ミッションが発生した回数と達成した回数 */
  readonly missionsIssued: number;
  readonly missionsSucceeded: number;
  /** 確変に突入した回数と、確変で回した回数 */
  readonly kakuhenEntries: number;
  readonly kakuhenSpins: number;
  /** 結果が出たミッション（種類と、達成したか） */
  readonly missionResults: readonly { readonly kind: MissionKind; readonly success: boolean }[];
}

export function simulatePlayer(rng: Rng, maxSpins = Infinity): SimulationResult {
  let state = newGame(rng);
  const totalsBySpin: number[] = [];
  const peerRanksBySpin: number[] = [];
  const rankUpsBySpin: number[] = [];
  const cutIns: (CutInKind | null)[] = [];
  let zones = 0;
  let missionsIssued = 0;
  let missionsSucceeded = 0;
  let kakuhenEntries = 0;
  let kakuhenSpins = 0;
  let awakeningEntries = 0;
  let awakeningSpins = 0;
  let spins = 0;
  let slip: SlipGrade | null = null;
  const missionResults: { kind: MissionKind; success: boolean }[] = [];
  while (spins < maxSpins && canSpin(state)) {
    const before = state;
    state = spin(state, rng);
    spins++;
    if (state.lastSpin?.awakening) awakeningSpins++;
    if (isAwakeningEntry(before)) awakeningEntries++;
    if (slip === null && state.lastSpin?.timeSlip) slip = state.lastSpin.timeSlip;
    if (state.lastSpin?.chance != null) zones++;
    if (state.lastSpin?.kakuhen) kakuhenSpins++;
    if (before.kakuhen === null && state.kakuhen !== null) kakuhenEntries++;
    if (state.mission !== null && state.mission.issuedTurn === state.turn) missionsIssued++;
    if (state.lastSpin?.missionResult === 'success') missionsSucceeded++;
    const result = state.lastSpin?.missionResult;
    if (before.mission && result) missionResults.push({ kind: before.mission.kind, success: result === 'success' });
    cutIns.push(cutInKindOf(before, state)?.kind ?? null);
    rankUpsBySpin.push(STAT_IDS.filter((id) => isRankUp(before.stats[id], state.stats[id])).length);
    const total = totalOf(state.stats);
    if (state.lastSpin?.loop === 0) {
      totalsBySpin.push(total);
      peerRanksBySpin.push(peerRank(total, state.turn));
    }
    if (pendingTimeSlipOf(state) !== null) state = applyTimeSlip(state);
  }
  const final = state;
  const finalTotal = totalOf(final.stats);
  return {
    final,
    countAtLeast: (rank) => STAT_IDS.filter((id) => final.stats[id] >= RANK_MIN[rank]).length,
    finalTotal,
    finalPeerRank: peerRank(finalTotal, final.turn),
    totalsBySpin,
    peerRanksBySpin,
    rankUpsBySpin,
    cutIns,
    stars: isFinished(final) ? resultOf(final, []).stars : null,
    zones,
    missionsIssued,
    missionsSucceeded,
    kakuhenEntries,
    kakuhenSpins,
    missionResults,
    spins,
    slip,
    awakeningEntries,
    awakeningSpins,
  };
}

export function median(values: readonly number[]): number {
  return quantile(values, 0.5);
}

/** 小さい順に並べたときの q（0〜1）の位置の値（最も近い順位の方法） */
export function quantile(values: readonly number[], q: number): number {
  const s = [...values].sort((a, b) => a - b);
  if (s.length === 0) return 0;
  if (q === 0.5 && s.length % 2 === 0) {
    const mid = s.length / 2;
    return ((s[mid - 1] ?? 0) + (s[mid] ?? 0)) / 2;
  }
  return s[Math.min(s.length - 1, Math.max(0, Math.round(q * (s.length - 1))))] ?? 0;
}
