import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { SoundPlayer } from './audio/soundPlayer';
import { BGM_SETTING_KEY, SOUND_SETTING_KEY } from './audio/soundSetting';
import { createLocalBackend, type Backend } from './data/backend';
import { createLocalGameRepository, LOCAL_GAME_KEY, type KeyValueStorage } from './data/gameRepository';
import { peerRank } from './domain/ranking';
import { GameScreen } from './GameScreen';
import { memoryStorage } from './test/helpers';

/**
 * rng = 常に 0 のとき:
 * - 新規ゲーム: 全ステータス 5、得意 = スキンケア、苦手 = ヘア
 * - 毎回: 全マス RAINBOW +130（得意 ×1.5 → 195、苦手 ×0.7 → 91）。いちばん伸びるのはスキンケア
 *   1 年目のあと → スキンケア 200(C)、ヘア 96(E)、他 135(D)／2 年目 → 395(A)、187(C)、265(B)
 *   3 年目 → 590(S)、278(B)、395(A)／4 年目（卒業）→ 785(S)、369(A)、525(S)
 * ランクのしきい値は src/domain/rank.ts（F 35・E 75・D 120・C 170・B 230・A 300・S 400）
 */
const zero = () => 0;

/** Supabase の代わり（中身は端末内と同じ動きをする、source だけ supabase） */
function fakeSupabase(storage = memoryStorage()): Backend {
  return { ...createLocalBackend(storage), source: 'supabase' };
}

function panel(name: string) {
  return screen.getByRole('listitem', { name: `${name}のステータス` });
}

const spinButton = () => screen.getByRole('button', { name: '回す' });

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

async function spinTimes(user: ReturnType<typeof userEvent.setup>, times: number) {
  for (let i = 0; i < times; i++) await user.click(spinButton());
}

describe('育成スロットの基本（第 2 週から）', () => {
  it('6 パネル（3×2）が並び、ランクと数値、得意・苦手が 1 つずつ表示される', async () => {
    await setup();
    const panels = within(screen.getByRole('list', { name: 'ステータス' })).getAllByRole('listitem');
    expect(panels).toHaveLength(6);
    for (const p of panels) {
      expect(within(p).getByTestId('rank')).toHaveTextContent('G');
      expect(within(p).getByTestId('value')).toHaveTextContent('5');
    }
    expect(within(panel('スキンケア')).getByText('得意')).toBeInTheDocument();
    expect(within(panel('ヘア')).getByText('苦手')).toBeInTheDocument();
    expect(screen.getByTestId('data-source')).toHaveTextContent('Supabase');
  });

  it('回すと 6 マスに +値とレアリティが出て、数値とランクが上がる', async () => {
    const { user } = await setup();
    await user.click(spinButton());

    expect(within(panel('スキンケア')).getByTestId('gain')).toHaveTextContent('+195RAINBOW');
    expect(within(panel('スキンケア')).getByTestId('value')).toHaveTextContent('200');
    expect(within(panel('スキンケア')).getByTestId('rank')).toHaveTextContent('C');
    expect(within(panel('ヘア')).getByTestId('gain')).toHaveTextContent('+91');
    expect(within(panel('ヘア')).getByTestId('rank')).toHaveTextContent('E');
    expect(within(panel('メイク')).getByTestId('value')).toHaveTextContent('135');
    expect(screen.getAllByTestId('gain')).toHaveLength(6);
  });

  it('画面を作り直しても、ステータスと年数が復元される', async () => {
    const storage = memoryStorage();
    const first = await setup(fakeSupabase(storage));
    await spinTimes(first.user, 2);
    first.unmount();

    await setup(fakeSupabase(storage));
    expect(within(panel('スキンケア')).getByTestId('value')).toHaveTextContent('395');
    expect(screen.getByTestId('period')).toHaveTextContent('3年目');
    expect(spinButton()).toBeEnabled();
  });

  it('DB に接続できないときは端末内に保存して遊べ、その旨を表示する', async () => {
    const broken: Backend = {
      ...fakeSupabase(),
      menu: { fetchCategories: () => Promise.reject(new Error('network down')) },
    };
    const { user } = await setup(broken);

    expect(screen.getByText(/この端末内に保存して遊んでいます（network down）/)).toBeInTheDocument();
    expect(screen.getByTestId('data-source')).toHaveTextContent('この端末内');
    await user.click(spinButton());
    expect(screen.getAllByTestId('gain')).toHaveLength(6);
  });

  it('保存に失敗したら、エラーを表示して状態を進めない', async () => {
    const backend = fakeSupabase();
    const failing: Backend = {
      ...backend,
      game: { ...backend.game, saveSpin: () => Promise.reject(new Error('save failed')) },
    };
    const { user } = await setup(failing);
    await user.click(spinButton());

    expect(screen.getByRole('alert')).toHaveTextContent('save failed');
    expect(within(panel('スキンケア')).getByTestId('value')).toHaveTextContent('5');
    expect(screen.getByTestId('period')).toHaveTextContent('1年目');
    expect(screen.queryAllByTestId('gain')).toHaveLength(0);
    expect(spinButton()).toBeEnabled();
  });

  it('保存済みの state が壊れていても、新しく始められる', async () => {
    const storage = memoryStorage({ [LOCAL_GAME_KEY]: 'not json' });
    await setup({ ...createLocalBackend(storage), game: createLocalGameRepository(storage) });
    expect(within(panel('スキンケア')).getByTestId('value')).toHaveTextContent('5');
  });

  it('回すと総合値と同世代順位が更新され、前回からの伸びが表示される', async () => {
    const { user } = await setup();
    expect(screen.getByTestId('total')).toHaveTextContent('30');
    expect(screen.getByTestId('peer-rank')).toHaveTextContent(`${peerRank(30, 0).toLocaleString('ja-JP')}位`);

    await user.click(spinButton());
    // 200 + 96 + 135 × 4 = 836
    expect(screen.getByTestId('total')).toHaveTextContent('836');
    expect(screen.getByTestId('total-diff')).toHaveTextContent('↑ +806');
    expect(screen.getByTestId('peer-rank')).toHaveTextContent(`${peerRank(836, 1).toLocaleString('ja-JP')}位`);
    expect(screen.getByTestId('rank-diff')).toHaveTextContent('位アップ');
  });
});

describe('第 4 週の受入基準（1 回転 = 1 年・連続スピン・成長ログ）', () => {
  it('1. 「回す」を押すたびに待ちなしで続けて回せ、リアルアクションの完了／スキップは出ない', async () => {
    const { user } = await setup();
    await user.click(spinButton());
    expect(spinButton()).toBeEnabled();
    await user.click(spinButton());
    expect(within(panel('スキンケア')).getByTestId('value')).toHaveTextContent('395');

    expect(screen.queryByRole('button', { name: '完了' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'スキップ' })).not.toBeInTheDocument();
    expect(screen.queryByText(/リアル垢抜けアクション/)).not.toBeInTheDocument();
    expect(screen.queryByText(/虹UP/)).not.toBeInTheDocument();
  });

  it('2. 上部は「1年目」と 4 段階の進行バーで、1 回ごとに 1 年・1 マス進む（季節は出ない）', async () => {
    const { user } = await setup();
    const bar = screen.getByRole('progressbar', { name: '卒業までの進み具合' });
    expect(screen.getByTestId('period')).toHaveTextContent('1年目');
    expect(bar).toHaveAttribute('aria-valuenow', '0');
    expect(bar).toHaveAttribute('aria-valuemax', '4');
    expect(screen.queryByText(/[春夏秋冬]/)).not.toBeInTheDocument();

    for (const [i, label] of ['2年目', '3年目', '4年目'].entries()) {
      await user.click(spinButton());
      expect(screen.getByTestId('period')).toHaveTextContent(label);
      expect(bar).toHaveAttribute('aria-valuenow', String(i + 1));
    }
  });

  it('3. 成長ログに、その年いちばん伸びたステータスのストーリーとランクアップが出る（古い順）', async () => {
    const { user } = await setup();
    await spinTimes(user, 2);
    const items = within(screen.getByRole('list', { name: 'ログ' })).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('1年目：スキンケアが軌道に乗り、肌の透明感がアップした！');
    expect(items[0]).toHaveTextContent('ランクアップ');
    expect(within(items[0] ?? document.body).getByText('スキンケア→C')).toBeInTheDocument();
    expect(within(items[0] ?? document.body).getByText('ヘア→E')).toBeInTheDocument();
    expect(items[1]).toHaveTextContent('2年目：保湿と日焼け止めが習慣になり、肌荒れしにくくなった！');
    expect(within(items[1] ?? document.body).getByText('スキンケア→A')).toBeInTheDocument();
  });

  it('4. 4 回目で卒業し、回せなくなって卒業カードが出る。リロードしても卒業のまま', async () => {
    const storage = memoryStorage();
    const first = await setup(fakeSupabase(storage));
    await spinTimes(first.user, 4);

    expect(screen.getByTestId('period')).toHaveTextContent('卒業！');
    expect(screen.getByRole('progressbar', { name: '卒業までの進み具合' })).toHaveAttribute('aria-valuenow', '4');
    expect(screen.queryByRole('button', { name: '回す' })).not.toBeInTheDocument();
    const card = screen.getByRole('region', { name: '卒業' });
    expect(card).toHaveTextContent('卒業おめでとう！');
    // 785・369・525 × 4 → A 以上は 6 個
    expect(within(card).getByTestId('graduation-summary')).toHaveTextContent('A 以上 6 個');
    expect(screen.getByRole('list', { name: 'ログ' })).toHaveTextContent('4年目：');
    expect(screen.getByRole('list', { name: 'ログ' })).toHaveTextContent('🎓 卒業！');
    first.unmount();

    await setup(fakeSupabase(storage));
    expect(screen.getByTestId('period')).toHaveTextContent('卒業！');
    expect(screen.getByRole('button', { name: /もう一度入学する/ })).toBeEnabled();
  });

  it('5. 「もう一度入学する」で 2 周目の 1 年目から新しく始まる', async () => {
    const { user } = await setup();
    await spinTimes(user, 4);
    await user.click(screen.getByRole('button', { name: /もう一度入学する/ }));

    expect(screen.getByTestId('period')).toHaveTextContent('1年目');
    expect(screen.getByText('2周目')).toBeInTheDocument();
    expect(within(panel('スキンケア')).getByTestId('value')).toHaveTextContent('5');
    expect(screen.queryByRole('list', { name: 'ログ' })).not.toBeInTheDocument();
    expect(spinButton()).toBeEnabled();
    await user.click(spinButton());
    expect(screen.getByTestId('period')).toHaveTextContent('2年目');
  });

  it('入学し直しの保存に失敗したら、エラーを表示して卒業のまま', async () => {
    const backend = fakeSupabase();
    const failing: Backend = {
      ...backend,
      game: { ...backend.game, startNewCycle: () => Promise.reject(new Error('restart failed')) },
    };
    const { user } = await setup(failing);
    await spinTimes(user, 4);
    await user.click(screen.getByRole('button', { name: /もう一度入学する/ }));

    expect(screen.getByRole('alert')).toHaveTextContent('restart failed');
    expect(screen.getByTestId('period')).toHaveTextContent('卒業！');
  });
});

/** 呼ばれた効果音・BGM を記録する偽物 */
function recordingSound() {
  const calls: string[] = [];
  const player: SoundPlayer = {
    unlock: () => calls.push('unlock'),
    startSpin: () => calls.push('startSpin'),
    revealSpin: (rarities, rankUp) => calls.push(`reveal:${rarities.join(',')}:${rankUp ? 'rankUp' : 'noRankUp'}`),
    toggledOn: () => calls.push('toggledOn'),
    startBgm: () => calls.push('startBgm'),
    stopBgm: () => calls.push('stopBgm'),
  };
  return { player, calls };
}

/** BGM を OFF にした設定（効果音だけを確かめるとき） */
const bgmOff = () => memoryStorage({ [BGM_SETTING_KEY]: 'off' });

describe('効果音', () => {
  const sixRainbow = 'rainbow,rainbow,rainbow,rainbow,rainbow,rainbow';

  it('回す → スタート音、結果 → 6 マスの停止音（レアリティつき）とランクアップのファンファーレ', async () => {
    const { player, calls } = recordingSound();
    const { user } = await setup(fakeSupabase(), { sound: player, settingsStorage: bgmOff() });
    expect(calls).toEqual([]);

    await user.click(spinButton());
    expect(calls).toEqual(['unlock', 'startSpin', `reveal:${sixRainbow}:rankUp`]);
  });

  it('OFF にすると鳴らさず、設定が端末に保存されて次に開いたときも OFF', async () => {
    const storage = bgmOff();
    const { player, calls } = recordingSound();
    const first = await setup(fakeSupabase(), { sound: player, settingsStorage: storage });
    const toggle = screen.getByRole('button', { name: '効果音' });
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(toggle).toHaveTextContent('効果音 ON');

    await first.user.click(toggle);
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    expect(storage.data.get(SOUND_SETTING_KEY)).toBe('off');
    await first.user.click(spinButton());
    expect(calls).toEqual([]);
    first.unmount();

    await setup(fakeSupabase(), { sound: player, settingsStorage: storage });
    expect(screen.getByRole('button', { name: '効果音' })).toHaveTextContent('効果音 OFF');
  });

  it('ON に戻すと確認音が鳴る', async () => {
    const { player, calls } = recordingSound();
    const storage = memoryStorage({ [SOUND_SETTING_KEY]: 'off', [BGM_SETTING_KEY]: 'off' });
    const { user } = await setup(fakeSupabase(), { sound: player, settingsStorage: storage });
    await user.click(screen.getByRole('button', { name: '効果音' }));
    expect(calls).toEqual(['unlock', 'toggledOn']);
    expect(storage.data.get(SOUND_SETTING_KEY)).toBe('on');
  });

  it('保存に失敗した回は停止音を鳴らさない', async () => {
    const { player, calls } = recordingSound();
    const backend = fakeSupabase();
    const failing: Backend = { ...backend, game: { ...backend.game, saveSpin: () => Promise.reject(new Error('x')) } };
    const { user } = await setup(failing, { sound: player, settingsStorage: bgmOff() });
    await user.click(spinButton());
    expect(calls.some((c) => c.startsWith('reveal'))).toBe(false);
  });
});

describe('BGM', () => {
  it('既定は ON。開いただけでは流れず、画面を最初にクリックしたときに 1 回だけ流し始める', async () => {
    const { player, calls } = recordingSound();
    const { user } = await setup(fakeSupabase(), { sound: player, settingsStorage: memoryStorage() });
    const toggle = screen.getByRole('button', { name: 'BGM' });
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(toggle).toHaveTextContent('BGM ON');
    expect(calls).toEqual([]);

    await user.click(screen.getByRole('heading', { name: '垢抜けスロット' }));
    expect(calls).toEqual(['unlock', 'startBgm']);
    await user.click(spinButton());
    expect(calls.filter((c) => c === 'startBgm')).toHaveLength(1);
  });

  it('効果音が OFF でも BGM は流れる', async () => {
    const { player, calls } = recordingSound();
    const storage = memoryStorage({ [SOUND_SETTING_KEY]: 'off' });
    const { user } = await setup(fakeSupabase(), { sound: player, settingsStorage: storage });
    await user.click(spinButton());
    expect(calls).toEqual(['unlock', 'startBgm']);
  });

  it('OFF にすると止まり、設定が端末に保存されて、次に開いたときはクリックしても流れない', async () => {
    const storage = memoryStorage();
    const { player, calls } = recordingSound();
    const first = await setup(fakeSupabase(), { sound: player, settingsStorage: storage });
    await first.user.click(screen.getByRole('button', { name: 'BGM' }));
    expect(calls.at(-1)).toBe('stopBgm');
    expect(screen.getByRole('button', { name: 'BGM' })).toHaveTextContent('BGM OFF');
    expect(storage.data.get(BGM_SETTING_KEY)).toBe('off');
    first.unmount();

    calls.length = 0;
    const second = await setup(fakeSupabase(), { sound: player, settingsStorage: storage });
    expect(screen.getByRole('button', { name: 'BGM' })).toHaveAttribute('aria-pressed', 'false');
    await second.user.click(screen.getByRole('heading', { name: '垢抜けスロット' }));
    expect(calls).not.toContain('startBgm');
  });

  it('OFF から BGM ボタンで ON にすると、その場で流れ始める', async () => {
    const { player, calls } = recordingSound();
    const storage = memoryStorage({ [BGM_SETTING_KEY]: 'off' });
    const { user } = await setup(fakeSupabase(), { sound: player, settingsStorage: storage });
    await user.click(screen.getByRole('button', { name: 'BGM' }));
    expect(calls).toContain('startBgm');
    expect(calls.at(-1)).toBe('startBgm');
    expect(storage.data.get(BGM_SETTING_KEY)).toBe('on');
  });
});
