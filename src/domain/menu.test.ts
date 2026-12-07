import { describe, expect, it } from 'vitest';
import { SAMPLE_CATEGORIES } from '../data/sampleData';
import { pickMenu, sortCategories } from './menu';
import type { Category } from './types';

const cat = (id: string, sortOrder: number, titles: string[]): Category => ({
  id,
  name: id,
  emoji: '✨',
  sortOrder,
  items: titles.map((title, i) => ({ id: sortOrder * 100 + i, title })),
});

describe('pickMenu', () => {
  it('6 カテゴリから 1 つずつ、計 6 個の結果を返す', () => {
    const results = pickMenu(SAMPLE_CATEGORIES);
    expect(results).toHaveLength(6);
    for (const r of results) {
      expect(r.category.items).toContainEqual(r.item);
    }
  });

  it('結果は sortOrder の順に並ぶ', () => {
    const results = pickMenu([cat('b', 2, ['x']), cat('a', 1, ['y'])], () => 0);
    expect(results.map((r) => r.category.id)).toEqual(['a', 'b']);
  });

  it('乱数の値に応じた項目を選ぶ（0 → 先頭、0.99… → 末尾）', () => {
    const c = cat('a', 1, ['first', 'middle', 'last']);
    expect(pickMenu([c], () => 0)[0]?.item.title).toBe('first');
    expect(pickMenu([c], () => 0.5)[0]?.item.title).toBe('middle');
    expect(pickMenu([c], () => 0.9999)[0]?.item.title).toBe('last');
  });

  it('乱数が範囲外（1 や負数）でも配列の外を選ばない', () => {
    const c = cat('a', 1, ['first', 'last']);
    expect(pickMenu([c], () => 1)[0]?.item.title).toBe('last');
    expect(pickMenu([c], () => -0.5)[0]?.item.title).toBe('first');
  });

  it('項目が 0 件のカテゴリがあるとエラー', () => {
    expect(() => pickMenu([cat('empty', 1, [])])).toThrow('項目がありません');
  });

  it('十分回せば各カテゴリの全項目が出る（偏りがない）', () => {
    const seen = new Map<string, Set<number>>();
    for (let i = 0; i < 2000; i++) {
      for (const r of pickMenu(SAMPLE_CATEGORIES)) {
        const s = seen.get(r.category.id) ?? new Set<number>();
        s.add(r.item.id);
        seen.set(r.category.id, s);
      }
    }
    for (const c of SAMPLE_CATEGORIES) {
      expect(seen.get(c.id)?.size).toBe(c.items.length);
    }
  });
});

describe('sortCategories', () => {
  it('元の配列を変更しない', () => {
    const input = [cat('b', 2, ['x']), cat('a', 1, ['y'])];
    sortCategories(input);
    expect(input.map((c) => c.id)).toEqual(['b', 'a']);
  });
});
