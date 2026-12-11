import { AWAKENING_MULTIPLIER, AWAKENING_ODDS, nextAwakening } from './awakening';
import { rarityOddsOf, rollChance } from './chance';
import { monsterBranchOf, rollHeroine, type CharacterId } from './heroine';
import { GOAL_TURN } from './life';
import { addStat, rollGains } from './growth';
import { KAKUHEN_ODDS, nextKakuhen, PREMIUM_RATE, premiumEligible, wins } from './kakuhen';
import { settleMission } from './mission';
import { pickOne, randomInt } from './random';
import { pendingTimeSlipOf, timeSlipOf } from './timeslip';
import { STAT_IDS, type GameState, type Rng, type SpinGains, mapStatIds } from './types';

export { totalOf } from './types';

/** 初期ステータスの範囲 */
export const INITIAL_STAT = { min: 5, max: 15 } as const;

/**
 * 新しい人生（0 歳）を始める。初期値・得意・苦手をランダムに決める（乱数 10 個）。
 * choice：着せ替えで選んでいるキャラ（はじめは茶色の子。なければ 6 人から抽選）。0 歳でモンスター娘になることはない
 */
export function newGame(rng: Rng, cycle = 0, choice?: CharacterId): GameState {
  const stats = mapStatIds(() => randomInt(INITIAL_STAT.min, INITIAL_STAT.max, rng));
  const strong = pickOne(STAT_IDS, rng);
  const weak = pickOne(
    STAT_IDS.filter((id) => id !== strong),
    rng,
  );
  const heroine = rollHeroine(rng, choice);
  return {
    cycle,
    turn: 0,
    stats,
    strong,
    weak,
    lastSpin: null,
    chance: null,
    mission: null,
    kakuhen: null,
    heroine,
    awakening: null,
    timeSlip: null,
  };
}

/**
 * 30 歳（ゴール）になったか（この周はもう回せない）。
 * タイムスリップ抽選に当たって戻る前の状態（pendingTimeSlipOf）も 30 歳のまま。リザルトを出すかは isFinished で見る
 */
export function isGoal(state: GameState): boolean {
  return state.turn >= GOAL_TURN;
}

/** 人生を終えたか（30 歳に届いて、タイムスリップもしない）。リザルト・アルバム・始め直しはこのときだけ */
export function isFinished(state: GameState): boolean {
  return isGoal(state) && pendingTimeSlipOf(state) === null;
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
      loop: state.timeSlip === null ? 0 : 1,
      awakening: state.awakening !== null,
      timeSlip: null,
    },
    chance: null,
  };
}

/**
 * スロットを回す（2 歳進む）：
 * 1. 成長を抽選する（確変中・チャンスゾーンならレアリティが出やすい。確変中は BAD なし）
 * 2. ミッションを進める（達成なら全ステータスにボーナス、節目なら新しいミッション）
 * 3. PREMIUM の抽選（出してよい回の 4%）と、確変の突入・継続の抽選（src/domain/kakuhen.ts）
 * 4. 覚醒ゾーンの抽選（src/domain/awakening.ts。ゾーン中は残りを減らす）
 * 5. 前兆の抽選（次の 1 回がチャンスゾーンになるか。確変中・覚醒ゾーン中は入らない）
 * 6. 30 歳に届いた回は、タイムスリップ抽選（src/domain/timeslip.ts。結果は lastSpin.timeSlip。戻るのは applyTimeSlip）
 *    6 歳のデビューに届いた回は、同じ乱数でモンスター娘ルートの分かれ道（heroine.ts の monsterBranchOf。7%）
 * 乱数は「6 マスの成長（12 個） → 前兆に入るか → オーラの強さ → PREMIUM → 確変 → 覚醒ゾーン → タイムスリップ／分かれ道」の順に、毎回 18 個使う
 * （覚醒ゾーン・タイムスリップの乱数は使わない回も引く。並びを固定するため）
 */
export const SPIN_DRAWS = 18;

export function spin(state: GameState, rng: Rng): GameState {
  if (!canSpin(state)) throw new Error('30 歳でゴールしたので、もう回せません（もう一度人生を始めてください）');
  // 覚醒ゾーン ＞ 確変 ＞ チャンスゾーン の順に熱い確率を使う
  const awakening = state.awakening !== null;
  const odds = awakening ? AWAKENING_ODDS : state.kakuhen !== null ? KAKUHEN_ODDS : rarityOddsOf(state.chance);
  const gains = rollGains(state, rng, odds, awakening ? AWAKENING_MULTIPLIER : 1);
  const settled = settleMission(applySpin(state, gains), state.turn).state;
  const rEntry = rng();
  const rLevel = rng();
  const rPremium = rng();
  const rKakuhen = rng();
  const rAwakening = rng();
  const rSlip = rng();
  const last = settled.lastSpin;
  const premium = state.kakuhen === null && premiumEligible(state, settled) && wins(rPremium, PREMIUM_RATE);
  const timeSlip = isGoal(settled) ? timeSlipOf(state, rSlip) : null;
  const heroine = monsterBranchOf(state, rSlip) ? 'monster' : state.heroine;
  const withPremium: GameState = last === null ? settled : { ...settled, lastSpin: { ...last, premium, timeSlip } };
  const kakuhen = nextKakuhen(state, withPremium, rKakuhen);
  const withKakuhen: GameState = { ...withPremium, kakuhen };
  const nextZone = nextAwakening(state, withKakuhen, rAwakening);
  const chance = kakuhen === null && nextZone === null ? rollChance(settled.turn, rEntry, rLevel) : null;
  return { ...withKakuhen, awakening: nextZone, chance, heroine };
}

/** ゴール後に、もう一度人生を始める（次の周の新しいゲーム） */
export function restart(state: GameState, rng: Rng, choice?: CharacterId): GameState {
  if (!isFinished(state)) throw new Error('30 歳でゴールしてから、もう一度人生を始められます');
  return newGame(rng, state.cycle + 1, choice);
}
