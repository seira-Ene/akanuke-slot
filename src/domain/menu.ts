import type { Category, Rng, SlotResult } from './types';

/** カテゴリを表示順（sortOrder 昇順）に並べ替えた新しい配列を返す */
export function sortCategories(categories: readonly Category[]): Category[] {
  return [...categories].sort((a, b) => a.sortOrder - b.sortOrder);
}

/**
 * 各カテゴリから項目を 1 つずつランダムに選ぶ（＝スロットを回す）。
 * 結果はカテゴリの表示順に並ぶ。項目が 0 件のカテゴリがあればエラー。
 */
export function pickMenu(categories: readonly Category[], rng: Rng = Math.random): SlotResult[] {
  return sortCategories(categories).map((category) => {
    const count = category.items.length;
    if (count === 0) {
      throw new Error(`カテゴリ「${category.name}」に項目がありません`);
    }
    // rng() が万一 1 を返しても範囲外にならないよう丸める
    const index = Math.min(count - 1, Math.max(0, Math.floor(rng() * count)));
    const item = category.items[index];
    if (item === undefined) {
      throw new Error(`カテゴリ「${category.name}」の項目を選べませんでした`);
    }
    return { category, item };
  });
}
