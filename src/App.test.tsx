import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { createLocalBackend, type Backend } from './data/backend';
import { LOCAL_GAME_KEY } from './data/gameRepository';
import { sha256Hex } from './domain/admin';
import { memoryStorage } from './test/helpers';

/** テスト用の管理者コード（本番のコードはソースに置かない） */
const TEST_CODE = 'test-code';

function setup(storage = memoryStorage(), animation: 'instant' | 'full' = 'instant') {
  const backend: Backend = { ...createLocalBackend(storage), source: 'supabase' };
  const user = userEvent.setup();
  render(
    <App
      backend={backend}
      fallback={createLocalBackend(memoryStorage())}
      animation={animation}
      adminCodeHash={sha256Hex(TEST_CODE)}
    />,
  );
  return { user, storage };
}

const dataSource = () => screen.getByRole('button', { name: /データ：/ });

/** 管理者コードを入れる（1 文字ずつ打たずに、まとめて入れる） */
const enterCode = (code: string) => fireEvent.change(screen.getByLabelText('コード'), { target: { value: code } });

async function openGallery(user: ReturnType<typeof userEvent.setup>) {
  await screen.findByRole('list', { name: 'ステータス' });
  for (let i = 0; i < 5; i++) await user.click(dataSource());
  enterCode(TEST_CODE);
  await user.click(screen.getByRole('button', { name: '開く' }));
}

afterEach(() => {
  vi.useRealTimers();
});

// 画面を何度も開き直す重いテストなので、ほかの重い画面テストと同じく 30 秒まで待つ
describe('メンテナンス（隠しコマンド → 管理者コード → 演出ギャラリー）', { timeout: 30_000 }, () => {
  it('画面下の「データ：」を 5 回タップすると管理者コードの入力画面が出る（4 回では出ない）。キャンセルで閉じる', async () => {
    const { user } = setup();
    await screen.findByRole('list', { name: 'ステータス' });
    for (let i = 0; i < 4; i++) await user.click(dataSource());
    expect(screen.queryByRole('dialog', { name: '🔧 管理者コード' })).not.toBeInTheDocument();
    await user.click(dataSource());
    expect(screen.getByRole('dialog', { name: '🔧 管理者コード' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'キャンセル' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('違うコードでは開かず「コードが違います」。正しいコードで演出ギャラリーが開き、「◀ ゲームにもどる」で戻れる', async () => {
    const { user } = setup();
    await screen.findByRole('list', { name: 'ステータス' });
    for (let i = 0; i < 5; i++) await user.click(dataSource());
    enterCode('12345678');
    await user.click(screen.getByRole('button', { name: '開く' }));
    expect(screen.getByRole('alert')).toHaveTextContent('コードが違います');
    expect(screen.queryByRole('list', { name: '演出の一覧' })).not.toBeInTheDocument();

    enterCode(TEST_CODE);
    await user.click(screen.getByRole('button', { name: '開く' }));
    const list = screen.getByRole('list', { name: '演出の一覧' });
    expect(within(list).getByRole('button', { name: /システムバグ/ })).toBeInTheDocument();
    expect(within(list).getByRole('button', { name: /タイムスリップ（虹）/ })).toBeInTheDocument();
    expect(within(list).getByRole('button', { name: /覚醒ゾーン突入/ })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '◀ ゲームにもどる' }));
    expect(await screen.findByRole('list', { name: 'ステータス' })).toBeInTheDocument();
  });

  it('演出を選ぶと、その回を用意したゲーム画面が開き「回す」でその演出が出る。本当の人生の保存は変わらない', async () => {
    const { user, storage } = setup();
    await openGallery(user);
    const saved = storage.getItem(LOCAL_GAME_KEY);

    await user.click(screen.getByRole('button', { name: /予告（赤）とナビ/ }));
    await user.click(await screen.findByRole('button', { name: '回す' }));
    expect(screen.getByTestId('spin-marks')).toHaveTextContent('予告：赤');
    expect(screen.getAllByTestId('navi').some((n) => n.textContent === '激アツ！')).toBe(true);
    expect(screen.getByTestId('demo-bar')).toHaveTextContent('予告（赤）とナビ');
    // ギャラリーの中の画面には隠しコマンドがない（「データ：」はただの文字）
    expect(screen.queryByRole('button', { name: /データ：/ })).not.toBeInTheDocument();

    // 一覧へ → BAD のマス
    await user.click(screen.getByRole('button', { name: '◀ 一覧へ' }));
    await user.click(screen.getByRole('button', { name: /BAD（マイナス）/ }));
    await user.click(await screen.findByRole('button', { name: '回す' }));
    expect(within(screen.getByRole('listitem', { name: 'メイクのステータス' })).getByTestId('gain')).toHaveTextContent('−15BAD');

    // 本当の人生は 0 歳のまま（ギャラリーはメモリだけに保存する）
    expect(storage.getItem(LOCAL_GAME_KEY)).toBe(saved);
  });

  it('「↺ もう一度」で同じ演出をはじめから見られる', async () => {
    const { user } = setup();
    await openGallery(user);
    await user.click(screen.getByRole('button', { name: /先告知（ハートランプ）/ }));
    await user.click(await screen.findByRole('button', { name: '回す' }));
    expect(screen.getByTestId('heart-lamp')).toHaveAttribute('data-lit', 'true');
    await user.click(screen.getByRole('button', { name: '↺ もう一度' }));
    await user.click(await screen.findByRole('button', { name: '回す' }));
    expect(screen.getByTestId('heart-lamp')).toHaveAttribute('data-lit', 'true');
  });

  it('モンスター娘ルート解放は、開いた瞬間に「👹 隠しルート解放!!」が出る', async () => {
    const { user } = setup();
    await openGallery(user);
    await user.click(screen.getByRole('button', { name: /モンスター娘ルート解放/ }));
    // 全画面とログの両方に出る
    expect((await screen.findAllByText(/隠しルート解放/)).length).toBeGreaterThanOrEqual(1);
  });

  it('システムバグ（通常の速さ）：「回す」で画面がバグって ERROR → REBOOT… → ロゴが出る', async () => {
    const { user } = setup(memoryStorage(), 'full');
    await openGallery(user);
    await user.click(screen.getByRole('button', { name: /システムバグ/ }));
    const spinButton = await screen.findByRole('button', { name: '回す' });
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'] });
    fireEvent.click(spinButton);
    await act(async () => {});
    const glitch = screen.getByTestId('buildup');
    expect(glitch).toHaveAttribute('data-kind', 'glitch');
    expect(glitch).toHaveTextContent('ERROR');
    expect(glitch).toHaveTextContent('REBOOT…');
    expect(screen.getByTestId('buildup-reveal')).toHaveTextContent('JACKPOT!!');
  });
});
