import { describe, expect, it } from 'vitest';
import { STORIES, topGainStat, yearStory } from './story';
import { mapStatIds, STAT_IDS, type SpinGains } from './types';

const gainsWith = (deltas: Partial<Record<string, number>>): SpinGains =>
  mapStatIds((id) => ({ delta: deltas[id] ?? 50, rarity: 'normal' as const }));

describe('topGainStat', () => {
  it('いちばん伸びたステータスを返す', () => {
    expect(topGainStat(gainsWith({ fashion: 140, hair: 100 }), STAT_IDS)).toBe('fashion');
  });

  it('同点なら表示順で先のもの', () => {
    expect(topGainStat(gainsWith({ body: 90, makeup: 90 }), STAT_IDS)).toBe('makeup');
    expect(topGainStat(gainsWith({ body: 90, makeup: 90 }), ['body', 'makeup'])).toBe('body');
  });
});

describe('yearStory', () => {
  it('その年いちばん伸びたステータスと学年で文が決まる', () => {
    expect(yearStory(gainsWith({ skincare: 140 }), STAT_IDS, 1)).toEqual({
      statId: 'skincare',
      text: '1年目：スキンケアが軌道に乗り、肌の透明感がアップした！',
    });
    expect(yearStory(gainsWith({ body: 140 }), STAT_IDS, 4).text).toBe(`4年目：${STORIES.body[3]}`);
  });

  it('6 カテゴリ × 4 年ぶん、すべて別の文がある', () => {
    const all = STAT_IDS.flatMap((id) => [...STORIES[id]]);
    expect(all).toHaveLength(24);
    expect(new Set(all).size).toBe(24);
    for (const line of all) expect(line.length).toBeGreaterThan(5);
  });

  it.each([0, 5, 1.5])('学年が範囲外（%s）ならエラー', (year) => {
    expect(() => yearStory(gainsWith({}), STAT_IDS, year)).toThrow('year');
  });
});
