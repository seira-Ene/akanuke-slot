import { createClient } from '@supabase/supabase-js';
import { createLocalGameRepository, createSupabaseGameRepository, type GameRepository, type KeyValueStorage } from './gameRepository';
import { createSupabaseMenuRepository, sampleMenuRepository, type MenuRepository } from './menuRepository';

/** データの取得元。画面に表示して、本番で DB につながっているか確認できるようにする */
export type DataSource = 'supabase' | 'local';

/**
 * カテゴリと保存先のセット。
 * items の ID を保存に使うので、カテゴリと保存先は必ず同じ取得元のものを組み合わせる。
 */
export interface Backend {
  readonly source: DataSource;
  readonly menu: MenuRepository;
  readonly game: GameRepository;
}

export function createSupabaseBackend(url: string, anonKey: string): Backend {
  const client = createClient(normalizeSupabaseUrl(url) ?? url, anonKey);
  return {
    source: 'supabase',
    menu: createSupabaseMenuRepository(client),
    game: createSupabaseGameRepository(client),
  };
}

/** 端末内のサンプルデータと localStorage で動く予備 */
export function createLocalBackend(storage: KeyValueStorage): Backend {
  return { source: 'local', menu: sampleMenuRepository, game: createLocalGameRepository(storage) };
}

/**
 * Supabase のプロジェクトの URL を「https://xxxx.supabase.co」の形（origin だけ）にそろえる。
 * 環境変数に末尾のスラッシュや「/rest/v1/」のような余分なパスが付いていると、supabase-js が
 * 「…/rest/v1/rest/v1/categories」へ問い合わせて「Invalid path specified in request URL」になるため。
 * URL として読めない・http(s) でなければ null
 */
export function normalizeSupabaseUrl(raw: string): string | null {
  try {
    const url = new URL(raw.trim());
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.origin : null;
  } catch {
    return null;
  }
}

/** 環境変数に Supabase の設定（読める URL とキー）があれば Supabase、なければ端末内 */
export function createBackendFromEnv(
  env: { VITE_SUPABASE_URL?: string | undefined; VITE_SUPABASE_ANON_KEY?: string | undefined },
  storage: KeyValueStorage,
): Backend {
  const url = normalizeSupabaseUrl(env.VITE_SUPABASE_URL ?? '');
  const key = env.VITE_SUPABASE_ANON_KEY?.trim();
  if (url && key) return createSupabaseBackend(url, key);
  return createLocalBackend(storage);
}
