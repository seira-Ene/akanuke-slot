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

  it('7 人のヒロインの絵（10 枚ずつ）と、ロゴ 3 つがそろっている', () => {
    for (const heroine of HEROINE_IDS) expect(Object.keys(artLibrary.heroines[heroine] ?? {}).sort()).toEqual([...ART_KEYS].sort());
    expect(Object.keys(artLibrary.logos).sort()).toEqual([...LOGO_KEYS].sort());
  });
});
