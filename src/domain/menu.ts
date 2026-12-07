import { STAT_IDS, type Category } from './types';

/** カテゴリを表示順（sortOrder 昇順）に並べ替えた新しい配列を返す */
export function sortCategories(categories: readonly Category[]): Category[] {
  return [...categories].sort((a, b) => a.sortOrder - b.sortOrder);
}

/**
 * ゲームに必要な 6 カテゴリがそろい、どれにも項目があることを確認して、表示順に並べて返す。
 * 足りなければ原因がわかるメッセージでエラーにする。
 */
export function requireGameCategories(categories: readonly Category[]): Category[] {
  const missing = STAT_IDS.filter((id) => !categories.some((c) => c.id === id));
  if (missing.length > 0) {
    throw new Error(`カテゴリが足りません：${missing.join(', ')}（Supabase の seed を実行してください）`);
  }
  const duplicated = STAT_IDS.filter((id) => categories.filter((c) => c.id === id).length > 1);
  if (duplicated.length > 0) {
    throw new Error(`カテゴリが重複しています：${duplicated.join(', ')}`);
  }
  const empty = categories.filter((c) => c.items.length === 0);
  if (empty.length > 0) {
    throw new Error(`項目がないカテゴリがあります：${empty.map((c) => c.name).join(', ')}`);
  }
  return sortCategories(categories);
}
