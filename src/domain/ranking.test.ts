import { describe, expect, it } from 'vitest';
import { erfc, normalCdf, OLD_PEER_COUNT, OLD_PEER_LABEL, PEER_COUNT, PEER_LABEL, peerDistribution, peerRank, upperTail } from './ranking';

describe('normalCdf', () => {
  it.each([
    [0, 0.5],
    [1, 0.841345],
    [-1, 0.158655],
    [1.96, 0.975002],
    [3, 0.99865],
  ])('Φ(%s) ≈ %s', (z, expected) => {
    expect(normalCdf(z)).toBeCloseTo(expected, 5);
  });
});

describe('upperTail（上側確率）', () => {
  // くわしい値（Q(z) = 1 − Φ(z)）
  it.each([
    [0, 0.5],
    [1, 0.15865525393145707],
    [3, 0.0013498980316301035],
    [4, 3.167124183311998e-5],
    [5, 2.866515718791939e-7],
    [6, 9.865876450376946e-10],
    [6.5, 4.016000583859e-11],
  ])('Q(%s) は相対誤差 0.01%% 以内（1 位の近くでも精度が落ちない）', (z, expected) => {
    expect(Math.abs(upperTail(z) - expected) / expected).toBeLessThan(1e-4);
  });

  it('erfc は負の数でも 2 − erfc(−x)', () => {
    expect(erfc(-1)).toBeCloseTo(2 - erfc(1), 10);
  });
});

describe('peerRank（同世代 100 万人中）', () => {
  it('人数は 100 万人（第 7 週までは 41 億人）', () => {
    expect(PEER_COUNT).toBe(1_000_000);
    expect(PEER_LABEL).toBe('100万');
    expect(OLD_PEER_COUNT).toBe(4_100_000_000);
    expect(OLD_PEER_LABEL).toBe('41億');
  });

  it('同世代の平均ちょうどなら約 50 万位', () => {
    const { mean } = peerDistribution(7);
    expect(peerRank(mean, 7)).toBeGreaterThanOrEqual(499_000);
    expect(peerRank(mean, 7)).toBeLessThanOrEqual(501_000);
  });

  it('平均より 5 標準偏差上なら 1 位、4 標準偏差上なら数十位、3 標準偏差上なら千数百位', () => {
    const { mean, sd } = peerDistribution(15);
    expect(peerRank(mean + sd * 5, 15)).toBe(1);
    expect(peerRank(mean + sd * 4, 15)).toBe(32);
    expect(peerRank(mean + sd * 3, 15)).toBe(1350);
  });

  it('1〜1,000,000 位の範囲に収まる', () => {
    expect(peerRank(0, 0)).toBeLessThanOrEqual(PEER_COUNT);
    expect(peerRank(100_000, 0)).toBe(1);
    expect(peerRank(-100_000, 15)).toBe(PEER_COUNT);
  });

  it('総合値が増えると順位は下がらない（単調）', () => {
    for (const turn of [0, 7, 15]) {
      let prev = Infinity;
      for (let total = 0; total <= 3000; total += 25) {
        const r = peerRank(total, turn);
        expect(r).toBeLessThanOrEqual(prev);
        prev = r;
      }
    }
  });

  it('同じ総合値なら、時期が進むほど順位は下がる（同世代も成長する）', () => {
    expect(peerRank(1000, 9)).toBeGreaterThan(peerRank(1000, 8));
  });
});
