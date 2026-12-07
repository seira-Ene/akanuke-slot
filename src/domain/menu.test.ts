import { describe, expect, it } from 'vitest';
import { SAMPLE_CATEGORIES } from '../data/sampleData';
import { requireGameCategories, sortCategories } from './menu';

describe('requireGameCategories', () => {
  it('6 カテゴリがそろっていれば表示順に並べて返す', () => {
    const shuffled = [...SAMPLE_CATEGORIES].reverse();
    expect(requireGameCategories(shuffled).map((c) => c.sortOrder)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('足りないカテゴリがあればその ID を含むエラー', () => {
    expect(() => requireGameCategories(SAMPLE_CATEGORIES.filter((c) => c.id !== 'hair'))).toThrow('hair');
  });

  it('重複があればエラー', () => {
    const first = SAMPLE_CATEGORIES[0];
    if (!first) throw new Error('sample is empty');
    expect(() => requireGameCategories([...SAMPLE_CATEGORIES, first])).toThrow('重複');
  });

  it('項目が 0 件のカテゴリがあればエラー', () => {
    const cats = SAMPLE_CATEGORIES.map((c, i) => (i === 0 ? { ...c, items: [] } : c));
    expect(() => requireGameCategories(cats)).toThrow('項目がない');
  });
});

describe('sortCategories', () => {
  it('元の配列を変更しない', () => {
    const input = [...SAMPLE_CATEGORIES].reverse();
    const before = input.map((c) => c.id);
    sortCategories(input);
    expect(input.map((c) => c.id)).toEqual(before);
  });
});
