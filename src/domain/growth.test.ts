import { describe, expect, it } from 'vitest';
import { seededRng, sequenceRng } from '../test/helpers';
import { addStat, applyAffinity, RARITY_ODDS, RARITY_RANGE, rarityOfDelta, rollGains, rollRarity, STAT_MAX, toneOf } from './growth';
import { STAT_IDS, type Rarity } from './types';

const plain = { strong: 'skincare', weak: 'hair' } as const;

describe('rollRarity', () => {
  it('しきい値の境目で正しいレアリティになる', () => {
    expect(rollRarity(() => 0)).toBe('rainbow');
    expect(rollRarity(() => 0.0499)).toBe('rainbow');
    expect(rollRarity(() => 0.05)).toBe('gold');
    expect(rollRarity(() => 0.2999)).toBe('gold');
    expect(rollRarity(() => 0.3)).toBe('normal');
    expect(rollRarity(() => 0.8999)).toBe('normal');
    // 1 に近い端の 10% が BAD
    expect(rollRarity(() => 0.9)).toBe('bad');
    expect(rollRarity(() => 0.9999)).toBe('bad');
  });

  it('BAD の確率が 0 なら BAD は出ない（確変中）', () => {
    expect(rollRarity(() => 0.9999, { rainbow: 0.2, gold: 0.4, bad: 0 })).toBe('normal');
  });

  it('10 万回の出現率が設定値 ±1%', () => {
    const rng = seededRng(42);
    const counts: Record<Rarity, number> = { bad: 0, normal: 0, gold: 0, rainbow: 0 };
    const n = 100_000;
    for (let i = 0; i < n; i++) counts[rollRarity(rng)]++;
    expect(Math.abs(counts.rainbow / n - RARITY_ODDS.rainbow)).toBeLessThan(0.01);
    expect(Math.abs(counts.gold / n - RARITY_ODDS.gold)).toBeLessThan(0.01);
    expect(Math.abs(counts.bad / n - RARITY_ODDS.bad)).toBeLessThan(0.01);
    expect(Math.abs(counts.normal / n - (1 - RARITY_ODDS.rainbow - RARITY_ODDS.gold - RARITY_ODDS.bad))).toBeLessThan(0.01);
  });
});

describe('applyAffinity', () => {
  it('得意は ×1.5（切り捨て）、苦手は ×0.7（切り捨て・最低 1）、それ以外はそのまま', () => {
    expect(applyAffinity(5, 'skincare', 'skincare', 'hair')).toBe(7);
    expect(applyAffinity(36, 'skincare', 'skincare', 'hair')).toBe(54);
    expect(applyAffinity(5, 'hair', 'skincare', 'hair')).toBe(3);
    expect(applyAffinity(1, 'hair', 'skincare', 'hair')).toBe(1);
    expect(applyAffinity(5, 'makeup', 'skincare', 'hair')).toBe(5);
  });
});

describe('rollGains', () => {
  it('乱数を固定すると結果が決まる（STAT_IDS 順に レアリティ → 値）', () => {
    // skincare: rainbow, 値は範囲の最小 → 32 ×1.5 = 48 / hair: gold, 最大 → 26 ×0.7 = 18 / 残り: normal, 最小 9
    const rng = sequenceRng([0, 0, 0.1, 0.9999, 0.85, 0]);
    const gains = rollGains(plain, rng);
    expect(gains.skincare).toEqual({ rarity: 'rainbow', delta: 48 });
    // hair はゴールドを引いたが、苦手の補正で +18 になったので、マスはノーマル（色は赤）
    expect(gains.hair).toEqual({ rarity: 'normal', delta: 18 });
    expect(gains.makeup).toEqual({ rarity: 'normal', delta: 9 });
  });

  it('倍率を渡すと、プラスの伸びだけを掛けて切り捨てる（覚醒ゾーン ×1.2）。BAD は倍率なし', () => {
    const gains = rollGains(plain, sequenceRng([0, 0, 0.1, 0.9999, 0.85, 0]), undefined, 1.2);
    expect(gains.skincare).toEqual({ rarity: 'rainbow', delta: Math.floor(48 * 1.2) });
    expect(gains.hair).toEqual({ rarity: 'gold', delta: Math.floor(18 * 1.2) });
    expect(gains.makeup).toEqual({ rarity: 'normal', delta: Math.floor(9 * 1.2) });
    const bad = rollGains(plain, sequenceRng([0.9999, 0]), { rainbow: 0, gold: 0, bad: 0.5 }, 1.2);
    expect(bad.skincare.rarity).toBe('bad');
    expect(bad.skincare.delta).toBe(rollGains(plain, sequenceRng([0.9999, 0]), { rainbow: 0, gold: 0, bad: 0.5 }).skincare.delta);
  });

  it('確率を渡すと、その確率でレアリティを決める（チャンスゾーン）', () => {
    // ふだんなら 0.1 はゴールドだが、虹 0.3 のゾーンではレインボー（skincare は得意でも苦手でもない）
    const neutral = { strong: 'hair', weak: 'makeup' } as const;
    expect(rollGains(neutral, sequenceRng([0.1, 0]), { rainbow: 0.3, gold: 0.32, bad: 0.03 }).skincare.rarity).toBe('rainbow');
    expect(rollGains(neutral, sequenceRng([0.1, 0])).skincare.rarity).toBe('gold');
  });

  it('6 マスすべての値が範囲（補正込み）に収まり、マスのレアリティは値と必ず一致する', () => {
    const rng = seededRng(7);
    for (let i = 0; i < 5000; i++) {
      const gains = rollGains(plain, rng);
      for (const id of STAT_IDS) {
        const { delta, rarity } = gains[id];
        expect(rarity).toBe(rarityOfDelta(delta));
        if (rarity === 'bad') {
          // BAD は倍率なしで −5〜−15（得意は半分で −3〜−8）
          expect(delta).toBeGreaterThanOrEqual(id === plain.strong ? -8 : -15);
          expect(delta).toBeLessThanOrEqual(id === plain.strong ? -3 : -5);
          continue;
        }
        expect(delta).toBeGreaterThanOrEqual(applyAffinity(RARITY_RANGE.normal.min, id, plain.strong, plain.weak));
        expect(delta).toBeLessThanOrEqual(applyAffinity(RARITY_RANGE.rainbow.max, id, plain.strong, plain.weak));
      }
    }
    // 5,000 回くり返すので、全部まとめて回すときの負荷を見込んで 30 秒まで待つ
  }, 30_000);

  it('マスのレアリティは最後の値で決め直す：得意のゴールドは +30 以上で虹、苦手の虹は +30 に届かずゴールド', () => {
    // skincare（得意）：ゴールドの最小 20 ×1.5 = 30 → 虹 / hair（苦手）：虹の最大 38 ×0.7 = 26 → ゴールド
    const gains = rollGains(plain, sequenceRng([0.1, 0, 0, 0.9999, 0.5, 0]));
    expect(gains.skincare).toEqual({ rarity: 'rainbow', delta: 30 });
    expect(gains.hair).toEqual({ rarity: 'gold', delta: 26 });
  });

  it('BAD のマスは倍率なしで下がる。得意のステータスだけは崩れにくく、下がる量が半分（切り上げ）', () => {
    // skincare（得意）：BAD・値は最大 15 → −8 / hair（苦手）：BAD・最小 → −5
    const gains = rollGains(plain, sequenceRng([0.99, 0.9999, 0.99, 0]));
    expect(gains.skincare).toEqual({ rarity: 'bad', delta: -8 });
    expect(gains.hair).toEqual({ rarity: 'bad', delta: -5 });
  });

  it('値で色が決まる：マイナスは BAD、+0〜9 青、+10〜19 赤、+20〜29 ゴールド、+30 以上 虹', () => {
    expect(rarityOfDelta(-1)).toBe('bad');
    expect(rarityOfDelta(0)).toBe('normal');
    expect(rarityOfDelta(19)).toBe('normal');
    expect(rarityOfDelta(20)).toBe('gold');
    expect(rarityOfDelta(29)).toBe('gold');
    expect(rarityOfDelta(30)).toBe('rainbow');
    expect(toneOf({ rarity: 'normal', delta: 9 })).toBe('blue');
    expect(toneOf({ rarity: 'normal', delta: 10 })).toBe('red');
    expect(toneOf({ rarity: 'normal', delta: 19 })).toBe('red');
    expect(toneOf({ rarity: 'gold', delta: 24 })).toBe('gold');
    expect(toneOf({ rarity: 'rainbow', delta: 35 })).toBe('rainbow');
    expect(toneOf({ rarity: 'bad', delta: -7 })).toBe('bad');
  });

  it('BAD の量は −5〜−15', () => {
    expect(RARITY_RANGE.bad).toEqual({ min: 5, max: 15 });
  });

  it('ステータスは 0 で止まり、999 で止まる', () => {
    expect(addStat(8, -15)).toBe(0);
    expect(addStat(20, -15)).toBe(5);
    expect(addStat(990, 30)).toBe(STAT_MAX);
  });

  it('レアリティが上がるほど成長値が大きい（範囲が重ならない）', () => {
    expect(RARITY_RANGE.normal.max).toBeLessThan(RARITY_RANGE.gold.min);
    expect(RARITY_RANGE.gold.max).toBeLessThan(RARITY_RANGE.rainbow.min);
  });
});
