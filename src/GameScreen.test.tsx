import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SoundPlayer } from './audio/soundPlayer';
import { BGM_SETTING_KEY, SOUND_SETTING_KEY } from './audio/soundSetting';
import { createLocalBackend, type Backend } from './data/backend';
import { createLocalGameRepository, LOCAL_GAME_KEY, type KeyValueStorage } from './data/gameRepository';
import { peerRank } from './domain/ranking';
import type { Rng } from './domain/types';
import type { AnimationMode } from './effects/timeline';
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

/**
 * 画面を開いて読み込みを待つ。演出は既定で instant（待ちなし）にして、結果とお祝いがすぐ出るようにする。
 * 通常の速さ（full）の演出は、下の「演出の時間割り」で偽のタイマーを使って確かめる。
 */
async function setup(
  backend: Backend = fakeSupabase(),
  extra: { sound?: SoundPlayer; settingsStorage?: KeyValueStorage; rng?: Rng; animation?: AnimationMode } = {},
) {
  const user = userEvent.setup();
  const utils = render(
    <GameScreen backend={backend} fallback={createLocalBackend(memoryStorage())} rng={zero} animation="instant" {...extra} />,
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
    // 3 回分のストーリーと、6 歳（小学生）のデビューイベント
    expect(items).toHaveLength(4);
    expect(items[0]).toHaveTextContent('2歳：ママに保湿してもらい、もちもちの赤ちゃん肌に！');
    expect(within(items[0] ?? document.body).getByText('スキンケア→F')).toBeInTheDocument();
    expect(within(items[0] ?? document.body).queryByText(/ヘア→/)).not.toBeInTheDocument();
    expect(items[1]).toHaveTextContent('4歳：日焼け止めを塗ってもらい、元気に外遊びを楽しんだ！');
    expect(within(items[1] ?? document.body).getByText('ヘア→F')).toBeInTheDocument();
    expect(items[2]).toHaveTextContent('6歳：顔を自分で洗う習慣が身についた！');
  });

  it('3. 15 回目で 30 歳のゴールになり、回せなくなってリザルトが出る。リロードしてもゴールのまま', async () => {
    const storage = memoryStorage();
    const first = await setup(fakeSupabase(storage));
    await spinTimes(first.user, 15);

    expect(screen.getByTestId('period')).toHaveTextContent('30歳（ゴール！）');
    expect(screen.getByRole('progressbar', { name: '30歳までの進み具合' })).toHaveAttribute('aria-valuenow', '15');
    expect(screen.queryByRole('button', { name: '回す' })).not.toBeInTheDocument();
    const card = screen.getByRole('region', { name: 'リザルト' });
    // 815・380・545 × 4 → S は 5 個、A 以上は 6 個
    expect(within(card).getByTestId('result-summary')).toHaveTextContent('5 ／ 6');
    const log = screen.getByRole('list', { name: 'ログ' });
    // ストーリー 15 件 + デビュー 5 件（6・12・16・18・22 歳）+ ゴール 1 件
    expect(within(log).getAllByRole('listitem')).toHaveLength(21);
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

describe('豪華演出（instant：待ちなしでも結果とお祝いが出る）', () => {
  it('虹が 2 マス以上の回は、カットイン（年代の台詞）・紙吹雪・画面シェイクが出て、レインボーのマスが七色に光る', async () => {
    const { user } = await setup();
    await user.click(spinButton());

    const cutIn = screen.getByTestId('cut-in');
    expect(cutIn).toHaveAttribute('data-kind', 'rainbow');
    expect(cutIn).toHaveTextContent('✨ 奇跡の垢抜け覚醒!! ✨');
    expect(cutIn).toHaveTextContent('ご近所で評判のかわいさに！');
    expect(screen.getByTestId('confetti')).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveAttribute('data-shake', 'true');
    // シェイク（transform）の影響で画面の外にずれないよう、カットインと紙吹雪は main の外に置く
    expect(screen.getByRole('main')).not.toContainElement(cutIn);
    expect(screen.getByRole('main')).not.toContainElement(screen.getByTestId('confetti'));
    expect(panel('スキンケア')).toHaveAttribute('data-glow', 'rainbow');
    expect(screen.queryAllByTestId('reel')).toHaveLength(0);
  });

  it('ゴールドのマスは黄金に光るが、カットイン・紙吹雪・シェイクは出ない', async () => {
    // 0.1：全マス GOLD。合計 +148 で大成長の基準（160）に届かない
    const { user } = await setup(fakeSupabase(), { rng: () => 0.1 });
    await user.click(spinButton());

    for (const p of within(screen.getByRole('list', { name: 'ステータス' })).getAllByRole('listitem')) {
      expect(p).toHaveAttribute('data-glow', 'gold');
    }
    expect(screen.queryByTestId('cut-in')).not.toBeInTheDocument();
    expect(screen.queryByTestId('confetti')).not.toBeInTheDocument();
    expect(screen.getByRole('main')).not.toHaveAttribute('data-shake');
  });

  it('ランクが上がったマスだけ、ランク文字が跳ねて「RANK UP!」のバッジが出る', async () => {
    const { user } = await setup();
    await user.click(spinButton());
    // スキンケア 5→59（G→F）、ヘア 5→30（G のまま）
    expect(within(panel('スキンケア')).getByTestId('rank-up')).toHaveTextContent('RANK UP!');
    expect(within(panel('ヘア')).queryByTestId('rank-up')).not.toBeInTheDocument();
  });

  it('6 歳（小学生）になった回は、成長ログにデビューイベントのカードが出て、進行バーが光る', async () => {
    const { user } = await setup();
    await spinTimes(user, 2);
    expect(screen.queryByTestId('debut-card')).not.toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: '30歳までの進み具合' })).not.toHaveAttribute('data-flash');

    await user.click(spinButton());
    const card = screen.getByTestId('debut-card');
    expect(card).toHaveTextContent('✨ デビューイベント達成');
    expect(card).toHaveTextContent('🎒 小学校デビュー！');
    expect(card).toHaveTextContent('ピカピカのランドセル姿で、入学式の主役になった！');
    expect(screen.getByRole('progressbar', { name: '30歳までの進み具合' })).toHaveAttribute('data-flash', 'true');

    // 次の回（8 歳）は節目ではないので光らない
    await user.click(spinButton());
    expect(screen.getByRole('progressbar', { name: '30歳までの進み具合' })).not.toHaveAttribute('data-flash');
    expect(screen.getAllByTestId('debut-card')).toHaveLength(1);
  });

  it('S ランクに届いた回は、虹より優先して S 到達のカットインが出る', async () => {
    const { user } = await setup();
    await spinTimes(user, 7);
    expect(screen.getByTestId('cut-in')).toHaveAttribute('data-kind', 'rainbow');
    // 8 回目：スキンケア 383 → 437（S）
    await user.click(spinButton());
    const cutIn = screen.getByTestId('cut-in');
    expect(cutIn).toHaveAttribute('data-kind', 'rankS');
    expect(cutIn).toHaveTextContent('👑 Sランク到達!! 👑');
    expect(cutIn).toHaveTextContent('スキンケアを極めた！');
  });

  it('カットインはタップで閉じられる（演出スキップ）', async () => {
    const { user } = await setup();
    await user.click(spinButton());
    await user.click(screen.getByTestId('cut-in'));
    expect(screen.queryByTestId('cut-in')).not.toBeInTheDocument();
    expect(screen.queryByTestId('confetti')).not.toBeInTheDocument();
    expect(screen.getAllByTestId('gain')).toHaveLength(6);
  });

  it('30 歳のゴールで、金枠のリザルトに最終称号・★・30 年の振り返りと「もう一度人生を始める」が出る', async () => {
    const { user } = await setup();
    await spinTimes(user, 15);

    expect(screen.getByTestId('cut-in')).toHaveAttribute('data-kind', 'goal');
    const card = screen.getByRole('region', { name: 'リザルト' });
    // S が 5 個あるので、順位に関係なく ★5
    expect(within(card).getByTestId('final-title')).toHaveTextContent('『世紀の垢抜け女神』');
    expect(within(card).getByTestId('stars')).toHaveAccessibleName('評価 ★5');
    const message = within(card).getByTestId('life-message');
    expect(message).toHaveTextContent('0歳で生まれてから30年。');
    expect(message).toHaveTextContent('得意のスキンケアをとことん磨き上げ、Sランクまで輝かせた。');
    expect(message).toHaveTextContent('苦手だったヘアもAランクまで克服！');
    expect(message).toHaveTextContent(/同世代10,000人中[\d,]+位、あなただけの垢抜け人生でした。/);
    expect(within(card).getByRole('button', { name: '👶 もう一度人生を始める' })).toBeEnabled();
  }, 30_000);
});

describe('演出の時間割り（full：偽のタイマーで時間を進めて確かめる）', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  /**
   * 読み込みまでは本物のタイマーで待ち、そのあと時間を止める。
   * performance も止めるので、保存にかかった時間は 0 秒 → 最初のマスは 0.45 秒後に止まり、以降 0.11 秒ごと。
   * お祝いは 1.12 秒後、カットインは 2.32 秒後に消える。
   */
  async function setupFull() {
    render(<GameScreen backend={fakeSupabase()} fallback={createLocalBackend(memoryStorage())} rng={zero} animation="full" />);
    await screen.findByRole('list', { name: 'ステータス' });
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'] });
  }

  /** クリックして、保存（Promise）が終わるまで進める */
  async function click(el: HTMLElement) {
    fireEvent.click(el);
    await act(async () => {});
  }

  const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));
  const stoppedCount = () => screen.getAllByTestId('gain').length;

  it('回している間は 6 マスのリールが回り、時間とともに左から 1 マスずつ止まって、最後にカットインが約 1.2 秒出る', async () => {
    await setupFull();
    await click(spinButton());

    expect(screen.getAllByTestId('reel')).toHaveLength(6);
    expect(screen.queryAllByTestId('gain')).toHaveLength(0);
    // 止まるまでは回す前の値
    expect(within(panel('スキンケア')).getByTestId('value')).toHaveTextContent('5');
    expect(screen.getByRole('button', { name: '演出スキップ ▶▶' })).toBeInTheDocument();

    advance(460);
    expect(stoppedCount()).toBe(1);
    expect(within(panel('スキンケア')).getByTestId('value')).toHaveTextContent('59');
    expect(within(panel('ヘア')).getByTestId('reel')).toBeInTheDocument();

    advance(220); // 0.68 秒：3 マス
    expect(stoppedCount()).toBe(3);
    expect(screen.queryByTestId('cut-in')).not.toBeInTheDocument();

    advance(450); // 1.13 秒：全部止まってお祝い
    expect(stoppedCount()).toBe(6);
    expect(screen.queryAllByTestId('reel')).toHaveLength(0);
    expect(screen.getByTestId('cut-in')).toBeInTheDocument();
    expect(screen.getByTestId('confetti')).toBeInTheDocument();
    expect(within(panel('スキンケア')).getByTestId('rank-up')).toBeInTheDocument();

    advance(1100); // 2.23 秒：まだ出ている
    expect(screen.getByTestId('cut-in')).toBeInTheDocument();
    advance(200); // 2.43 秒：消える
    expect(screen.queryByTestId('cut-in')).not.toBeInTheDocument();
    advance(1200); // 3.63 秒：紙吹雪も終わり、スキップボタンが消える
    expect(screen.queryByTestId('confetti')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '演出スキップ ▶▶' })).not.toBeInTheDocument();
  });

  it('「演出スキップ ▶▶」を押すと、残りの演出を飛ばして全部の結果がすぐ出る', async () => {
    await setupFull();
    await click(spinButton());
    advance(460);
    expect(stoppedCount()).toBe(1);

    await click(screen.getByRole('button', { name: '演出スキップ ▶▶' }));
    expect(stoppedCount()).toBe(6);
    expect(screen.queryAllByTestId('reel')).toHaveLength(0);
    expect(within(panel('メイク')).getByTestId('value')).toHaveTextContent('41');
    expect(screen.queryByTestId('cut-in')).not.toBeInTheDocument();
    expect(screen.queryByTestId('confetti')).not.toBeInTheDocument();
    expect(within(panel('スキンケア')).getByTestId('rank-up')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '演出スキップ ▶▶' })).not.toBeInTheDocument();

    // 残っていたタイマーは片づいていて、本来のお祝いの時刻（1.12 秒）を過ぎてもカットインは出ない
    advance(700);
    expect(screen.queryByTestId('cut-in')).not.toBeInTheDocument();
    expect(screen.queryByTestId('confetti')).not.toBeInTheDocument();
  });

  it('演出の途中で次の「回す」を押すと、演出を飛ばしてそのまま次を回す', async () => {
    await setupFull();
    await click(spinButton());
    advance(700);
    expect(stoppedCount()).toBe(3);

    await click(spinButton());
    expect(screen.getByTestId('period')).toHaveTextContent('4歳（乳幼児）');
    // 2 回目の回転中は、1 回目の結果（59）から回る
    expect(screen.getAllByTestId('reel')).toHaveLength(6);
    expect(within(panel('スキンケア')).getByTestId('value')).toHaveTextContent('59');
    // 1 回目の残りのタイマーは片づいていて、2 回目のマスを先に止めたりしない（2 回目の最初の停止は 0.45 秒後）
    advance(400);
    expect(screen.getAllByTestId('reel')).toHaveLength(6);
    expect(screen.queryByTestId('cut-in')).not.toBeInTheDocument();

    advance(730);
    expect(within(panel('スキンケア')).getByTestId('value')).toHaveTextContent('113');
    expect(screen.getAllByTestId('cut-in')).toHaveLength(1);
  });
});

/** 呼ばれた効果音・BGM を記録する偽物 */
function recordingSound() {
  const calls: string[] = [];
  const player: SoundPlayer = {
    unlock: () => calls.push('unlock'),
    startSpin: () => calls.push('startSpin'),
    revealSpin: (rarities, rankUp) => calls.push(`reveal:${rarities.join(',')}:${rankUp ? 'rankUp' : 'noRankUp'}`),
    cutIn: () => calls.push('cutIn'),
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

  it('回す → スタート音、結果 → 6 マスの停止音（レアリティつき）。カットインの回はファンファーレの代わりにカットインの音', async () => {
    const { player, calls } = recordingSound();
    const { user } = await setup(fakeSupabase(), { sound: player, settingsStorage: bgmOff() });
    expect(calls).toEqual([]);

    await user.click(spinButton());
    expect(calls).toEqual(['unlock', 'startSpin', `reveal:${sixRainbow}:noRankUp`, 'cutIn']);
  });

  it('カットインがない回でランクアップしたら、ファンファーレつきの停止音だけ', async () => {
    const { player, calls } = recordingSound();
    // 0.1：全マス GOLD（+24、得意 36・苦手 16）。合計 148 でカットインなし、スキンケアが F に上がる
    const { user } = await setup(fakeSupabase(), { sound: player, settingsStorage: bgmOff(), rng: () => 0.1 });
    await user.click(spinButton());
    expect(calls).toEqual(['unlock', 'startSpin', `reveal:${Array(6).fill('gold').join(',')}:rankUp`]);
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
