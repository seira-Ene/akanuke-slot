import { describe, expect, it } from 'vitest';
import { seededRng, sequenceRng } from '../test/helpers';
import { applyAffinity, RARITY_ODDS, RARITY_RANGE, rollGains, rollRarity } from './growth';
import { STAT_IDS, type Rarity } from './types';

const plain = { strong: 'skincare', weak: 'hair', boost: false } as const;

describe('rollRarity', () => {
  it('しきい値の境目で正しいレアリティになる', () => {
    expect(rollRarity(false, () => 0)).toBe('rainbow');
    expect(rollRarity(false, () => 0.0499)).toBe('rainbow');
    expect(rollRarity(false, () => 0.05)).toBe('gold');
    expect(rollRarity(false, () => 0.2499)).toBe('gold');
    expect(rollRarity(false, () => 0.25)).toBe('normal');
    expect(rollRarity(true, () => 0.14)).toBe('rainbow');
    expect(rollRarity(true, () => 0.15)).toBe('gold');
  });

  it.each([
    [false, RARITY_ODDS.base],
    [true, RARITY_ODDS.boosted],
  ])('10 万回の出現率が設定値 ±1%（boost=%s）', (boosted, odds) => {
    const rng = seededRng(42);
    const counts: Record<Rarity, number> = { normal: 0, gold: 0, rainbow: 0 };
    const n = 100_000;
    for (let i = 0; i < n; i++) counts[rollRarity(boosted, rng)]++;
    expect(Math.abs(counts.rainbow / n - odds.rainbow)).toBeLessThan(0.01);
    expect(Math.abs(counts.gold / n - odds.gold)).toBeLessThan(0.01);
    expect(Math.abs(counts.normal / n - (1 - odds.rainbow - odds.gold))).toBeLessThan(0.01);
  });
});

describe('applyAffinity', () => {
  it('得意は ×1.5（切り捨て）、苦手は ×0.7（切り捨て・最低 1）、それ以外はそのまま', () => {
    expect(applyAffinity(5, 'skincare', 'skincare', 'hair')).toBe(7);
    expect(applyAffinity(20, 'skincare', 'skincare', 'hair')).toBe(30);
    expect(applyAffinity(5, 'hair', 'skincare', 'hair')).toBe(3);
    expect(applyAffinity(1, 'hair', 'skincare', 'hair')).toBe(1);
    expect(applyAffinity(5, 'makeup', 'skincare', 'hair')).toBe(5);
  });
});

describe('rollGains', () => {
  it('乱数を固定すると結果が決まる（STAT_IDS 順に レアリティ → 値）', () => {
    // skincare: rainbow, 値は範囲の最小 → 15 ×1.5 = 22 / hair: gold, 最大 → 12 ×0.7 = 8 / 残り: normal, 最小 1
    const rng = sequenceRng([0, 0, 0.1, 0.9999, 0.9, 0]);
    const gains = rollGains(plain, rng);
    expect(gains.skincare).toEqual({ rarity: 'rainbow', delta: 22 });
    expect(gains.hair).toEqual({ rarity: 'gold', delta: 8 });
    expect(gains.makeup).toEqual({ rarity: 'normal', delta: 1 });
  });

  it('6 マスすべての値が、そのレアリティの範囲（補正込み）に収まる', () => {
    const rng = seededRng(7);
    for (let i = 0; i < 5000; i++) {
      const gains = rollGains({ ...plain, boost: i % 2 === 0 }, rng);
      for (const id of STAT_IDS) {
        const { delta, rarity } = gains[id];
        const { min, max } = RARITY_RANGE[rarity];
        expect(delta).toBeGreaterThanOrEqual(applyAffinity(min, id, plain.strong, plain.weak));
        expect(delta).toBeLessThanOrEqual(applyAffinity(max, id, plain.strong, plain.weak));
      }
    }
  });
});
