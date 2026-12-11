import { describe, expect, it } from 'vitest';
import { ART_KEYS, LOGO_KEYS } from '../domain/art';
import { HEROINE_IDS } from '../domain/heroine';
import { artLibrary, unknownArtFiles } from './artCatalog';

describe('src/assets/art/ の画像', () => {
  it('決まりにない名前のファイルがない（フォルダ・ファイル名のつづり・拡張子は README.md の表のとおりに）', () => {
    expect(unknownArtFiles).toEqual([]);
  });

  it('フォルダはヒロインの ID、キーはすべて決まった名前', () => {
    for (const [heroine, catalog] of Object.entries(artLibrary.heroines)) {
      expect(HEROINE_IDS).toContain(heroine);
      for (const key of Object.keys(catalog)) expect(ART_KEYS).toContain(key);
    }
    for (const key of Object.keys(artLibrary.logos)) expect(LOGO_KEYS).toContain(key);
  });

  it('7 人のヒロインの絵（16 枚ずつ）とロゴがそろっている。シークレットキャラ（aurora）は絵を置くまで絵文字でよく、置いたら 16 枚そろえる', () => {
    for (const heroine of HEROINE_IDS) {
      const keys = Object.keys(artLibrary.heroines[heroine] ?? {});
      if (heroine === 'aurora' && keys.length === 0) continue;
      expect(keys.sort()).toEqual([...ART_KEYS].sort());
    }
    expect(Object.keys(artLibrary.logos).sort()).toEqual([...LOGO_KEYS].sort());
  });
});
