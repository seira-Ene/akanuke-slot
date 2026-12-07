import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { createLocalBackend, type Backend } from './data/backend';
import { createLocalGameRepository } from './data/gameRepository';
import { SAMPLE_CATEGORIES } from './data/sampleData';
import type { SoundPlayer } from './audio/soundPlayer';
import { SOUND_SETTING_KEY } from './audio/soundSetting';
import type { KeyValueStorage } from './data/gameRepository';
import { peerRank } from './domain/ranking';
import { GameScreen } from './GameScreen';
import { memoryStorage } from './test/helpers';

/**
 * rng = 常に 0 のとき:
 * - 新規ゲーム: 全ステータス 5、得意 = スキンケア、苦手 = ヘア
 * - 毎回: 全マス RAINBOW +15（得意 ×1.5 → 22、苦手 ×0.7 → 10）。アクションはスキンケアの先頭の項目
 *   1 回目 → スキンケア 27、ヘア 15、他 20（すべて G）／2 回目 → スキンケア 49(F)、ヘア 25(G)、他 35(F)
 * ランクのしきい値は G 0・F 35（src/domain/rank.ts）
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

async function setup(
  backend: Backend = fakeSupabase(),
  extra: { sound?: SoundPlayer; settingsStorage?: KeyValueStorage } = {},
) {
  const user = userEvent.setup();
  const utils = render(
    <GameScreen backend={backend} fallback={createLocalBackend(memoryStorage())} rng={zero} {...extra} />,
  );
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
    expect(within(panel('ヘア')).getByTestId('gain')).toHaveTextContent('+10');
    expect(within(panel('メイク')).getByTestId('value')).toHaveTextContent('20');
    expect(screen.getAllByTestId('gain')).toHaveLength(6);

    await user.click(screen.getByRole('button', { name: '完了' }));
    await user.click(screen.getByRole('button', { name: /回す/ }));
    expect(within(panel('スキンケア')).getByTestId('value')).toHaveTextContent('49');
    expect(within(panel('スキンケア')).getByTestId('rank')).toHaveTextContent('F');
    expect(within(panel('ヘア')).getByTestId('rank')).toHaveTextContent('G');
    expect(screen.getByRole('list', { name: 'ログ' })).toHaveTextContent('スキンケアがFランクに！');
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

async function spinAndComplete(user: ReturnType<typeof userEvent.setup>, times: number) {
  for (let i = 0; i < times; i++) {
    await user.click(screen.getByRole('button', { name: /回す/ }));
    await user.click(screen.getByRole('button', { name: '完了' }));
  }
}

describe('第3週の受入基準', () => {
  it('7. 3 回回すと「1年目 春」が「1年目 夏」になり、進行バーが進む', async () => {
    const { user } = await setup();
    const bar = screen.getByRole('progressbar', { name: '卒業までの進み具合' });
    expect(screen.getByTestId('period')).toHaveTextContent('1年目 春');
    expect(bar).toHaveAttribute('aria-valuenow', '0');
    expect(bar).toHaveAttribute('aria-valuemax', '48');

    await spinAndComplete(user, 2);
    expect(screen.getByTestId('period')).toHaveTextContent('1年目 春');

    await spinAndComplete(user, 1);
    expect(screen.getByTestId('period')).toHaveTextContent('1年目 夏');
    expect(bar).toHaveAttribute('aria-valuenow', '3');
    expect(screen.getByRole('list', { name: 'ログ' })).toHaveTextContent('「1年目 夏」になった');
  });

  it('8. 回すと総合値と同世代順位が更新され、前回からの伸びが表示される', async () => {
    const { user } = await setup();
    // 初期：全ステータス 5 → 総合 30
    expect(screen.getByTestId('total')).toHaveTextContent('30');
    expect(screen.getByTestId('peer-rank')).toHaveTextContent(`${peerRank(30, 0).toLocaleString('ja-JP')}位`);
    expect(screen.getByTestId('total-diff')).toHaveTextContent('');

    await user.click(screen.getByRole('button', { name: /回す/ }));
    // 27 + 15 + 20 × 4 = 122
    expect(screen.getByTestId('total')).toHaveTextContent('122');
    expect(screen.getByTestId('total-diff')).toHaveTextContent('↑ +92');
    expect(screen.getByTestId('peer-rank')).toHaveTextContent(`${peerRank(122, 1).toLocaleString('ja-JP')}位`);
    expect(screen.getByTestId('rank-diff')).toHaveTextContent('位アップ');
  });

  it('48 回目で卒業して社会人になる', async () => {
    const storage = memoryStorage();
    const { user } = await setup(fakeSupabase(storage));
    await spinAndComplete(user, 48);
    expect(screen.getByTestId('period')).toHaveTextContent('社会人 1年目 春');
    expect(screen.getByRole('progressbar', { name: '卒業までの進み具合' })).toHaveAttribute('aria-valuenow', '48');
    expect(screen.getByRole('list', { name: 'ログ' })).toHaveTextContent('卒業おめでとう');
  }, 30_000);
});

/** 呼ばれた効果音を記録する偽物 */
function recordingSound() {
  const calls: string[] = [];
  const player: SoundPlayer = {
    unlock: () => calls.push('unlock'),
    startSpin: () => calls.push('startSpin'),
    revealSpin: (rarities, rankUp) => calls.push(`reveal:${rarities.join(',')}:${rankUp ? 'rankUp' : 'noRankUp'}`),
    complete: () => calls.push('complete'),
    toggledOn: () => calls.push('toggledOn'),
  };
  return { player, calls };
}

describe('効果音', () => {
  const sixRainbow = 'rainbow,rainbow,rainbow,rainbow,rainbow,rainbow';

  it('回す → スタート音、結果 → 6 マスの停止音（レアリティつき）。AudioContext はクリックの中で用意する', async () => {
    const { player, calls } = recordingSound();
    const { user } = await setup(fakeSupabase(), { sound: player, settingsStorage: memoryStorage() });
    expect(calls).toEqual([]);

    await user.click(screen.getByRole('button', { name: /回す/ }));
    expect(calls).toEqual(['unlock', 'startSpin', `reveal:${sixRainbow}:noRankUp`]);
  });

  it('完了で達成音、ランクが上がった回はファンファーレつき。スキップでは達成音なし', async () => {
    const { player, calls } = recordingSound();
    const { user } = await setup(fakeSupabase(), { sound: player, settingsStorage: memoryStorage() });
    await user.click(screen.getByRole('button', { name: /回す/ }));
    await user.click(screen.getByRole('button', { name: '完了' }));
    expect(calls.at(-1)).toBe('complete');

    // 2 回目でスキンケアなどが F に上がる
    await user.click(screen.getByRole('button', { name: /回す/ }));
    expect(calls.at(-1)).toBe(`reveal:${sixRainbow}:rankUp`);

    await user.click(screen.getByRole('button', { name: 'スキップ' }));
    expect(calls.filter((c) => c === 'complete')).toHaveLength(1);
  });

  it('OFF にすると鳴らさず、設定が端末に保存されて次に開いたときも OFF', async () => {
    const storage = memoryStorage();
    const { player, calls } = recordingSound();
    const first = await setup(fakeSupabase(), { sound: player, settingsStorage: storage });
    const toggle = screen.getByRole('button', { name: '効果音' });
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(toggle).toHaveTextContent('効果音 ON');

    await first.user.click(toggle);
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    expect(storage.data.get(SOUND_SETTING_KEY)).toBe('off');
    await first.user.click(screen.getByRole('button', { name: /回す/ }));
    await first.user.click(screen.getByRole('button', { name: '完了' }));
    expect(calls).toEqual([]);
    first.unmount();

    await setup(fakeSupabase(), { sound: player, settingsStorage: storage });
    expect(screen.getByRole('button', { name: '効果音' })).toHaveTextContent('効果音 OFF');
  });

  it('ON に戻すと確認音が鳴る', async () => {
    const { player, calls } = recordingSound();
    const storage = memoryStorage({ [SOUND_SETTING_KEY]: 'off' });
    const { user } = await setup(fakeSupabase(), { sound: player, settingsStorage: storage });
    await user.click(screen.getByRole('button', { name: '効果音' }));
    expect(calls).toEqual(['unlock', 'toggledOn']);
    expect(storage.data.get(SOUND_SETTING_KEY)).toBe('on');
  });

  it('保存に失敗した回は停止音を鳴らさない', async () => {
    const { player, calls } = recordingSound();
    const backend = fakeSupabase();
    const failing: Backend = { ...backend, game: { ...backend.game, saveSpin: () => Promise.reject(new Error('x')) } };
    const { user } = await setup(failing, { sound: player, settingsStorage: memoryStorage() });
    await user.click(screen.getByRole('button', { name: /回す/ }));
    expect(calls.some((c) => c.startsWith('reveal'))).toBe(false);
  });
});
