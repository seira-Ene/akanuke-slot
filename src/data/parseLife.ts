import type { LifeRecord } from '../domain/album';
import { GOAL_TURN } from '../domain/life';
import { PEER_COUNT } from '../domain/ranking';
import type { SpinRecord } from '../domain/types';
import { parseSpinRecord, parseStats, requireStatId } from './parseGameState';
import { isRecord, requireInt, requireString } from './validate';

const MAX_CYCLE = 1_000_000;

/**
 * アルバムの記録（Supabase の lives の行から組み立てたもの・localStorage の JSON）を検証して LifeRecord にする。
 * 期待する形は LifeRecord と同じ（camelCase）
 */
export function parseLifeRecord(raw: unknown, where = 'life'): LifeRecord {
  if (!isRecord(raw)) throw new Error(`${where} がオブジェクトではありません`);
  const strong = requireStatId(raw.strong, `${where}.strong`);
  const weak = requireStatId(raw.weak, `${where}.weak`);
  if (strong === weak) throw new Error(`${where}.strong と ${where}.weak が同じです`);
  const finishedAt = raw.finishedAt === null || raw.finishedAt === undefined ? null : requireString(raw.finishedAt, `${where}.finishedAt`);
  if (finishedAt !== null && Number.isNaN(Date.parse(finishedAt))) throw new Error(`${where}.finishedAt が日時ではありません`);
  return {
    cycle: requireInt(raw.cycle, `${where}.cycle`, 0, MAX_CYCLE),
    stats: parseStats(raw.stats, `${where}.stats`),
    strong,
    weak,
    title: requireString(raw.title, `${where}.title`),
    stars: requireInt(raw.stars, `${where}.stars`, 1, 5),
    total: requireInt(raw.total, `${where}.total`, 0, 1_000_000),
    peerRank: requireInt(raw.peerRank, `${where}.peerRank`, 1, PEER_COUNT),
    finishedAt,
  };
}

/** その周のスピンの記録（turn は 0〜14） */
export function parseLifeSpin(raw: unknown, where = 'spin'): SpinRecord {
  const s = parseSpinRecord(raw, where);
  if (s.turn >= GOAL_TURN) throw new Error(`${where}.turn は 0〜${GOAL_TURN - 1} である必要があります`);
  return s;
}
