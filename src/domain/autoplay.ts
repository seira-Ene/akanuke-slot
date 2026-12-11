import { isAwakeningEntry } from './awakening';
import type { EffectId } from './effectBook';
import { branchedToMonster } from './heroine';
import { isJackpotSpin } from './jackpot';
import { kakuhenEventOf } from './kakuhen';
import { pendingTimeSlipOf } from './timeslip';
import type { GameState } from './types';

/**
 * オートプレイ。off：止まっている／normal：「▶ オート」（演出をぜんぶ見てから次を回す）／fast：「⏩ 高速オート」（演出を飛ばして結果だけ）。
 * 30 歳のゴール（人生を終えた）・止めるボタン・アルバムなどを開いたとき・保存に失敗したときに止まる。
 * 「🎬 演出で止める」が ON なら、演出が出る回（大当たり級の目・PREMIUM・確変の突入と継続・覚醒ゾーン突入・タイムスリップ・
 * モンスター娘ルート）と、演出図鑑に新しい演出が入った回で止まる。その回の演出は最後まで見せる（高速オートでも、その回だけは演出あり）
 */
export type AutoMode = 'off' | 'normal' | 'fast';

/** 前の回の演出が終わってから、次を回すまでの間（秒） */
export const AUTO_DELAY: Readonly<Record<Exclude<AutoMode, 'off'>, number>> = { normal: 0.6, fast: 0.25 };

/** オートを止めた出来事（強い順） */
export type HotEvent = 'premium' | 'kakuhen' | 'awakening' | 'timeslip' | 'monster' | 'continue' | 'jackpot' | 'book';

export const HOT_EVENT_LABEL: Readonly<Record<HotEvent, string>> = {
  premium: '👑 PREMIUM',
  kakuhen: '🔥 確変突入',
  awakening: '⚡ 覚醒ゾーン突入',
  timeslip: '⏳ タイムスリップ',
  monster: '👹 隠しルート解放',
  continue: '♨️ 確変継続',
  jackpot: '✨ 大当たり',
  book: '🎬 図鑑に新しい演出',
};

/**
 * その回（before → after）が、演出が出る回か。覚醒ゾーンは突入の演出（画面が割れる）が出る回。
 * fresh：その回に演出図鑑へ新しく入る演出（なければ空）
 */
export function hotEventOf(before: GameState, after: GameState, fresh: readonly EffectId[] = []): HotEvent | null {
  if (after.lastSpin?.premium === true) return 'premium';
  const kakuhen = kakuhenEventOf(before, after);
  if (kakuhen?.kind === 'enter') return 'kakuhen';
  if (isAwakeningEntry(before)) return 'awakening';
  if (pendingTimeSlipOf(after) !== null) return 'timeslip';
  if (branchedToMonster(before, after)) return 'monster';
  if (kakuhen?.kind === 'continue') return 'continue';
  if (isJackpotSpin(before, after)) return 'jackpot';
  if (fresh.length > 0) return 'book';
  return null;
}
