import { wins } from './kakuhen';
import { ageOf, lifeStageOf, type LifeStageName } from './life';
import type { Rng } from './types';

/**
 * ヒロイン（その人生の女の子）。人生を始めるとき（newGame）に決まり、1 周のあいだは変わらない。
 * 6 人のふつうのヒロインと、隠しルートのモンスター娘。能力の差はなく、違うのは絵・文・称号・演出だけ。
 * 名前は付けず「わたし」のまま（変更計画書 docs/plans/week08-thrill-heroines.md の 5 章）
 */

/** ふつうのヒロイン（抽選で等しく選ぶ。この順番で乱数を割り当てる） */
export const NORMAL_HEROINES = ['green', 'pink', 'violet', 'silver', 'blonde', 'brown'] as const;

/**
 * すべてのヒロイン（DB の players.heroine・lives.heroine の制約と同じ 8 つ）。
 * aurora は全キャラをそろえると選べるシークレットキャラ（抽選では出ない。unlock.ts）
 */
export const HEROINE_IDS = [...NORMAL_HEROINES, 'aurora', 'monster'] as const;
export type HeroineId = (typeof HEROINE_IDS)[number];

/** 着せ替えで選べるキャラ（モンスター娘は選べない。どのキャラでも人生の 7% で隠しルートになる） */
export type CharacterId = Exclude<HeroineId, 'monster'>;

/** 第 7 週までの人生・ヒロインの記録がないデータの女の子（茶色のロング） */
export const DEFAULT_HEROINE: HeroineId = 'brown';

/** モンスター娘ルートに入る確率 */
export const MONSTER_RATE = 0.07;

/** 人生 1 つでヒロインの抽選に使う乱数の数（newGame の 8 個のあと） */
export const HEROINE_DRAWS = 2;

export function isHeroineId(v: unknown): v is HeroineId {
  return HEROINE_IDS.some((id) => id === v);
}

export function isMonster(heroine: HeroineId): boolean {
  return heroine === 'monster';
}

/**
 * ヒロインの抽選（乱数を必ず 2 個使う）。1 個目が当たれば（7%）モンスター娘、
 * そうでなければ着せ替えで選んでいるキャラ（choice）。choice がなければ（演出ギャラリーなど）2 個目で 6 人から等しく 1 人
 */
export function rollHeroine(rng: Rng, choice?: CharacterId): HeroineId {
  const rMonster = rng();
  const rPick = rng();
  if (wins(rMonster, MONSTER_RATE)) return 'monster';
  if (choice !== undefined) return choice;
  const index = Math.min(NORMAL_HEROINES.length - 1, Math.floor(rPick * NORMAL_HEROINES.length));
  return NORMAL_HEROINES[index] ?? DEFAULT_HEROINE;
}

/** モンスター娘ルートの名前（ステージの札・アルバム・シェアに添える） */
export const MONSTER_ROUTE_LABEL = '👹 モンスター娘ルート';

/** モンスター娘ルートが始まったときの全画面とログの文 */
export const MONSTER_INTRO = { title: '👹 隠しルート解放!!', message: 'モンスター娘の人生がはじまった…！' } as const;

/** 画像がないときのモンスター娘の絵文字（年代で段階的に進化する） */
export const MONSTER_EMOJI: Readonly<Record<LifeStageName, string>> = {
  乳幼児: '👾',
  小学生: '😈',
  中学生: '🦇',
  高校生: '🦄',
  大学生: '🧚‍♀️',
  社会人: '🧛‍♀️',
};

/** モンスター娘のカットイン・30 歳の絵文字 */
export const MONSTER_CUTIN_EMOJI = '🧚‍♀️';
export const MONSTER_RESULT_EMOJI = '🧛‍♀️';

/** その回数（turn）の年代の、画像がないときの絵文字（ふつうのヒロインは年代の絵文字） */
export function heroineEmojiOf(heroine: HeroineId, turn: number): string {
  const stage = lifeStageOf(ageOf(turn));
  return isMonster(heroine) ? MONSTER_EMOJI[stage.name] : stage.emoji;
}
