import { GRADUATION_TURN } from './calendar';
import { rollGains, STAT_MAX } from './growth';
import { pickOne, randomInt } from './random';
import { STAT_IDS, type GameState, type Rng, type SpinGains, mapStatIds, type Stats } from './types';

/** 初期ステータスの範囲 */
export const INITIAL_STAT = { min: 5, max: 15 } as const;

/** 新しいゲーム（入学）を始める。初期値・得意・苦手をランダムに決める */
export function newGame(rng: Rng, cycle = 0): GameState {
  const stats = mapStatIds(() => randomInt(INITIAL_STAT.min, INITIAL_STAT.max, rng));
  const strong = pickOne(STAT_IDS, rng);
  const weak = pickOne(
    STAT_IDS.filter((id) => id !== strong),
    rng,
  );
  return { cycle, turn: 0, stats, strong, weak, lastSpin: null };
}

/** 卒業したか（この周はもう回せない） */
export function isGraduated(state: GameState): boolean {
  return state.turn >= GRADUATION_TURN;
}

/** 回せるか（卒業するまでは、いつでも続けて回せる） */
export function canSpin(state: GameState): boolean {
  return !isGraduated(state);
}

/** 成長を反映した次の状態を返す（state は変更しない） */
export function applySpin(state: GameState, gains: SpinGains): GameState {
  if (!canSpin(state)) throw new Error('卒業したので、もう回せません（もう一度入学してください）');
  return {
    ...state,
    turn: state.turn + 1,
    stats: mapStatIds((id) => Math.min(STAT_MAX, state.stats[id] + gains[id].delta)),
    lastSpin: { turn: state.turn, gains },
  };
}

/** スロットを回す（1 年進む）：成長を抽選し、反映した次の状態を返す */
export function spin(state: GameState, rng: Rng): GameState {
  if (!canSpin(state)) throw new Error('卒業したので、もう回せません（もう一度入学してください）');
  return applySpin(state, rollGains(state, rng));
}

/** 卒業後に、もう一度入学する（次の周の新しいゲーム） */
export function restart(state: GameState, rng: Rng): GameState {
  if (!isGraduated(state)) throw new Error('卒業してから入学し直せます');
  return newGame(rng, state.cycle + 1);
}

/** 総合垢抜け値（6 ステータスの合計） */
export function totalOf(stats: Stats): number {
  return STAT_IDS.reduce((sum, id) => sum + stats[id], 0);
}
