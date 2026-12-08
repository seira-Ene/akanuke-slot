import { describe, expect, it } from 'vitest';
import { seededRng } from '../test/helpers';
import { MILESTONE_AGES, YEARS_PER_SPIN } from './life';
import { peerRank } from './ranking';
import { median, quantile, simulatePlayer } from './simulate';

/**
 * バランスの目標値を固定するテスト（数値を変えたら npm run sim で確認し、目標から外れたら調整する）。
 * シード付き乱数なので毎回同じ結果になる。
 */
const PLAYERS = 1000;
const rng = seededRng(1);
const runs = Array.from({ length: PLAYERS }, () => simulatePlayer(rng));

describe('バランス（1 回で 2 歳、15 回で 30 歳ゴール）', () => {
  it('30 歳のゴール時に、ふつうは A 以上が 2〜3 個', () => {
    const a = median(runs.map((r) => r.countAtLeast('A')));
    expect(a).toBeGreaterThanOrEqual(2);
    expect(a).toBeLessThanOrEqual(3);
  });

  it('得意カテゴリはゴール時に S に届く（中央値で）', () => {
    expect(median(runs.map((r) => r.final.stats[r.final.strong]))).toBeGreaterThanOrEqual(400);
  });

  it('S は簡単には全部そろわない（S は中央値で 1〜2 個、全部 S の人は 1% 未満）', () => {
    const s = median(runs.map((r) => r.countAtLeast('S')));
    expect(s).toBeGreaterThanOrEqual(1);
    expect(s).toBeLessThanOrEqual(2);
    expect(runs.filter((r) => r.countAtLeast('S') === 6).length).toBeLessThan(PLAYERS * 0.01);
  });

  it('どんなに運が悪くても、ゴール時に B 以上が 1 つはある', () => {
    expect(Math.min(...runs.map((r) => r.countAtLeast('B')))).toBeGreaterThanOrEqual(1);
  });

  it('8 割以上のスピンでどこかのランクが上がる（ファンファーレが鳴る）', () => {
    const spins = runs.flatMap((r) => r.rankUpsBySpin);
    expect(spins.filter((n) => n > 0).length / spins.length).toBeGreaterThanOrEqual(0.8);
  });

  it('30 歳の順位（41 億人中）：中央値は数百万〜数千万位、上位 10% は 1 万位以内、上位 1% は 100 位以内、1 位は 0.1〜1% の人だけ', () => {
    const ranks = runs.map((r) => r.finalPeerRank);
    const m = median(ranks);
    expect(m).toBeGreaterThanOrEqual(1_000_000);
    expect(m).toBeLessThanOrEqual(99_999_999);
    expect(quantile(ranks, 0.1)).toBeLessThanOrEqual(10_000);
    expect(quantile(ranks, 0.01)).toBeLessThanOrEqual(100);
    const first = ranks.filter((r) => r === 1).length / PLAYERS;
    expect(first).toBeGreaterThanOrEqual(0.001);
    expect(first).toBeLessThanOrEqual(0.01);
  });

  it('0 歳は真ん中（約 20 億 5,000 万位）から始まり、年代の節目（6・12・18・22・30 歳）ごとに順位が上がる', () => {
    expect(peerRank(60, 0)).toBeGreaterThanOrEqual(2_049_000_000);
    expect(peerRank(60, 0)).toBeLessThanOrEqual(2_051_000_000);
    const atMilestones = MILESTONE_AGES.filter((a) => a > 0).map((age) =>
      median(runs.map((r) => r.peerRanksBySpin[age / YEARS_PER_SPIN - 1] ?? 0)),
    );
    expect(atMilestones[0]).toBeLessThan(2_050_000_000);
    for (let i = 1; i < atMilestones.length; i++) {
      expect(atMilestones[i]).toBeLessThan(atMilestones[i - 1] ?? Infinity);
    }
  });

  it('カットイン（ゴール以外）は 1 周で中央値 1〜4 回（多すぎず、少なすぎない）', () => {
    const counts = runs.map((r) => r.cutIns.filter((k) => k !== null && k !== 'goal').length);
    const m = median(counts);
    expect(m).toBeGreaterThanOrEqual(1);
    expect(m).toBeLessThanOrEqual(4);
  });

  it('チャンスゾーンは 1 周で平均 1〜3 回、特別ミッションは 4 回発生して成功率は 4〜6 割', () => {
    const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
    const zones = sum(runs.map((r) => r.zones)) / PLAYERS;
    expect(zones).toBeGreaterThanOrEqual(1);
    expect(zones).toBeLessThanOrEqual(3);
    expect(runs.every((r) => r.missionsIssued === 4)).toBe(true);
    const rate = sum(runs.map((r) => r.missionsSucceeded)) / sum(runs.map((r) => r.missionsIssued));
    expect(rate).toBeGreaterThanOrEqual(0.4);
    expect(rate).toBeLessThanOrEqual(0.6);
  });

  it('最終称号の★は中央値で ★3、★5 は 1〜10% のごほうび', () => {
    expect(median(runs.map((r) => r.stars ?? 0))).toBe(3);
    const top = runs.filter((r) => r.stars === 5).length / PLAYERS;
    expect(top).toBeGreaterThanOrEqual(0.01);
    expect(top).toBeLessThanOrEqual(0.1);
  });
});
