import { totalOf } from './game';
import { toRank, type Rank } from './rank';
import { peerRank } from './ranking';
import { STAT_IDS, type Category, type GameState, type StatId } from './types';

/** 最終称号（30 歳の同世代順位で決める。称号はオリジナル） */
export const RESULT_TIERS = [
  { stars: 5, maxPeerRank: 150, title: '世紀の垢抜け女神' },
  { stars: 4, maxPeerRank: 600, title: '洗練された大人のヒロイン' },
  { stars: 3, maxPeerRank: 1500, title: 'みんなの憧れお姉さん' },
  { stars: 2, maxPeerRank: 3500, title: '自分らしさ輝くおしゃれさん' },
  { stars: 1, maxPeerRank: Infinity, title: 'これから咲くつぼみ美人' },
] as const;

/** S のステータスがこの数以上なら、★をここまで引き上げる */
export const S_BONUS = [
  { minS: 5, stars: 5 },
  { minS: 3, stars: 4 },
] as const;

export interface LifeResult {
  /** ★の数（1〜5） */
  readonly stars: number;
  readonly title: string;
  readonly total: number;
  readonly peerRank: number;
  readonly countS: number;
  readonly countA: number;
  /** いちばん高いステータス */
  readonly top: { readonly statId: StatId; readonly rank: Rank };
  /** 30 年間を振り返るメッセージ（文の配列） */
  readonly message: readonly string[];
}

const fmt = (n: number) => n.toLocaleString('ja-JP');

/** 30 歳のゴール時のリザルト（最終称号・評価・振り返り） */
export function resultOf(state: GameState, categories: readonly Category[]): LifeResult {
  const nameOf = (id: StatId) => categories.find((c) => c.id === id)?.name ?? id;
  const total = totalOf(state.stats);
  const rank = peerRank(total, state.turn);
  const countS = STAT_IDS.filter((id) => toRank(state.stats[id]) === 'S').length;
  const countA = STAT_IDS.filter((id) => ['A', 'S'].includes(toRank(state.stats[id]))).length;

  let stars: number = RESULT_TIERS.find((t) => rank <= t.maxPeerRank)?.stars ?? 1;
  for (const b of S_BONUS) if (countS >= b.minS) stars = Math.max(stars, b.stars);
  const title = RESULT_TIERS.find((t) => t.stars === stars)?.title ?? RESULT_TIERS[4].title;

  // いちばん高いステータス（同点なら表示順で先）
  const order = categories.length > 0 ? categories.map((c) => c.id) : [...STAT_IDS];
  let topId: StatId = order[0] ?? 'skincare';
  for (const id of order) if (state.stats[id] > state.stats[topId]) topId = id;
  const topRank = toRank(state.stats[topId]);
  const weakRank = toRank(state.stats[state.weak]);

  const message = [
    '0歳で生まれてから30年。',
    topId === state.strong
      ? `得意の${nameOf(state.strong)}をとことん磨き上げ、${topRank}ランクまで輝かせた。`
      : `得意の${nameOf(state.strong)}を武器に、いちばん輝いたのは${nameOf(topId)}（${topRank}ランク）。`,
    ['B', 'A', 'S'].includes(weakRank)
      ? `苦手だった${nameOf(state.weak)}も${weakRank}ランクまで克服！`
      : `苦手だった${nameOf(state.weak)}も、少しずつ自分のものにしてきた。`,
    `同世代${fmt(10_000)}人中${fmt(rank)}位、あなただけの垢抜け人生でした。`,
  ];

  return { stars, title, total, peerRank: rank, countS, countA, top: { statId: topId, rank: topRank }, message };
}
