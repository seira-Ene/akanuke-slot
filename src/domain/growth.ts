import { randomInt } from './random';
import { mapStatIds, type GameState, type Rarity, type Rng, type SpinGains, type StatId } from './types';

/** ステータスの上限 */
export const STAT_MAX = 999;

/**
 * レアリティごとの成長値の範囲（得意・苦手の補正前）。1 回のスピン = 2 年ぶんの成長。
 * 目安（npm run sim）：15 回（0〜30 歳）で、ふつうのステータスは B〜A、得意は S に届く。
 */
export const RARITY_RANGE: Readonly<Record<Rarity, { min: number; max: number }>> = {
  normal: { min: 10, max: 16 },
  gold: { min: 21, max: 27 },
  rainbow: { min: 33, max: 39 },
};

/** レアリティの確率（虹・金。ノーマルは残り） */
export interface RarityOdds {
  readonly rainbow: number;
  readonly gold: number;
}

/** ふだんのレアリティの確率（チャンスゾーンの確率は chance.ts） */
export const RARITY_ODDS: RarityOdds = { rainbow: 0.08, gold: 0.22 };

export const STRONG_MULTIPLIER = 1.5;
export const WEAK_MULTIPLIER = 0.7;

/** 1 マスぶんのレアリティを抽選する */
export function rollRarity(rng: Rng, odds: RarityOdds = RARITY_ODDS): Rarity {
  const r = rng();
  if (r < odds.rainbow) return 'rainbow';
  if (r < odds.rainbow + odds.gold) return 'gold';
  return 'normal';
}

/** 得意・苦手の補正をかける（端数切り捨て、最低 +1） */
export function applyAffinity(base: number, id: StatId, strong: StatId, weak: StatId): number {
  if (id === strong) return Math.floor(base * STRONG_MULTIPLIER);
  if (id === weak) return Math.max(1, Math.floor(base * WEAK_MULTIPLIER));
  return base;
}

/**
 * 6 マスの成長を抽選する。
 * 乱数は STAT_IDS の順に「レアリティ → 値」の順で使う（テストで結果を固定できるように順番を固定）。
 */
export function rollGains(state: Pick<GameState, 'strong' | 'weak'>, rng: Rng, odds: RarityOdds = RARITY_ODDS): SpinGains {
  return mapStatIds((id) => {
    const rarity = rollRarity(rng, odds);
    const { min, max } = RARITY_RANGE[rarity];
    const delta = applyAffinity(randomInt(min, max, rng), id, state.strong, state.weak);
    return { delta, rarity };
  });
}
