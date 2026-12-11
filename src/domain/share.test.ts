import { describe, expect, it } from 'vitest';
import { SAMPLE_CATEGORIES } from '../data/sampleData';
import type { LifeResult } from './result';
import { lineShareUrlOf, luckyShareText, resultShareText, SHARE_HASHTAG, SHARE_URL, tweetUrlOf } from './share';

const result: LifeResult = {
  stars: 3,
  title: 'みんなの憧れお姉さん',
  total: 1813,
  peerRank: 1289,
  countS: 1,
  countA: 3,
  top: { statId: 'skincare', rank: 'S' },
  message: [],
  stage: 'sunset',
  voice: '',
  heroine: 'brown',
};
const skincare = SAMPLE_CATEGORIES.find((c) => c.id === 'skincare');

describe('resultShareText（30 歳のリザルト）', () => {
  it('モンスター娘ルートの人生は、称号のあとに「👹 モンスター娘ルート」を添える', () => {
    const lines = resultShareText({ ...result, heroine: 'monster' }, skincare).split('\n');
    expect(lines.slice(0, 2)).toEqual(['30歳の最終称号は『みんなの憧れお姉さん』でした！', '👹 モンスター娘ルート']);
    expect(resultShareText(result, skincare)).not.toContain('モンスター');
  });

  it('最終称号・★・総合値・順位・いちばん育ったステータス・ハッシュタグ・URL が入る', () => {
    const text = resultShareText(result, skincare);
    expect(text.split('\n')).toEqual([
      '30歳の最終称号は『みんなの憧れお姉さん』でした！',
      '評価 ★★★☆☆☆☆☆☆☆（★3/10）',
      '総合垢抜け値 1,813／同世代100万人中 1,289位',
      `いちばん育ったのは ${skincare?.emoji ?? ''}スキンケア（Sランク）`,
      '#垢抜け人生スロット',
      'https://akanuke-slot.vercel.app',
    ]);
  });
});

describe('luckyShareText（神引き）', () => {
  it('PREMIUM 確定', () => {
    const text = luckyShareText({ kind: 'premium' }, 14, 1200);
    expect(text).toBe(['14歳で「👑 PREMIUM 確定!!」を引きました！', '総合垢抜け値 1,200', SHARE_HASHTAG, SHARE_URL].join('\n'));
  });

  it('S ランク到達', () => {
    if (!skincare) throw new Error('スキンケアがない');
    const text = luckyShareText({ kind: 'rankS', category: skincare }, 16, 1500);
    expect(text.split('\n')[0]).toBe(`16歳で${skincare.emoji}スキンケアがSランクに到達！`);
    expect(text).toContain(SHARE_HASHTAG);
    expect(text).toContain(SHARE_URL);
  });
});

describe('tweetUrlOf', () => {
  it('𝕏 の投稿画面の URL で、文面は URL エンコードする（# や改行もそのまま戻せる）', () => {
    const text = resultShareText(result, skincare);
    const url = new URL(tweetUrlOf(text));
    expect(`${url.origin}${url.pathname}`).toBe('https://twitter.com/intent/tweet');
    expect(url.searchParams.get('text')).toBe(text);
    expect(tweetUrlOf('#a\nb&c')).toBe('https://twitter.com/intent/tweet?text=%23a%0Ab%26c');
  });
});

describe('lineShareUrlOf', () => {
  it('LINE で送る画面の URL で、文面は URL エンコードする（# や改行もそのまま戻せる）', () => {
    const text = resultShareText(result, skincare);
    const url = new URL(lineShareUrlOf(text));
    expect(`${url.origin}${url.pathname}`).toBe('https://line.me/R/share');
    expect(url.searchParams.get('text')).toBe(text);
    expect(lineShareUrlOf('#a\nb&c')).toBe('https://line.me/R/share?text=%23a%0Ab%26c');
  });
});
