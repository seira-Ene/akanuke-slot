import { STAT_MAX } from '../domain/growth';
import { ageOf } from '../domain/life';
import { isStatId, mapStatIds, type GameState, type Rarity, type SpinGains, type SpinRecord, type StatId, type Stats } from '../domain/types';
import { isRecord, requireInt } from './validate';

const MAX_TURN = 1_000_000;
const RARITIES: readonly Rarity[] = ['normal', 'gold', 'rainbow'];

function isRarity(v: unknown): v is Rarity {
  return RARITIES.some((r) => r === v);
}

/**
 * 保存されていた値（Supabase の行から組み立てたもの・localStorage の JSON）を検証して GameState にする。
 * 期待する形は GameState と同じ（camelCase）。形や値の範囲が違えばエラー。
 * age（Supabase の players.age）があれば、turn から求めた年齢と一致するかも確かめる。
 */
export function parseGameState(raw: unknown): GameState {
  if (!isRecord(raw)) throw new Error('state がオブジェクトではありません');
  const cycle = requireInt(raw.cycle, 'state.cycle', 0, MAX_TURN);
  const turn = requireInt(raw.turn, 'state.turn', 0, MAX_TURN);
  const stats = parseStats(raw.stats, 'state.stats');
  const strong = requireStatId(raw.strong, 'state.strong');
  const weak = requireStatId(raw.weak, 'state.weak');
  if (strong === weak) throw new Error('state.strong と state.weak が同じです');
  const lastSpin = raw.lastSpin === null || raw.lastSpin === undefined ? null : parseSpinRecord(raw.lastSpin);

  if (lastSpin === null && turn !== 0) throw new Error('state.lastSpin がないのに turn が 0 ではありません');
  if (lastSpin !== null && lastSpin.turn !== turn - 1) {
    throw new Error(`state.lastSpin.turn（${lastSpin.turn}）が state.turn - 1（${turn - 1}）と一致しません`);
  }
  if (raw.age !== undefined) {
    const age = requireInt(raw.age, 'state.age', 0, MAX_TURN);
    if (age !== ageOf(turn)) throw new Error(`state.age（${age}）が turn から求めた年齢（${ageOf(turn)}）と一致しません`);
  }
  return { cycle, turn, stats, strong, weak, lastSpin };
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
  };
}

function requireStatId(v: unknown, where: string): StatId {
  if (!isStatId(v)) throw new Error(`${where} が未知のカテゴリです`);
  return v;
}
