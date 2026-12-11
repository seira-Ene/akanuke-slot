import { describe, expect, it } from 'vitest';
import {
  ART_KEYS,
  bustArt,
  bustShowOf,
  isBustArt,
  LOGO_KEYS,
  logoUrlOf,
  specialBustArt,
  catalogFromFiles,
  catalogOf,
  charaArt,
  CUTIN_CARD_AGE,
  cutInArt,
  logoOf,
  NO_ART,
  pickArt,
  resultArt,
  type ArtCatalog,
} from './art';

const turnOfAge = (age: number) => age / 2;
const NONE: ArtCatalog = {};
/** 大人の年齢（カットインのカードを使う年齢） */
const ADULT = turnOfAge(CUTIN_CARD_AGE);

describe('立ち絵（年代ごと 6 段階）', () => {
  const all: ArtCatalog = Object.fromEntries(ART_KEYS.map((k) => [k, `/img/${k}.webp`]));

  it.each([
    [0, 'chara-1-baby', '0〜5歳のわたし'],
    [4, 'chara-1-baby', '0〜5歳のわたし'],
    [6, 'chara-2-elementary', '6〜11歳のわたし'],
    [10, 'chara-2-elementary', '6〜11歳のわたし'],
    [12, 'chara-3-junior', '12〜15歳のわたし'],
    [14, 'chara-3-junior', '12〜15歳のわたし'],
    [16, 'chara-4-high', '16〜17歳のわたし'],
    [18, 'chara-5-college', '18〜21歳のわたし'],
    [20, 'chara-5-college', '18〜21歳のわたし'],
    [22, 'chara-6-adult', '22〜30歳のわたし'],
    [30, 'chara-6-adult', '22〜30歳のわたし'],
  ] as const)('%i 歳は %s（%s）', (age, key, alt) => {
    const art = charaArt(all, turnOfAge(age));
    expect(art.key).toBe(key);
    expect(art.url).toBe(`/img/${key}.webp`);
    expect(art.alt).toBe(alt);
  });

  it('画像がなければ年代の絵文字（👶🎒📚🏫🎓💼）', () => {
    expect([0, 6, 12, 16, 18, 22].map((age) => charaArt(NONE, turnOfAge(age)))).toEqual(
      ['👶', '🎒', '📚', '🏫', '🎓', '💼'].map((emoji) => expect.objectContaining({ key: null, url: null, emoji })),
    );
  });

  it('モンスター娘は画像がなければ、年代で進化する絵文字（👾 → 😈 → 🦇 → 🦄 → 🧚‍♀️ → 🧛‍♀️）', () => {
    expect([0, 6, 12, 16, 18, 22].map((age) => charaArt(NONE, turnOfAge(age), 'monster').emoji)).toEqual([
      '👾',
      '😈',
      '🦇',
      '🦄',
      '🧚‍♀️',
      '🧛‍♀️',
    ]);
  });
});

describe('カットインとリザルトの画像（なければ次の候補 → 絵文字）', () => {
  it('18 歳からの PREMIUM・ゴールは専用の画像、なければ大当たりの画像、それもなければ 👩', () => {
    expect(cutInArt({ 'cutin-premium': 'p', 'cutin-jackpot': 'j' }, 'premium', ADULT).url).toBe('p');
    expect(cutInArt({ 'cutin-jackpot': 'j' }, 'premium', ADULT).url).toBe('j');
    expect(cutInArt({ 'cutin-goal': 'g', 'cutin-jackpot': 'j' }, 'goal', 15).url).toBe('g');
    expect(cutInArt({ 'cutin-jackpot': 'j' }, 'goal', 15).url).toBe('j');
    expect(cutInArt({ 'cutin-premium': 'p' }, 'jackpot', ADULT).url).toBeNull();
    expect(cutInArt(NONE, 'premium', ADULT)).toEqual(expect.objectContaining({ key: null, emoji: '👩' }));
  });

  it('17 歳までの大当たりは、その年代の胸から上の絵、PREMIUM は特別な絵（なければ年代の絵 → 立ち絵）', () => {
    const busts: ArtCatalog = {
      'cutin-jackpot': 'j',
      'bust-1-child': 'b1',
      'bust-3-high': 'b3',
      'bust-6-special': 'b6',
      'chara-3-junior': 'junior',
    };
    expect(cutInArt(busts, 'jackpot', turnOfAge(2)).key).toBe('bust-1-child');
    expect(cutInArt(busts, 'jackpot', turnOfAge(16)).key).toBe('bust-3-high');
    expect(cutInArt(busts, 'premium', turnOfAge(16)).key).toBe('bust-6-special');
    // 胸から上の絵がない年代は立ち絵
    expect(cutInArt(busts, 'jackpot', turnOfAge(12)).key).toBe('chara-3-junior');
    // 18 歳からはカードのまま
    expect(cutInArt(busts, 'jackpot', ADULT).key).toBe('cutin-jackpot');
  });

  it('17 歳までの大当たり・PREMIUM は、カード（大人の姿）ではなく、その年代の立ち絵（年齢に合わせる）', () => {
    const cards: ArtCatalog = { 'cutin-jackpot': 'j', 'cutin-premium': 'p', 'chara-2-elementary': 'kid', 'chara-4-high': 'high' };
    expect(cutInArt(cards, 'jackpot', turnOfAge(8))).toEqual(expect.objectContaining({ key: 'chara-2-elementary', url: 'kid' }));
    expect(cutInArt(cards, 'premium', turnOfAge(16))).toEqual(expect.objectContaining({ key: 'chara-4-high', url: 'high' }));
    // 立ち絵がなければ年代の絵文字（カードは使わない）
    expect(cutInArt(cards, 'jackpot', turnOfAge(2))).toEqual(expect.objectContaining({ key: null, emoji: '👶' }));
    expect(cutInArt(cards, 'jackpot', turnOfAge(CUTIN_CARD_AGE)).url).toBe('j');
  });

  it('モンスター娘のカットインは 🧚‍♀️、30 歳は 🧛‍♀️（画像がないとき）', () => {
    expect(cutInArt(NONE, 'jackpot', ADULT, 'monster').emoji).toBe('🧚‍♀️');
    expect(cutInArt(NONE, 'goal', 15, 'monster').emoji).toBe('🧚‍♀️');
    expect(resultArt(NONE, 10, 10, 'monster').emoji).toBe('🧛‍♀️');
  });

  it('★8 以上は最高ランクのイラスト（なければ社会人の立ち絵）、★1〜7 は社会人の立ち絵', () => {
    const both: ArtCatalog = { 'result-best': 'best', 'chara-6-adult': 'adult' };
    expect(resultArt(both, 8).url).toBe('best');
    expect(resultArt(both, 10).url).toBe('best');
    expect(resultArt({ 'chara-6-adult': 'adult' }, 9).url).toBe('adult');
    expect(resultArt(both, 7).url).toBe('adult');
    expect(resultArt({ 'result-best': 'best' }, 3).url).toBeNull();
    expect(resultArt(NONE, 10).emoji).toBe('👩');
  });

  it('第 7 週の 5 段階の記録は ★5 だけが最高ランクのイラスト', () => {
    const both: ArtCatalog = { 'result-best': 'best', 'chara-6-adult': 'adult' };
    expect(resultArt(both, 5, 5).url).toBe('best');
    expect(resultArt(both, 4, 5).url).toBe('adult');
  });

  it('候補を順に見て、最初にある画像を使う', () => {
    expect(pickArt({ 'cutin-goal': 'g' }, ['cutin-premium', 'cutin-goal'], '👩', 'alt')).toEqual({
      key: 'cutin-goal',
      url: 'g',
      emoji: '👩',
      alt: 'alt',
    });
  });
});

describe('演出の胸から上の絵（bustArt・specialBustArt）', () => {
  const all: ArtCatalog = Object.fromEntries(ART_KEYS.map((k) => [k, `/img/${k}.webp`]));

  it.each([
    [0, 'bust-1-child'],
    [8, 'bust-1-child'],
    [12, 'bust-2-junior'],
    [16, 'bust-3-high'],
    [20, 'bust-4-college'],
    [28, 'bust-5-adult'],
  ] as const)('%i 歳は %s（乳幼児と小学生は同じ 1 枚目）', (age, key) => {
    const art = bustArt(all, turnOfAge(age));
    expect(art.key).toBe(key);
    expect(isBustArt(art)).toBe(true);
    // 胸から上の絵は切り抜かない
    expect(bustShowOf(art)).toBeNull();
  });

  it('special なら特別な絵を先に探す。胸から上の絵がなければ全身の立ち絵（切り抜く）→ 絵文字', () => {
    expect(bustArt(all, turnOfAge(20), undefined, true).key).toBe('bust-6-special');
    const charaOnly: ArtCatalog = { 'chara-5-college': 'c5' };
    const fallback = bustArt(charaOnly, turnOfAge(20), undefined, true);
    expect(fallback.key).toBe('chara-5-college');
    expect(isBustArt(fallback)).toBe(false);
    expect(bustShowOf(fallback)).toBe(0.3);
    expect(bustArt(NONE, turnOfAge(20))).toEqual(expect.objectContaining({ key: null, emoji: '🎓' }));
  });

  it('PREMIUM・確変の全画面に添える特別な絵は、あるときだけ（なければ null で絵を出さない）', () => {
    expect(specialBustArt(all, 0)).toEqual(expect.objectContaining({ key: 'bust-6-special', url: '/img/bust-6-special.webp' }));
    expect(specialBustArt(NONE, 0)).toBeNull();
  });
});

describe('演出で肩から上だけ見せる割合（bustShowOf）', () => {
  const all: ArtCatalog = Object.fromEntries(ART_KEYS.map((k) => [k, `/img/${k}.webp`]));

  it('全身の立ち絵だけ切り抜く。小さい子ほど頭が大きいので多めに見せる', () => {
    const baby = bustShowOf(charaArt(all, turnOfAge(0)));
    const adult = bustShowOf(charaArt(all, turnOfAge(22)));
    expect(baby).not.toBeNull();
    expect(adult).not.toBeNull();
    for (let age = 0; age <= 30; age += 2) {
      const show = bustShowOf(charaArt(all, turnOfAge(age)));
      expect(show).toBeGreaterThanOrEqual(0.25);
      expect(show).toBeLessThanOrEqual(0.45);
    }
    expect(baby ?? 0).toBeGreaterThan(adult ?? 1);
  });

  it('カットインのカード・リザルトの絵・絵文字は切り抜かない', () => {
    expect(bustShowOf(cutInArt(all, 'jackpot', ADULT))).toBeNull();
    expect(bustShowOf(resultArt(all, 10))).toBeNull();
    expect(bustShowOf(charaArt(NONE, 0))).toBeNull();
  });
});

describe('ヒロインごとのカタログとロゴ', () => {
  const library = { heroines: { pink: { 'chara-1-baby': '/pink/baby.webp' } }, logos: { 'logo-goal': '/logo-goal.webp' } };

  it('その人生のヒロインのカタログを使う（画像がないヒロインは空）', () => {
    expect(catalogOf(library, 'pink')).toEqual({ 'chara-1-baby': '/pink/baby.webp' });
    expect(catalogOf(library, 'green')).toEqual({});
    expect(catalogOf(NO_ART, 'monster')).toEqual({});
  });

  it('ロゴは 8 種類（大当たり・PREMIUM・ゴール・確変突入・継続・覚醒ゾーン・タイムスリップ・ミッション達成）。名前で探せる', () => {
    expect(LOGO_KEYS).toHaveLength(8);
    const library = { heroines: {}, logos: { 'logo-kakuhen': '/k.webp' } };
    expect(logoUrlOf(library, 'logo-kakuhen')).toBe('/k.webp');
    expect(logoUrlOf(library, 'logo-mission')).toBeNull();
  });

  it('ロゴはあれば URL、なければ null（画面は今までの文字）', () => {
    expect(logoOf(library, 'goal')).toBe('/logo-goal.webp');
    expect(logoOf(library, 'premium')).toBeNull();
  });
});

describe('catalogFromFiles（フォルダのファイルからライブラリを作る）', () => {
  it('ヒロインのフォルダの決まった名前の .webp・.png と、直下のロゴを使う。同じ名前なら .webp を優先する', () => {
    const { library, unknown } = catalogFromFiles({
      '../assets/art/green/chara-1-baby.png': '/a/baby.png',
      '../assets/art/green/chara-1-baby.webp': '/a/baby.webp',
      '../assets/art/monster/cutin-jackpot.PNG': '/a/jackpot.png',
      '../assets/art/brown/result-best.png': '/a/best.png',
      '../assets/art/logo-premium.webp': '/a/logo.webp',
    });
    expect(library.heroines).toEqual({
      green: { 'chara-1-baby': '/a/baby.webp' },
      monster: { 'cutin-jackpot': '/a/jackpot.png' },
      brown: { 'result-best': '/a/best.png' },
    });
    expect(library.logos).toEqual({ 'logo-premium': '/a/logo.webp' });
    expect(unknown).toEqual([]);
  });

  it('.webp が先に並んでいても .png で上書きしない', () => {
    const { library } = catalogFromFiles({ 'x/art/pink/chara-2-elementary.webp': 'w', 'x/art/pink/chara-2-elementary.png': 'p' });
    expect(library.heroines.pink?.['chara-2-elementary']).toBe('w');
  });

  it('表にない名前・使えない形式・知らないフォルダ・直下の絵・フォルダの中のロゴは unknown で知らせる', () => {
    const { library, unknown } = catalogFromFiles({
      'x/art/green/chara-1-bady.webp': 'typo',
      'x/art/green/cutin-jackpot.jpg': 'jpg',
      'x/art/purple/chara-1-baby.webp': 'folder',
      'x/art/chara-1-baby.webp': 'top',
      'x/art/green/logo-goal.webp': 'logo-in-folder',
      'x/art/green/chara-6-adult.webp': 'ok',
    });
    expect(library.heroines).toEqual({ green: { 'chara-6-adult': 'ok' } });
    expect(library.logos).toEqual({});
    expect(unknown).toEqual([
      'chara-1-baby.webp',
      'green/chara-1-bady.webp',
      'green/cutin-jackpot.jpg',
      'green/logo-goal.webp',
      'purple/chara-1-baby.webp',
    ]);
  });
});
