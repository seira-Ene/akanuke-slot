import type { SupabaseClient } from '@supabase/supabase-js';
import type { GameState } from '../domain/types';
import { parseGameState } from './parseGameState';
import { isRecord } from './validate';

/**
 * ゲームの状態の保存先。
 * - saveSpin(next)：next.lastSpin を新しいスピンとして記録し、状態を next にする（保存済みの turn が next.turn - 1 のときだけ成功）
 * - resolveAction(next)：next.lastSpin のアクションの完了／スキップを記録する（保存済みのアクションが pending のときだけ成功）
 */
export interface GameRepository {
  /** まだ遊んでいなければ null */
  load(): Promise<GameState | null>;
  /** まだなければ作る。既にあれば何もしない（同時に 2 回呼ばれても安全なように） */
  create(state: GameState): Promise<void>;
  saveSpin(next: GameState): Promise<void>;
  resolveAction(next: GameState): Promise<void>;
}

function requireLastSpin(next: GameState) {
  if (next.lastSpin === null) throw new Error('保存するスピンがありません');
  return next.lastSpin;
}

/* ---------- 端末内（localStorage） ---------- */

export type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

export const LOCAL_GAME_KEY = 'akanuke-slot:game:v1';

export function createLocalGameRepository(storage: KeyValueStorage, key = LOCAL_GAME_KEY): GameRepository {
  function read(): GameState | null {
    const raw = storage.getItem(key);
    if (raw === null) return null;
    try {
      return parseGameState(JSON.parse(raw));
    } catch {
      // 壊れたデータは「まだ遊んでいない」扱いにする（create で上書きされる）
      return null;
    }
  }
  function write(state: GameState) {
    storage.setItem(key, JSON.stringify(state));
  }

  return {
    load: () => Promise.resolve(read()),
    create(state) {
      if (read() === null) write(state);
      return Promise.resolve();
    },
    saveSpin(next) {
      requireLastSpin(next);
      const current = read();
      if (current === null || current.turn !== next.turn - 1) {
        return Promise.reject(new Error('ターンが一致しません（別のタブで回した可能性があります）'));
      }
      write(next);
      return Promise.resolve();
    },
    resolveAction(next) {
      requireLastSpin(next);
      const current = read();
      if (current === null || current.turn !== next.turn || current.lastSpin?.action.status !== 'pending') {
        return Promise.reject(new Error('対応待ちのアクションがありません'));
      }
      write(next);
      return Promise.resolve();
    },
  };
}

/* ---------- Supabase（匿名サインイン） ---------- */

export function createSupabaseGameRepository(client: SupabaseClient): GameRepository {
  /** 匿名サインイン済みでなければサインインする（セッションは端末の localStorage に保存され、次回も同じユーザーになる） */
  async function signIn(): Promise<void> {
    const { data, error } = await client.auth.getSession();
    if (error) throw new Error(`セッションの確認に失敗しました: ${error.message}`);
    if (data.session) return;
    const res = await client.auth.signInAnonymously();
    if (res.error) throw new Error(`匿名サインインに失敗しました: ${res.error.message}`);
  }

  // 同時に呼ばれても匿名ユーザーが 2 人作られないよう、実行中のサインインを共有する
  let signingIn: Promise<void> | null = null;
  function ensureSignedIn(): Promise<void> {
    signingIn ??= signIn().catch((e: unknown) => {
      signingIn = null;
      throw e;
    });
    return signingIn;
  }

  return {
    async load() {
      await ensureSignedIn();
      const player = await client.from('players').select('turn, stats, strong, weak, boost').maybeSingle();
      if (player.error) throw new Error(`プレイヤーの取得に失敗しました: ${player.error.message}`);
      if (player.data === null) return null;

      const spin = await client
        .from('spins')
        .select('turn, gains, boosted, action_item_id, action_status, items(title, category_id)')
        .order('turn', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (spin.error) throw new Error(`スピンの取得に失敗しました: ${spin.error.message}`);

      return parseGameState({ ...toRecord(player.data), lastSpin: spinRowToRecord(spin.data) });
    },

    async create(state) {
      await ensureSignedIn();
      // id は DB 側の既定値 auth.uid()。既にあれば何もしない
      const { error } = await client.from('players').upsert(
        { turn: state.turn, stats: state.stats, strong: state.strong, weak: state.weak, boost: state.boost },
        { onConflict: 'id', ignoreDuplicates: true },
      );
      if (error) throw new Error(`プレイヤーの作成に失敗しました: ${error.message}`);
    },

    async saveSpin(next) {
      const spin = requireLastSpin(next);
      const { error } = await client.rpc('record_spin', {
        p_expected_turn: next.turn - 1,
        p_stats: next.stats,
        p_boost: next.boost,
        p_gains: spin.gains,
        p_boosted: spin.boosted,
        p_action_item_id: spin.action.itemId,
      });
      if (error) throw new Error(`スピンの保存に失敗しました: ${error.message}`);
    },

    async resolveAction(next) {
      const spin = requireLastSpin(next);
      const { error } = await client.rpc('resolve_action', {
        p_turn: spin.turn,
        p_status: spin.action.status,
        p_boost: next.boost,
      });
      if (error) throw new Error(`アクションの保存に失敗しました: ${error.message}`);
    },
  };
}

function toRecord(v: unknown): Record<string, unknown> {
  if (!isRecord(v)) throw new Error('DB の応答がオブジェクトではありません');
  return v;
}

/** spins の行（snake_case、items は結合結果）を GameState.lastSpin の形にする。中身の検証は parseGameState が行う */
export function spinRowToRecord(row: unknown): unknown {
  if (row === null) return null;
  const r = toRecord(row);
  // 多対一の結合はオブジェクトで返るが、念のため配列にも対応する
  const item: unknown = Array.isArray(r.items) ? r.items[0] : r.items;
  const i = isRecord(item) ? item : {};
  return {
    turn: r.turn,
    gains: r.gains,
    boosted: r.boosted,
    action: { itemId: r.action_item_id, statId: i.category_id, title: i.title, status: r.action_status },
  };
}
