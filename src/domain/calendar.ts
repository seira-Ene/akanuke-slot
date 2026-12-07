/** 時間の進み方（バランス調整はここだけを変える） */
export const SPINS_PER_SEASON = 3;
export const SEASONS = ['春', '夏', '秋', '冬'] as const;
export type Season = (typeof SEASONS)[number];
export const SPINS_PER_YEAR = SPINS_PER_SEASON * SEASONS.length; // 12
export const SCHOOL_YEARS = 4;
export const GRADUATION_TURN = SPINS_PER_YEAR * SCHOOL_YEARS; // 48

export const SEASON_EMOJI: Readonly<Record<Season, string>> = { 春: '🌸', 夏: '🌻', 秋: '🍁', 冬: '⛄' };

export interface Period {
  /** 学年（1〜4）。卒業後は社会人の年数（1〜） */
  readonly year: number;
  readonly season: Season;
  /** その季節の何回目のスピンか（1〜SPINS_PER_SEASON） */
  readonly step: number;
  /** 卒業して社会人になったか */
  readonly graduated: boolean;
  /** 例：「1年目 春」「社会人 1年目 夏」 */
  readonly label: string;
  /** 卒業までの進み具合（0〜1） */
  readonly progress: number;
}

/**
 * 累計スピン数（turn）から、次に回すスピンの時期を求める。
 * turn 0 =「1年目 春」の 1 回目、turn 3 =「1年目 夏」、turn 12 =「2年目 春」、turn 48 = 社会人。
 */
export function toPeriod(turn: number): Period {
  if (!Number.isInteger(turn) || turn < 0) throw new Error(`turn が不正です: ${turn}`);
  const graduated = turn >= GRADUATION_TURN;
  const t = graduated ? turn - GRADUATION_TURN : turn;
  const year = Math.floor(t / SPINS_PER_YEAR) + 1;
  const season = SEASONS[Math.floor(t / SPINS_PER_SEASON) % SEASONS.length] ?? '春';
  const step = (t % SPINS_PER_SEASON) + 1;
  return {
    year,
    season,
    step,
    graduated,
    label: graduated ? `社会人 ${year}年目 ${season}` : `${year}年目 ${season}`,
    progress: Math.min(1, turn / GRADUATION_TURN),
  };
}

/** 2 つの turn で季節（または学年・卒業）が変わったか */
export function seasonChanged(before: number, after: number): boolean {
  return toPeriod(before).label !== toPeriod(after).label;
}
