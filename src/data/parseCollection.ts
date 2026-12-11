import { normalizeCollection, type Collection } from '../domain/unlock';
import { isRecord, requireBoolean } from './validate';

/** 保存した解放の状態（Supabase の collections の行・localStorage）を検証して型にする。知らないキャラ・演出は捨てる */
export function parseCollection(raw: unknown): Collection {
  if (!isRecord(raw)) throw new Error('解放の状態の形が正しくありません');
  const { unlocked, selected, seenEffects, shared } = raw;
  if (!Array.isArray(unlocked) || !Array.isArray(seenEffects)) throw new Error('解放の状態の形が正しくありません');
  return normalizeCollection({ unlocked, selected, seenEffects, shared: requireBoolean(shared, 'shared') });
}
