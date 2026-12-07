import { pickAction } from './action';
import { rollGains, STAT_MAX } from './growth';
import { pickOne, randomInt } from './random';
import {
  STAT_IDS,
  type ActionResolution,
  type Category,
  type GameState,
  type RealAction,
  type Rng,
  type SpinGains,
  mapStatIds,
  type Stats,
} from './types';

/** 初期ステータスの範囲 */
export const INITIAL_STAT = { min: 5, max: 15 } as const;

/** 新しいゲームを始める（初期値・得意・苦手をランダムに決める） */
export function newGame(rng: Rng): GameState {
  const stats = mapStatIds(() => randomInt(INITIAL_STAT.min, INITIAL_STAT.max, rng));
  const strong = pickOne(STAT_IDS, rng);
  const weak = pickOne(
    STAT_IDS.filter((id) => id !== strong),
    rng,
  );
  return { turn: 0, stats, strong, weak, boost: false, lastSpin: null };
}

/** 回せるか（前回のアクションが未対応なら回せない） */
export function canSpin(state: GameState): boolean {
  return state.lastSpin === null || state.lastSpin.action.status !== 'pending';
}

/** 成長とアクションを反映した次の状態を返す（state は変更しない） */
export function applySpin(state: GameState, gains: SpinGains, action: RealAction): GameState {
  if (!canSpin(state)) throw new Error('前回のアクションを「完了」か「スキップ」してから回してください');
  return {
    ...state,
    turn: state.turn + 1,
    stats: mapStatIds((id) => Math.min(STAT_MAX, state.stats[id] + gains[id].delta)),
    boost: false,
    lastSpin: { turn: state.turn, gains, action: { ...action, status: 'pending' }, boosted: state.boost },
  };
}

/** スロットを回す：成長を抽選し、リアルアクションを選び、反映した次の状態を返す */
export function spin(state: GameState, categories: readonly Category[], rng: Rng): GameState {
  if (!canSpin(state)) throw new Error('前回のアクションを「完了」か「スキップ」してから回してください');
  const gains = rollGains(state, rng);
  const action = pickAction(gains, categories, rng);
  return applySpin(state, gains, action);
}

/** 未対応のアクションを「完了」または「スキップ」にする。完了なら次の 1 回にブーストがかかる */
export function resolveAction(state: GameState, resolution: ActionResolution): GameState {
  const last = state.lastSpin;
  if (last === null || last.action.status !== 'pending') {
    throw new Error('対応待ちのアクションがありません');
  }
  return {
    ...state,
    boost: resolution === 'done',
    lastSpin: { ...last, action: { ...last.action, status: resolution } },
  };
}

/** 総合垢抜け値（6 ステータスの合計） */
export function totalOf(stats: Stats): number {
  return STAT_IDS.reduce((sum, id) => sum + stats[id], 0);
}
