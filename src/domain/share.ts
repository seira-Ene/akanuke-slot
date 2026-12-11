import { isMonster, MONSTER_ROUTE_LABEL } from './heroine';
import { PEER_LABEL } from './ranking';
import { STAR_SCALE, type LifeResult } from './result';
import type { Category } from './types';

/**
 * 結果をシェアするときの文面（𝕏 の投稿・LINE・OS の共有シート・コピーで共通）。
 * ブラウザの API には触れない（開く・共有する・コピーするのは src/share/sharer.ts）
 */

export const SHARE_URL = 'https://akanuke-slot.vercel.app';
export const SHARE_HASHTAG = '#垢抜け人生スロット';

const fmt = (n: number) => n.toLocaleString('ja-JP');
const starsText = (stars: number) => '★'.repeat(stars) + '☆'.repeat(Math.max(0, STAR_SCALE - stars));
const footer = [SHARE_HASHTAG, SHARE_URL];

/** 30 歳のリザルトの文面（最終称号・★・総合値・順位・いちばん育ったステータス。モンスター娘ルートはそのしるし） */
export function resultShareText(result: LifeResult, top: Category | undefined): string {
  const topName = top ? `${top.emoji}${top.name}` : result.top.statId;
  return [
    `30歳の最終称号は『${result.title}』でした！`,
    ...(isMonster(result.heroine) ? [MONSTER_ROUTE_LABEL] : []),
    `評価 ${starsText(result.stars)}（★${result.stars}/${STAR_SCALE}）`,
    `総合垢抜け値 ${fmt(result.total)}／同世代${PEER_LABEL}人中 ${fmt(result.peerRank)}位`,
    `いちばん育ったのは ${topName}（${result.top.rank}ランク）`,
    ...footer,
  ].join('\n');
}

/** 神引きの回（PREMIUM 確定・S ランク到達） */
export type LuckyMoment = { readonly kind: 'premium' } | { readonly kind: 'rankS'; readonly category: Category };

/** 神引きの文面 */
export function luckyShareText(moment: LuckyMoment, age: number, total: number): string {
  const head =
    moment.kind === 'premium'
      ? `${age}歳で「👑 PREMIUM 確定!!」を引きました！`
      : `${age}歳で${moment.category.emoji}${moment.category.name}がSランクに到達！`;
  return [head, `総合垢抜け値 ${fmt(total)}`, ...footer].join('\n');
}

/** 𝕏 の投稿画面の URL（文面は URL エンコードする） */
export function tweetUrlOf(text: string): string {
  return `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
}

/** LINE で送る画面の URL（スマホは LINE のアプリで送る相手を選ぶ、PC は LINE の Web の画面。文面は URL エンコードする） */
export function lineShareUrlOf(text: string): string {
  return `https://line.me/R/share?text=${encodeURIComponent(text)}`;
}
