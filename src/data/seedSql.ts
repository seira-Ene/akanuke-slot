import type { Category } from '../domain/types';

function quote(s: string): string {
  return `'${s.replaceAll("'", "''")}'`;
}

/**
 * カテゴリ定義から Supabase の seed SQL を作る。
 * 何度実行しても重複しないよう on conflict do nothing / do update を使う。
 */
export function buildSeedSql(categories: readonly Category[]): string {
  const lines: string[] = [
    '-- このファイルは `npm run db:seed` で src/data/sampleData.ts から自動生成しています。直接編集しないでください。',
    '',
    'insert into public.categories (id, name, emoji, sort_order) values',
    categories
      .map((c) => `  (${quote(c.id)}, ${quote(c.name)}, ${quote(c.emoji)}, ${c.sortOrder})`)
      .join(',\n'),
    'on conflict (id) do update set name = excluded.name, emoji = excluded.emoji, sort_order = excluded.sort_order;',
    '',
    'insert into public.items (category_id, title) values',
    categories
      .flatMap((c) => c.items.map((item) => `  (${quote(c.id)}, ${quote(item.title)})`))
      .join(',\n'),
    'on conflict (category_id, title) do nothing;',
    '',
  ];
  return lines.join('\n');
}
