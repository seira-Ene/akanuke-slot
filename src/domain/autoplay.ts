import { isAwakeningEntry } from './awakening';
import { kakuhenEventOf } from './kakuhen';
import { pendingTimeSlipOf } from './timeslip';
import type { GameState } from './types';

/**
 * オートプレイ。off：止まっている／normal：「▶ オート」（演出をぜんぶ見てから次を回す）／fast：「⏩ 高速オート」（演出を飛ばして結果だけ）。
 * 30 歳のゴール（人生を終えた）・止めるボタン・アルバムなどを開いたとき・保存に失敗したときに止まる。
 * 「🔥で止める」が ON なら、熱い回（PREMIUM・確変突入・覚醒ゾーン突入・タイムスリップ）でも止まる（その回の演出は最後まで見せる）
 */
export type AutoMode = 'off' | 'normal' | 'fast';

/** 前の回の演出が終わってから、次を回すまでの間（秒） */
export const AUTO_DELAY: Readonly<Record<Exclude<AutoMode, 'off'>, number>> = { normal: 0.6, fast: 0.25 };

export type HotEvent = 'premium' | 'kakuhen' | 'awakening' | 'timeslip';

export const HOT_EVENT_LABEL: Readonly<Record<HotEvent, string>> = {
  premium: '👑 PREMIUM',
  kakuhen: '🔥 確変突入',
  awakening: '⚡ 覚醒ゾーン突入',
  timeslip: '⏳ タイムスリップ',
};

/** その回（before → after）が熱い回か。覚醒ゾーンは突入の演出（画面が割れる）が出る回 */
export function hotEventOf(before: GameState, after: GameState): HotEvent | null {
  if (after.lastSpin?.premium === true) return 'premium';
  if (kakuhenEventOf(before, after)?.kind === 'enter') return 'kakuhen';
  if (isAwakeningEntry(before)) return 'awakening';
  if (pendingTimeSlipOf(after) !== null) return 'timeslip';
  return null;
}
