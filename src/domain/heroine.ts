import { wins } from './kakuhen';
import { ageOf, lifeStageOf, type LifeStageName } from './life';
import type { Rng } from './types';

/**
 * ヒロイン（その人生の女の子）。人生を始めるとき（newGame）は着せ替えで選んでいる子（はじめは茶色の子）で、
 * 6 歳のデビュー（turn 3 に届いた回）に 7% で隠しルートのモンスター娘に分かれる（0 歳では起きない）。
 * 能力の差はなく、違うのは絵・文・称号・演出だけ。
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

/** 着せ替えで選べるキャラ（モンスター娘は選べない。どのキャラでも 6 歳のデビューの 7% で隠しルートになる） */
export type CharacterId = Exclude<HeroineId, 'monster'>;

/** 第 7 週までの人生・ヒロインの記録がないデータの女の子（茶色のロング） */
export const DEFAULT_HEROINE: HeroineId = 'brown';

/** はじめのキャラ（新しく始める人は必ずこの子：茶色のロング × ナチュラル・ローズ） */
export const DEFAULT_CHARACTER: CharacterId = 'brown';

/** モンスター娘ルートに入る確率（6 歳のデビューの回） */
export const MONSTER_RATE = 0.07;

/** モンスター娘ルートに分かれる回（この turn に届いたスピン。6 歳の小学生デビュー） */
export const MONSTER_BRANCH_TURN = 3;

/** 人生 1 つでヒロインの抽選に使う乱数の数（newGame の 8 個のあと） */
export const HEROINE_DRAWS = 2;

export function isHeroineId(v: unknown): v is HeroineId {
  return HEROINE_IDS.some((id) => id === v);
}

export function isMonster(heroine: HeroineId): boolean {
  return heroine === 'monster';
}

/**
 * 人生を始めるときのヒロイン（乱数を必ず 2 個使う。1 個目は以前のモンスター娘の抽選の分で、並びを変えないために読み飛ばす）。
 * 着せ替えで選んでいるキャラ（choice）。choice がなければ（演出ギャラリーなど）2 個目で 6 人から等しく 1 人。
 * モンスター娘にはならない（隠しルートは 6 歳のデビューで分かれる：monsterBranchOf）
 */
export function rollHeroine(rng: Rng, choice?: CharacterId): HeroineId {
  rng();
  const rPick = rng();
  if (choice !== undefined) return choice;
  const index = Math.min(NORMAL_HEROINES.length - 1, Math.floor(rPick * NORMAL_HEROINES.length));
  return NORMAL_HEROINES[index] ?? DEFAULT_HEROINE;
}

/**
 * このスピン（before → turn + 1）で、モンスター娘ルートに分かれるか。6 歳のデビューに届いた回の 7%。
 * タイムスリップで戻ったあと・すでにモンスター娘のときは分かれない。r はスピンの結果の乱数（game.ts の spin）
 */
export function monsterBranchOf(before: { readonly turn: number; readonly heroine: HeroineId; readonly timeSlip: unknown }, r: number): boolean {
  return before.turn + 1 === MONSTER_BRANCH_TURN && before.timeSlip === null && !isMonster(before.heroine) && wins(r, MONSTER_RATE);
}

/** その回（before → after）でモンスター娘ルートに分かれたか */
export function branchedToMonster(before: { readonly heroine: HeroineId }, after: { readonly heroine: HeroineId }): boolean {
  return !isMonster(before.heroine) && isMonster(after.heroine);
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
