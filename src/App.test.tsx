import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from './App';
import type { MenuRepository } from './data/menuRepository';
import { SAMPLE_CATEGORIES } from './data/sampleData';
import type { Category } from './domain/types';

const fakeSupabase = (impl: () => Promise<Category[]>): MenuRepository => ({
  source: 'supabase',
  fetchCategories: impl,
});

describe('第1週の受入基準：6 つのスロットを回すと各カテゴリの項目が表示される', () => {
  it('読み込み後に 6 つのスロット枠が並び、まだ結果は出ていない', async () => {
    render(<App repository={fakeSupabase(async () => [...SAMPLE_CATEGORIES])} />);
    const slots = await screen.findAllByRole('listitem');
    expect(slots).toHaveLength(6);
    expect(screen.getAllByLabelText('未抽選')).toHaveLength(6);
    expect(screen.getByTestId('data-source')).toHaveTextContent('Supabase');
  });

  it('「回す」を押すと、6 枠すべてにそのカテゴリの項目が表示される', async () => {
    const user = userEvent.setup();
    render(<App repository={fakeSupabase(async () => [...SAMPLE_CATEGORIES])} rng={() => 0} />);
    await user.click(await screen.findByRole('button', { name: '回す' }));

    for (const c of SAMPLE_CATEGORIES) {
      const slot = screen.getByRole('listitem', { name: `${c.name}のスロット` });
      expect(within(slot).getByText(c.items[0]?.title ?? '')).toBeInTheDocument();
    }
    expect(screen.queryAllByLabelText('未抽選')).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'もう一回まわす' })).toBeEnabled();
  });

  it('もう一度回すと結果が更新される', async () => {
    const user = userEvent.setup();
    let value = 0;
    render(<App repository={fakeSupabase(async () => [...SAMPLE_CATEGORIES])} rng={() => value} />);
    await user.click(await screen.findByRole('button', { name: '回す' }));
    const first = SAMPLE_CATEGORIES[0];
    const slot = screen.getByRole('listitem', { name: `${first?.name}のスロット` });
    expect(slot).toHaveTextContent(first?.items[0]?.title ?? '');

    value = 0.9999;
    await user.click(screen.getByRole('button', { name: 'もう一回まわす' }));
    expect(slot).toHaveTextContent(first?.items.at(-1)?.title ?? '');
  });

  it('読み込み中は回せない', () => {
    render(<App repository={fakeSupabase(() => new Promise(() => {}))} />);
    expect(screen.getByRole('status')).toHaveTextContent('準備中');
    expect(screen.getByRole('button', { name: '回す' })).toBeDisabled();
  });

  it('Supabase が失敗したらサンプルデータで動き、その旨を表示する', async () => {
    const user = userEvent.setup();
    render(<App repository={fakeSupabase(() => Promise.reject(new Error('network down')))} />);
    expect(await screen.findByText(/サンプルデータで表示しています（network down）/)).toBeInTheDocument();
    expect(screen.getByTestId('data-source')).toHaveTextContent('サンプル');
    await user.click(screen.getByRole('button', { name: '回す' }));
    expect(screen.queryAllByLabelText('未抽選')).toHaveLength(0);
  });

  it('カテゴリが 0 件なら seed 実行を促し、回せない', async () => {
    render(<App repository={fakeSupabase(async () => [])} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('seed');
    expect(screen.getByRole('button', { name: '回す' })).toBeDisabled();
  });
});
