// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SAMPLE_CATEGORIES } from './sampleData';
import { buildSeedSql } from './seedSql';

describe('seed SQL', () => {
  it('supabase/seed.sql が sampleData.ts と一致している（ずれていたら npm run db:seed を実行）', () => {
    const committed = readFileSync(new URL('../../supabase/seed.sql', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
    expect(committed).toBe(buildSeedSql(SAMPLE_CATEGORIES));
  });

  it('シングルクォートをエスケープする', () => {
    const sql = buildSeedSql([
      { id: 'skincare', name: "It's", emoji: '✨', sortOrder: 1, items: [{ id: 1, title: "Don't" }] },
    ]);
    expect(sql).toContain("'It''s'");
    expect(sql).toContain("'Don''t'");
  });
});

describe('サンプルデータ', () => {
  it('6 カテゴリあり、どのカテゴリにも項目があり、タイトルが重複しない', () => {
    expect(SAMPLE_CATEGORIES).toHaveLength(6);
    for (const c of SAMPLE_CATEGORIES) {
      expect(c.items.length).toBeGreaterThan(0);
      expect(new Set(c.items.map((i) => i.title)).size).toBe(c.items.length);
    }
  });
});
