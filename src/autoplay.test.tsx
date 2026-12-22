import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createLocalBackend, type Backend } from './data/backend';
import { AUTO_STOP_HOT_KEY, GameScreen } from './GameScreen';
import type { Rng } from './domain/types';
import { memoryStorage } from './test/helpers';

/** 結果の乱数：新しい人生で 10 個、1 回のスピンで 18 個（PREMIUM は 14 個目） */
const NEW_GAME_DRAWS = 10;
const SPIN_DRAWS = 18;
const PREMIUM_DRAW = 14;
/** そのスピンの中の位置：覚醒ゾーンの突入の抽選（次の回から 3 回） */
const AWAKENING_DRAW = 16;

/** rng = 0 のまま（全マス虹）、pick が値を返した位置だけ変える */
function zeroExcept(pick: (spinIndex: number, k: number) => number | null): Rng {
  let i = 0;
  return () => {
    const n = i++;
    if (n < NEW_GAME_DRAWS) return 0;
    return pick(Math.floor((n - NEW_GAME_DRAWS) / SPIN_DRAWS), (n - NEW_GAME_DRAWS) % SPIN_DRAWS) ?? 0;
  };
}

async function setup(opts: { rng?: Rng; settingsStorage?: ReturnType<typeof memoryStorage> } = {}) {
  const storage = memoryStorage();
  const backend: Backend = { ...createLocalBackend(storage), source: 'supabase' };
  const settingsStorage = opts.settingsStorage ?? memoryStorage();
  render(
    <GameScreen
      backend={backend}
      fallback={createLocalBackend(memoryStorage())}
      rng={opts.rng ?? (() => 0)}
      animation="full"
      effectRng={() => 0.99}
      settingsStorage={settingsStorage}
    />,
  );
  await screen.findByRole('list', { name: 'ステータス' });
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'] });
  return { settingsStorage };
}

const advance = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
const age = () => screen.getByTestId('period').textContent ?? '';
/** 描き直しが 1 段ずつ進むので、細かく何度も時間を進めて、条件がそろうまで待つ */
async function advanceUntil(done: () => boolean, step: number, times: number) {
  for (let i = 0; i < times && !done(); i++) await advance(step);
}
const click = async (name: string | RegExp) => {
  fireEvent.click(screen.getByRole('button', { name }));
  await act(async () => {});
};

afterEach(() => {
  vi.useRealTimers();
});

describe('オートプレイ', { timeout: 30_000 }, () => {
  it('「▶ オート」：すぐ 1 回目を回し、演出がぜんぶ終わってから次を回す。「⏸ オート中」で止まる', async () => {
    await setup();
    await click('▶ オート');
    expect(screen.getByRole('button', { name: '⏸ オート中' })).toHaveAttribute('aria-pressed', 'true');
    // 1 回目の演出の途中は、まだ次を回さない
    await advance(2000);
    expect(age()).toContain('2歳');
    // 演出が終わって少し間をおくと、次を回す
    await advanceUntil(() => !age().includes('2歳'), 500, 120);
    expect(age()).not.toContain('2歳');
    const reached = age();
    await click('⏸ オート中');
    expect(screen.getByRole('button', { name: '▶ オート' })).toHaveAttribute('aria-pressed', 'false');
    await advance(30_000);
    expect(age()).toBe(reached);
  });

  it('「▶ オート」：覚醒ゾーンに入る回（画面が割れる演出）のあとも止まらずに次を回す', async () => {
    // 1 回目で突入が決まり、2 回目（4 歳）が画面が割れる回
    await setup({ rng: zeroExcept((s, k) => (s === 0 && k === AWAKENING_DRAW ? 0.99 : null)) });
    await click('▶ オート');
    await advanceUntil(() => screen.queryByTestId('awakening-intro') !== null, 300, 200);
    expect(screen.getByTestId('awakening-intro')).toBeInTheDocument();
    expect(age()).toContain('4歳');
    // 割れる演出と、その回の停止・お祝いが終わったら、オートのまま 6 歳へ
    await advanceUntil(() => !age().includes('4歳'), 500, 120);
    expect(age()).toContain('6歳');
    expect(screen.getByRole('button', { name: '⏸ オート中' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('「⏩ 高速オート」：演出を飛ばして結果だけを次々に出し、30 歳のゴールで止まる', async () => {
    await setup();
    await click('⏩ 高速オート');
    await advanceUntil(() => age().includes('30歳') && screen.queryByRole('button', { name: /もう一度人生を始める/ }) !== null, 300, 300);
    expect(age()).toContain('30歳');
    expect(screen.getByRole('button', { name: /もう一度人生を始める/ })).toBeInTheDocument();
    // リザルトを出したらオートの操作は片づける
    expect(screen.queryByRole('button', { name: /オート/ })).not.toBeInTheDocument();
  });

  it('「🎬 演出で止める」が ON なら、PREMIUM の回でオートを止めて知らせる。高速オートでもその回の演出（溜め）は最後まで見せる。設定は端末に覚える', async () => {
    const { settingsStorage } = await setup({ rng: zeroExcept((s, k) => (s === 0 && k === PREMIUM_DRAW ? 0.99 : null)) });
    expect(screen.getByRole('button', { name: '演出が出たらオートを止める' })).toHaveAttribute('aria-pressed', 'false');
    await click('演出が出たらオートを止める');
    expect(settingsStorage.data.get(AUTO_STOP_HOT_KEY)).toBe('on');
    await click('⏩ 高速オート');
    // 高速オートは演出なしで回すが、止める回は演出あり（演出の乱数 0.99 → PREMIUM のカーテン）
    expect(screen.getByTestId('curtain')).toBeInTheDocument();
    await advanceUntil(() => false, 300, 20);
    expect(age()).toContain('2歳');
    expect(screen.getByText('👑 PREMIUM！ オートを止めました')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '⏩ 高速オート' })).toHaveAttribute('aria-pressed', 'false');
    await advance(30_000);
    expect(age()).toContain('2歳');
  });

  it('「🎬 演出で止める」が ON なら、大当たり級の目（演出が出る回）でオートを止める', async () => {
    await setup();
    await click('演出が出たらオートを止める');
    // 乱数 0 は全マス虹（大当たりのカットイン）
    await click('▶ オート');
    await advance(30_000);
    expect(age()).toContain('2歳');
    expect(screen.getByText('✨ 大当たり！ オートを止めました')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '▶ オート' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('「🎬 演出で止める」が ON なら、演出の出ない回でも、演出図鑑に新しい演出（BAD）が入った回で止める', async () => {
    // 1 回目：ステータス 1 つだけ BAD（レアリティの乱数 0.99）、ほかはノーマル（0.5）。大当たり級ではない
    await setup({ rng: zeroExcept((s, k) => (s === 0 && k < 12 ? (k === 4 ? 0.99 : 0.5) : null)) });
    await click('演出が出たらオートを止める');
    await click('⏩ 高速オート');
    await advance(30_000);
    expect(age()).toContain('2歳');
    expect(screen.getByText('🎬 図鑑に新しい演出！ オートを止めました')).toBeInTheDocument();
  });

  it('「🎬 演出で止める」が OFF（既定）なら、演出が出る回でも止まらずに続ける', async () => {
    await setup({ rng: zeroExcept((s, k) => (s === 0 && k === PREMIUM_DRAW ? 0.99 : null)) });
    await click('⏩ 高速オート');
    await advanceUntil(() => !age().includes('2歳'), 300, 40);
    expect(age()).not.toContain('2歳');
    expect(screen.getByRole('button', { name: '⏸ 高速中' })).toBeInTheDocument();
  });
});
