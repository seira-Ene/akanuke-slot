import type { SupabaseClient } from '@supabase/supabase-js';
import type { Collection } from '../domain/unlock';
import type { KeyValueStorage } from './gameRepository';
import { parseCollection } from './parseCollection';

/**
 * キャラ・テーマカラーの解放と演出図鑑の保存（1 人 1 行）。
 * Supabase は collections（RLS：自分の行だけ select / insert / update）、端末内は localStorage
 */
export interface CollectionRepository {
  /** まだ保存していなければ null */
  load(): Promise<Collection | null>;
  /** 丸ごと保存する（なければ作る） */
  save(c: Collection): Promise<void>;
}

export const LOCAL_COLLECTION_KEY = 'akanuke-slot:collection:v1';

export function createLocalCollectionRepository(storage: KeyValueStorage, key = LOCAL_COLLECTION_KEY): CollectionRepository {
  return {
    load() {
      const raw = storage.getItem(key);
      if (raw === null) return Promise.resolve(null);
      try {
        return Promise.resolve(parseCollection(JSON.parse(raw)));
      } catch {
        // 壊れたデータは「まだ集めていない」扱い（次の保存で上書きされる）
        return Promise.resolve(null);
      }
    },
    save(c) {
      storage.setItem(key, JSON.stringify(c));
      return Promise.resolve();
    },
  };
}

export function createSupabaseCollectionRepository(client: SupabaseClient, ensureSignedIn: () => Promise<void>): CollectionRepository {
  return {
    async load() {
      await ensureSignedIn();
      const res = await client.from('collections').select('unlocked, selected, seen_effects, shared').maybeSingle();
      if (res.error) throw new Error(`解放の状態の取得に失敗しました: ${res.error.message}`);
      if (res.data === null) return null;
      const row: unknown = res.data;
      return parseCollection(collectionRowToRecord(row));
    },
    async save(c) {
      await ensureSignedIn();
      // player_id は DB 側の既定値 auth.uid()
      const { error } = await client
        .from('collections')
        .upsert(
          { unlocked: c.unlocked, selected: c.selected, seen_effects: c.seenEffects, shared: c.shared, updated_at: new Date().toISOString() },
          { onConflict: 'player_id' },
        );
      if (error) throw new Error(`解放の状態の保存に失敗しました: ${error.message}`);
    },
  };
}

/** DB の行（seen_effects）をアプリの形（seenEffects）にする */
export function collectionRowToRecord(row: unknown): unknown {
  if (typeof row !== 'object' || row === null || !('seen_effects' in row)) return row;
  const { seen_effects: seenEffects, ...rest } = row;
  return { ...rest, seenEffects };
}
