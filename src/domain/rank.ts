export const RANKS = ['G', 'F', 'E', 'D', 'C', 'B', 'A', 'S'] as const;
export type Rank = (typeof RANKS)[number];

/** 各ランクになる最低値（バランス調整はここだけを変える） */
export const RANK_MIN: Readonly<Record<Rank, number>> = {
  G: 0,
  F: 20,
  E: 40,
  D: 60,
  C: 80,
  B: 100,
  A: 130,
  S: 160,
};

/** ステータスの値からランクを求める */
export function toRank(value: number): Rank {
  let result: Rank = 'G';
  for (const rank of RANKS) {
    if (value >= RANK_MIN[rank]) result = rank;
  }
  return result;
}
