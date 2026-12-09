import type { RarityOdds } from './growth';
import { wins } from './kakuhen';
import { GOAL_TURN } from './life';
import type { GameState, SpinRecord } from './types';

/**
 * ⚡ 覚醒ゾーン（AWAKENING ZONE）。まれに画面が割れて突入する特化ゾーン。
 * - 突入はスピンの結果の乱数で決めて保存する（先に結果、あとから演出）。突入が決まった次の「回す」で、
 *   画面が「ガシャン！バリン！！」と割れてロゴが出る。それまで画面には何も出さない（ネタばらししない）
 * - 突入した回から 3 回続く。ゾーンの回はゴールド・レインボーが大幅に出やすく（BAD なし）、伸びは ×1.2
 *   （レインボーが出やすいので、確変の突入のきっかけ（虹 3 マス以上）も増える）
 * - 確変中・ゾーン中・30 歳のゴールでは突入しない。ゾーンの間は前兆（チャンスゾーン）に入らない。30 歳で終わる
 * - 抽選は「乱数が 1 − 確率 以上なら当たり」（乱数 0 では当たらない）
 */

/** 1 回の覚醒ゾーンで回す回数（突入した回を含む） */
export const AWAKENING_SPINS = 3;
/**
 * 突入の確率（突入できる回のうち）。突入できない回（確変中・ゾーン中・ゴール）があるので、
 * 全スピンのうち画面が割れるのは約 2.3%（npm run sim）
 */
export const AWAKENING_RATE = 0.03;
/** 覚醒ゾーンのレアリティの確率（確変より熱い。BAD は出ない） */
export const AWAKENING_ODDS: RarityOdds = { rainbow: 0.2, gold: 0.4, bad: 0 };
/** 覚醒ゾーンの伸びの倍率 */
export const AWAKENING_MULTIPLIER = 1.2;

/**
 * スピンのあと（after：成長・ミッション・確変を反映した状態）の覚醒ゾーンの残りの回数（なければ null）。
 * ゾーン中は 1 つ減らし、ゾーンの外では突入の抽選（確変中・ゴールでは入らない）。r：突入の抽選（0 以上 1 未満）
 */
export function nextAwakening(before: GameState, after: GameState, r: number): number | null {
  if (after.turn >= GOAL_TURN) return null;
  if (before.awakening !== null) return before.awakening > 1 ? before.awakening - 1 : null;
  if (after.kakuhen !== null) return null;
  return wins(r, AWAKENING_RATE) ? AWAKENING_SPINS : null;
}

/** この回が覚醒ゾーンの最初の回か（「回す」を押したら画面が割れて突入する） */
export function isAwakeningEntry(before: Pick<GameState, 'awakening'>): boolean {
  return before.awakening === AWAKENING_SPINS;
}

/**
 * 画面に覚醒ゾーンを出してよいか（ゾーンの回を回したあとで、まだ続いているとき）。
 * 突入が決まっただけの回（次の「回す」で割れる）は、まだ出さない
 */
export function awakeningShown(state: Pick<GameState, 'awakening' | 'lastSpin'>): boolean {
  return state.awakening !== null && state.lastSpin !== null && state.lastSpin.awakening;
}

/** 覚醒ゾーンの帯の文字（例「⚡ 覚醒ゾーン あと 2 回」） */
export function awakeningStatusText(remaining: number): string {
  return `⚡ 覚醒ゾーン あと ${remaining} 回`;
}

/** 画面が割れたあとに出すロゴ */
export const AWAKENING_LOGO = { title: '⚡ 覚醒ゾーン突入!! ⚡', sub: 'AWAKENING ZONE' } as const;

/** 成長ログの文字 */
export function awakeningLogText(spin: Pick<SpinRecord, 'awakening'>, entry: boolean): string | null {
  if (!spin.awakening || !entry) return null;
  return `⚡ 覚醒ゾーン突入!! AWAKENING ZONE（${AWAKENING_SPINS} 回、レア大幅アップ・伸び ×${AWAKENING_MULTIPLIER}）`;
}
