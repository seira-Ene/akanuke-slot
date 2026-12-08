import { describe, expect, it } from 'vitest';
import { ART_KEYS } from '../domain/art';
import { artCatalog, unknownArtFiles } from './artCatalog';

describe('src/assets/art/ の画像', () => {
  it('決まりにない名前のファイルがない（ファイル名のつづり・拡張子は README.md の表のとおりに）', () => {
    expect(unknownArtFiles).toEqual([]);
  });

  it('カタログのキーはすべて決まった名前', () => {
    for (const key of Object.keys(artCatalog)) expect(ART_KEYS).toContain(key);
  });
});
