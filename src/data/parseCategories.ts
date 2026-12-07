import { isRecord, requireNumber, requireString } from './validate';
import { isStatId, type Category, type MenuItem } from '../domain/types';

/**
 * Supabase から返ってきた値（型が保証されない）を検証して Category[] に変換する。
 * 期待する形: [{ id, name, emoji, sort_order, items: [{ id, title }] }]
 * 形が違えばエラーを投げる（壊れたデータを UI に流さない）。
 */
export function parseCategories(raw: unknown): Category[] {
  if (!Array.isArray(raw)) {
    throw new Error('カテゴリ一覧が配列ではありません');
  }
  return raw.map((row, i) => parseCategory(row, i));
}

function parseCategory(row: unknown, index: number): Category {
  const where = `categories[${index}]`;
  if (!isRecord(row)) throw new Error(`${where} がオブジェクトではありません`);

  const id = requireString(row.id, `${where}.id`);
  if (!isStatId(id)) throw new Error(`${where}.id「${id}」は未知のカテゴリです`);
  const name = requireString(row.name, `${where}.name`);
  const emoji = requireString(row.emoji, `${where}.emoji`);
  const sortOrder = requireNumber(row.sort_order, `${where}.sort_order`);
  if (!Array.isArray(row.items)) throw new Error(`${where}.items が配列ではありません`);

  const items: MenuItem[] = row.items.map((item: unknown, j: number) => {
    const w = `${where}.items[${j}]`;
    if (!isRecord(item)) throw new Error(`${w} がオブジェクトではありません`);
    return { id: requireNumber(item.id, `${w}.id`), title: requireString(item.title, `${w}.title`) };
  });

  return { id, name, emoji, sortOrder, items };
}

