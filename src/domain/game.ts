import { rarityOddsOf, rollChance } from './chance';
import { rollHeroine } from './heroine';
import { GOAL_TURN } from './life';
import { addStat, rollGains } from './growth';
import { KAKUHEN_ODDS, nextKakuhen, PREMIUM_RATE, premiumEligible, wins } from './kakuhen';
import { settleMission } from './mission';
import { pickOne, randomInt } from './random';
import { STAT_IDS, type GameState, type Rng, type SpinGains, mapStatIds } from './types';

export { totalOf } from './types';

/** 初期ステータスの範囲 */
export const INITIAL_STAT = { min: 5, max: 15 } as const;

/** 新しい人生（0 歳）を始める。初期値・得意・苦手・ヒロインをランダムに決める（乱数 10 個） */
export function newGame(rng: Rng, cycle = 0): GameState {
  const stats = mapStatIds(() => randomInt(INITIAL_STAT.min, INITIAL_STAT.max, rng));
  const strong = pickOne(STAT_IDS, rng);
  const weak = pickOne(
    STAT_IDS.filter((id) => id !== strong),
    rng,
  );
  const heroine = rollHeroine(rng);
  return { cycle, turn: 0, stats, strong, weak, lastSpin: null, chance: null, mission: null, kakuhen: null, heroine };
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
 * チャンスゾーン（state.chance）はこのスピンで使い切る。ミッション・前兆・PREMIUM・確変の抽選は spin が行う
 * （確変の状態はそのまま引き継ぐ。確変中の回かどうかは lastSpin.kakuhen に残す）
 */
export function applySpin(state: GameState, gains: SpinGains): GameState {
  if (!canSpin(state)) throw new Error('30 歳でゴールしたので、もう回せません（もう一度人生を始めてください）');
  return {
    ...state,
    turn: state.turn + 1,
    stats: mapStatIds((id) => addStat(state.stats[id], gains[id].delta)),
    lastSpin: {
      turn: state.turn,
      gains,
      chance: state.chance,
      bonus: 0,
      missionResult: null,
      kakuhen: state.kakuhen !== null,
      premium: false,
    },
    chance: null,
  };
}

/**
 * スロットを回す（2 歳進む）：
 * 1. 成長を抽選する（確変中・チャンスゾーンならレアリティが出やすい。確変中は BAD なし）
 * 2. ミッションを進める（達成なら全ステータスにボーナス、節目なら新しいミッション）
 * 3. PREMIUM の抽選（出してよい回の 4%）と、確変の突入・継続の抽選（src/domain/kakuhen.ts）
 * 4. 前兆の抽選（次の 1 回がチャンスゾーンになるか。確変中は入らない）
 * 乱数は「6 マスの成長（12 個） → 前兆に入るか → オーラの強さ → PREMIUM → 確変」の順に、毎回 16 個使う
 */
export function spin(state: GameState, rng: Rng): GameState {
  if (!canSpin(state)) throw new Error('30 歳でゴールしたので、もう回せません（もう一度人生を始めてください）');
  const odds = state.kakuhen !== null ? KAKUHEN_ODDS : rarityOddsOf(state.chance);
  const gains = rollGains(state, rng, odds);
  const settled = settleMission(applySpin(state, gains), state.turn).state;
  const rEntry = rng();
  const rLevel = rng();
  const rPremium = rng();
  const rKakuhen = rng();
  const last = settled.lastSpin;
  const premium = state.kakuhen === null && premiumEligible(state, settled) && wins(rPremium, PREMIUM_RATE);
  const withPremium: GameState = last === null ? settled : { ...settled, lastSpin: { ...last, premium } };
  const kakuhen = nextKakuhen(state, withPremium, rKakuhen);
  return { ...withPremium, kakuhen, chance: kakuhen === null ? rollChance(settled.turn, rEntry, rLevel) : null };
}

/** ゴール後に、もう一度人生を始める（次の周の新しいゲーム） */
export function restart(state: GameState, rng: Rng): GameState {
  if (!isGoal(state)) throw new Error('30 歳でゴールしてから、もう一度人生を始められます');
  return newGame(rng, state.cycle + 1);
}
