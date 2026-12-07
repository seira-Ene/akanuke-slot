/** 外部（Supabase・localStorage）から来た unknown な値を検証する小さな関数群 */

export function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function requireString(v: unknown, where: string): string {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`${where} が空、または文字列ではありません`);
  return v;
}

export function requireNumber(v: unknown, where: string): number {
  // Postgres の bigint は文字列で返ることがあるので数値文字列も受け付ける
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
  if (typeof n !== 'number' || !Number.isFinite(n)) throw new Error(`${where} が数値ではありません`);
  return n;
}

export function requireInt(v: unknown, where: string, min: number, max: number): number {
  const n = requireNumber(v, where);
  if (!Number.isInteger(n) || n < min || n > max) throw new Error(`${where} は ${min}〜${max} の整数である必要があります`);
  return n;
}

export function requireBoolean(v: unknown, where: string): boolean {
  if (typeof v !== 'boolean') throw new Error(`${where} が真偽値ではありません`);
  return v;
}
