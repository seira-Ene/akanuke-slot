import { totalOf } from './game';
import { isMonster, type HeroineId } from './heroine';
import { toRank, type Rank } from './rank';
import { PEER_LABEL, peerRank } from './ranking';
import { STAT_IDS, type Category, type GameState, type StatId } from './types';

/** ★の段階の数（第 7 週までは 5 段階。アルバムの古い記録は 5 段階のまま出す） */
export const STAR_SCALE = 10;
export const OLD_STAR_SCALE = 5;

/** ★の読み上げ（「評価 ★7（10 段階）」） */
export function starsLabel(stars: number, scale: number = STAR_SCALE): string {
  return `評価 ★${stars}（${scale} 段階）`;
}

/**
 * 最終評価（★1〜★10）と称号。30 歳の総合垢抜け値のしきい値で決める（順位は総合値から決まるので、★が多いほど順位も上）。
 * ★5 を頂点にした山なり：★5 が約 23% でいちばん多く、両端ほどレア（★1 約 3.5%・★8 約 6%・★9 約 2.5%・★10 は約 0.5% の伝説級）。
 * しきい値は npm run sim の分布から決める（目標は balance.test.ts）。称号はすべてオリジナル。
 * 総合値は最後の 30 歳の値（タイムスリップした人生は 2 回目の 30 歳）なので、タイムスリップ・覚醒ゾーンの人生ほど上の★に届きやすい
 */
export const RESULT_TIERS = [
  { stars: 10, minTotal: 2690, title: '頂点に立つ伝説の垢抜け女神' },
  { stars: 9, minTotal: 2465, title: '世紀の垢抜け女神' },
  { stars: 8, minTotal: 2255, title: '時代をつくるトップアイコン' },
  { stars: 7, minTotal: 2055, title: '光をまとうカリスマ美人' },
  { stars: 6, minTotal: 1865, title: '洗練された大人のヒロイン' },
  { stars: 5, minTotal: 1665, title: '街で噂の垢抜けヒロイン' },
  { stars: 4, minTotal: 1500, title: 'みんなの憧れお姉さん' },
  { stars: 3, minTotal: 1380, title: '笑顔がまぶしいナチュラル美人' },
  { stars: 2, minTotal: 1280, title: '自分らしさ輝くおしゃれさん' },
  { stars: 1, minTotal: 0, title: 'これから咲くつぼみ美人' },
] as const;

/** モンスター娘ルートの称号（★10 → ★1 の順。しきい値は RESULT_TIERS と同じ。すべてオリジナル） */
export const MONSTER_TITLES = [
  '伝説の美モンスター女神',
  '魔界と人間界の至宝',
  '夜空を統べる小悪魔クイーン',
  '月光をまとうカリスマ小悪魔',
  '洗練された夜のプリンセス',
  '街で噂の美モンスター',
  'みんなが憧れる小悪魔お姉さん',
  '笑顔がまぶしい魔界美人',
  '個性が光るおしゃれ小悪魔',
  'これから羽ばたく小悪魔のつぼみ',
] as const;

/** ★の数とヒロインから称号（モンスター娘は専用の称号） */
export function titleOf(stars: number, heroine: HeroineId): string {
  const index = RESULT_TIERS.findIndex((t) => t.stars === stars);
  const i = index < 0 ? RESULT_TIERS.length - 1 : index;
  return (isMonster(heroine) ? MONSTER_TITLES[i] : RESULT_TIERS[i]?.title) ?? RESULT_TIERS[9].title;
}

/** 30 歳の総合値から★の数（1〜10） */
export function starsOf(total: number): number {
  return RESULT_TIERS.find((t) => total >= t.minTotal)?.stars ?? 1;
}

/** 最高ランクのイラスト（result-best）を出す★の数（★8 以上 ＝ 約 9% のレア枠） */
export const BEST_ART_STARS = 8;

/** リザルトの背景（★の数で決める） */
export type ResultStage = 'day' | 'sunset' | 'starry' | 'rainbow';

/** ★1〜3：昼の空／★4〜7：夕方／★8：星空／★9〜10：虹ステージ（星空と虹は ★8 以上 ＝ 約 9% のレア枠） */
export function stageOf(stars: number): ResultStage {
  if (stars >= 9) return 'rainbow';
  if (stars >= 8) return 'starry';
  if (stars >= 4) return 'sunset';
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

/** モンスター娘ルートの決め台詞（背景 × 系統。すべてオリジナル） */
export const MONSTER_VOICE_LINES: Readonly<Record<ResultStage, Readonly<Record<StatFamily, string>>>> = {
  rainbow: {
    beauty: '角も牙も翼も、ぜんぶ私の魅力になった！ 次の人生でも、魔界いちばんに輝いてみせるね！',
    style: '小悪魔スタイル、とうとう極めちゃった！ 次の人生でも、とびきりの私で会いにいくね！',
    inner: '魔界と人間界、どっちの毎日も宝物。次の人生も、笑顔でいっぱいにするね！',
  },
  starry: {
    beauty: '月の光みたいに、ちゃんと輝けたよ。次の人生では、もっと上を目指しちゃう！',
    style: '角に似合うおしゃれ、ぜんぶわかるようになったよ。次の人生では、もっと冒険してみたいな！',
    inner: '人間界の暮らし、すっかり私のものになった。次の人生でも、この心地よさを大切にするね！',
  },
  sunset: {
    beauty: 'ゆっくりだけど、私らしい美しさを見つけた。次の人生では、もっと早く本気を出すね！',
    style: '個性って楽しい！って思えた30年だった。次の人生では、もっと翼を広げて着こなすよ！',
    inner: '自分の個性を好きになれた30年。次の人生では、もっと自分を好きになるね！',
  },
  day: {
    beauty: 'まだまだ羽ばたきはじめ。次の人生では、もっと垢抜けてみせるんだから！',
    style: '似合うものを探す旅は、まだ途中。次の人生では、もっとキラキラの小悪魔になるね！',
    inner: 'マイペースな30年も悪くなかったよ。次の人生では、もっと自分を磨いてみるね！',
  },
};

export interface LifeResult {
  /** ★の数（1〜10） */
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
  /** その人生のヒロイン */
  readonly heroine: HeroineId;
}

const fmt = (n: number) => n.toLocaleString('ja-JP');

/** 30 歳のゴール時のリザルト（最終称号・評価・振り返り） */
export function resultOf(state: GameState, categories: readonly Category[]): LifeResult {
  const nameOf = (id: StatId) => categories.find((c) => c.id === id)?.name ?? id;
  const total = totalOf(state.stats);
  const rank = peerRank(total, state.turn);
  const countS = STAT_IDS.filter((id) => toRank(state.stats[id]) === 'S').length;
  const countA = STAT_IDS.filter((id) => ['A', 'S'].includes(toRank(state.stats[id]))).length;

  const stars = starsOf(total);
  const monster = isMonster(state.heroine);
  const title = titleOf(stars, state.heroine);

  // いちばん高いステータス（同点なら表示順で先）
  const order = categories.length > 0 ? categories.map((c) => c.id) : [...STAT_IDS];
  let topId: StatId = order[0] ?? 'skincare';
  for (const id of order) if (state.stats[id] > state.stats[topId]) topId = id;
  const topRank = toRank(state.stats[topId]);
  const weakRank = toRank(state.stats[state.weak]);

  const message = [
    monster ? '魔界から人間界にやってきて30年。' : '0歳で生まれてから30年。',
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
    voice: (monster ? MONSTER_VOICE_LINES : VOICE_LINES)[stage][STAT_FAMILY[topId]],
    heroine: state.heroine,
  };
}
