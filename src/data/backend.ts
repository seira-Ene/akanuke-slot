import { createClient } from '@supabase/supabase-js';
import {
  createLocalGameRepository,
  createSupabaseGameRepository,
  type GameRepository,
  type KeyValueStorage,
} from './gameRepository';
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
  const client = createClient(url, anonKey);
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

/** 環境変数に Supabase の設定があれば Supabase、なければ端末内 */
export function createBackendFromEnv(
  env: { VITE_SUPABASE_URL?: string | undefined; VITE_SUPABASE_ANON_KEY?: string | undefined },
  storage: KeyValueStorage,
): Backend {
  const url = env.VITE_SUPABASE_URL?.trim();
  const key = env.VITE_SUPABASE_ANON_KEY?.trim();
  if (url && key) return createSupabaseBackend(url, key);
  return createLocalBackend(storage);
}
