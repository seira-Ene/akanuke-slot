import { GRADUATION_TURN } from './calendar';
import { newGame, spin, totalOf } from './game';
import { RANK_MIN, toRank, type Rank } from './rank';
import { peerRank } from './ranking';
import { STAT_IDS, type GameState, type Rng } from './types';

/** バランス確認用のシミュレーション（npm run sim と balance.test.ts で使う）。入学から卒業まで回し続ける */
export interface SimulationResult {
  readonly final: GameState;
  /** 卒業時に rank 以上のステータスの数 */
  countAtLeast(rank: Rank): number;
  readonly finalTotal: number;
  readonly finalPeerRank: number;
  /** 各年の終わり（1〜4 回目のスピンのあと）の総合値と同世代順位 */
  readonly totalsByYear: readonly number[];
  readonly peerRanksByYear: readonly number[];
  /** 各スピンでランクが上がったステータスの数 */
  readonly rankUpsBySpin: readonly number[];
}

export function simulatePlayer(rng: Rng, turns: number = GRADUATION_TURN): SimulationResult {
  let state = newGame(rng);
  const totalsByYear: number[] = [];
  const peerRanksByYear: number[] = [];
  const rankUpsBySpin: number[] = [];
  for (let i = 0; i < turns; i++) {
    const before = state;
    state = spin(state, rng);
    rankUpsBySpin.push(STAT_IDS.filter((id) => toRank(state.stats[id]) !== toRank(before.stats[id])).length);
    const total = totalOf(state.stats);
    totalsByYear.push(total);
    peerRanksByYear.push(peerRank(total, state.turn));
  }
  const final = state;
  const finalTotal = totalOf(final.stats);
  return {
    final,
    countAtLeast: (rank) => STAT_IDS.filter((id) => final.stats[id] >= RANK_MIN[rank]).length,
    finalTotal,
    finalPeerRank: peerRank(finalTotal, final.turn),
    totalsByYear,
    peerRanksByYear,
    rankUpsBySpin,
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
