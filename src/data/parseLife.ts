import type { LifeRecord, StarScale } from '../domain/album';
import { GOAL_TURN } from '../domain/life';
import { OLD_PEER_COUNT, PEER_COUNT } from '../domain/ranking';
import { OLD_STAR_SCALE, STAR_SCALE } from '../domain/result';
import type { SpinRecord } from '../domain/types';
import { parseHeroine, parseSpinRecord, parseStats, parseTimeSlip, requireStatId } from './parseGameState';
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
  const starScale = parseStarScale(raw.starScale, `${where}.starScale`);
  return {
    cycle: requireInt(raw.cycle, `${where}.cycle`, 0, MAX_CYCLE),
    stats: parseStats(raw.stats, `${where}.stats`),
    strong,
    weak,
    title: requireString(raw.title, `${where}.title`),
    stars: requireInt(raw.stars, `${where}.stars`, 1, starScale),
    starScale,
    total: requireInt(raw.total, `${where}.total`, 0, 1_000_000),
    peerRank: requireInt(raw.peerRank, `${where}.peerRank`, 1, starScale === OLD_STAR_SCALE ? OLD_PEER_COUNT : PEER_COUNT),
    finishedAt,
    heroine: parseHeroine(raw.heroine, `${where}.heroine`),
    timeSlip: parseTimeSlip(raw.timeSlip, `${where}.timeSlip`),
  };
}

/** ★の段階の数。ない（第 7 週に端末内に残した記録）ときは 5 段階 */
function parseStarScale(raw: unknown, where: string): StarScale {
  if (raw === undefined || raw === null || raw === OLD_STAR_SCALE) return OLD_STAR_SCALE;
  if (raw === STAR_SCALE) return STAR_SCALE;
  throw new Error(`${where} は ${OLD_STAR_SCALE} か ${STAR_SCALE} である必要があります`);
}

/** その周のスピンの記録（turn は 0〜14） */
export function parseLifeSpin(raw: unknown, where = 'spin'): SpinRecord {
  const s = parseSpinRecord(raw, where);
  if (s.turn >= GOAL_TURN) throw new Error(`${where}.turn は 0〜${GOAL_TURN - 1} である必要があります`);
  return s;
}
