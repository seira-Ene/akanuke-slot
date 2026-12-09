import type { CurtainPlan } from './buildup';
import { GOAL_TURN, YEARS_PER_SPIN } from './life';
import type { GameState, SlipGrade, TimeSlip } from './types';

/**
 * 30 歳のタイムスリップ抽選（引き戻しジャッジ）。
 * 30 歳に届いた瞬間にカーテンが閉まり、「運命のタイムスリップ抽選…！」の煽りとともに 赤 → 金 → 虹 と昇格して、
 * 届いた色の結果になる。結果は 30 歳に届いたスピンの乱数で決めて保存する（カーテンはそれを見せるだけ。うそをつかない）。
 * - 赤（約 67%）：失敗。そのまま 30 歳のリザルトへ
 * - 金（約 24%）：6 年前の 24 歳へ（残り 3 回）
 * - 虹（約 9%）：10 年前の 20 歳へ（残り 5 回）
 * どちらもステータス・ランク・得意・苦手はそのまま引き継ぐ。1 回は 2 歳ずつ進むので、戻る年齢は偶数にしている。
 * 無限に続かないよう、タイムスリップは 1 人生に 1 回まで（戻ったあとに 30 歳に届いたら必ず赤）
 */

/** 金・虹のカーテンになる確率（赤は残り） */
export const TIME_SLIP_ODDS: Readonly<Record<TimeSlip, number>> = { gold: 0.24, rainbow: 0.09 };

/** 何年前に戻るか */
export const TIME_SLIP_YEARS: Readonly<Record<TimeSlip, number>> = { gold: 6, rainbow: 10 };

/** 抽選（r：0 以上 1 未満。1 に近いほど虹）。r = 0 は赤 */
export function rollTimeSlip(r: number): SlipGrade {
  if (r >= 1 - TIME_SLIP_ODDS.rainbow) return 'rainbow';
  if (r >= 1 - TIME_SLIP_ODDS.rainbow - TIME_SLIP_ODDS.gold) return 'gold';
  return 'red';
}

/** 30 歳に届いた回のタイムスリップ抽選の結果。もうタイムスリップした人生は必ず赤（1 人生に 1 回まで） */
export function timeSlipOf(state: Pick<GameState, 'timeSlip'>, r: number): SlipGrade {
  return state.timeSlip === null ? rollTimeSlip(r) : 'red';
}

/** 戻った先の turn（金：12 = 24 歳、虹：10 = 20 歳） */
export function slipTurnOf(slip: TimeSlip): number {
  return GOAL_TURN - TIME_SLIP_YEARS[slip] / YEARS_PER_SPIN;
}

/**
 * 30 歳に届いて、これからタイムスリップする人生なら、その種類（なければ null）。
 * スピンの保存のあと、すぐに applyTimeSlip の状態も保存する（画面はカーテンのあとで戻った年齢を出す）
 */
export function pendingTimeSlipOf(state: GameState): TimeSlip | null {
  const grade = state.lastSpin?.timeSlip ?? null;
  if (state.turn < GOAL_TURN || state.timeSlip !== null || grade === null || grade === 'red') return null;
  return grade;
}

/**
 * タイムスリップした状態（ステータス・ランク・得意・苦手はそのまま、turn だけ巻き戻す）。
 * 前兆・ミッション・確変・覚醒ゾーンは 30 歳で終わっているので、なしから始める。lastSpin は 30 歳に届いた回のまま
 */
export function applyTimeSlip(state: GameState): GameState {
  const slip = pendingTimeSlipOf(state);
  if (slip === null) throw new Error('タイムスリップできる状態ではありません（30 歳の抽選で金・虹が出たときだけ）');
  return { ...state, turn: slipTurnOf(slip), timeSlip: slip, chance: null, mission: null, kakuhen: null, awakening: null };
}

/** 抽選のカーテン：赤で閉まり、届いた色まで昇格する（赤は昇格なし） */
export function timeSlipCurtainOf(grade: SlipGrade): CurtainPlan {
  if (grade === 'rainbow') return { grades: ['red', 'gold', 'rainbow'], fake: false };
  if (grade === 'gold') return { grades: ['red', 'gold'], fake: false };
  return { grades: ['red'], fake: false };
}

/** カーテンが閉まっている間の煽り */
export const TIME_SLIP_TEXT = '運命のタイムスリップ抽選…！';

/** カーテンが開いたときの文字と、タイムスリップのカットインの文字 */
export const TIME_SLIP_REVEAL: Readonly<Record<SlipGrade, { readonly title: string; readonly sub: string }>> = {
  red: { title: '🎉 30歳、ゴール！', sub: 'タイムスリップならず… 30年の集大成へ' },
  gold: { title: '⏳ TIME SLIP!!', sub: '6年前の24歳へ!!' },
  rainbow: { title: '🌈 MIRACLE TIME SLIP!!', sub: '10年前の20歳へ!!' },
};

/** 成長ログの文字（タイムスリップしたとき） */
export function timeSlipLogText(slip: TimeSlip): string {
  const r = TIME_SLIP_REVEAL[slip];
  return `${r.title} ${r.sub} いまの垢抜けをそのまま引き継いで、もう一度 30 歳を目指す！`;
}

/** アルバムの札（タイムスリップした人生） */
export const TIME_SLIP_BADGE: Readonly<Record<TimeSlip, string>> = {
  gold: '⏳ TIME SLIP（24歳へ）',
  rainbow: '🌈 MIRACLE TIME SLIP（20歳へ）',
};
