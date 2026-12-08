import { describe, expect, it } from 'vitest';
import { SAMPLE_CATEGORIES } from '../data/sampleData';
import { peerDistribution } from './ranking';
import { RESULT_TIERS, resultOf, STAT_FAMILY, stageOf, VOICE_LINES } from './result';
import { mapStatIds, type GameState, type Stats } from './types';

const atGoal = (stats: Stats, strong: GameState['strong'] = 'skincare', weak: GameState['weak'] = 'hair'): GameState => ({
  cycle: 0,
  turn: 15,
  stats,
  strong,
  weak,
  lastSpin: { turn: 14, gains: mapStatIds(() => ({ delta: 15, rarity: 'normal' as const })), chance: null, bonus: 0, missionResult: null },
  chance: null,
  mission: null,
});

/** 30 歳の同世代の平均（総合値）に近い 6 ステータス */
const { mean, sd } = peerDistribution(15);
const even = (total: number) => mapStatIds(() => Math.round(total / 6));

describe('resultOf（最終称号）', () => {
  it.each([
    // 41 億人中：★5 は 1,000 位以内（約 5.0σ）、★4 は 100 万位以内（約 3.5σ）、★3 は 1 億位以内（約 2.0σ）、★2 は 10 億位以内（約 0.7σ）
    [mean + sd * 5.5, 5, '世紀の垢抜け女神'],
    [mean + sd * 4, 4, '洗練された大人のヒロイン'],
    [mean + sd * 2.5, 3, 'みんなの憧れお姉さん'],
    [mean + sd * 1.2, 2, '自分らしさ輝くおしゃれさん'],
    [mean - sd * 1, 1, 'これから咲くつぼみ美人'],
  ])('総合値 %d → ★%i「%s」', (total, stars, title) => {
    const r = resultOf(atGoal(even(total)), SAMPLE_CATEGORIES);
    expect(r.stars).toBe(stars);
    expect(r.title).toBe(title);
  });

  it('称号は 5 段階すべて別で、順位の上限は上から順に大きくなる', () => {
    expect(new Set(RESULT_TIERS.map((t) => t.title)).size).toBe(5);
    for (let i = 1; i < RESULT_TIERS.length; i++) {
      expect(RESULT_TIERS[i]?.maxPeerRank).toBeGreaterThan(RESULT_TIERS[i - 1]?.maxPeerRank ?? Infinity);
    }
  });

  it('S が 3 個以上なら、順位が低くても ★4 以上に引き上げる', () => {
    const stats = { ...even(mean - sd * 2), skincare: 400, hair: 400, makeup: 400 };
    expect(resultOf(atGoal({ ...stats, fashion: 0, body: 0, lifestyle: 0 }), SAMPLE_CATEGORIES).stars).toBe(4);
  });
});

describe('resultOf（30 年の振り返り）', () => {
  it('得意がいちばん伸びたとき・苦手を B 以上まで克服したとき', () => {
    const r = resultOf(atGoal({ ...even(1800), skincare: 450, hair: 240 }), SAMPLE_CATEGORIES);
    expect(r.top).toEqual({ statId: 'skincare', rank: 'S' });
    expect(r.message).toEqual([
      '0歳で生まれてから30年。',
      '得意のスキンケアをとことん磨き上げ、Sランクまで輝かせた。',
      '苦手だったヘアもBランクまで克服！',
      `同世代41億人中${r.peerRank.toLocaleString('ja-JP')}位、あなただけの垢抜け人生でした。`,
    ]);
  });

  it('得意以外がいちばん伸びたとき・苦手が B 未満のとき', () => {
    const r = resultOf(atGoal({ ...even(1800), body: 460, hair: 150 }, 'makeup', 'hair'), SAMPLE_CATEGORIES);
    expect(r.message[1]).toBe('得意のメイクを武器に、いちばん輝いたのはボディ（Sランク）。');
    expect(r.message[2]).toBe('苦手だったヘアも、少しずつ自分のものにしてきた。');
    expect(r.countS).toBe(1);
  });
});

describe('resultOf（背景と決め台詞）', () => {
  it.each([
    [1, 'day'],
    [2, 'day'],
    [3, 'sunset'],
    [4, 'starry'],
    [5, 'rainbow'],
  ] as const)('★%i の背景は %s', (stars, stage) => {
    expect(stageOf(stars)).toBe(stage);
  });

  it('決め台詞は背景 × 系統で 12 種類すべて別で、最後に次の人生への期待を言う', () => {
    const lines = Object.values(VOICE_LINES).flatMap((byFamily) => Object.values(byFamily));
    expect(lines).toHaveLength(12);
    expect(new Set(lines).size).toBe(12);
    for (const line of lines) expect(line).toMatch(/次の人生/);
  });

  it('6 つのステータスは 3 系統（美容・スタイル・内面）に 2 つずつ', () => {
    const families = Object.values(STAT_FAMILY);
    for (const f of ['beauty', 'style', 'inner'] as const) expect(families.filter((x) => x === f)).toHaveLength(2);
  });

  it('★と、いちばん高いステータスの系統で決まる（乱数は使わない）', () => {
    const top = resultOf(atGoal({ ...even(mean + sd * 3.5), fashion: 900 }), SAMPLE_CATEGORIES);
    expect(top.stars).toBe(5);
    expect(top.stage).toBe('rainbow');
    expect(top.voice).toBe(VOICE_LINES.rainbow.style);

    const low = resultOf(atGoal({ ...even(mean - sd), lifestyle: 300 }), SAMPLE_CATEGORIES);
    expect(low.stars).toBe(1);
    expect(low.stage).toBe('day');
    expect(low.voice).toBe(VOICE_LINES.day.inner);
  });
});
