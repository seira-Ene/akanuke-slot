import type { AccessDay, AccessStats } from '../domain/access';
import { isRecord, requireInt, requireString } from './validate';

const count = (v: unknown, where: string) => requireInt(v, where, 0, Number.MAX_SAFE_INTEGER);

/** 管理者の admin_access_stats の応答を検証して型にする */
export function parseAccessStats(raw: unknown): AccessStats {
  if (!isRecord(raw)) throw new Error('アクセスの集計の形が正しくありません');
  const { days, visitors, devices, referrers } = raw;
  if (!Array.isArray(days) || !Array.isArray(referrers) || !isRecord(devices)) throw new Error('アクセスの集計の形が正しくありません');
  return {
    days: days.map((d: unknown, i): AccessDay => {
      if (!isRecord(d)) throw new Error(`days[${i}] の形が正しくありません`);
      const date = requireString(d.date, `days[${i}].date`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`days[${i}].date が日付ではありません`);
      return {
        date,
        visits: count(d.visits, `days[${i}].visits`),
        visitors: count(d.visitors, `days[${i}].visitors`),
        newPlayers: count(d.newPlayers, `days[${i}].newPlayers`),
        spins: count(d.spins, `days[${i}].spins`),
        lives: count(d.lives, `days[${i}].lives`),
      };
    }),
    visitors: count(visitors, 'visitors'),
    devices: { mobile: count(devices.mobile, 'devices.mobile'), desktop: count(devices.desktop, 'devices.desktop'), app: count(devices.app, 'devices.app') },
    referrers: referrers.map((r: unknown, i) => {
      if (!isRecord(r)) throw new Error(`referrers[${i}] の形が正しくありません`);
      return { host: r.host === null || r.host === undefined ? null : requireString(r.host, `referrers[${i}].host`), visits: count(r.visits, `referrers[${i}].visits`) };
    }),
  };
}
