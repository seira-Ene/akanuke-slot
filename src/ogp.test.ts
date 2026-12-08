// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** リンクを貼ったときのカード（OGP・X）の設定が崩れていないか */
const SITE = 'https://akanuke-slot.vercel.app';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function meta(attr: 'property' | 'name', key: string): string | null {
  const m = new RegExp(`<meta ${attr}="${key}" content="([^"]*)"`).exec(html);
  return m?.[1] ?? null;
}

describe('OGP（リンクのサムネイル）', () => {
  it('og:image と twitter:image は本番の絶対 URL の ogp.png、カードは大きい画像', () => {
    expect(meta('property', 'og:image')).toBe(`${SITE}/ogp.png`);
    expect(meta('name', 'twitter:image')).toBe(`${SITE}/ogp.png`);
    expect(meta('name', 'twitter:card')).toBe('summary_large_image');
    expect(meta('property', 'og:url')).toBe(`${SITE}/`);
  });

  it('タイトルと説明文がある', () => {
    for (const [attr, key] of [
      ['property', 'og:title'],
      ['property', 'og:description'],
      ['name', 'twitter:title'],
      ['name', 'twitter:description'],
    ] as const) {
      expect(meta(attr, key)).toMatch(/垢抜け/);
    }
  });

  it('public/ogp.png は 1200×630 の PNG（5MB 未満）', () => {
    const png = readFileSync(new URL('../public/ogp.png', import.meta.url));
    expect(png.subarray(1, 4).toString('latin1')).toBe('PNG');
    // IHDR の幅・高さ（ビッグエンディアン）
    expect(png.readUInt32BE(16)).toBe(1200);
    expect(png.readUInt32BE(20)).toBe(630);
    expect(meta('property', 'og:image:width')).toBe('1200');
    expect(meta('property', 'og:image:height')).toBe('630');
    expect(png.length).toBeLessThan(5 * 1024 * 1024);
  });
});
