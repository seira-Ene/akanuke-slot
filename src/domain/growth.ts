import { randomInt } from './random';
import { mapStatIds, type GameState, type Rarity, type Rng, type SpinGains, type StatId } from './types';

/** ステータスの上限 */
export const STAT_MAX = 999;

/** レアリティごとの成長値の範囲（得意・苦手の補正前） */
export const RARITY_RANGE: Readonly<Record<Rarity, { min: number; max: number }>> = {
  normal: { min: 1, max: 5 },
  gold: { min: 8, max: 12 },
  rainbow: { min: 15, max: 20 },
};

/** レアリティの確率。ノーマルは残り */
export const RARITY_ODDS = {
  base: { rainbow: 0.05, gold: 0.2 },
  boosted: { rainbow: 0.15, gold: 0.2 },
} as const;

export const STRONG_MULTIPLIER = 1.5;
export const WEAK_MULTIPLIER = 0.7;

/** 1 マスぶんのレアリティを抽選する */
export function rollRarity(boosted: boolean, rng: Rng): Rarity {
  const odds = boosted ? RARITY_ODDS.boosted : RARITY_ODDS.base;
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
export function rollGains(state: Pick<GameState, 'strong' | 'weak' | 'boost'>, rng: Rng): SpinGains {
  return mapStatIds((id) => {
    const rarity = rollRarity(state.boost, rng);
    const { min, max } = RARITY_RANGE[rarity];
    const delta = applyAffinity(randomInt(min, max, rng), id, state.strong, state.weak);
    return { delta, rarity };
  });
}
