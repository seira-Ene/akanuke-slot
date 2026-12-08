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
 * - 毎回: 全マス RAINBOW +36（得意 ×1.5 → 54、苦手 ×0.7 → 25）。いちばん伸びるのはスキンケア
 *   1 回目（2 歳）→ スキンケア 59(F)、ヘア 30(G)、他 41(F)／2 回目（4 歳）→ 113(E)、55(F)、77(E)
 *   15 回目（30 歳ゴール）→ 815(S)、380(A)、545(S)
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

    expect(within(panel('スキンケア')).getByTestId('gain')).toHaveTextContent('+54RAINBOW');
    expect(within(panel('スキンケア')).getByTestId('value')).toHaveTextContent('59');
    expect(within(panel('スキンケア')).getByTestId('rank')).toHaveTextContent('F');
    expect(within(panel('ヘア')).getByTestId('gain')).toHaveTextContent('+25');
    expect(within(panel('ヘア')).getByTestId('rank')).toHaveTextContent('G');
    expect(within(panel('メイク')).getByTestId('value')).toHaveTextContent('41');
    expect(screen.getAllByTestId('gain')).toHaveLength(6);
  });

  it('画面を作り直しても、ステータスと年齢が復元される', async () => {
    const storage = memoryStorage();
    const first = await setup(fakeSupabase(storage));
    await spinTimes(first.user, 2);
    first.unmount();

    await setup(fakeSupabase(storage));
    expect(within(panel('スキンケア')).getByTestId('value')).toHaveTextContent('113');
    expect(screen.getByTestId('period')).toHaveTextContent('4歳（乳幼児）');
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
    expect(screen.getByTestId('period')).toHaveTextContent('0歳（乳幼児）');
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
    // 59 + 30 + 41 × 4 = 253
    expect(screen.getByTestId('total')).toHaveTextContent('253');
    expect(screen.getByTestId('total-diff')).toHaveTextContent('↑ +223');
    expect(screen.getByTestId('peer-rank')).toHaveTextContent(`${peerRank(253, 1).toLocaleString('ja-JP')}位`);
    expect(screen.getByTestId('rank-diff')).toHaveTextContent('位アップ');
  });

  it('「回す」を押すたびに待ちなしで続けて回せ、リアルアクションの完了／スキップは出ない', async () => {
    const { user } = await setup();
    await user.click(spinButton());
    expect(spinButton()).toBeEnabled();
    await user.click(spinButton());
    expect(within(panel('スキンケア')).getByTestId('value')).toHaveTextContent('113');
    expect(screen.queryByRole('button', { name: '完了' })).not.toBeInTheDocument();
    expect(screen.queryByText(/リアル垢抜けアクション/)).not.toBeInTheDocument();
  });
});

describe('0 歳〜30 歳の人生（2 回目のピボットの受入基準）', () => {
  it('1. 0 歳（乳幼児）から始まり、1 回ごとに 2 歳進んでライフステージが変わる。進行バーは 15 段階', async () => {
    const { user } = await setup();
    const bar = screen.getByRole('progressbar', { name: '30歳までの進み具合' });
    expect(screen.getByTestId('period')).toHaveTextContent('0歳（乳幼児）');
    expect(bar).toHaveAttribute('aria-valuenow', '0');
    expect(bar).toHaveAttribute('aria-valuemax', '15');

    for (const [i, label] of ['2歳（乳幼児）', '4歳（乳幼児）', '6歳（小学生）'].entries()) {
      await user.click(spinButton());
      expect(screen.getByTestId('period')).toHaveTextContent(label);
      expect(bar).toHaveAttribute('aria-valuenow', String(i + 1));
      expect(bar).toHaveAttribute('aria-valuetext', `${(i + 1) * 2}歳`);
    }
  });

  it('2. 成長ログに、年齢と年代・いちばん伸びたステータスに合ったストーリーとランクアップが出る（古い順）', async () => {
    const { user } = await setup();
    await spinTimes(user, 3);
    const items = within(screen.getByRole('list', { name: 'ログ' })).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent('2歳：ママに保湿してもらい、もちもちの赤ちゃん肌に！');
    expect(within(items[0] ?? document.body).getByText('スキンケア→F')).toBeInTheDocument();
    expect(within(items[0] ?? document.body).queryByText(/ヘア→/)).not.toBeInTheDocument();
    expect(items[1]).toHaveTextContent('4歳：日焼け止めを塗ってもらい、元気に外遊びを楽しんだ！');
    expect(within(items[1] ?? document.body).getByText('ヘア→F')).toBeInTheDocument();
    expect(items[2]).toHaveTextContent('6歳：顔を自分で洗う習慣が身についた！');
  });

  it('3. 15 回目で 30 歳のゴールになり、回せなくなってゴールのカードが出る。リロードしてもゴールのまま', async () => {
    const storage = memoryStorage();
    const first = await setup(fakeSupabase(storage));
    await spinTimes(first.user, 15);

    expect(screen.getByTestId('period')).toHaveTextContent('30歳（ゴール！）');
    expect(screen.getByRole('progressbar', { name: '30歳までの進み具合' })).toHaveAttribute('aria-valuenow', '15');
    expect(screen.queryByRole('button', { name: '回す' })).not.toBeInTheDocument();
    const card = screen.getByRole('region', { name: 'ゴール' });
    expect(card).toHaveTextContent('30歳、おめでとう！');
    // 815・380・545 × 4 → A 以上は 6 個
    expect(within(card).getByTestId('goal-summary')).toHaveTextContent('A 以上 6 個');
    const log = screen.getByRole('list', { name: 'ログ' });
    expect(within(log).getAllByRole('listitem')).toHaveLength(16);
    expect(log).toHaveTextContent('30歳：年齢に合わせたケアを取り入れ、肌にハリが出てきた！');
    expect(log).toHaveTextContent('🎉 30歳、ゴール！');
    first.unmount();

    await setup(fakeSupabase(storage));
    expect(screen.getByTestId('period')).toHaveTextContent('30歳（ゴール！）');
    expect(screen.getByRole('button', { name: /もう一度人生を始める/ })).toBeEnabled();
  }, 30_000);

  it('4. 「もう一度人生を始める」で 2 周目の 0 歳から新しく始まる', async () => {
    const { user } = await setup();
    await spinTimes(user, 15);
    await user.click(screen.getByRole('button', { name: /もう一度人生を始める/ }));

    expect(screen.getByTestId('period')).toHaveTextContent('0歳（乳幼児）');
    expect(screen.getByText('2周目')).toBeInTheDocument();
    expect(within(panel('スキンケア')).getByTestId('value')).toHaveTextContent('5');
    expect(screen.queryByRole('list', { name: 'ログ' })).not.toBeInTheDocument();
    await user.click(spinButton());
    expect(screen.getByTestId('period')).toHaveTextContent('2歳（乳幼児）');
  }, 30_000);

  it('始め直しの保存に失敗したら、エラーを表示してゴールのまま', async () => {
    const backend = fakeSupabase();
    const failing: Backend = {
      ...backend,
      game: { ...backend.game, startNewCycle: () => Promise.reject(new Error('restart failed')) },
    };
    const { user } = await setup(failing);
    await spinTimes(user, 15);
    await user.click(screen.getByRole('button', { name: /もう一度人生を始める/ }));

    expect(screen.getByRole('alert')).toHaveTextContent('restart failed');
    expect(screen.getByTestId('period')).toHaveTextContent('30歳（ゴール！）');
  }, 30_000);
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
