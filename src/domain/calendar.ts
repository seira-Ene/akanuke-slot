/** 時間の進み方（バランス調整はここだけを変える）。1 回のスピン = 1 年 */
export const SCHOOL_YEARS = 4;
/** この回数を回すと卒業（1年目 → 2年目 → 3年目 → 4年目 → 卒業） */
export const GRADUATION_TURN = SCHOOL_YEARS;

export interface Period {
  /** 次に回すのが何年目か（1〜4）。卒業後は 4 */
  readonly year: number;
  /** 卒業したか（この周はもう回せない） */
  readonly graduated: boolean;
  /** 例：「1年目」「卒業！」 */
  readonly label: string;
  /** 卒業までの進み具合（0〜1） */
  readonly progress: number;
}

/**
 * この周で回した回数（turn）から、次に回すスピンの時期を求める。
 * turn 0 =「1年目」、turn 3 =「4年目」、turn 4 = 卒業。
 */
export function toPeriod(turn: number): Period {
  if (!Number.isInteger(turn) || turn < 0) throw new Error(`turn が不正です: ${turn}`);
  const graduated = turn >= GRADUATION_TURN;
  const year = Math.min(turn + 1, SCHOOL_YEARS);
  return {
    year,
    graduated,
    label: graduated ? '卒業！' : `${year}年目`,
    progress: Math.min(1, turn / GRADUATION_TURN),
  };
}
