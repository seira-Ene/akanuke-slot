import { rarityOddsOf, rollChance } from './chance';
import { GOAL_TURN } from './life';
import { rollGains, STAT_MAX } from './growth';
import { settleMission } from './mission';
import { pickOne, randomInt } from './random';
import { STAT_IDS, type GameState, type Rng, type SpinGains, mapStatIds } from './types';

export { totalOf } from './types';

/** 初期ステータスの範囲 */
export const INITIAL_STAT = { min: 5, max: 15 } as const;

/** 新しい人生（0 歳）を始める。初期値・得意・苦手をランダムに決める */
export function newGame(rng: Rng, cycle = 0): GameState {
  const stats = mapStatIds(() => randomInt(INITIAL_STAT.min, INITIAL_STAT.max, rng));
  const strong = pickOne(STAT_IDS, rng);
  const weak = pickOne(
    STAT_IDS.filter((id) => id !== strong),
    rng,
  );
  return { cycle, turn: 0, stats, strong, weak, lastSpin: null, chance: null, mission: null };
}

/** 30 歳（ゴール）になったか（この周はもう回せない） */
export function isGoal(state: GameState): boolean {
  return state.turn >= GOAL_TURN;
}

/** 回せるか（ゴールするまでは、いつでも続けて回せる） */
export function canSpin(state: GameState): boolean {
  return !isGoal(state);
}

/**
 * 成長を反映した次の状態を返す（state は変更しない）。
 * チャンスゾーン（state.chance）はこのスピンで使い切る。ミッションと前兆の抽選は spin が行う
 */
export function applySpin(state: GameState, gains: SpinGains): GameState {
  if (!canSpin(state)) throw new Error('30 歳でゴールしたので、もう回せません（もう一度人生を始めてください）');
  return {
    ...state,
    turn: state.turn + 1,
    stats: mapStatIds((id) => Math.min(STAT_MAX, state.stats[id] + gains[id].delta)),
    lastSpin: { turn: state.turn, gains, chance: state.chance, bonus: 0, missionResult: null },
    chance: null,
  };
}

/**
 * スロットを回す（2 歳進む）：
 * 1. 成長を抽選する（チャンスゾーンならレアリティが出やすい）
 * 2. ミッションを進める（達成なら全ステータスにボーナス、節目なら新しいミッション）
 * 3. 前兆の抽選（次の 1 回がチャンスゾーンになるか）
 * 乱数は「6 マスの成長（12 個） → 前兆に入るか → オーラの強さ」の順に、毎回 14 個使う
 */
export function spin(state: GameState, rng: Rng): GameState {
  if (!canSpin(state)) throw new Error('30 歳でゴールしたので、もう回せません（もう一度人生を始めてください）');
  const gains = rollGains(state, rng, rarityOddsOf(state.chance));
  const settled = settleMission(applySpin(state, gains), state.turn).state;
  const rEntry = rng();
  const rLevel = rng();
  return { ...settled, chance: rollChance(settled.turn, rEntry, rLevel) };
}

/** ゴール後に、もう一度人生を始める（次の周の新しいゲーム） */
export function restart(state: GameState, rng: Rng): GameState {
  if (!isGoal(state)) throw new Error('30 歳でゴールしてから、もう一度人生を始められます');
  return newGame(rng, state.cycle + 1);
}
