import { describe, expect, it } from 'vitest';
import { ART_KEYS, catalogFromFiles, charaArt, cutInArt, NO_ART, pickArt, resultArt, type ArtCatalog } from './art';

const turnOfAge = (age: number) => age / 2;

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
    expect([0, 6, 12, 16, 18, 22].map((age) => charaArt(NO_ART, turnOfAge(age)))).toEqual(
      ['👶', '🎒', '📚', '🏫', '🎓', '💼'].map((emoji) => expect.objectContaining({ key: null, url: null, emoji })),
    );
  });
});

describe('カットインとリザルトの画像（なければ次の候補 → 絵文字）', () => {
  it('PREMIUM・ゴールは専用の画像、なければ大当たりの画像、それもなければ 👩', () => {
    expect(cutInArt({ 'cutin-premium': 'p', 'cutin-jackpot': 'j' }, 'premium').url).toBe('p');
    expect(cutInArt({ 'cutin-jackpot': 'j' }, 'premium').url).toBe('j');
    expect(cutInArt({ 'cutin-goal': 'g', 'cutin-jackpot': 'j' }, 'goal').url).toBe('g');
    expect(cutInArt({ 'cutin-jackpot': 'j' }, 'goal').url).toBe('j');
    expect(cutInArt({ 'cutin-premium': 'p' }, 'jackpot').url).toBeNull();
    expect(cutInArt(NO_ART, 'premium')).toEqual(expect.objectContaining({ key: null, emoji: '👩' }));
  });

  it('★7 以上は最高ランクのイラスト（なければ社会人の立ち絵）、★1〜6 は社会人の立ち絵', () => {
    const both: ArtCatalog = { 'result-best': 'best', 'chara-6-adult': 'adult' };
    expect(resultArt(both, 7).url).toBe('best');
    expect(resultArt(both, 10).url).toBe('best');
    expect(resultArt({ 'chara-6-adult': 'adult' }, 9).url).toBe('adult');
    expect(resultArt(both, 6).url).toBe('adult');
    expect(resultArt({ 'result-best': 'best' }, 3).url).toBeNull();
    expect(resultArt(NO_ART, 10).emoji).toBe('👩');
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

describe('catalogFromFiles（フォルダのファイルからカタログを作る）', () => {
  it('決まった名前の .webp・.png だけ使い、同じ名前なら .webp を優先する', () => {
    const { catalog, unknown } = catalogFromFiles({
      '../assets/art/chara-1-baby.png': '/a/baby.png',
      '../assets/art/chara-1-baby.webp': '/a/baby.webp',
      '../assets/art/cutin-jackpot.PNG': '/a/jackpot.png',
      '../assets/art/result-best.png': '/a/best.png',
    });
    expect(catalog).toEqual({ 'chara-1-baby': '/a/baby.webp', 'cutin-jackpot': '/a/jackpot.png', 'result-best': '/a/best.png' });
    expect(unknown).toEqual([]);
  });

  it('.webp が先に並んでいても .png で上書きしない', () => {
    const { catalog } = catalogFromFiles({ 'x/chara-2-elementary.webp': 'w', 'x/chara-2-elementary.png': 'p' });
    expect(catalog['chara-2-elementary']).toBe('w');
  });

  it('表にない名前・使えない形式のファイルは unknown で知らせる（つづりの間違いに気づけるように）', () => {
    const { catalog, unknown } = catalogFromFiles({
      'x/chara-1-bady.webp': 'typo',
      'x/cutin-jackpot.jpg': 'jpg',
      'x/chara-6-adult.webp': 'ok',
    });
    expect(catalog).toEqual({ 'chara-6-adult': 'ok' });
    expect(unknown).toEqual(['chara-1-bady.webp', 'cutin-jackpot.jpg']);
  });
});
