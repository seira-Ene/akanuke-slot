import type { SupabaseClient } from '@supabase/supabase-js';
import type { LifeRecord } from '../domain/album';
import { KAKUHEN_SET, restoreKakuhen } from '../domain/kakuhen';
import { ageOf, GOAL_TURN } from '../domain/life';
import { pendingTimeSlipOf } from '../domain/timeslip';
import type { GameState, SpinRecord } from '../domain/types';
import { parseGameState, parseSpinRecord } from './parseGameState';
import { parseLifeRecord, parseLifeSpin } from './parseLife';
import { isRecord, requireInt } from './validate';
import { createEnsureSignedIn } from './supabaseSession';

/**
 * ゲームの状態の保存先。
 * - saveSpin(next)：next.lastSpin を新しいスピンとして記録し、状態を next にする（保存済みの turn が next.turn - 1 のときだけ成功）
 * - startNewCycle(next, life)：30 歳のゴール後に、終えた人生（life）をアルバムに残してから、もう一度人生を始める。
 *   状態を next（次の周の新しいゲーム）にする（保存済みの周が next.cycle - 1 のときだけ成功）。life.finishedAt は保存先が今の日時にする
 * - saveTimeSlip(next)：30 歳のタイムスリップ抽選に当たったあと、戻った年齢の状態（applyTimeSlip）にする
 *   （保存済みの状態が同じ周の 30 歳で、まだタイムスリップしていないときだけ成功）
 * - loadAlbum()：アルバムに残した人生（新しい周が先）。loadSpins(cycle)：その周のスピンの記録（回した順：道のり → turn）
 */
export interface GameRepository {
  /** まだ遊んでいなければ null */
  load(): Promise<GameState | null>;
  /** まだなければ作る。既にあれば何もしない（同時に 2 回呼ばれても安全なように） */
  create(state: GameState): Promise<void>;
  saveSpin(next: GameState): Promise<void>;
  saveTimeSlip(next: GameState): Promise<void>;
  /** まだ 0 歳（1 回も回していない）人生のヒロインを着せ替える（モンスター娘には着せ替えない）。回したあとは変えない */
  saveHeroine(next: GameState): Promise<void>;
  startNewCycle(next: GameState, life: LifeRecord): Promise<void>;
  loadAlbum(): Promise<LifeRecord[]>;
  loadSpins(cycle: number): Promise<SpinRecord[]>;
}

/** 終えた人生が、始め直す前の周のものか */
function requireLifeOf(next: GameState, life: LifeRecord) {
  if (life.cycle !== next.cycle - 1)
    throw new Error(`アルバムに残す人生の周（${life.cycle}）が、始め直す前の周（${next.cycle - 1}）と一致しません`);
}

function requireLastSpin(next: GameState) {
  if (next.lastSpin === null) throw new Error('保存するスピンがありません');
  return next.lastSpin;
}

/** タイムスリップのあとの状態か（戻った年齢・タイムスリップの種類つき） */
function requireTimeSlip(next: GameState) {
  if (next.timeSlip === null || next.turn >= GOAL_TURN) throw new Error('保存するタイムスリップがありません');
  return next.timeSlip;
}

/** スピンの記録の並び（回した順：道のり → turn） */
const bySpinOrder = (a: SpinRecord, b: SpinRecord) => a.loop - b.loop || a.turn - b.turn;

/* ---------- 端末内（localStorage） ---------- */

export type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

/**
 * ルールが変わるたびにキーを変え、前のルールのデータは読まない（新しく始める）。
 * v1：第 2・3 週（48 回で卒業）／v2：第 4 週の 1 回目のピボット（4 回で卒業）／v3：2 回目のピボット（0〜30 歳、15 回でゴール）
 */
export const LOCAL_GAME_KEY = 'akanuke-slot:game:v3';

/** 端末内のアルバムとスピンの記録は、ゲームのキーのうしろに付けたキーに置く */
export const livesKeyOf = (key: string) => `${key}:lives`;
export const spinsKeyOf = (key: string) => `${key}:spins`;

/** JSON の配列を読み、壊れていたら空、壊れた要素は飛ばす */
function readList<T>(storage: KeyValueStorage, key: string, parse: (raw: unknown) => T): T[] {
  const raw = storage.getItem(key);
  if (raw === null) return [];
  let list: unknown;
  try {
    list = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(list)) return [];
  const out: T[] = [];
  for (const item of list) {
    try {
      out.push(parse(item));
    } catch {
      // 壊れた要素は読まない
    }
  }
  return out;
}

/** 端末内に残すスピンの記録（どの周か＋スピン） */
interface LocalSpin {
  readonly cycle: number;
  readonly spin: SpinRecord;
}

function parseLocalSpin(raw: unknown): LocalSpin {
  if (!isRecord(raw)) throw new Error('spin がオブジェクトではありません');
  return { cycle: requireInt(raw.cycle, 'spin.cycle', 0, 1_000_000), spin: parseLifeSpin(raw.spin) };
}

export function createLocalGameRepository(
  storage: KeyValueStorage,
  key = LOCAL_GAME_KEY,
  now: () => Date = () => new Date(),
): GameRepository {
  const livesKey = livesKeyOf(key);
  const spinsKey = spinsKeyOf(key);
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
      // アルバムの軌跡のために、スピンの記録も残す（同じ周・同じ回の古い記録は置きかえる）
      const spin = requireLastSpin(next);
      const spins = readList(storage, spinsKey, parseLocalSpin).filter(
        (s) => !(s.cycle === next.cycle && s.spin.loop === spin.loop && s.spin.turn === spin.turn),
      );
      storage.setItem(spinsKey, JSON.stringify([...spins, { cycle: next.cycle, spin }]));
      return Promise.resolve();
    },
    saveTimeSlip(next) {
      try {
        const slip = requireTimeSlip(next);
        const current = read();
        if (current === null || current.cycle !== next.cycle || pendingTimeSlipOf(current) !== slip) {
          return Promise.reject(new Error('タイムスリップできる状態ではありません（別のタブで回した可能性があります）'));
        }
      } catch (e) {
        return Promise.reject(e instanceof Error ? e : new Error(String(e)));
      }
      write(next);
      return Promise.resolve();
    },
    saveHeroine(next) {
      const current = read();
      if (current === null || current.cycle !== next.cycle || current.turn !== 0 || next.turn !== 0 || next.heroine === 'monster') {
        return Promise.reject(new Error('0 歳の人生だけ着せ替えられます'));
      }
      write({ ...current, heroine: next.heroine });
      return Promise.resolve();
    },
    startNewCycle(next, life) {
      const current = read();
      if (current === null || current.cycle !== next.cycle - 1) {
        return Promise.reject(new Error('周が一致しません（別のタブで人生を始め直した可能性があります）'));
      }
      try {
        requireLifeOf(next, life);
      } catch (e) {
        return Promise.reject(e instanceof Error ? e : new Error(String(e)));
      }
      const lives = readList(storage, livesKey, (raw) => parseLifeRecord(raw)).filter((l) => l.cycle !== life.cycle);
      storage.setItem(livesKey, JSON.stringify([...lives, { ...life, finishedAt: now().toISOString() }]));
      write(next);
      return Promise.resolve();
    },
    loadAlbum() {
      const lives = readList(storage, livesKey, (raw) => parseLifeRecord(raw));
      return Promise.resolve(lives.sort((a, b) => b.cycle - a.cycle));
    },
    loadSpins(cycle) {
      const spins = readList(storage, spinsKey, parseLocalSpin)
        .filter((s) => s.cycle === cycle)
        .map((s) => s.spin);
      return Promise.resolve(spins.sort(bySpinOrder));
    },
  };
}

/* ---------- Supabase（匿名サインイン） ---------- */

/** ensureSignedIn：匿名サインイン（管理者のログイン・お問い合わせと共有する。supabaseSession.ts） */
export function createSupabaseGameRepository(
  client: SupabaseClient,
  ensureSignedIn: () => Promise<void> = createEnsureSignedIn(client),
): GameRepository {

  return {
    async load() {
      await ensureSignedIn();
      const player = await client
        .from('players')
        .select('cycle, turn, age, stats, strong, weak, chance, mission, kakuhen, heroine, awakening, time_slip')
        .maybeSingle();
      if (player.error) throw new Error(`プレイヤーの取得に失敗しました: ${player.error.message}`);
      if (player.data === null) return null;
      const row = playerRowOf(player.data);

      if (row.kakuhen === null || row.kakuhen === undefined) {
        // 今の周の最新のスピン
        const spin = await client
          .from('spins')
          .select(SPIN_COLUMNS)
          .eq('cycle', row.cycle)
          .order('lap', { ascending: false })
          .order('turn', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (spin.error) throw new Error(`スピンの取得に失敗しました: ${spin.error.message}`);
        return parseGameState({ ...row, kakuhen: null, lastSpin: spinRowToRecord(spin.data) });
      }

      // 確変中：保存しているのは残りの回数だけなので、今の周のスピンの記録から何セット目か・伸びを組み立て直す
      const spins = await client
        .from('spins')
        .select(SPIN_COLUMNS)
        .eq('cycle', row.cycle)
        .order('lap', { ascending: true })
        .order('turn', { ascending: true });
      if (spins.error) throw new Error(`スピンの取得に失敗しました: ${spins.error.message}`);
      const records = spins.data.map((r, i) => parseSpinRecord(spinRowToRecord(r), `spins[${i}]`));
      const remaining = requireInt(row.kakuhen, 'players.kakuhen', 1, KAKUHEN_SET);
      return parseGameState({ ...row, kakuhen: restoreKakuhen(remaining, records), lastSpin: records.at(-1) ?? null });
    },

    async create(state) {
      await ensureSignedIn();
      // id は DB 側の既定値 auth.uid()。既にあれば何もしない
      const { error } = await client.from('players').upsert(
        {
          cycle: state.cycle,
          turn: state.turn,
          age: ageOf(state.turn),
          stats: state.stats,
          strong: state.strong,
          weak: state.weak,
          heroine: state.heroine,
        },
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
        // 確変の状態は残りの回数だけを保存する（何セット目か・伸びは、読み込むときにスピンの記録から組み立て直す）
        p_kakuhen: next.kakuhen?.remaining ?? null,
        p_spin_kakuhen: spin.kakuhen,
        p_premium: spin.premium,
        p_awakening: next.awakening,
        p_spin_awakening: spin.awakening,
        p_lap: spin.loop,
        p_time_slip: spin.timeSlip,
        // 6 歳のデビューでモンスター娘ルートに分かれたら monster になる
        p_heroine: next.heroine,
      });
      if (error) throw new Error(`スピンの保存に失敗しました: ${error.message}`);
    },

    async saveTimeSlip(next) {
      const slip = requireTimeSlip(next);
      const { error } = await client.rpc('apply_time_slip', {
        p_cycle: next.cycle,
        p_expected_turn: GOAL_TURN,
        p_turn: next.turn,
        p_age: ageOf(next.turn),
        p_time_slip: slip,
      });
      if (error) throw new Error(`タイムスリップの保存に失敗しました: ${error.message}`);
    },

    async saveHeroine(next) {
      if (next.heroine === 'monster') throw new Error('モンスター娘には着せ替えられません');
      await ensureSignedIn();
      // 0 歳（turn 0）の、この周の人生だけ（RLS で自分の行だけ）。以前の版で 0 歳からモンスター娘ルートになった人生も、ここで着せ替え直す
      const { data, error } = await client
        .from('players')
        .update({ heroine: next.heroine, updated_at: new Date().toISOString() })
        .eq('cycle', next.cycle)
        .eq('turn', 0)
        .select('cycle');
      if (error) throw new Error(`着せ替えの保存に失敗しました: ${error.message}`);
      if (data.length !== 1) throw new Error('0 歳の人生だけ着せ替えられます');
    },

    async startNewCycle(next, life) {
      const { error } = await client.rpc('start_new_cycle', startNewCycleArgs(next, life));
      if (error) throw new Error(`人生を始め直すときの保存に失敗しました: ${error.message}`);
    },

    async loadAlbum() {
      await ensureSignedIn();
      const res = await client
        .from('lives')
        .select('cycle, stats, strong, weak, title, stars, star_scale, total, peer_rank, finished_at, heroine, time_slip')
        .order('cycle', { ascending: false });
      if (res.error) throw new Error(`アルバムの取得に失敗しました: ${res.error.message}`);
      return res.data.map((row, i) => parseLifeRecord(lifeRowToRecord(row), `lives[${i}]`));
    },

    async loadSpins(cycle) {
      await ensureSignedIn();
      const res = await client
        .from('spins')
        .select(SPIN_COLUMNS)
        .eq('cycle', cycle)
        .order('lap', { ascending: true })
        .order('turn', { ascending: true });
      if (res.error) throw new Error(`スピンの記録の取得に失敗しました: ${res.error.message}`);
      return res.data.map((row, i) => parseLifeSpin(spinRowToRecord(row), `spins[${i}]`));
    },
  };
}

/**
 * start_new_cycle に渡す引数。終えた人生のステータス・得意・苦手は DB が players の今の行から写すので、
 * ここで渡すのはアプリが計算した称号・★・総合値・順位だけ
 */
export function startNewCycleArgs(next: GameState, life: LifeRecord) {
  requireLifeOf(next, life);
  return {
    p_expected_cycle: next.cycle - 1,
    p_stats: next.stats,
    p_strong: next.strong,
    p_weak: next.weak,
    p_title: life.title,
    p_stars: life.stars,
    p_total: life.total,
    p_peer_rank: life.peerRank,
    // 次の人生のヒロイン（終えた人生のヒロインは、DB が players の今の行から lives に写す）
    p_heroine: next.heroine,
  };
}

/** lives の行を LifeRecord の形にする。中身の検証は parseLifeRecord が行う */
export function lifeRowToRecord(row: unknown): unknown {
  const r = toRecord(row);
  return {
    cycle: r.cycle,
    stats: r.stats,
    strong: r.strong,
    weak: r.weak,
    title: r.title,
    stars: r.stars,
    starScale: r.star_scale,
    total: r.total,
    peerRank: r.peer_rank,
    finishedAt: r.finished_at,
    heroine: r.heroine,
    timeSlip: r.time_slip,
  };
}

/** players の行を GameState の形の材料にする（time_slip → timeSlip。ほかの列名はそのまま） */
function playerRowOf(row: unknown): Record<string, unknown> {
  const r = toRecord(row);
  const { time_slip: timeSlip, ...rest } = r;
  return { ...rest, timeSlip };
}

function toRecord(v: unknown): Record<string, unknown> {
  if (!isRecord(v)) throw new Error('DB の応答がオブジェクトではありません');
  return v;
}

/** spins から読む列 */
const SPIN_COLUMNS = 'turn, gains, chance, bonus, mission_result, kakuhen, premium, lap, awakening, time_slip';

/** spins の行を GameState.lastSpin の形にする。中身の検証は parseGameState が行う */
export function spinRowToRecord(row: unknown): unknown {
  if (row === null) return null;
  const r = toRecord(row);
  return {
    turn: r.turn,
    gains: r.gains,
    chance: r.chance,
    bonus: r.bonus,
    missionResult: r.mission_result,
    kakuhen: r.kakuhen,
    premium: r.premium,
    // 道のりは spins.lap（loop は PL/pgSQL の予約語なので列名を変えている）
    loop: r.lap,
    awakening: r.awakening,
    timeSlip: r.time_slip,
  };
}
