import { isCharacterId } from '../domain/unlock';
import type { CharacterId } from '../domain/heroine';
import type { GameState } from '../domain/types';
import type { KeyValueStorage } from './gameRepository';
import { parseGameState } from './parseGameState';

/**
 * 開いた瞬間に出す「前回の画面」（スナップショット）。最後に読み込んだ・回したゲームの状態と、着せ替えている子を端末に覚えておき、
 * 次に開いたときはデータベースの返事を待たずにこれを出す（そのあと裏で同期して、本当の状態に置きかえる）。
 * あくまで表示用の写しで、保存の正しさはデータベース（または端末保存）の側が持つ。壊れていたら使わない
 */
export const SNAPSHOT_KEY = 'akanuke-slot:snapshot:v1';

export interface Snapshot {
  readonly game: GameState;
  readonly selected: CharacterId;
}

/** 覚えておいた画面を読む（なければ・壊れていれば null） */
export function readSnapshot(storage: KeyValueStorage): Snapshot | null {
  try {
    const raw = storage.getItem(SNAPSHOT_KEY);
    if (raw === null) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || !('game' in parsed) || !('selected' in parsed)) return null;
    if (!isCharacterId(parsed.selected)) return null;
    return { game: parseGameState(parsed.game), selected: parsed.selected };
  } catch {
    return null;
  }
}

/** いまの画面を覚えておく（覚えられなくても遊ぶのには困らない） */
export function writeSnapshot(storage: KeyValueStorage, snapshot: Snapshot): void {
  try {
    storage.setItem(SNAPSHOT_KEY, JSON.stringify(snapshot));
  } catch {
    // 容量いっぱい・プライベートモードなど。次に開いたときに待つだけ
  }
}
