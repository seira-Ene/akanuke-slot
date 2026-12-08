export const RANKS = ['G', 'F', 'E', 'D', 'C', 'B', 'A', 'S'] as const;
export type Rank = (typeof RANKS)[number];

/**
 * 各ランクになる最低値（バランス調整はここだけを変える）。
 * 目安（npm run sim）：0 歳から 30 歳（15 スピン）まで回すと、2〜3 回ごとにどこかが 1 ランク上がり、
 * 30 歳のゴール時に A 以上が 2〜3 個（得意カテゴリは S に届く）。
 */
export const RANK_MIN: Readonly<Record<Rank, number>> = {
  G: 0,
  F: 35,
  E: 75,
  D: 120,
  C: 170,
  B: 230,
  A: 300,
  S: 400,
};

/** ステータスの値からランクを求める */
export function toRank(value: number): Rank {
  let result: Rank = 'G';
  for (const rank of RANKS) {
    if (value >= RANK_MIN[rank]) result = rank;
  }
  return result;
}

/** 値が before から after になってランクが上がったか（BAD のマスで下がったときは false） */
export function isRankUp(before: number, after: number): boolean {
  return RANKS.indexOf(toRank(after)) > RANKS.indexOf(toRank(before));
}
