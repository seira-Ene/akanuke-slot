import { GRADUATION_TURN } from './calendar';
import { newGame, resolveAction, spin, totalOf } from './game';
import { RANK_MIN, type Rank } from './rank';
import { peerRank } from './ranking';
import { STAT_IDS, type Category, type GameState, type Rng } from './types';

/**
 * バランス確認用のシミュレーション（npm run sim と balance.test.ts で使う）。
 * プレイヤーはアクションを確率 completionRate で「完了」、残りは「スキップ」する。
 */
export interface SimulationResult {
  readonly final: GameState;
  /** 卒業時に rank 以上のステータスの数 */
  countAtLeast(rank: Rank): number;
  readonly finalTotal: number;
  readonly finalPeerRank: number;
  /** 各学年の終わり（turn 12, 24, 36, 48）の総合値 */
  readonly totalsByYear: readonly number[];
}

export function simulatePlayer(
  categories: readonly Category[],
  completionRate: number,
  rng: Rng,
  turns: number = GRADUATION_TURN,
): SimulationResult {
  let state = newGame(rng);
  const totalsByYear: number[] = [];
  for (let i = 0; i < turns; i++) {
    state = spin(state, categories, rng);
    state = resolveAction(state, rng() < completionRate ? 'done' : 'skipped');
    if (state.turn % 12 === 0) totalsByYear.push(totalOf(state.stats));
  }
  const final = state;
  const finalTotal = totalOf(final.stats);
  return {
    final,
    countAtLeast: (rank) => STAT_IDS.filter((id) => final.stats[id] >= RANK_MIN[rank]).length,
    finalTotal,
    finalPeerRank: peerRank(finalTotal, final.turn),
    totalsByYear,
  };
}

export function median(values: readonly number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? ((s[mid - 1] ?? 0) + (s[mid] ?? 0)) / 2 : (s[mid] ?? 0);
}
