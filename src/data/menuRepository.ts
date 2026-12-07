import { createClient } from '@supabase/supabase-js';
import type { Category } from '../domain/types';
import { parseCategories } from './parseCategories';
import { SAMPLE_CATEGORIES } from './sampleData';

/** データの取得元。画面に表示して、本番で DB につながっているか確認できるようにする。 */
export type DataSource = 'supabase' | 'sample';

/** スロットの中身（カテゴリと項目）を取ってくる窓口。UI はこのインターフェースだけに依存する。 */
export interface MenuRepository {
  readonly source: DataSource;
  fetchCategories(): Promise<Category[]>;
}

/** Supabase の categories / items テーブルから取得する */
export function createSupabaseRepository(url: string, anonKey: string): MenuRepository {
  const client = createClient(url, anonKey, { auth: { persistSession: false } });
  return {
    source: 'supabase',
    async fetchCategories() {
      const { data, error } = await client
        .from('categories')
        .select('id, name, emoji, sort_order, items(id, title)')
        .order('sort_order', { ascending: true })
        .order('id', { referencedTable: 'items', ascending: true });
      if (error) throw new Error(`Supabase からの取得に失敗しました: ${error.message}`);
      return parseCategories(data);
    },
  };
}

/** 端末内のサンプルデータを返す（Supabase 未設定・障害時の予備） */
export const sampleRepository: MenuRepository = {
  source: 'sample',
  fetchCategories: () => Promise.resolve([...SAMPLE_CATEGORIES]),
};

/** 環境変数に Supabase の設定があれば Supabase、なければサンプルを使う */
export function createRepositoryFromEnv(env: {
  VITE_SUPABASE_URL?: string | undefined;
  VITE_SUPABASE_ANON_KEY?: string | undefined;
}): MenuRepository {
  const url = env.VITE_SUPABASE_URL?.trim();
  const key = env.VITE_SUPABASE_ANON_KEY?.trim();
  if (url && key) return createSupabaseRepository(url, key);
  return sampleRepository;
}
