import type { Rng } from './types';

/** min 以上 max 以下の整数。rng が範囲外の値を返しても [min, max] に収める */
export function randomInt(min: number, max: number, rng: Rng): number {
  const span = max - min + 1;
  return min + Math.min(span - 1, Math.max(0, Math.floor(rng() * span)));
}

/** 配列から 1 つ選ぶ。空ならエラー */
export function pickOne<T>(items: readonly T[], rng: Rng): T {
  const item = items[randomInt(0, items.length - 1, rng)];
  if (item === undefined) throw new Error('空の配列からは選べません');
  return item;
}
