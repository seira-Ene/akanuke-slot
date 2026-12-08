import { totalOf } from './game';
import { toRank, type Rank } from './rank';
import { PEER_LABEL, peerRank } from './ranking';
import { STAT_IDS, type Category, type GameState, type StatId } from './types';

/** 最終称号（30 歳の同世代 41 億人中の順位で決める。称号はオリジナル） */
export const RESULT_TIERS = [
  { stars: 5, maxPeerRank: 1_000, title: '世紀の垢抜け女神' },
  { stars: 4, maxPeerRank: 1_000_000, title: '洗練された大人のヒロイン' },
  { stars: 3, maxPeerRank: 100_000_000, title: 'みんなの憧れお姉さん' },
  { stars: 2, maxPeerRank: 1_000_000_000, title: '自分らしさ輝くおしゃれさん' },
  { stars: 1, maxPeerRank: Infinity, title: 'これから咲くつぼみ美人' },
] as const;

/** S のステータスがこの数以上なら、★をここまで引き上げる */
export const S_BONUS = [
  { minS: 5, stars: 5 },
  { minS: 3, stars: 4 },
] as const;

/** リザルトの背景（★の数で決める） */
export type ResultStage = 'day' | 'sunset' | 'starry' | 'rainbow';

/** ★1〜2：昼の空／★3：夕方／★4：星空／★5：虹ステージ */
export function stageOf(stars: number): ResultStage {
  if (stars >= 5) return 'rainbow';
  if (stars === 4) return 'starry';
  if (stars === 3) return 'sunset';
  return 'day';
}

/** いちばん高いステータスの系統（決め台詞の出し分けに使う） */
export type StatFamily = 'beauty' | 'style' | 'inner';

export const STAT_FAMILY: Readonly<Record<StatId, StatFamily>> = {
  skincare: 'beauty',
  makeup: 'beauty',
  hair: 'style',
  fashion: 'style',
  body: 'inner',
  lifestyle: 'inner',
};

/**
 * 30 歳の自分の決め台詞（背景 × 系統。すべてオリジナル）。
 * 乱数は使わず結果から決める。最後の一言で次の人生への期待を示す
 */
export const VOICE_LINES: Readonly<Record<ResultStage, Readonly<Record<StatFamily, string>>>> = {
  rainbow: {
    beauty: '30年ぶんのキラキラ、ぜんぶ私の宝物！ 次の人生でも、もっと輝いてみせるね！',
    style: 'どんな服も髪型も、もう私の味方。次の人生でも、とびきりの私で会いにいくね！',
    inner: '毎日の積み重ねが、最高の私をつくってくれた。次の人生も、笑顔でいっぱいにするね！',
  },
  starry: {
    beauty: '鏡を見るのが楽しみになったのは、30年がんばったから。次の人生では、もっと上を目指しちゃう！',
    style: '自分に似合うもの、ちゃんとわかるようになったよ。次の人生では、もっと冒険してみたいな！',
    inner: 'ととのった毎日が、私の自信になった。次の人生でも、この心地よさを大切にするね！',
  },
  sunset: {
    beauty: 'ゆっくりだけど、ちゃんときれいになれた。次の人生では、もっと早く本気を出すね！',
    style: 'おしゃれって楽しい！って思えた30年だった。次の人生では、もっと自分らしく着こなすよ！',
    inner: '自分を大事にすることを覚えた30年。次の人生では、もっと自分を好きになるね！',
  },
  day: {
    beauty: 'まだまだ咲きはじめ。次の人生では、もっと垢抜けてみせるんだから！',
    style: '似合うものを探す旅は、まだ途中。次の人生では、もっとキラキラしてみせるね！',
    inner: 'マイペースな30年も悪くなかったよ。次の人生では、もっと自分を磨いてみるね！',
  },
};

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
  /** 背景 */
  readonly stage: ResultStage;
  /** 30 歳の自分の決め台詞（吹き出し） */
  readonly voice: string;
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
    `同世代${PEER_LABEL}人中${fmt(rank)}位、あなただけの垢抜け人生でした。`,
  ];

  const stage = stageOf(stars);
  return {
    stars,
    title,
    total,
    peerRank: rank,
    countS,
    countA,
    top: { statId: topId, rank: topRank },
    message,
    stage,
    voice: VOICE_LINES[stage][STAT_FAMILY[topId]],
  };
}
