import { afterEach, describe, expect, it, vi } from 'vitest';
import { createBrowserSharer } from './sharer';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('createBrowserSharer', () => {
  it('open：新しいタブで開く（開いた先から元の画面を操作されないよう noopener）', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    createBrowserSharer().open('https://twitter.com/intent/tweet?text=a');
    expect(open).toHaveBeenCalledWith('https://twitter.com/intent/tweet?text=a', '_blank', 'noopener,noreferrer');
  });

  it('共有シートがあれば使い、閉じられたら cancelled（エラーにしない）', async () => {
    const share = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new DOMException('閉じた', 'AbortError'));
    vi.stubGlobal('navigator', { share });
    const sharer = createBrowserSharer();
    expect(sharer.canShare()).toBe(true);
    await expect(sharer.share('文面')).resolves.toBe('shared');
    expect(share).toHaveBeenCalledWith({ text: '文面' });
    await expect(sharer.share('文面')).resolves.toBe('cancelled');
  });

  it('共有シートのほかの失敗は例外にする（画面でコピーに切り替える）', async () => {
    vi.stubGlobal('navigator', { share: vi.fn().mockRejectedValue(new DOMException('だめ', 'NotAllowedError')) });
    await expect(createBrowserSharer().share('文面')).rejects.toThrow();
  });

  it('共有シートがなければ canShare は false。コピーはクリップボードに書く', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const sharer = createBrowserSharer();
    expect(sharer.canShare()).toBe(false);
    await sharer.copy('文面');
    expect(writeText).toHaveBeenCalledWith('文面');
  });

  it('クリップボードが使えなければ例外', async () => {
    vi.stubGlobal('navigator', {});
    await expect(createBrowserSharer().copy('文面')).rejects.toThrow('クリップボードが使えません');
  });
});
