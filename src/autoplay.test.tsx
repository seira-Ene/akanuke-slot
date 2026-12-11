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

  it('「⏩ 高速オート」：演出を飛ばして結果だけを次々に出し、30 歳のゴールで止まる', async () => {
    await setup();
    await click('⏩ 高速オート');
    await advanceUntil(() => age().includes('30歳') && screen.queryByRole('button', { name: /もう一度人生を始める/ }) !== null, 300, 300);
    expect(age()).toContain('30歳');
    expect(screen.getByRole('button', { name: /もう一度人生を始める/ })).toBeInTheDocument();
    // リザルトを出したらオートの操作は片づける
    expect(screen.queryByRole('button', { name: /オート/ })).not.toBeInTheDocument();
  });

  it('「🔥で止める」が ON なら、熱い回（PREMIUM）でオートを止めて知らせる。設定は端末に覚える', async () => {
    const { settingsStorage } = await setup({ rng: zeroExcept((s, k) => (s === 0 && k === PREMIUM_DRAW ? 0.99 : null)) });
    expect(screen.getByRole('button', { name: '熱い演出でオートを止める' })).toHaveAttribute('aria-pressed', 'false');
    await click('熱い演出でオートを止める');
    expect(settingsStorage.data.get(AUTO_STOP_HOT_KEY)).toBe('on');
    await click('⏩ 高速オート');
    await advanceUntil(() => false, 300, 20);
    expect(age()).toContain('2歳');
    expect(screen.getByText('👑 PREMIUM！ オートを止めました')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '⏩ 高速オート' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('「🔥で止める」が OFF（既定）なら、熱い回でも止まらずに続ける', async () => {
    await setup({ rng: zeroExcept((s, k) => (s === 0 && k === PREMIUM_DRAW ? 0.99 : null)) });
    await click('⏩ 高速オート');
    await advanceUntil(() => !age().includes('2歳'), 300, 40);
    expect(age()).not.toContain('2歳');
    expect(screen.getByRole('button', { name: '⏸ 高速中' })).toBeInTheDocument();
  });
});
