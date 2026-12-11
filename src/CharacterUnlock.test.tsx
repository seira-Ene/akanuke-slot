import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { createLocalBackend, type Backend } from './data/backend';
import { LOCAL_COLLECTION_KEY } from './data/collectionRepository';
import { LOCAL_GAME_KEY, livesKeyOf } from './data/gameRepository';
import { EFFECT_IDS, type EffectId } from './domain/effectBook';
import type { CharacterId } from './domain/heroine';
import type { Rng } from './domain/types';
import type { Collection } from './domain/unlock';
import { GameScreen } from './GameScreen';
import type { Installer, InstallState } from './install/installer';
import type { Sharer } from './share/sharer';
import { memoryStorage } from './test/helpers';

/**
 * 👗 キャラ・テーマカラーの解放と 🎬 演出図鑑（受入基準）。
 * rng = 0：全ステータス 5 から毎回全マス虹。モンスター娘ルートにはならない（選んでいる子で始まる）。15 回で 30 歳のゴール（タイムスリップは赤）
 */
const zero: Rng = () => 0;

/** 演出は「静か」（先告知・後告知・擬似連・ナビ・溜めなし）。1 回目は虹 2 マス以上のカットインだけ */
function quietEffects(): Rng {
  const seq = [0.99, 0.99, 0.99, ...Array<number>(12).fill(0.99), 0, 0, ...Array<number>(6).fill(0), 0, 0, 0];
  let i = 0;
  return () => seq[i++ % seq.length] ?? 0.99;
}

const appInstaller = (standalone: boolean): Installer => {
  const state: InstallState = { standalone, installed: false, canPrompt: false, platform: 'ios' };
  return { state: () => state, prompt: () => Promise.resolve('unavailable'), subscribe: () => () => {} };
};

const recordingSharer = (): Sharer & { opened: string[] } => {
  const opened: string[] = [];
  return { opened, open: (url) => opened.push(url), canShare: () => false, share: () => Promise.resolve('cancelled'), copy: () => Promise.resolve() };
};

function fakeSupabase(storage: ReturnType<typeof memoryStorage>): Backend {
  return { ...createLocalBackend(storage), source: 'supabase' };
}

async function setup(
  opts: {
    storage?: ReturnType<typeof memoryStorage>;
    installer?: Installer;
    sharer?: Sharer;
    replay?: (id: EffectId, theme: CharacterId, onBack: () => void) => React.ReactNode;
  } = {},
) {
  const storage = opts.storage ?? memoryStorage();
  const user = userEvent.setup();
  const utils = render(
    <GameScreen
      backend={fakeSupabase(storage)}
      fallback={createLocalBackend(memoryStorage())}
      rng={zero}
      effectRng={quietEffects()}
      animation="instant"
      {...(opts.installer ? { installer: opts.installer } : {})}
      {...(opts.sharer ? { sharer: opts.sharer } : {})}
      {...(opts.replay ? { replay: opts.replay } : {})}
    />,
  );
  await screen.findByRole('list', { name: 'ステータス' });
  return { user, storage, ...utils };
}

const spinButton = () => screen.getByRole('button', { name: '回す' });
const theme = () => screen.getByTestId('theme-root');
const unlockDialog = () => screen.getByRole('dialog', { name: /解放されました/ });
const savedGame = (storage: ReturnType<typeof memoryStorage>): unknown => JSON.parse(storage.getItem(LOCAL_GAME_KEY) ?? 'null');
const savedHeroine = (storage: ReturnType<typeof memoryStorage>) => {
  const g = savedGame(storage);
  return typeof g === 'object' && g !== null && 'heroine' in g ? g.heroine : null;
};
const savedCollection = (storage: ReturnType<typeof memoryStorage>): unknown => JSON.parse(storage.getItem(LOCAL_COLLECTION_KEY) ?? 'null');

async function spinTimes(user: ReturnType<typeof userEvent.setup>, n: number) {
  for (let i = 0; i < n; i++) await user.click(spinButton());
}

/** 重なっているカットインを閉じる（instant ではタップするまで残る。解放のお祝いは演出が終わってから出る） */
async function settle(user: ReturnType<typeof userEvent.setup>) {
  const cutIn = screen.queryByTestId('cut-in');
  if (cutIn) await user.click(cutIn);
}

async function openAlbumTab(user: ReturnType<typeof userEvent.setup>, tab: '👗 キャラ' | '🎬 演出図鑑' | '📖 人生') {
  await user.click(screen.getByRole('button', { name: '📖 アルバム' }));
  await user.click(await screen.findByRole('tab', { name: tab }));
}

const collectionWith = (c: Partial<Collection>): string =>
  JSON.stringify({ unlocked: ['brown'], selected: 'brown', seenEffects: [], shared: false, ...c });

describe('キャラ・テーマカラーの解放（👗 着せ替え）', { timeout: 30_000 }, () => {
  it('はじめは茶色のロング（ナチュラル・ローズ）だけ。未解放の子は「？？？ 🔒」で、押すと解放の条件と進み具合が出る', async () => {
    const { user } = await setup();
    expect(theme()).toHaveAttribute('data-theme', 'brown');
    await openAlbumTab(user, '👗 キャラ');
    expect(screen.getByTestId('character-brown')).toHaveAttribute('data-unlocked', 'true');
    expect(within(screen.getByTestId('character-brown')).getByText('👗 着せ替え中')).toBeInTheDocument();
    for (const id of ['violet', 'green', 'silver', 'pink', 'blonde', 'aurora']) {
      expect(screen.getByTestId(`character-${id}`)).toHaveAttribute('data-unlocked', 'false');
    }
    await user.click(screen.getByRole('button', { name: '？？？（30 歳のゴール 0/1）の解放の条件' }));
    expect(screen.getByRole('note')).toHaveTextContent('30 歳のゴールに 1 回たどり着くと解放！');
    const blonde = screen.getByTestId('character-blonde');
    expect(within(blonde).getByText(`演出 0/${EFFECT_IDS.length}`)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '？？？（シークレット）の解放の条件' }));
    expect(screen.getByRole('note')).toHaveTextContent('ほかのキャラを全員集めると解放！');
    expect(within(screen.getByTestId('character-aurora')).getByText('キャラ 1/6')).toBeInTheDocument();
  });

  it('30 歳まで遊び切ると「エレガント・パープル」のお祝い。「今すぐ着せ替える」で色がすぐ変わり、次の人生は紫のボブの子', async () => {
    const { user, storage } = await setup();
    await spinTimes(user, 15);
    await settle(user);
    const dialog = await screen.findByRole('dialog', { name: /新しいキャラ＆テーマカラーが解放されました/ });
    expect(within(dialog).getByTestId('unlock-theme')).toHaveTextContent('エレガント・パープル');
    await user.click(within(dialog).getByRole('button', { name: '👗 今すぐ着せ替える' }));
    expect(theme()).toHaveAttribute('data-theme', 'violet');
    // いまの人生はもう 30 歳なので、そのまま。次の人生から紫のボブの子
    expect(savedHeroine(storage)).toBe('brown');
    expect(savedCollection(storage)).toMatchObject({ unlocked: ['brown', 'violet'], selected: 'violet' });
    await user.click(screen.getByRole('button', { name: /もう一度人生を始める/ }));
    expect(savedHeroine(storage)).toBe('violet');
    expect(theme()).toHaveAttribute('data-theme', 'violet');
  });

  it('結果をシェアすると「フレッシュ・ミント」。「あとで」なら色は変わらず、一覧から着せ替えられる', async () => {
    const sharer = recordingSharer();
    const { user, storage } = await setup({ sharer });
    await spinTimes(user, 15);
    await settle(user);
    // 30 歳のお祝いは「あとで」
    await user.click(within(await screen.findByRole('dialog', { name: /解放されました/ })).getByRole('button', { name: 'あとで' }));
    await user.click(within(screen.getByRole('region', { name: 'リザルト' })).getByRole('button', { name: 'LINE で送る' }));
    expect(sharer.opened).toHaveLength(1);
    expect(within(unlockDialog()).getByTestId('unlock-theme')).toHaveTextContent('フレッシュ・ミント');
    await user.click(within(unlockDialog()).getByRole('button', { name: 'あとで' }));
    expect(theme()).toHaveAttribute('data-theme', 'brown');
    expect(savedCollection(storage)).toMatchObject({ unlocked: ['brown', 'violet', 'green'], shared: true, selected: 'brown' });

    await openAlbumTab(user, '👗 キャラ');
    await user.click(screen.getByRole('button', { name: 'フレッシュ・ミントに着せ替える' }));
    expect(theme()).toHaveAttribute('data-theme', 'green');
    expect(within(screen.getByTestId('character-green')).getByText('👗 着せ替え中')).toBeInTheDocument();
  });

  it('アプリとして開くと「ロイヤル・ブルー」。まだ 0 歳なら、着せ替えるとこの人生の子もすぐ変わる', async () => {
    const { user, storage } = await setup({ installer: appInstaller(true) });
    expect(within(unlockDialog()).getByTestId('unlock-theme')).toHaveTextContent('ロイヤル・ブルー');
    await user.click(within(unlockDialog()).getByRole('button', { name: '👗 今すぐ着せ替える' }));
    expect(theme()).toHaveAttribute('data-theme', 'silver');
    expect(savedHeroine(storage)).toBe('silver');
  });

  it('ブラウザで開いたときは解放しない', async () => {
    await setup({ installer: appInstaller(false) });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('すでに 30 歳を遊び切った人生がアルバムにあれば、開いたときに解放される', async () => {
    const storage = memoryStorage();
    // 1 周目を遊び切って 2 周目を始めたところ（アルバムに 1 つ）
    const first = await setup({ storage });
    await spinTimes(first.user, 15);
    await settle(first.user);
    await first.user.click(within(unlockDialog()).getByRole('button', { name: 'あとで' }));
    await first.user.click(screen.getByRole('button', { name: /もう一度人生を始める/ }));
    first.unmount();
    // 解放の記録だけ消えていても（以前のデータ）、開いたときに判定し直す
    storage.setItem(LOCAL_COLLECTION_KEY, collectionWith({}));
    expect(JSON.parse(storage.getItem(livesKeyOf(LOCAL_GAME_KEY)) ?? '[]')).toHaveLength(1);
    await setup({ storage });
    expect(within(unlockDialog()).getByTestId('unlock-theme')).toHaveTextContent('エレガント・パープル');
  });

  it('6 人そろうと、最後にシークレットキャラが全画面で解放される（2 つ同時なら順番に）', async () => {
    const storage = memoryStorage({
      [LOCAL_COLLECTION_KEY]: collectionWith({
        unlocked: ['brown', 'violet', 'green', 'silver', 'pink'],
        seenEffects: EFFECT_IDS.filter((id) => id !== 'cutin'),
      }),
    });
    const { user } = await setup({ storage });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    // 最後の 1 種（虹のカットイン）を見て、演出図鑑がそろう
    await user.click(spinButton());
    await settle(user);
    expect(within(unlockDialog()).getByTestId('unlock-theme')).toHaveTextContent('スターライト・プラチナ');
    expect(within(unlockDialog()).getByText('ほかにも あと 1 件')).toBeInTheDocument();
    await user.click(within(unlockDialog()).getByRole('button', { name: 'あとで' }));
    const secret = screen.getByTestId('secret-unlock');
    expect(secret).toHaveAccessibleName('👑 シークレットキャラが解放されました！');
    expect(within(secret).getByTestId('unlock-theme')).toHaveTextContent('虹色・オーロラゴールド');
    await user.click(within(secret).getByRole('button', { name: '👗 今すぐ着せ替える' }));
    expect(theme()).toHaveAttribute('data-theme', 'aurora');
    expect(savedCollection(storage)).toMatchObject({
      unlocked: ['brown', 'violet', 'green', 'silver', 'pink', 'blonde', 'aurora'],
      selected: 'aurora',
    });
  });

  it('解放と着せ替えは保存され、開き直しても残る', async () => {
    const storage = memoryStorage({ [LOCAL_COLLECTION_KEY]: collectionWith({ unlocked: ['brown', 'violet'], selected: 'violet' }) });
    const { user } = await setup({ storage });
    expect(theme()).toHaveAttribute('data-theme', 'violet');
    // 保存してあった選んでいる子で、新しい人生が始まる
    expect(savedHeroine(storage)).toBe('violet');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await openAlbumTab(user, '👗 キャラ');
    expect(screen.getByTestId('character-violet')).toHaveAttribute('data-unlocked', 'true');
  });

  it('解放の記録を読めなかったときは、最初の状態で遊べて、上書きして消さない', async () => {
    const storage = memoryStorage();
    const backend = fakeSupabase(storage);
    const save = vi.fn(() => Promise.resolve());
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <GameScreen
        backend={{ ...backend, collection: { load: () => Promise.reject(new Error('network')), save } }}
        fallback={createLocalBackend(memoryStorage())}
        rng={zero}
        effectRng={quietEffects()}
        animation="instant"
        installer={appInstaller(true)}
      />,
    );
    await screen.findByRole('list', { name: 'ステータス' });
    // 解放のお祝いは出るが、保存はしない
    expect(within(unlockDialog()).getByTestId('unlock-theme')).toHaveTextContent('ロイヤル・ブルー');
    expect(save).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe('🎬 演出図鑑', { timeout: 30_000 }, () => {
  it('出会った演出は名前と「▶ 見る」、まだのものは「？？？」とヒント。見返す画面を開いて戻れる', async () => {
    const replays: { id: EffectId; theme: CharacterId }[] = [];
    const { user } = await setup({
      replay: (id, t, onBack) => {
        replays.push({ id, theme: t });
        return (
          <button type="button" onClick={onBack}>
            見返し中：{id}
          </button>
        );
      },
    });
    await user.click(spinButton());
    await settle(user);
    await openAlbumTab(user, '🎬 演出図鑑');
    expect(screen.getByTestId('effect-progress')).toHaveTextContent(`演出 1/${EFFECT_IDS.length}`);
    const cutin = screen.getByTestId('effect-cutin');
    expect(cutin).toHaveAttribute('data-seen', 'true');
    expect(cutin).toHaveTextContent('虹のカットイン');
    const glitch = screen.getByTestId('effect-glitch');
    expect(glitch).toHaveAttribute('data-seen', 'false');
    expect(glitch).toHaveTextContent('？？？');
    expect(glitch).toHaveTextContent('ヒント：');
    expect(within(glitch).queryByRole('button')).not.toBeInTheDocument();

    await user.click(within(cutin).getByRole('button', { name: '虹のカットインを見る' }));
    expect(replays).toEqual([{ id: 'cutin', theme: 'brown' }]);
    await user.click(screen.getByRole('button', { name: '見返し中：cutin' }));
    expect(screen.getByTestId('effect-cutin')).toBeInTheDocument();
  });
});
