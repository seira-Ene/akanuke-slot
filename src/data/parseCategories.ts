import type { Category, MenuItem } from '../domain/types';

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

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function requireString(v: unknown, where: string): string {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`${where} が空、または文字列ではありません`);
  return v;
}

function requireNumber(v: unknown, where: string): number {
  // Postgres の bigint は文字列で返ることがあるので数値文字列も受け付ける
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
  if (typeof n !== 'number' || !Number.isFinite(n)) throw new Error(`${where} が数値ではありません`);
  return n;
}
