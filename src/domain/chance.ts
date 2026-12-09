import { debutOf, GOAL_TURN } from './life';
import { pick } from './presentation';
import { RARITY_ODDS, type RarityOdds } from './growth';
import type { ChanceLevel } from './types';

/**
 * 前兆とチャンスゾーン。
 * スピンが終わったあと、まれに「前兆」に入る（画面のふちにオーラ）。次の 1 回はチャンスゾーンで、レアリティが出やすい。
 * 前兆の状態は保存する（再読み込みしてもオーラが残る）。
 */

/** 前兆に入る確率 */
export const CHANCE_RATE = {
  /** ふだん */
  normal: 0.08,
  /** 次の回でライフステージの節目（デビュー）を迎えるとき（節目の前はザワつく） */
  beforeMilestone: 0.25,
} as const;

/** オーラの強さの抽選表（白 → 赤） */
export const CHANCE_LEVEL_TABLE: readonly (readonly [ChanceLevel, number])[] = [
  [1, 0.4],
  [2, 0.3],
  [3, 0.2],
  [4, 0.1],
];

/** チャンスゾーンでのレアリティの確率（ふだんは RARITY_ODDS）。BAD はふだんの半分 */
export const CHANCE_ODDS: Readonly<Record<ChanceLevel, RarityOdds>> = {
  1: { rainbow: 0.12, gold: 0.26, bad: 0.05 },
  2: { rainbow: 0.16, gold: 0.28, bad: 0.05 },
  3: { rainbow: 0.22, gold: 0.3, bad: 0.05 },
  4: { rainbow: 0.3, gold: 0.32, bad: 0.05 },
};

/** オーラの名前と文字 */
export const CHANCE_AURA: Readonly<Record<ChanceLevel, { readonly color: string; readonly text: string }>> = {
  1: { color: '白', text: 'ザワ…' },
  2: { color: '青', text: 'ザワザワ…' },
  3: { color: '緑', text: 'キラキラ…' },
  4: { color: '赤', text: 'キラキラキラ…!!' },
};

/** そのスピンで使うレアリティの確率 */
export function rarityOddsOf(chance: ChanceLevel | null): RarityOdds {
  return chance === null ? RARITY_ODDS : CHANCE_ODDS[chance];
}

/**
 * スピンのあと（turn になったとき）に前兆に入るかを決める。
 * 30 歳のゴールと、次が最後の 1 回になるとき（turn ≥ GOAL_TURN − 1）は入らない。
 * rEntry：入るかどうか、rLevel：オーラの強さ（どちらも 0 以上 1 未満。入らないときも使う数は同じ）
 */
export function rollChance(turn: number, rEntry: number, rLevel: number): ChanceLevel | null {
  if (turn >= GOAL_TURN - 1) return null;
  const rate = debutOf(turn, turn + 1) === null ? CHANCE_RATE.normal : CHANCE_RATE.beforeMilestone;
  return rEntry < rate ? pick(CHANCE_LEVEL_TABLE, rLevel) : null;
}
