import type { SupabaseClient } from '@supabase/supabase-js';
import { ageOf } from '../domain/life';
import type { GameState } from '../domain/types';
import { parseGameState } from './parseGameState';
import { isRecord } from './validate';

/**
 * ゲームの状態の保存先。
 * - saveSpin(next)：next.lastSpin を新しいスピンとして記録し、状態を next にする（保存済みの turn が next.turn - 1 のときだけ成功）
 * - startNewCycle(next)：30 歳のゴール後に、もう一度人生を始める。状態を next（次の周の新しいゲーム）にする（保存済みの周が next.cycle - 1 のときだけ成功）
 */
export interface GameRepository {
  /** まだ遊んでいなければ null */
  load(): Promise<GameState | null>;
  /** まだなければ作る。既にあれば何もしない（同時に 2 回呼ばれても安全なように） */
  create(state: GameState): Promise<void>;
  saveSpin(next: GameState): Promise<void>;
  startNewCycle(next: GameState): Promise<void>;
}

function requireLastSpin(next: GameState) {
  if (next.lastSpin === null) throw new Error('保存するスピンがありません');
  return next.lastSpin;
}

/* ---------- 端末内（localStorage） ---------- */

export type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

/**
 * ルールが変わるたびにキーを変え、前のルールのデータは読まない（新しく始める）。
 * v1：第 2・3 週（48 回で卒業）／v2：第 4 週の 1 回目のピボット（4 回で卒業）／v3：2 回目のピボット（0〜30 歳、15 回でゴール）
 */
export const LOCAL_GAME_KEY = 'akanuke-slot:game:v3';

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
      if (current === null || current.cycle !== next.cycle || current.turn !== next.turn - 1) {
        return Promise.reject(new Error('ターンが一致しません（別のタブで回した可能性があります）'));
      }
      write(next);
      return Promise.resolve();
    },
    startNewCycle(next) {
      const current = read();
      if (current === null || current.cycle !== next.cycle - 1) {
        return Promise.reject(new Error('周が一致しません（別のタブで人生を始め直した可能性があります）'));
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
      const player = await client.from('players').select('cycle, turn, age, stats, strong, weak, chance, mission').maybeSingle();
      if (player.error) throw new Error(`プレイヤーの取得に失敗しました: ${player.error.message}`);
      if (player.data === null) return null;
      const row = toRecord(player.data);

      // 今の周の最新のスピン
      const spin = await client
        .from('spins')
        .select('turn, gains, chance, bonus, mission_result')
        .eq('cycle', row.cycle)
        .order('turn', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (spin.error) throw new Error(`スピンの取得に失敗しました: ${spin.error.message}`);

      return parseGameState({ ...row, lastSpin: spinRowToRecord(spin.data) });
    },

    async create(state) {
      await ensureSignedIn();
      // id は DB 側の既定値 auth.uid()。既にあれば何もしない
      const { error } = await client.from('players').upsert(
        { cycle: state.cycle, turn: state.turn, age: ageOf(state.turn), stats: state.stats, strong: state.strong, weak: state.weak },
        { onConflict: 'id', ignoreDuplicates: true },
      );
      if (error) throw new Error(`プレイヤーの作成に失敗しました: ${error.message}`);
    },

    async saveSpin(next) {
      const spin = requireLastSpin(next);
      const { error } = await client.rpc('record_cycle_spin', {
        p_cycle: next.cycle,
        p_expected_turn: next.turn - 1,
        p_age: ageOf(next.turn),
        p_stats: next.stats,
        p_gains: spin.gains,
        p_chance: next.chance,
        p_mission: next.mission,
        p_spin_chance: spin.chance,
        p_mission_result: spin.missionResult,
        p_bonus: spin.bonus,
      });
      if (error) throw new Error(`スピンの保存に失敗しました: ${error.message}`);
    },

    async startNewCycle(next) {
      const { error } = await client.rpc('start_new_cycle', {
        p_expected_cycle: next.cycle - 1,
        p_stats: next.stats,
        p_strong: next.strong,
        p_weak: next.weak,
      });
      if (error) throw new Error(`人生を始め直すときの保存に失敗しました: ${error.message}`);
    },
  };
}

function toRecord(v: unknown): Record<string, unknown> {
  if (!isRecord(v)) throw new Error('DB の応答がオブジェクトではありません');
  return v;
}

/** spins の行を GameState.lastSpin の形にする。中身の検証は parseGameState が行う */
export function spinRowToRecord(row: unknown): unknown {
  if (row === null) return null;
  const r = toRecord(row);
  return { turn: r.turn, gains: r.gains, chance: r.chance, bonus: r.bonus, missionResult: r.mission_result };
}
