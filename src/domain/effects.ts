import { GOAL_TURN, ageOf } from './life';
import { toRank } from './rank';
import { storyEraOf, type StoryEra } from './story';
import { STAT_IDS, type Category, type GameState, type StatId } from './types';

/** カットインの条件（バランス調整はここだけを変える） */
export const CUT_IN_RULES = {
  /** レインボーがこのマス数以上 */
  minRainbows: 2,
  /** 6 マスの成長値の合計がこれ以上 */
  minTotalGain: 160,
} as const;

/** 優先順位の高い順 */
export type CutInKind = 'goal' | 'rankS' | 'rainbow' | 'bigGain';

export interface CutIn {
  readonly kind: CutInKind;
  /** 大きく出すキメ台詞 */
  readonly title: string;
  /** その下の一言 */
  readonly line: string;
}

/** 虹の覚醒のときの一言（年代ごと） */
export const RAINBOW_LINES: Readonly<Record<StoryEra, string>> = {
  baby: 'ご近所で評判のかわいさに！',
  child: 'クラス中の視線を釘付けにした！',
  teen: '学年中のうわさの的に！',
  college: 'キャンパス中が振り向いた！',
  adult: '街ですれ違う人が思わず振り返った！',
};

/** 直前のスピン（before → after）がカットインの回なら、その種類。カットインなしなら null */
export function cutInKindOf(before: GameState, after: GameState): { kind: CutInKind; statId: StatId | null } | null {
  const last = after.lastSpin;
  if (last === null || after.turn !== before.turn + 1) return null;
  if (after.turn >= GOAL_TURN) return { kind: 'goal', statId: null };
  const newS = STAT_IDS.find((id) => toRank(before.stats[id]) !== 'S' && toRank(after.stats[id]) === 'S');
  if (newS !== undefined) return { kind: 'rankS', statId: newS };
  const rainbows = STAT_IDS.filter((id) => last.gains[id].rarity === 'rainbow').length;
  if (rainbows >= CUT_IN_RULES.minRainbows) return { kind: 'rainbow', statId: null };
  if (totalGain(after) >= CUT_IN_RULES.minTotalGain) return { kind: 'bigGain', statId: null };
  return null;
}

/** 直前のスピンの 6 マスの成長値の合計 */
export function totalGain(state: GameState): number {
  const last = state.lastSpin;
  return last === null ? 0 : STAT_IDS.reduce((sum, id) => sum + last.gains[id].delta, 0);
}

/** カットインの台詞まで決める（カテゴリ名は categories から） */
export function cutInOf(before: GameState, after: GameState, categories: readonly Category[]): CutIn | null {
  const hit = cutInKindOf(before, after);
  if (hit === null) return null;
  switch (hit.kind) {
    case 'goal':
      return { kind: 'goal', title: '🎉 30歳、ゴール!! 🎉', line: '垢抜け人生、ここに完成！' };
    case 'rankS': {
      const name = categories.find((c) => c.id === hit.statId)?.name ?? '';
      return { kind: 'rankS', title: '👑 Sランク到達!! 👑', line: `${name}を極めた！` };
    }
    case 'rainbow':
      return { kind: 'rainbow', title: '✨ 奇跡の垢抜け覚醒!! ✨', line: RAINBOW_LINES[storyEraOf(ageOf(after.turn)).id] };
    case 'bigGain':
      return { kind: 'bigGain', title: '💥 垢抜け大爆発!! 💥', line: `合計 +${totalGain(after)} の大成長！` };
  }
}
