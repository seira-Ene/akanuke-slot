import { describe, expect, it } from 'vitest';
import { SAMPLE_CATEGORIES } from '../data/sampleData';
import { pickAction, topGainStat } from './action';
import { mapStatIds, STAT_IDS, type SpinGains } from './types';

const gainsWith = (deltas: Partial<Record<string, number>>): SpinGains =>
  mapStatIds((id) => ({ delta: deltas[id] ?? 1, rarity: 'normal' as const }));

describe('topGainStat', () => {
  it('いちばん伸びたステータスを返す', () => {
    expect(topGainStat(gainsWith({ fashion: 18, hair: 11 }), STAT_IDS)).toBe('fashion');
  });

  it('同点なら表示順で先のもの', () => {
    expect(topGainStat(gainsWith({ body: 9, makeup: 9 }), STAT_IDS)).toBe('makeup');
    expect(topGainStat(gainsWith({ body: 9, makeup: 9 }), ['body', 'makeup'])).toBe('body');
  });
});

describe('pickAction', () => {
  it('いちばん伸びたカテゴリの項目から 1 つ選び、未対応の状態で返す', () => {
    const lifestyle = SAMPLE_CATEGORIES.find((c) => c.id === 'lifestyle');
    const action = pickAction(gainsWith({ lifestyle: 20 }), SAMPLE_CATEGORIES, () => 0);
    expect(action.statId).toBe('lifestyle');
    expect(action.status).toBe('pending');
    expect(action.itemId).toBe(lifestyle?.items[0]?.id);
    expect(action.title).toBe(lifestyle?.items[0]?.title);
  });

  it('項目が 0 件ならエラー', () => {
    const cats = SAMPLE_CATEGORIES.map((c) => (c.id === 'body' ? { ...c, items: [] } : c));
    expect(() => pickAction(gainsWith({ body: 20 }), cats, () => 0)).toThrow('項目がありません');
  });
});
