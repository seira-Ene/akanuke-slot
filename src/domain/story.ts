import { GOAL_AGE, YEARS_PER_SPIN } from './life';
import type { SpinGains, StatId } from './types';

/**
 * 成長ログのストーリー。そのスピンでいちばん伸びたステータスと、たどり着いた年齢（年代）で決まる。
 * 乱数を使わないので、保存しなくても同じ文になる。文章はすべてこのアプリのオリジナル。
 */

/** ストーリーの年代。from 歳から（スピンのあとの年齢で決める） */
export const STORY_ERAS = [
  { id: 'baby', name: '乳幼児', from: 0 },
  { id: 'child', name: '小学生', from: 6 },
  { id: 'teen', name: '中高生', from: 12 },
  { id: 'college', name: '大学生', from: 18 },
  { id: 'adult', name: '社会人', from: 22 },
] as const;
export type StoryEra = (typeof STORY_ERAS)[number]['id'];

/** 年代 × ステータスごとの文。同じ年代で同じステータスが続けて伸びても文が変わるように、何通りか用意する */
export const STORIES: Readonly<Record<StoryEra, Readonly<Record<StatId, readonly string[]>>>> = {
  baby: {
    skincare: ['ママに保湿してもらい、もちもちの赤ちゃん肌に！', '日焼け止めを塗ってもらい、元気に外遊びを楽しんだ！'],
    hair: ['ふわふわの髪をとかしてもらうのが大好きになった！', 'はじめてのヘアゴムで、ちょんまげヘアがかわいいと評判に！'],
    makeup: ['鏡の前でにっこり、笑顔の練習をした！', 'おままごとのリップで、ママのまねっこを楽しんだ！'],
    fashion: ['お気に入りのワンピースを着ると、ごきげんになった！', '自分で靴をはけるようになった！'],
    body: ['はいはいからたっちへ、元気いっぱいに成長した！', '公園を走り回って、体力がぐんぐんついた！'],
    lifestyle: ['早寝早起きのリズムができ、すくすく育った！', '好き嫌いせずに、ごはんを食べられるようになった！'],
  },
  child: {
    skincare: ['顔を自分で洗う習慣が身についた！', '日焼け止めを自分で塗れるようになった！', '保湿クリームの気持ちよさに目覚めた！'],
    hair: [
      '毎朝、自分で髪をとかせるようになった！',
      '三つ編みができるようになり、友だちにも教えてあげた！',
      'お気に入りのヘアピンで、毎日のヘアが楽しみに！',
    ],
    makeup: [
      '色つきリップに憧れて、鏡を見る時間が増えた！',
      '笑顔がかわいいとほめられ、表情に自信がついた！',
      'ネイルシールで、指先のおしゃれを楽しんだ！',
    ],
    fashion: [
      'お気に入りの服を自分で選んで、おしゃれの楽しさを知った！',
      '色の組み合わせを考えて、コーデを楽しむようになった！',
      '自分らしい服を選べるようになり、友だちにほめられた！',
    ],
    body: [
      'なわとびが得意になり、体力がぐんとついた！',
      '姿勢をほめられて、背すじを伸ばすのが習慣に！',
      '水泳を続けて、のびのびとした体になった！',
    ],
    lifestyle: [
      '早寝早起きと朝ごはんが習慣になった！',
      '手洗いうがいを欠かさず、元気に毎日を過ごせた！',
      '整理整頓が得意になり、身の回りがすっきり！',
    ],
  },
  teen: {
    skincare: [
      'ニキビケアを研究して、肌がすっきり整ってきた！',
      '洗顔と保湿の基本をマスターし、肌トラブルが減った！',
      '日焼け止めを毎日塗り、透明感のある肌をキープ！',
    ],
    hair: [
      '自分に似合う髪型を見つけて、印象がぐっと明るくなった！',
      'ドライヤーの使い方を覚えて、髪のツヤがアップ！',
      'ヘアアレンジや眉メイクを研究して、クラスの視線を集めた！',
    ],
    makeup: [
      '眉を整えることを覚えて、顔の印象がすっきり！',
      '色つきリップで、ナチュラルな血色感をプラス！',
      '休日メイクに挑戦して、大人っぽさが一気にアップ！',
    ],
    fashion: [
      '制服の着こなしを工夫して、きちんと感が出てきた！',
      '休日のコーデが、友だちの間で話題に！',
      '体型に合うサイズ感がわかり、着こなしがすっきり！',
    ],
    body: [
      '部活で体を動かし、引き締まった体になった！',
      'ストレッチを続けて、しなやかな体に！',
      '姿勢を意識して、立ち姿がきれいになった！',
    ],
    lifestyle: [
      '睡眠をしっかりとって、肌も気分も絶好調！',
      'スマホの時間を見直して、生活リズムが整った！',
      'おやつを見直して、内側から元気になった！',
    ],
  },
  college: {
    skincare: ['自分の肌質を知り、合うスキンケアが見つかった！', '毎日のスキンケアが習慣になり、ツヤ肌が安定してきた！'],
    hair: ['サロンで似合う髪型を相談し、ぐっと垢抜けた！', 'ヘアカラーに挑戦して、雰囲気がやわらかくなった！'],
    makeup: ['ベースメイクのコツをつかみ、顔色がぱっと明るくなった！', 'パーソナルカラーを知って、似合う色のメイクを楽しめるように！'],
    fashion: ['手持ちの服で、着回しコーデができるようになった！', '小物使いが上手になり、ファッションに自分らしさが出てきた！'],
    body: ['ウォーキングが習慣になり、体が軽くなった！', 'トレーニングの成果で、ボディラインが引き締まった！'],
    lifestyle: ['一人暮らしで自炊を覚え、食生活が整った！', '早寝早起きのリズムを取り戻し、毎朝すっきり！'],
  },
  adult: {
    skincare: [
      '忙しい日もスキンケアを欠かさず、透明感のある肌をキープ！',
      '年齢に合わせたケアを取り入れ、肌にハリが出てきた！',
      'すっぴんにも自信が持てるほど、肌がなめらかになった！',
    ],
    hair: [
      '通勤前でも決まるヘアスタイルを見つけた！',
      '定期的なサロン通いで、うるツヤ髪をキープ！',
      '大人っぽいまとめ髪で、きちんと感がアップした！',
    ],
    makeup: [
      'オフィスメイクをマスターし、好印象を与えられるように！',
      '場面に合わせてメイクを変えられる上級者になった！',
      '引き算メイクで、洗練された雰囲気が出てきた！',
    ],
    fashion: [
      '仕事にも休日にも似合うワードローブがそろった！',
      '「その服どこの？」と聞かれるおしゃれさんになった！',
      '上質なアイテムを選べるようになり、大人の着こなしに！',
    ],
    body: [
      'ジム通いを続けて、健康的なスタイルが自分の武器に！',
      'ヨガで心も体も整い、しなやかな体に！',
      '姿勢と歩き方を意識して、立ち姿が美しくなった！',
    ],
    lifestyle: [
      '仕事と休息のバランスがとれ、毎日がいきいき！',
      '仕事も自分磨きも充実し、洗練された大人の雰囲気に！',
      '心にも余裕が生まれ、自然と笑顔が増えた！',
    ],
  },
};

/** その年齢（スピンのあとの年齢）の年代 */
export function storyEraOf(age: number): (typeof STORY_ERAS)[number] {
  let era: (typeof STORY_ERAS)[number] = STORY_ERAS[0];
  for (const e of STORY_ERAS) if (age >= e.from) era = e;
  return era;
}

/** いちばん伸びたステータス。同点なら order（表示順）で先のもの */
export function topGainStat(gains: SpinGains, order: readonly StatId[]): StatId {
  let best: StatId | null = null;
  for (const id of order) {
    if (best === null || gains[id].delta > gains[best].delta) best = id;
  }
  if (best === null) throw new Error('ステータスの順番が空です');
  return best;
}

/**
 * そのスピンのストーリー。age はスピンのあとの年齢（2〜30）。
 * 例：「6歳：お気に入りの服を自分で選んで、おしゃれの楽しさを知った！」
 * 同じ年代の何回目のスピンかで文を変える（年代の最初の回は 1 つ目の文）。
 */
export function lifeStory(gains: SpinGains, order: readonly StatId[], age: number): { statId: StatId; line: string; text: string } {
  if (!Number.isInteger(age) || age < YEARS_PER_SPIN || age > GOAL_AGE || age % YEARS_PER_SPIN !== 0) {
    throw new Error(`age が不正です: ${age}`);
  }
  const statId = topGainStat(gains, order);
  const era = storyEraOf(age);
  const lines = STORIES[era.id][statId];
  const firstAgeInEra = Math.max(YEARS_PER_SPIN, Math.ceil(era.from / YEARS_PER_SPIN) * YEARS_PER_SPIN);
  const index = ((age - firstAgeInEra) / YEARS_PER_SPIN) % lines.length;
  const line = lines[index] ?? lines[0] ?? '';
  // line：ストーリーの本文（アルバムのように年齢を別に出す所で使う）／text：「6歳：」をつけた成長ログの文
  return { statId, line, text: `${age}歳：${line}` };
}

/**
 * アクシデント（BAD のマス）の文。年代 × ステータスごとに 1 つ（すべてオリジナル）。
 * 成長ログでは、いちばん伸びたステータスのストーリーのあとに「⚡ …」の行で出す
 */
export const ACCIDENTS: Readonly<Record<StoryEra, Readonly<Record<StatId, string>>>> = {
  baby: {
    skincare: 'おでかけで日焼け止めを塗り忘れ、ほっぺが真っ赤に…',
    hair: '寝ぐせが大爆発して、朝からライオンみたいな髪に…',
    makeup: 'ママの口紅で落書きして、顔じゅう真っ赤に…',
    fashion: '泥んこ遊びで、お気に入りのワンピースが台なしに…',
    body: 'お菓子を食べすぎて、おなかがぽんぽこりんに…',
    lifestyle: '夜ふかしして、朝から大ぐずり…',
  },
  child: {
    skincare: 'プールのあとの保湿を忘れて、肌がカサカサに…',
    hair: '自分で前髪を切ってみたら、ぱっつんに大失敗…',
    makeup: 'お姉ちゃんのメイク道具をこっそり使って、大目玉…',
    fashion: '服を裏返しのまま登校して、みんなに笑われた…',
    body: '給食のおかわりを続けて、体が重くなった…',
    lifestyle: 'ゲームで夜ふかしして、授業中に居眠り…',
  },
  teen: {
    skincare: '部活で日焼け止めを塗り忘れ、真っ赤に日焼け…',
    hair: '寝ぐせのまま登校して、一日じゅう気になった…',
    makeup: '眉を描きすぎて、友だちに二度見された…',
    fashion: '流行を追いかけすぎて、似合わない服を買ってしまった…',
    body: 'テスト前のお菓子の食べすぎで、体が重い…',
    lifestyle: '夜ふかしで動画を見つづけ、寝不足の毎日に…',
  },
  college: {
    skincare: 'メイクを落とさずに寝てしまい、肌荒れが…',
    hair: 'セルフカラーに失敗して、まだらな髪に…',
    makeup: 'つけまつげが片方取れたまま、一日を過ごしてしまった…',
    fashion: 'セールで買いすぎて、着回せない服が山積みに…',
    body: '飲み会つづきで、むくみが取れない…',
    lifestyle: 'レポートで徹夜つづき、生活リズムがぼろぼろに…',
  },
  adult: {
    skincare: '残業つづきで、肌のくすみが目立ってきた…',
    hair: '忙しくてサロンに行けず、根元の色の差が目立つ…',
    makeup: '寝坊して、すっぴんにマスクで出社…',
    fashion: '着回しに迷って、同じ服の日が続いてしまった…',
    body: 'デスクワークで運動不足、肩こりと猫背に…',
    lifestyle: 'ついスマホで夜ふかし、寝不足の毎日に…',
  },
};

/**
 * そのスピンのアクシデント（BAD のマスがなければ null）。いちばん下がったマス（同じなら表示順で先）の文。
 * age はスピンのあとの年齢
 */
export function accidentStory(
  gains: SpinGains,
  order: readonly StatId[],
  age: number,
): { statId: StatId; line: string; text: string } | null {
  let worst: StatId | null = null;
  for (const id of order) {
    if (gains[id].rarity !== 'bad') continue;
    if (worst === null || gains[id].delta < gains[worst].delta) worst = id;
  }
  if (worst === null) return null;
  const line = ACCIDENTS[storyEraOf(age).id][worst];
  return { statId: worst, line, text: `⚡ ${line}` };
}
