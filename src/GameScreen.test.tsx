import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { createLocalBackend, type Backend } from './data/backend';
import { createLocalGameRepository } from './data/gameRepository';
import { SAMPLE_CATEGORIES } from './data/sampleData';
import { GameScreen } from './GameScreen';
import { memoryStorage } from './test/helpers';

/**
 * rng = 常に 0 のとき:
 * - 新規ゲーム: 全ステータス 5、得意 = スキンケア、苦手 = ヘア
 * - 1 回目: 全マス RAINBOW +15（得意 ×1.5 → 22、苦手 ×0.7 → 10）
 *   → スキンケア 27(F)、ヘア 15(G)、他 20(F)。アクションはスキンケアの先頭の項目
 */
const zero = () => 0;
const skincareFirst = SAMPLE_CATEGORIES.find((c) => c.id === 'skincare')?.items[0]?.title ?? '';

/** Supabase の代わり（中身は端末内と同じ動きをする、source だけ supabase） */
function fakeSupabase(storage = memoryStorage()): Backend {
  return { ...createLocalBackend(storage), source: 'supabase' };
}

function panel(name: string) {
  return screen.getByRole('listitem', { name: `${name}のステータス` });
}

async function setup(backend: Backend = fakeSupabase()) {
  const user = userEvent.setup();
  const utils = render(<GameScreen backend={backend} fallback={createLocalBackend(memoryStorage())} rng={zero} />);
  await screen.findByRole('list', { name: 'ステータス' });
  return { user, ...utils };
}

describe('第2週の受入基準', () => {
  it('1. 6 パネル（3×2）が並び、ランクと数値、得意・苦手が 1 つずつ表示される', async () => {
    await setup();
    const panels = within(screen.getByRole('list', { name: 'ステータス' })).getAllByRole('listitem');
    expect(panels).toHaveLength(6);
    for (const p of panels) {
      expect(within(p).getByTestId('rank')).toHaveTextContent('G');
      expect(within(p).getByTestId('value')).toHaveTextContent('5');
    }
    expect(screen.getAllByText('得意')).toHaveLength(1);
    expect(screen.getAllByText('苦手')).toHaveLength(1);
    expect(within(panel('スキンケア')).getByText('得意')).toBeInTheDocument();
    expect(within(panel('ヘア')).getByText('苦手')).toBeInTheDocument();
    expect(screen.getByTestId('data-source')).toHaveTextContent('Supabase');
  });

  it('2. 回すと 6 マスに +値とレアリティが出て、数値とランクが上がる', async () => {
    const { user } = await setup();
    await user.click(screen.getByRole('button', { name: /回す/ }));

    expect(within(panel('スキンケア')).getByTestId('gain')).toHaveTextContent('+22RAINBOW');
    expect(within(panel('スキンケア')).getByTestId('value')).toHaveTextContent('27');
    expect(within(panel('スキンケア')).getByTestId('rank')).toHaveTextContent('F');
    expect(within(panel('ヘア')).getByTestId('gain')).toHaveTextContent('+10');
    expect(within(panel('ヘア')).getByTestId('rank')).toHaveTextContent('G');
    expect(within(panel('メイク')).getByTestId('value')).toHaveTextContent('20');
    expect(screen.getAllByTestId('gain')).toHaveLength(6);
  });

  it('3. いちばん伸びたカテゴリのリアルアクションが出て、対応するまで回せない', async () => {
    const { user } = await setup();
    await user.click(screen.getByRole('button', { name: /回す/ }));

    expect(screen.getByTestId('action-title')).toHaveTextContent(skincareFirst);
    expect(screen.getByRole('button', { name: /回す/ })).toBeDisabled();
    expect(screen.getByText(/「完了」か「スキップ」すると、次を回せます/)).toBeInTheDocument();
  });

  it('4. 完了すると再び回せて、虹UP（ブースト）が表示される', async () => {
    const { user } = await setup();
    await user.click(screen.getByRole('button', { name: /回す/ }));
    await user.click(screen.getByRole('button', { name: '完了' }));

    expect(screen.getByText(/完了！次の 1 回はレインボーが出やすい/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /回す/ })).toBeEnabled();
    expect(screen.getByRole('button', { name: /回す/ })).toHaveTextContent('虹UP中');
  });

  it('4b. スキップしても回せるが、ブーストはつかない', async () => {
    const { user } = await setup();
    await user.click(screen.getByRole('button', { name: /回す/ }));
    await user.click(screen.getByRole('button', { name: 'スキップ' }));

    expect(screen.getByRole('button', { name: /回す/ })).toBeEnabled();
    expect(screen.getByRole('button', { name: /回す/ })).not.toHaveTextContent('虹UP中');
  });

  it('5. 画面を作り直しても、ステータス・未対応のアクションが復元される', async () => {
    const storage = memoryStorage();
    const first = await setup(fakeSupabase(storage));
    await first.user.click(screen.getByRole('button', { name: /回す/ }));
    first.unmount();

    await setup(fakeSupabase(storage));
    expect(within(panel('スキンケア')).getByTestId('value')).toHaveTextContent('27');
    expect(screen.getByTestId('action-title')).toHaveTextContent(skincareFirst);
    expect(screen.getByRole('button', { name: /回す/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: '完了' })).toBeEnabled();
  });

  it('6. DB に接続できないときは端末内に保存して遊べ、その旨を表示する', async () => {
    const broken: Backend = {
      ...fakeSupabase(),
      menu: { fetchCategories: () => Promise.reject(new Error('network down')) },
    };
    const { user } = await setup(broken);

    expect(screen.getByText(/この端末内に保存して遊んでいます（network down）/)).toBeInTheDocument();
    expect(screen.getByTestId('data-source')).toHaveTextContent('この端末内');
    await user.click(screen.getByRole('button', { name: /回す/ }));
    expect(screen.getAllByTestId('gain')).toHaveLength(6);
  });

  it('保存に失敗したら、エラーを表示して状態を進めない', async () => {
    const backend = fakeSupabase();
    const failing: Backend = {
      ...backend,
      game: { ...backend.game, saveSpin: () => Promise.reject(new Error('save failed')) },
    };
    const { user } = await setup(failing);
    await user.click(screen.getByRole('button', { name: /回す/ }));

    expect(screen.getByRole('alert')).toHaveTextContent('save failed');
    expect(within(panel('スキンケア')).getByTestId('value')).toHaveTextContent('5');
    expect(screen.queryAllByTestId('gain')).toHaveLength(0);
    expect(screen.getByRole('button', { name: /回す/ })).toBeEnabled();
  });

  it('保存済みの state が壊れていても、新しく始められる', async () => {
    const storage = memoryStorage({ 'akanuke-slot:game:v1': 'not json' });
    await setup({ ...createLocalBackend(storage), game: createLocalGameRepository(storage) });
    expect(within(panel('スキンケア')).getByTestId('value')).toHaveTextContent('5');
  });
});
