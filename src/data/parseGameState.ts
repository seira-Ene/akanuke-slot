import { STAT_MAX } from '../domain/growth';
import {
  isStatId,
  mapStatIds,
  type ActionStatus,
  type GameState,
  type Rarity,
  type RealAction,
  type SpinGains,
  type SpinRecord,
  type StatId,
  type Stats,
} from '../domain/types';
import { isRecord, requireBoolean, requireInt, requireString } from './validate';

const MAX_TURN = 1_000_000;
const RARITIES: readonly Rarity[] = ['normal', 'gold', 'rainbow'];
const ACTION_STATUSES: readonly ActionStatus[] = ['pending', 'done', 'skipped'];

function isRarity(v: unknown): v is Rarity {
  return RARITIES.some((r) => r === v);
}

function isActionStatus(v: unknown): v is ActionStatus {
  return ACTION_STATUSES.some((s) => s === v);
}

/**
 * 保存されていた値（Supabase の行から組み立てたもの・localStorage の JSON）を検証して GameState にする。
 * 期待する形は GameState と同じ（camelCase）。形や値の範囲が違えばエラー。
 */
export function parseGameState(raw: unknown): GameState {
  if (!isRecord(raw)) throw new Error('state がオブジェクトではありません');
  const turn = requireInt(raw.turn, 'state.turn', 0, MAX_TURN);
  const stats = parseStats(raw.stats, 'state.stats');
  const strong = requireStatId(raw.strong, 'state.strong');
  const weak = requireStatId(raw.weak, 'state.weak');
  if (strong === weak) throw new Error('state.strong と state.weak が同じです');
  const boost = requireBoolean(raw.boost, 'state.boost');
  const lastSpin = raw.lastSpin === null || raw.lastSpin === undefined ? null : parseSpinRecord(raw.lastSpin);

  if (lastSpin === null && turn !== 0) throw new Error('state.lastSpin がないのに turn が 0 ではありません');
  if (lastSpin !== null && lastSpin.turn !== turn - 1) {
    throw new Error(`state.lastSpin.turn（${lastSpin.turn}）が state.turn - 1（${turn - 1}）と一致しません`);
  }
  return { turn, stats, strong, weak, boost, lastSpin };
}

export function parseStats(raw: unknown, where: string): Stats {
  if (!isRecord(raw)) throw new Error(`${where} がオブジェクトではありません`);
  return mapStatIds((id) => requireInt(raw[id], `${where}.${id}`, 0, STAT_MAX));
}

export function parseGains(raw: unknown, where: string): SpinGains {
  if (!isRecord(raw)) throw new Error(`${where} がオブジェクトではありません`);
  return mapStatIds((id) => {
    const g = raw[id];
    const w = `${where}.${id}`;
    if (!isRecord(g)) throw new Error(`${w} がオブジェクトではありません`);
    const rarity = g.rarity;
    if (!isRarity(rarity)) throw new Error(`${w}.rarity が不正です`);
    return { delta: requireInt(g.delta, `${w}.delta`, 1, STAT_MAX), rarity };
  });
}

function parseSpinRecord(raw: unknown): SpinRecord {
  const where = 'state.lastSpin';
  if (!isRecord(raw)) throw new Error(`${where} がオブジェクトではありません`);
  return {
    turn: requireInt(raw.turn, `${where}.turn`, 0, MAX_TURN),
    gains: parseGains(raw.gains, `${where}.gains`),
    action: parseAction(raw.action),
    boosted: requireBoolean(raw.boosted, `${where}.boosted`),
  };
}

function parseAction(raw: unknown): RealAction {
  const where = 'state.lastSpin.action';
  if (!isRecord(raw)) throw new Error(`${where} がオブジェクトではありません`);
  const status = raw.status;
  if (!isActionStatus(status)) throw new Error(`${where}.status が不正です`);
  return {
    itemId: requireInt(raw.itemId, `${where}.itemId`, 1, Number.MAX_SAFE_INTEGER),
    statId: requireStatId(raw.statId, `${where}.statId`),
    title: requireString(raw.title, `${where}.title`),
    status,
  };
}

function requireStatId(v: unknown, where: string): StatId {
  if (!isStatId(v)) throw new Error(`${where} が未知のカテゴリです`);
  return v;
}
