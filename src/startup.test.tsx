import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from './App';
import { createLocalBackend, type Backend } from './data/backend';
import { LOCAL_GAME_KEY } from './data/gameRepository';
import { readSnapshot, SNAPSHOT_KEY, writeSnapshot } from './data/snapshot';
import { newGame, spin } from './domain/game';
import { MAINTENANCE_OFF, type MaintenanceSettings } from './domain/maintenance';
import type { GameState } from './domain/types';
import { GameScreen } from './GameScreen';
import { memoryStorage } from './test/helpers';

/**
 * 初回読み込みの速さ（本番公開後の改善）：
 * - データベースの返事を待たずに、前回の画面（なければ茶色の子の 0 歳）をすぐ出し、裏で同期する
 * - 同期が終わるまで「回す」は「準備中…」で押せない（同期のあとの本当の状態で回す）
 * - 新しく始める人（シークレットウィンドウ：端末にもデータベースにも何もない）は必ず茶色の子から
 */

/** 外から開けるまで返事をしない門 */
function gate() {
  let open: () => void = () => {};
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { opened, open };
}

/** ゲームの読み込みが門を開けるまで返ってこない保存先（データベースが遅いとき） */
function slowBackend(storage = memoryStorage()) {
  const local = createLocalBackend(storage);
  const g = gate();
  const backend: Backend = {
    ...local,
    source: 'supabase',
    game: { ...local.game, load: () => g.opened.then(() => local.game.load()) },
  };
  return { backend, storage, open: g.open };
}

const spinButton = () => screen.getByRole('button', { name: /回す|準備中…/ });
const savedGame = (storage: ReturnType<typeof memoryStorage>): unknown => JSON.parse(storage.data.get(LOCAL_GAME_KEY) ?? 'null');

describe('初回の表示を速くする（前回の画面をすぐ出して、裏で同期する）', () => {
  it('シークレットウィンドウ（初めての人）：待たずに茶色の子の 0 歳が出て、同期が終わると回せる。人生も茶色の子で始まる', async () => {
    const cache = memoryStorage();
    const { backend, storage, open } = slowBackend();
    // 乱数 0.99 は、以前の版なら 7% のモンスター娘ルート・6 人の抽選に当たる値
    render(<GameScreen backend={backend} fallback={createLocalBackend(memoryStorage())} rng={() => 0.99} animation="instant" cache={cache} />);
    // データベースの返事を待たずに、6 マスと 0 歳がもう出ている
    expect(screen.getByRole('list', { name: 'ステータス' })).toBeInTheDocument();
    expect(screen.getByTestId('period')).toHaveTextContent('0歳');
    expect(screen.getByTestId('theme-root')).toHaveAttribute('data-theme', 'brown');
    expect(screen.queryByTestId('route-label')).not.toBeInTheDocument();
    expect(spinButton()).toHaveTextContent('準備中…');
    expect(spinButton()).toBeDisabled();
    expect(screen.getByTestId('data-source')).toHaveTextContent('同期中…');

    await act(async () => open());
    const ready = await screen.findByRole('button', { name: '回す' });
    expect(ready).toBeEnabled();
    expect(screen.getByTestId('data-source')).toHaveTextContent('Supabase');
    // データベースに作った人生は、すぐ出していた 0 歳と同じ（茶色の子）。次に開いたときの写しも残る
    expect(savedGame(storage)).toMatchObject({ turn: 0, heroine: 'brown' });
    expect(readSnapshot(cache)?.game.heroine).toBe('brown');
  });

  it('2 回目からは、前回の画面がすぐ出る（同期すると本当の状態に置きかわる）', async () => {
    const cache = memoryStorage();
    let state: GameState = newGame(() => 0.5, 0, 'pink');
    for (let i = 0; i < 4; i++) state = spin(state, () => 0.5);
    writeSnapshot(cache, { game: state, selected: 'pink' });
    const { backend, storage, open } = slowBackend();
    await createLocalBackend(storage).game.create(newGame(() => 0.5, 0, 'brown'));

    render(<GameScreen backend={backend} fallback={createLocalBackend(memoryStorage())} animation="instant" cache={cache} />);
    expect(screen.getByTestId('period')).toHaveTextContent('8歳');
    expect(screen.getByTestId('theme-root')).toHaveAttribute('data-theme', 'pink');
    expect(spinButton()).toBeDisabled();

    await act(async () => open());
    await screen.findByRole('button', { name: '回す' });
    expect(screen.getByTestId('period')).toHaveTextContent('0歳');
  });

  it('同期が終わってから回すと、その結果を保存して、次に開いたときの写しも進む', async () => {
    const cache = memoryStorage();
    const { backend, storage, open } = slowBackend();
    const user = userEvent.setup();
    render(<GameScreen backend={backend} fallback={createLocalBackend(memoryStorage())} rng={() => 0.5} animation="instant" cache={cache} />);
    await user.click(spinButton());
    // 押せない間に押しても回らない
    expect(screen.getByTestId('period')).toHaveTextContent('0歳');
    await act(async () => open());
    await user.click(await screen.findByRole('button', { name: '回す' }));
    expect(screen.getByTestId('period')).toHaveTextContent('2歳');
    expect(savedGame(storage)).toMatchObject({ turn: 1 });
    expect(readSnapshot(cache)?.game.turn).toBe(1);
  });

  it('壊れた写しは使わない（初めての人と同じ、茶色の子の 0 歳）', () => {
    expect(readSnapshot(memoryStorage({ [SNAPSHOT_KEY]: '{"game":{"turn":"x"},"selected":"brown"}' }))).toBeNull();
    expect(readSnapshot(memoryStorage({ [SNAPSHOT_KEY]: 'not json' }))).toBeNull();
    expect(readSnapshot(memoryStorage({ [SNAPSHOT_KEY]: JSON.stringify({ game: newGame(() => 0.5), selected: 'monster' }) }))).toBeNull();
    render(
      <GameScreen
        backend={slowBackend().backend}
        fallback={createLocalBackend(memoryStorage())}
        animation="instant"
        cache={memoryStorage({ [SNAPSHOT_KEY]: 'broken' })}
      />,
    );
    expect(screen.getByTestId('period')).toHaveTextContent('0歳');
    expect(screen.getByTestId('theme-root')).toHaveAttribute('data-theme', 'brown');
  });

  it('以前の版で 0 歳からモンスター娘ルートになっていた人生は、開いたら着せ替えている子（茶色の子）に戻す', async () => {
    const storage = memoryStorage();
    const local = createLocalBackend(storage);
    await local.game.create({ ...newGame(() => 0.5, 0, 'brown'), heroine: 'monster' });
    render(<GameScreen backend={local} fallback={createLocalBackend(memoryStorage())} animation="instant" />);
    await screen.findByRole('button', { name: '回す' });
    expect(screen.queryByTestId('route-label')).not.toBeInTheDocument();
    expect(screen.queryByTestId('monster-intro')).not.toBeInTheDocument();
    expect(savedGame(storage)).toMatchObject({ turn: 0, heroine: 'brown' });
  });
});

describe('メンテナンスの確認を待たずにゲームを出す', () => {
  it('確かめている間もゲームの画面は出して、確かめ終わるまでは回せない。OFF なら回せる', async () => {
    const g = gate();
    const storage = memoryStorage();
    const local = createLocalBackend(storage);
    const backend: Backend = {
      ...local,
      settings: { loadMaintenance: () => g.opened.then((): MaintenanceSettings => MAINTENANCE_OFF) },
    };
    render(<App backend={backend} fallback={createLocalBackend(memoryStorage())} animation="instant" settingsStorage={memoryStorage()} />);
    expect(await screen.findByRole('list', { name: 'ステータス' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '準備中…' })).toBeDisabled();
    await act(async () => g.open());
    expect(await screen.findByRole('button', { name: '回す' })).toBeEnabled();
  });

  it('ON と分かったら、ゲームの代わりにメンテナンスの画面にする', async () => {
    const g = gate();
    const local = createLocalBackend(memoryStorage());
    const backend: Backend = {
      ...local,
      settings: {
        loadMaintenance: () => g.opened.then((): MaintenanceSettings => ({ maintenance: true, message: 'ただいま点検中です' })),
      },
    };
    render(<App backend={backend} fallback={createLocalBackend(memoryStorage())} animation="instant" settingsStorage={memoryStorage()} />);
    await screen.findByRole('list', { name: 'ステータス' });
    await act(async () => g.open());
    expect(await screen.findByText('ただいま点検中です')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'ステータス' })).not.toBeInTheDocument();
    expect(within(document.body).queryByRole('button', { name: '回す' })).not.toBeInTheDocument();
  });
});
