import { describe, expect, it } from 'vitest';
import { seededRng } from '../test/helpers';
import { peerRank } from './ranking';
import { median, quantile, simulatePlayer } from './simulate';

/**
 * バランスの目標値を固定するテスト（数値を変えたら npm run sim で確認し、目標から外れたら調整する）。
 * シード付き乱数なので毎回同じ結果になる。
 */
const PLAYERS = 1000;
const rng = seededRng(1);
const runs = Array.from({ length: PLAYERS }, () => simulatePlayer(rng));

describe('バランス（1 回転 = 1 年、4 回で卒業）', () => {
  it('卒業時に、ふつうは A 以上が 2〜3 個', () => {
    const a = median(runs.map((r) => r.countAtLeast('A')));
    expect(a).toBeGreaterThanOrEqual(2);
    expect(a).toBeLessThanOrEqual(3);
  });

  it('得意カテゴリは卒業時に S に届く（中央値で）', () => {
    expect(median(runs.map((r) => r.final.stats[r.final.strong]))).toBeGreaterThanOrEqual(400);
  });

  it('S は簡単には全部そろわない（S は中央値で 1〜2 個、全部 S の人は 1% 未満）', () => {
    const s = median(runs.map((r) => r.countAtLeast('S')));
    expect(s).toBeGreaterThanOrEqual(1);
    expect(s).toBeLessThanOrEqual(2);
    expect(runs.filter((r) => r.countAtLeast('S') === 6).length).toBeLessThan(PLAYERS * 0.01);
  });

  it('全部 G〜D のまま卒業する人はいない（どんなに運が悪くても C 以上が 1 つはある）', () => {
    expect(Math.min(...runs.map((r) => r.countAtLeast('C')))).toBeGreaterThanOrEqual(1);
  });

  it('毎年、9 割以上のスピンでどこかのランクが上がる（ファンファーレが鳴る）', () => {
    const spins = runs.flatMap((r) => r.rankUpsBySpin);
    expect(spins.filter((n) => n > 0).length / spins.length).toBeGreaterThanOrEqual(0.9);
  });

  it('卒業時の順位は、中央値で 500〜2,000 位、運が良い上位 10% は 300 位以内（1 位は簡単ではない）', () => {
    const ranks = runs.map((r) => r.finalPeerRank);
    const m = median(ranks);
    expect(m).toBeGreaterThanOrEqual(500);
    expect(m).toBeLessThanOrEqual(2000);
    expect(quantile(ranks, 0.1)).toBeLessThanOrEqual(300);
    expect(quantile(ranks, 0.1)).toBeGreaterThan(1);
  });

  it('最初は真ん中（約 5,000 位）から始まり、1 年ごとに順位が上がる', () => {
    expect(peerRank(60, 0)).toBeGreaterThanOrEqual(4900);
    expect(peerRank(60, 0)).toBeLessThanOrEqual(5100);
    const yearly = [0, 1, 2, 3].map((y) => median(runs.map((r) => r.peerRanksByYear[y] ?? 0)));
    expect(yearly[0]).toBeLessThan(5000);
    for (let i = 1; i < yearly.length; i++) {
      expect(yearly[i]).toBeLessThan(yearly[i - 1] ?? Infinity);
    }
  });
});
