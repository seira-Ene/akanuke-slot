import { describe, expect, it } from 'vitest';
import { parseAccessStats } from './parseAccessStats';

const valid = {
  days: [{ date: '2026-12-11', visits: 4, visitors: 2, newPlayers: 1, spins: 30, lives: 1 }],
  visitors: 2,
  devices: { mobile: 3, desktop: 1, app: 1 },
  referrers: [
    { host: null, visits: 3 },
    { host: 't.co', visits: 1 },
  ],
};

describe('parseAccessStats（管理者のアクセスの集計の応答を検証する）', () => {
  it('正しい形なら型にする', () => {
    expect(parseAccessStats(valid)).toEqual(valid);
  });

  it('形が違う・数が負・日付でないものは受け付けない', () => {
    expect(() => parseAccessStats(null)).toThrow();
    expect(() => parseAccessStats({ ...valid, days: 'x' })).toThrow();
    expect(() => parseAccessStats({ ...valid, visitors: -1 })).toThrow();
    expect(() => parseAccessStats({ ...valid, days: [{ ...valid.days[0], date: '12/11' }] })).toThrow();
    expect(() => parseAccessStats({ ...valid, devices: { mobile: 1, desktop: 1 } })).toThrow();
    expect(() => parseAccessStats({ ...valid, referrers: [{ host: 3, visits: 1 }] })).toThrow();
  });
});
