import { SCHOOL_YEARS } from './calendar';
import type { SpinGains, StatId } from './types';

/**
 * 成長ログのストーリー。その年いちばん伸びたステータスと学年で決まる（乱数を使わないので、保存しなくても同じ文になる）。
 * 文章はすべてこのアプリのオリジナル。
 */
export const STORIES: Readonly<Record<StatId, readonly [string, string, string, string]>> = {
  skincare: [
    'スキンケアが軌道に乗り、肌の透明感がアップした！',
    '保湿と日焼け止めが習慣になり、肌荒れしにくくなった！',
    '肌質に合うスキンケアが見つかり、ツヤ肌が安定してきた！',
    'すっぴんにも自信が持てるほど、肌がなめらかになった！',
  ],
  hair: [
    'ドライヤーを丁寧にかけるようになり、髪にツヤが出てきた！',
    '似合う髪型が見つかり、ヘアがまとまるようになった！',
    'ヘアアレンジのレパートリーが増え、毎朝が楽しくなった！',
    'サロン帰りのような、うるツヤ髪をキープできるようになった！',
  ],
  makeup: [
    'ベースメイクのコツをつかみ、顔色がぱっと明るくなった！',
    '眉を整えたら、表情がぐっと垢抜けた！',
    '自分に似合う色がわかり、メイクが自然になじむようになった！',
    '場面に合わせてメイクを変えられる上級者になった！',
  ],
  fashion: [
    '体に合うサイズ感がわかり、着こなしがすっきりした！',
    '手持ちの服で、着回しコーデができるようになった！',
    '小物使いが上手になり、ファッションに自分らしさが出てきた！',
    '「その服どこの？」と聞かれるおしゃれさんになった！',
  ],
  body: [
    'ストレッチを続けて、姿勢がきれいになった！',
    'ウォーキングが習慣になり、体が軽くなった！',
    'トレーニングの成果で、ボディラインが引き締まった！',
    'しなやかで健康的なスタイルが自分の武器になった！',
  ],
  lifestyle: [
    '早寝早起きのリズムができ、朝すっきり目覚められるようになった！',
    '水をこまめに飲むようになり、むくみにくくなった！',
    '栄養バランスを意識した食事で、内側から元気になった！',
    '心にも余裕が生まれ、自然と笑顔が増えた！',
  ],
};

/** いちばん伸びたステータス。同点なら order（表示順）で先のもの */
export function topGainStat(gains: SpinGains, order: readonly StatId[]): StatId {
  let best: StatId | null = null;
  for (const id of order) {
    if (best === null || gains[id].delta > gains[best].delta) best = id;
  }
  if (best === null) throw new Error('ステータスの順番が空です');
  return best;
}

/** その年（1〜4 年目）のストーリー。例：「1年目：スキンケアが軌道に乗り、肌の透明感がアップした！」 */
export function yearStory(gains: SpinGains, order: readonly StatId[], year: number): { statId: StatId; text: string } {
  if (!Number.isInteger(year) || year < 1 || year > SCHOOL_YEARS) throw new Error(`year が不正です: ${year}`);
  const statId = topGainStat(gains, order);
  const line = STORIES[statId][year - 1] ?? '';
  return { statId, text: `${year}年目：${line}` };
}
