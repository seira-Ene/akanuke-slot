import type { SupabaseClient } from '@supabase/supabase-js';
import type { Category } from '../domain/types';
import { parseCategories } from './parseCategories';
import { SAMPLE_CATEGORIES } from './sampleData';

/** スロットのカテゴリと、リアルアクションの候補（items）を取ってくる窓口 */
export interface MenuRepository {
  fetchCategories(): Promise<Category[]>;
}

/** Supabase の categories / items テーブルから取得する */
export function createSupabaseMenuRepository(client: SupabaseClient): MenuRepository {
  return {
    async fetchCategories() {
      const { data, error } = await client
        .from('categories')
        .select('id, name, emoji, sort_order, items(id, title)')
        .order('sort_order', { ascending: true })
        .order('id', { referencedTable: 'items', ascending: true });
      if (error) throw new Error(`カテゴリの取得に失敗しました: ${error.message}`);
      return parseCategories(data);
    },
  };
}

/** 端末内のサンプルデータを返す（Supabase 未設定・障害時の予備） */
export const sampleMenuRepository: MenuRepository = {
  fetchCategories: () => Promise.resolve([...SAMPLE_CATEGORIES]),
};
