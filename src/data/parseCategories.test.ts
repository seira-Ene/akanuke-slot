import { describe, expect, it } from 'vitest';
import { parseCategories } from './parseCategories';

const valid = [
  { id: 'skincare', name: 'スキンケア', emoji: '🧴', sort_order: 1, items: [{ id: 1, title: '洗顔' }] },
];

describe('parseCategories', () => {
  it('Supabase の行をドメインの型に変換する', () => {
    expect(parseCategories(valid)).toEqual([
      { id: 'skincare', name: 'スキンケア', emoji: '🧴', sortOrder: 1, items: [{ id: 1, title: '洗顔' }] },
    ]);
  });

  it('bigint が文字列で返ってきても数値に変換する', () => {
    const rows = [{ ...valid[0], items: [{ id: '42', title: '洗顔' }] }];
    expect(parseCategories(rows)[0]?.items[0]?.id).toBe(42);
  });

  it.each([
    ['配列でない', { foo: 1 }, '配列ではありません'],
    ['null', null, '配列ではありません'],
    ['name が空', [{ ...valid[0], name: '' }], 'categories[0].name'],
    ['sort_order が数値でない', [{ ...valid[0], sort_order: 'abc' }], 'categories[0].sort_order'],
    ['items がない', [{ ...valid[0], items: undefined }], 'categories[0].items'],
    ['item の title がない', [{ ...valid[0], items: [{ id: 1 }] }], 'categories[0].items[0].title'],
  ])('%s ならエラー', (_label, input, message) => {
    expect(() => parseCategories(input)).toThrow(message);
  });
});
