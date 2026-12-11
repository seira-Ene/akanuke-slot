import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BgmTrack } from './audio/bgm';
import type { SoundPlayer } from './audio/soundPlayer';
import { BGM_SETTING_KEY, SOUND_SETTING_KEY } from './audio/soundSetting';
import { createLocalBackend, type Backend } from './data/backend';
import { createLocalGameRepository, LOCAL_GAME_KEY, type KeyValueStorage } from './data/gameRepository';
import { ART_KEYS, LOGO_KEYS, type ArtCatalog, type ArtLibrary } from './domain/art';
import { HEROINE_IDS } from './domain/heroine';
import { MONSTER_STORIES } from './domain/story';
import { peerRank } from './domain/ranking';
import { VOICE_LINES } from './domain/result';
import type { Sharer } from './share/sharer';
import type { Rng } from './domain/types';
import type { AnimationMode } from './effects/timeline';
import { GameScreen } from './GameScreen';
import { memoryStorage } from './test/helpers';

/**
 * rng = 常に 0 のとき:
 * - 新規ゲーム: 全ステータス 5、得意 = スキンケア、苦手 = ヘア
 * - 毎回: 全マス RAINBOW +32（得意 ×1.5 → 48、苦手 ×0.7 → 22）。いちばん伸びるのはスキンケア
 *   1 回目（2 歳）→ スキンケア 53(F)、ヘア 27(G)、他 37(F)／2 回目（4 歳）→ 101(E)、49(F)、69(F)
 * - 毎回のスピンのあとで前兆（白のオーラ）に入る（14・15 回目のあとは入らない）→ 2〜14 回目はチャンスゾーン
 * - 特別ミッション：6 歳（3 回目）に発生 → 8 歳で達成（+15）／12 歳 → 14 歳で達成／18 歳 → 22 歳で達成／
 *   22 歳（11 回目）に発生 → 24 歳で達成
 * - 覚醒ゾーンには入らない。30 歳のタイムスリップ抽選は赤（そのままゴール）
 *   15 回目（30 歳ゴール）→ 785(S)、395(A)、545(S)
 * ランクのしきい値は src/domain/rank.ts（F 35・E 75・D 120・C 170・B 230・A 300・S 400）
 */
const zero = () => 0;

/** 結果の乱数の数：新しい人生で 10 個（初期値 6・得意・苦手・ヒロイン 2）、1 回のスピンで 18 個（6 マスの 12 個・前兆・オーラ・PREMIUM・確変・覚醒ゾーン・タイムスリップの抽選） */
const NEW_GAME_DRAWS = 10;
/** 新しい人生の中の位置：以前のモンスター娘ルートの抽選（いまは読み飛ばす。0 歳では隠しルートにならない） */
const MONSTER_DRAW = 8;
const SPIN_DRAWS = 18;
/** そのスピンの中の位置：PREMIUM の抽選と、確変の突入・継続の抽選 */
const PREMIUM_DRAW = 14;
const KAKUHEN_DRAW = 15;
/** そのスピンの中の位置：覚醒ゾーンの突入の抽選と、30 歳のタイムスリップ抽選 */
const AWAKENING_DRAW = 16;
const SLIP_DRAW = 17;

/** rng = 0 のまま、pick が値を返した位置（何回目のスピンの何個目か。どちらも 0 始まり）だけ変える */
function zeroExcept(pick: (spinIndex: number, k: number) => number | null): Rng {
  let i = 0;
  return () => {
    const n = i++;
    if (n < NEW_GAME_DRAWS) return 0;
    return pick(Math.floor((n - NEW_GAME_DRAWS) / SPIN_DRAWS), (n - NEW_GAME_DRAWS) % SPIN_DRAWS) ?? 0;
  };
}

/** rng = 0 のまま、30 歳に届く回（15 回目）のタイムスリップ抽選だけ r にする（0.8：金／0.99：虹） */
const slipAt = (r: number) => zeroExcept((s, k) => (s === 14 && k === SLIP_DRAW ? r : null));

/** rng = 0 のまま、spinIndex 回目（0 始まり）のスピンで覚醒ゾーンの突入が決まる（次の回から 3 回） */
const awakenAfter = (spinIndex: number) => zeroExcept((s, k) => (s === spinIndex && k === AWAKENING_DRAW ? 0.99 : null));

/** rng = 0 のまま、6 歳のデビューに届く回（3 回目）でモンスター娘ルートに分かれる（分かれ道の乱数はタイムスリップと同じ位置） */
const monsterAtSix = (more: (spinIndex: number, k: number) => number | null = () => null) =>
  zeroExcept((s, k) => (s === 2 && k === SLIP_DRAW ? 0.99 : more(s, k)));

/** 1 回目のスピンが PREMIUM（全マス虹なので出してよい回）。PREMIUM の回は必ず確変に突入する */
const premiumFirst = () => zeroExcept((s, k) => (s === 0 && k === PREMIUM_DRAW ? 0.99 : null));

/**
 * 演出の乱数の並び（1 回のスピンで 23 個：プレミアム（今は使わない）・先告知・後告知・化け 12 個・予告・擬似連・ナビ 6 個）。
 * PREMIUM は結果の乱数で決まる（premiumFirst）
 */
interface EffectRolls {
  premium?: number;
  lamp?: number;
  promote?: number;
  disguise?: readonly number[];
  flash?: number;
  pseudo?: number;
  navi?: number;
  /** 溜めの種類と文字（既定 0：確率 100% のもの＝PREMIUM の暗転・ゴールのカーテンだけ出る） */
  buildup?: number;
  buildupText?: number;
  /** ステップアップの段階（既定 0：青のまま） */
  buildupLevel?: number;
}

/**
 * 演出の乱数を固定する（毎回のスピンで同じ並び）。
 * 既定は「静か」：プレミアム・先告知・後告知なし、擬似連なし、ナビなし、予告は表のいちばん弱いもの
 * （rng = 0 の全マス虹（格 3）では青、それ以外はなし）。
 * 最後の 3 個は溜め（buildupOf：種類・文字・段階）。既定では PREMIUM の暗転とゴールのカーテンだけ出る（どちらも確率 100%）
 */
function effectRngOf(r: EffectRolls = {}): Rng {
  const seq = [
    r.premium ?? 0.99,
    r.lamp ?? 0.99,
    r.promote ?? 0.99,
    ...(r.disguise ?? Array<number>(12).fill(0.99)),
    r.flash ?? 0,
    r.pseudo ?? 0,
    ...Array<number>(6).fill(r.navi ?? 0),
    r.buildup ?? 0,
    r.buildupText ?? 0,
    r.buildupLevel ?? 0,
  ];
  let i = 0;
  return () => seq[i++ % seq.length] ?? 0.99;
}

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
  extra: {
    sound?: SoundPlayer;
    settingsStorage?: KeyValueStorage;
    rng?: Rng;
    animation?: AnimationMode;
    effectRng?: Rng;
    sharer?: Sharer;
    art?: ArtLibrary;
  } = {},
) {
  const user = userEvent.setup();
  const utils = render(
    <GameScreen
      backend={backend}
      fallback={createLocalBackend(memoryStorage())}
      rng={zero}
      animation="instant"
      effectRng={effectRngOf()}
      {...extra}
    />,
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

    expect(within(panel('スキンケア')).getByTestId('gain')).toHaveTextContent('+48RAINBOW');
    expect(within(panel('スキンケア')).getByTestId('value')).toHaveTextContent('53');
    expect(within(panel('スキンケア')).getByTestId('rank')).toHaveTextContent('F');
    expect(within(panel('ヘア')).getByTestId('gain')).toHaveTextContent('+22');
    expect(within(panel('ヘア')).getByTestId('rank')).toHaveTextContent('G');
    expect(within(panel('メイク')).getByTestId('value')).toHaveTextContent('37');
    expect(screen.getAllByTestId('gain')).toHaveLength(6);
  });

  it('画面を作り直しても、ステータスと年齢が復元される', async () => {
    const storage = memoryStorage();
    const first = await setup(fakeSupabase(storage));
    await spinTimes(first.user, 2);
    first.unmount();

    await setup(fakeSupabase(storage));
    expect(within(panel('スキンケア')).getByTestId('value')).toHaveTextContent('101');
    expect(screen.getByTestId('period')).toHaveTextContent('4歳（乳幼児）');
    expect(spinButton()).toBeEnabled();
  });

  it('DB に接続できないときは端末内に保存して遊べる。画面にはエラー文を出さず、フッターに「データ：端末保存」とだけ出す', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const broken: Backend = {
      ...fakeSupabase(),
      menu: { fetchCategories: () => Promise.reject(new Error('network down')) },
    };
    const { user } = await setup(broken);

    expect(screen.queryByText(/network down/)).not.toBeInTheDocument();
    expect(screen.queryByText(/接続できなかった/)).not.toBeInTheDocument();
    expect(screen.getByTestId('data-source')).toHaveTextContent('端末保存');
    // くわしい内容は開発者ツールにだけ残す
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('この端末内に保存して遊んでいます'),
      expect.objectContaining({ message: 'network down' }),
    );
    warn.mockRestore();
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
    // 53 + 27 + 37 × 4 = 228
    expect(screen.getByTestId('total')).toHaveTextContent('228');
    expect(screen.getByTestId('total-diff')).toHaveTextContent('↑ +198');
    expect(screen.getByTestId('peer-rank')).toHaveTextContent(`${peerRank(228, 1).toLocaleString('ja-JP')}位`);
    expect(screen.getByTestId('rank-diff')).toHaveTextContent('位アップ');
  });

  it('「回す」を押すたびに待ちなしで続けて回せ、リアルアクションの完了／スキップは出ない', async () => {
    const { user } = await setup();
    await user.click(spinButton());
    expect(spinButton()).toBeEnabled();
    await user.click(spinButton());
    expect(within(panel('スキンケア')).getByTestId('value')).toHaveTextContent('101');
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
    // 3 回分のストーリー、2・3 回目のチャンスゾーン、6 歳（小学生）のデビューイベントと特別ミッションの発生
    expect(items).toHaveLength(7);
    expect(items[0]).toHaveTextContent('2歳：ママに保湿してもらい、もちもちの赤ちゃん肌に！');
    expect(within(items[0] ?? document.body).getByText('スキンケア→F')).toBeInTheDocument();
    expect(within(items[0] ?? document.body).queryByText(/ヘア→/)).not.toBeInTheDocument();
    expect(items[1]).toHaveTextContent('🌀 チャンスゾーン突入！（白のオーラ）');
    expect(items[2]).toHaveTextContent('4歳：日焼け止めを塗ってもらい、元気に外遊びを楽しんだ！');
    expect(within(items[2] ?? document.body).getByText('ヘア→F')).toBeInTheDocument();
    expect(items[4]).toHaveTextContent('6歳：顔を自分で洗う習慣が身についた！');
    expect(items[5]).toHaveTextContent('🎒 小学校デビュー！');
    expect(items[6]).toHaveTextContent('✨ 特別ミッション発生：次の2回以内に、苦手のヘアをランクアップさせよ！');
  });

  it('3. 15 回目で 30 歳のゴールになり、回せなくなってリザルトが出る。リロードしてもゴールのまま', async () => {
    const storage = memoryStorage();
    const first = await setup(fakeSupabase(storage));
    await spinTimes(first.user, 15);

    expect(screen.getByTestId('period')).toHaveTextContent('30歳（ゴール！）');
    expect(screen.getByRole('progressbar', { name: '30歳までの進み具合' })).toHaveAttribute('aria-valuenow', '15');
    expect(screen.queryByRole('button', { name: '回す' })).not.toBeInTheDocument();
    const card = screen.getByRole('region', { name: 'リザルト' });
    // 785・395・545 × 4 → S は 5 個、A 以上は 6 個
    expect(within(card).getByTestId('result-summary')).toHaveTextContent('5 ／ 6');
    const log = screen.getByRole('list', { name: 'ログ' });
    // ストーリー 15 件 + デビュー 5 件（6・12・16・18・22 歳）+ チャンスゾーン 13 件（2〜14 回目）
    // + ミッションの発生 4 件・達成 4 件 + ゴール 1 件
    expect(within(log).getAllByRole('listitem')).toHaveLength(42);
    expect(within(log).getAllByTestId('log-success')).toHaveLength(4);
    expect(within(log).queryByTestId('log-failure')).not.toBeInTheDocument();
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

  it('マスの色は値で決まる：+0〜9 は青、+10〜19 は赤（どちらも NORMAL）', async () => {
    // 0.5：得意はファッション・苦手はメイク。全マスでノーマル（+12）を引き、苦手のメイクは ×0.7 で +8（青）、得意のファッションは ×1.5 で +18（赤）
    const { user } = await setup(fakeSupabase(), { rng: () => 0.5 });
    await user.click(spinButton());
    expect(within(panel('メイク')).getByTestId('gain')).toHaveAttribute('data-tone', 'blue');
    expect(within(panel('メイク')).getByTestId('gain')).toHaveTextContent('+8NORMAL');
    expect(within(panel('ファッション')).getByTestId('gain')).toHaveAttribute('data-tone', 'red');
    expect(within(panel('ファッション')).getByTestId('gain')).toHaveTextContent('+18NORMAL');
    expect(within(panel('スキンケア')).getByTestId('gain')).toHaveAttribute('data-tone', 'red');
  });

  it('ゴールドのマスは黄金に光るが、カットイン・紙吹雪・シェイクは出ない。色は値で決まる（+10〜19 は赤）', async () => {
    // 0.1：ゴールドを引く（+20）。得意のスキンケアだけノーマルを引いて ×1.5 で +13（赤）、苦手のヘアはゴールドでも ×0.7 で +14（赤）。
    // 虹のマスがなく、合計も大成長の基準（160）に届かない
    let i = 0;
    const { user } = await setup(fakeSupabase(), { rng: () => (i++ === NEW_GAME_DRAWS ? 0.5 : 0.1) });
    await user.click(spinButton());

    for (const name of ['メイク', 'ファッション', 'ボディ', '生活習慣']) {
      expect(panel(name)).toHaveAttribute('data-glow', 'gold');
      expect(within(panel(name)).getByTestId('gain')).toHaveAttribute('data-tone', 'gold');
    }
    expect(within(panel('スキンケア')).getByTestId('gain')).toHaveAttribute('data-tone', 'red');
    expect(within(panel('スキンケア')).getByTestId('gain')).toHaveTextContent('+13NORMAL');
    expect(panel('ヘア')).not.toHaveAttribute('data-glow');
    expect(within(panel('ヘア')).getByTestId('gain')).toHaveAttribute('data-tone', 'red');
    expect(within(panel('ヘア')).getByTestId('gain')).toHaveTextContent('+14NORMAL');
    expect(screen.queryByTestId('cut-in')).not.toBeInTheDocument();
    expect(screen.queryByTestId('confetti')).not.toBeInTheDocument();
    expect(screen.getByRole('main')).not.toHaveAttribute('data-shake');
  });

  it('ランクが上がったマスだけ、ランク文字が跳ねて「RANK UP!」のバッジが出る', async () => {
    const { user } = await setup();
    await user.click(spinButton());
    // スキンケア 5→54（G→F）、ヘア 5→28（G のまま）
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
    // 8 回目：スキンケア 378 → 427（S）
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
    // 総合値 3,360 は ★10 のしきい値をこえる
    expect(within(card).getByTestId('final-title')).toHaveTextContent('『頂点に立つ伝説の垢抜け女神』');
    expect(within(card).getByTestId('stars')).toHaveAccessibleName('評価 ★10（10 段階）');
    const message = within(card).getByTestId('life-message');
    expect(message).toHaveTextContent('0歳で生まれてから30年。');
    expect(message).toHaveTextContent('得意のスキンケアをとことん磨き上げ、Sランクまで輝かせた。');
    expect(message).toHaveTextContent('苦手だったヘアもAランクまで克服！');
    expect(message).toHaveTextContent(/同世代100万人中[\d,]+位、あなただけの垢抜け人生でした。/);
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
  async function setupFull(effect: EffectRolls = {}, backend: Backend = fakeSupabase(), rng: Rng = zero) {
    render(
      <GameScreen
        backend={backend}
        fallback={createLocalBackend(memoryStorage())}
        rng={rng}
        animation="full"
        effectRng={effectRngOf(effect)}
      />,
    );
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

  it('回している間は 6 マスのリールが回り、時間とともに左から 1 マスずつ止まって、最後にカットインが約 2.6 秒出る（読める長さ）', async () => {
    await setupFull();
    await click(spinButton());

    expect(screen.getAllByTestId('reel')).toHaveLength(6);
    expect(screen.queryAllByTestId('gain')).toHaveLength(0);
    // 止まるまでは回す前の値
    expect(within(panel('スキンケア')).getByTestId('value')).toHaveTextContent('5');
    expect(screen.getByRole('button', { name: '演出スキップ ▶▶' })).toBeInTheDocument();

    advance(460);
    expect(stoppedCount()).toBe(1);
    expect(within(panel('スキンケア')).getByTestId('value')).toHaveTextContent('53');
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

    advance(2400); // 3.53 秒：まだ出ている（画像・ロゴ・キメ台詞を読める）
    expect(screen.getByTestId('cut-in')).toBeInTheDocument();
    advance(300); // 3.83 秒：消える
    expect(screen.queryByTestId('cut-in')).not.toBeInTheDocument();
    advance(400); // 4.23 秒：紙吹雪も終わり、スキップボタンが消える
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
    expect(within(panel('メイク')).getByTestId('value')).toHaveTextContent('37');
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
    // 2 回目の回転中は、1 回目の結果（54）から回る
    expect(screen.getAllByTestId('reel')).toHaveLength(6);
    expect(within(panel('スキンケア')).getByTestId('value')).toHaveTextContent('53');
    // 2 回目は白オーラのチャンスゾーン（1 回目で前兆に入った）。赤オーラではないので、シャッター（全画面）は出ずにそのまま回る
    expect(screen.queryByTestId('shutter')).not.toBeInTheDocument();
    expect(screen.getByTestId('stage-label')).toHaveAttribute('data-stage', 'chance');
    // 1 回目の残りのタイマーは片づいていて、2 回目のマスを先に止めたりしない（2 回目の最初の停止は 0.45 秒後）
    advance(400);
    expect(screen.getAllByTestId('reel')).toHaveLength(6);
    expect(screen.queryByTestId('cut-in')).not.toBeInTheDocument();

    advance(730); // 1.13 秒：全部止まってお祝い
    expect(within(panel('スキンケア')).getByTestId('value')).toHaveTextContent('101');
    expect(screen.getAllByTestId('cut-in')).toHaveLength(1);
  });

  const logSection = () => screen.getByRole('region', { name: '成長ログ' });

  it('ネタバレ防止：総合値・順位・成長ログは、6 マスが全部止まってお祝いが出るまで回す前のまま。そのあとでまとめて更新する', async () => {
    await setupFull();
    expect(screen.getByTestId('total')).toHaveTextContent('30');
    await click(spinButton());

    // 回している間と、止まっている途中は回す前の値（↑ の差分もログの新しい行も出ない）
    expect(screen.getByTestId('total')).toHaveTextContent('30');
    expect(screen.getByTestId('peer-rank')).toHaveTextContent(`${peerRank(30, 0).toLocaleString('ja-JP')}位`);
    expect(screen.getByTestId('total-diff')).toHaveTextContent('');
    expect(logSection()).not.toHaveTextContent('2歳：');
    advance(950); // 0.95 秒：5 マスまで止まっている
    expect(stoppedCount()).toBe(5);
    expect(screen.getByTestId('total')).toHaveTextContent('30');
    expect(screen.getByTestId('rank-diff')).toHaveTextContent('');
    expect(logSection()).not.toHaveTextContent('2歳：');

    advance(80); // 1.03 秒：6 マス目も止まったが、お祝いの前なのでまだ
    expect(stoppedCount()).toBe(6);
    expect(screen.getByTestId('total')).toHaveTextContent('30');
    advance(100); // 1.13 秒：お祝い → まとめて更新
    expect(screen.getByTestId('total')).toHaveTextContent('228');
    expect(screen.getByTestId('total-diff')).toHaveTextContent('↑ +198');
    expect(screen.getByTestId('peer-rank')).toHaveTextContent(`${peerRank(228, 1).toLocaleString('ja-JP')}位`);
    expect(screen.getByTestId('rank-diff')).toHaveTextContent('位アップ');
    expect(logSection()).toHaveTextContent('2歳：');
  });

  it('ネタバレ防止：「演出スキップ ▶▶」を押すと、総合値・順位・成長ログもすぐ最終の値になる', async () => {
    await setupFull();
    await click(spinButton());
    advance(460);
    expect(screen.getByTestId('total')).toHaveTextContent('30');

    await click(screen.getByRole('button', { name: '演出スキップ ▶▶' }));
    expect(screen.getByTestId('total')).toHaveTextContent('228');
    expect(screen.getByTestId('total-diff')).toHaveTextContent('↑ +198');
    expect(logSection()).toHaveTextContent('2歳：');
  });

  it('ネタバレ防止：演出の途中で次を回すと、前の回の結果（値とログ）を出してから、次の回は止まるまで隠す', async () => {
    await setupFull();
    await click(spinButton());
    advance(700);
    await click(spinButton());
    // 1 回目の結果は出る
    expect(screen.getByTestId('total')).toHaveTextContent('228');
    expect(logSection()).toHaveTextContent('2歳：');
    // 2 回目の結果（4 歳）はまだ
    expect(logSection()).not.toHaveTextContent('4歳：');
    advance(1530);
    expect(logSection()).toHaveTextContent('4歳：');
    expect(screen.getByTestId('total')).not.toHaveTextContent('228');
  });
});

describe('スロットの期待度演出（instant：待ちなしでも、その回のしるしで何が起きたかわかる）', () => {
  const grid = () => screen.getByRole('list', { name: 'ステータス' });
  const marks = () => screen.getByTestId('spin-marks');

  it('予告：押した回の予告の色が鳴り、しるしに出る。ナビは対象のマスに「激アツ！」', async () => {
    const { player, calls } = recordingSound();
    // 虹 5 マス（苦手のヘアは +22 のゴールド。格 3）。予告 0.5 → 赤、ナビ 0.9 → 虹のマスに激アツ！・ゴールドのマスに注目！
    const { user } = await setup(fakeSupabase(), {
      sound: player,
      settingsStorage: bgmOff(),
      effectRng: effectRngOf({ flash: 0.5, navi: 0.9 }),
    });
    await user.click(spinButton());

    expect(calls).toContain('cue:flash-red');
    expect(marks()).toHaveTextContent('予告：赤');
    expect(within(panel('スキンケア')).getByTestId('navi')).toHaveTextContent('激アツ！');
    expect(within(grid()).getAllByTestId('navi')).toHaveLength(6);
    expect(within(panel('ヘア')).getByTestId('navi')).toHaveTextContent('注目！');
  });

  it('擬似連：instant では帯を出さず、しるしに「擬似連 ×3」', async () => {
    const { user } = await setup(fakeSupabase(), { effectRng: effectRngOf({ pseudo: 0.5 }) });
    await user.click(spinButton());
    expect(marks()).toHaveTextContent('擬似連 ×3');
    expect(screen.queryByTestId('pseudo-banner')).not.toBeInTheDocument();
  });

  it('先告知：ハートランプが「キュイン！」と光り（レインボー確定）、予告・ナビは出ない', async () => {
    const { player, calls } = recordingSound();
    const { user } = await setup(fakeSupabase(), {
      sound: player,
      settingsStorage: bgmOff(),
      effectRng: effectRngOf({ lamp: 0.1, navi: 0.9 }),
    });
    expect(screen.getByTestId('heart-lamp')).not.toHaveAttribute('data-lit');

    await user.click(spinButton());
    expect(screen.getByTestId('heart-lamp')).toHaveAttribute('data-lit', 'true');
    expect(screen.getByRole('img', { name: 'ハートランプ点灯：レインボー確定' })).toBeInTheDocument();
    expect(screen.getByText('キュイン！✨')).toBeInTheDocument();
    expect(calls).toContain('cue:kyuin');
    expect(calls.some((c) => c.startsWith('cue:flash'))).toBe(false);
    expect(marks()).toHaveTextContent('♥ 先告知');
    expect(within(grid()).queryAllByTestId('navi')).toHaveLength(0);
  });

  it('後告知：ゴールドに見せていたマスが昇格してレインボーになり、「昇格!!」が出る（停止音は見せかけの色で鳴る）', async () => {
    const { player, calls } = recordingSound();
    // 全マス虹。後告知あり、スキンケアだけゴールドに化ける
    const disguise = [0, 0, ...Array<number>(10).fill(0.9)];
    const { user } = await setup(fakeSupabase(), {
      sound: player,
      settingsStorage: bgmOff(),
      effectRng: effectRngOf({ promote: 0, disguise }),
    });
    await user.click(spinButton());

    const skincare = panel('スキンケア');
    expect(skincare).toHaveAttribute('data-promoted', 'true');
    expect(skincare).toHaveAttribute('data-rarity', 'rainbow');
    expect(within(skincare).getByTestId('gain')).toHaveTextContent('+48RAINBOW');
    expect(within(skincare).getByTestId('value')).toHaveTextContent('53');
    expect(panel('ヘア')).not.toHaveAttribute('data-promoted');
    expect(screen.getByTestId('promote')).toHaveTextContent('昇格!!');
    expect(marks()).toHaveTextContent('昇格!!');
    // instant では重ねて出すのは 1 つだけ（昇格 ＞ カットイン）
    expect(screen.queryByTestId('cut-in')).not.toBeInTheDocument();
    expect(calls).toContain(`reveal:gold,gold,${Array(4).fill('rainbow').join(',')}:noRankUp`);
    expect(calls).toContain('cue:promote');
    expect(calls).not.toContain('cutIn');
  });

  it('プレミアム：「👑 PREMIUM 確定!!」と専用の確定音。タップで閉じられる', async () => {
    const { player, calls } = recordingSound();
    const { user } = await setup(fakeSupabase(), {
      sound: player,
      settingsStorage: bgmOff(),
      rng: premiumFirst(),
      effectRng: effectRngOf({ lamp: 0, flash: 0.9 }),
    });
    await user.click(spinButton());

    const premium = screen.getByTestId('premium');
    expect(premium).toHaveTextContent('PREMIUM');
    expect(premium).toHaveTextContent('確定!!');
    expect(calls).toContain('cue:premium');
    // プレミアムの回は、ほかの予告・告知を出さない
    expect(calls.some((c) => c.startsWith('cue:flash') || c === 'cue:kyuin')).toBe(false);
    expect(screen.getByTestId('heart-lamp')).not.toHaveAttribute('data-lit');
    expect(marks()).toHaveTextContent('👑 PREMIUM');
    expect(screen.queryByTestId('cut-in')).not.toBeInTheDocument();

    await user.click(premium);
    expect(screen.queryByTestId('premium')).not.toBeInTheDocument();
    expect(screen.getAllByTestId('gain')).toHaveLength(6);
  });

  it('保存に失敗したら、押した瞬間に出した予告（ランプ）は取り消して、エラーを出す', async () => {
    const backend = fakeSupabase();
    const failing: Backend = { ...backend, game: { ...backend.game, saveSpin: () => Promise.reject(new Error('save failed')) } };
    const { user } = await setup(failing, { effectRng: effectRngOf({ lamp: 0.1 }) });
    await user.click(spinButton());

    expect(screen.getByRole('alert')).toHaveTextContent('save failed');
    expect(screen.getByTestId('heart-lamp')).not.toHaveAttribute('data-lit');
    expect(screen.queryByTestId('spin-marks')).not.toBeInTheDocument();
    expect(screen.getByTestId('period')).toHaveTextContent('0歳（乳幼児）');
  });
});

describe('スロットの期待度演出の時間割り（full：偽のタイマー）', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  async function setupFull(effect: EffectRolls, rng: Rng = zero) {
    render(
      <GameScreen
        backend={fakeSupabase()}
        fallback={createLocalBackend(memoryStorage())}
        rng={rng}
        animation="full"
        effectRng={effectRngOf(effect)}
      />,
    );
    await screen.findByRole('list', { name: 'ステータス' });
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'] });
  }
  async function click(el: HTMLElement) {
    fireEvent.click(el);
    await act(async () => {});
  }
  const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));
  const stoppedCount = () => screen.queryAllByTestId('gain').length;
  const grid = () => screen.getByRole('list', { name: 'ステータス' });

  it('予告フラッシュは押した瞬間から、6 マスが止まるまで枠を光らせる', async () => {
    await setupFull({ flash: 0.5 });
    await click(spinButton());
    expect(grid()).toHaveAttribute('data-yokoku', 'red');
    advance(1000); // 1.0 秒：最後のマスが止まる
    expect(stoppedCount()).toBe(6);
    expect(grid()).not.toHaveAttribute('data-yokoku');
  });

  it('擬似連 ×3：×2 → ×3 の帯のあと、全画面の「🔥 激アツ発展!!」に切り替わり、6 マスが「ドン！」と同時に止まって「虹×6!!」', async () => {
    const { player, calls } = recordingSound();
    render(
      <GameScreen
        backend={fakeSupabase()}
        fallback={createLocalBackend(memoryStorage())}
        rng={zero}
        animation="full"
        effectRng={effectRngOf({ pseudo: 0.5 })}
        sound={player}
        settingsStorage={bgmOff()}
      />,
    );
    await screen.findByRole('list', { name: 'ステータス' });
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'] });
    const view = () => screen.queryByTestId('develop');
    await click(spinButton());
    advance(460); // 0.46 秒：×2
    expect(screen.getByTestId('pseudo-banner')).toHaveTextContent('×2チャンス！');
    expect(stoppedCount()).toBe(0);
    advance(700); // 1.16 秒：×3
    expect(screen.getByTestId('pseudo-banner')).toHaveTextContent('×3激アツ!!');
    expect(view()).not.toBeInTheDocument();
    // しるしはお祝いまで出さない（発展をネタばらししない）
    expect(screen.getByTestId('spin-marks')).not.toHaveTextContent('激アツ発展');
    advance(700); // 1.86 秒：帯が消えて、発展ビューに切り替わる
    expect(screen.queryByTestId('pseudo-banner')).not.toBeInTheDocument();
    expect(view()).toHaveAttribute('data-kind', 'hot');
    expect(view()).toHaveAttribute('data-phase', 'open');
    expect(view()).toHaveTextContent('🔥 激アツ発展!!');
    expect(calls).toContain('cue:develop');
    expect(stoppedCount()).toBe(0);
    advance(400); // 2.26 秒：煽り
    expect(view()).toHaveAttribute('data-phase', 'tease');
    expect(within(view() ?? document.body).getAllByLabelText(/：？$/)).toHaveLength(6);
    advance(1000); // 3.26 秒：まだ煽り（見出しと絵を約 2 秒読める）
    expect(view()).toHaveAttribute('data-phase', 'tease');
    advance(800); // 4.06 秒：ドン！ 6 マスが同時に止まる
    expect(view()).toHaveAttribute('data-phase', 'reveal');
    expect(stoppedCount()).toBe(6);
    expect(within(view() ?? document.body).getByLabelText('スキンケア：レインボー +48')).toBeInTheDocument();
    expect(calls).toContain('cue:don');
    // 1 マスずつの停止音は鳴らさない
    expect(calls.some((c) => c.startsWith('reveal:'))).toBe(false);
    advance(300); // 4.36 秒：決めの文字
    expect(screen.getByTestId('develop-finish')).toHaveTextContent('虹×5!!');
    advance(1700); // 6.06 秒：まだ決めの文字が出ている
    expect(screen.getByTestId('develop-finish')).toBeInTheDocument();
    advance(200); // 6.26 秒：閉じる
    expect(view()).not.toBeInTheDocument();
    advance(120); // 6.38 秒：お祝い
    expect(screen.getByTestId('cut-in')).toBeInTheDocument();
    expect(screen.getByTestId('spin-marks')).toHaveTextContent('擬似連 ×3');
    expect(screen.getByTestId('spin-marks')).toHaveTextContent('🔥 激アツ発展');
  });

  it('発展ビューをタップすると、残りを飛ばして結果がすぐ出る（あとからビューもカットインも出ない）', async () => {
    await setupFull({ pseudo: 0.5 });
    await click(spinButton());
    advance(1860);
    await click(screen.getByTestId('develop'));
    expect(screen.queryByTestId('develop')).not.toBeInTheDocument();
    expect(stoppedCount()).toBe(6);
    expect(screen.getByTestId('spin-marks')).toHaveTextContent('🔥 激アツ発展');
    advance(5000);
    expect(screen.queryByTestId('develop')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cut-in')).not.toBeInTheDocument();
  });

  it('擬似連の帯をタップすると、残りの演出を飛ばして結果がすぐ出る（あとから演出は出ない）', async () => {
    await setupFull({ pseudo: 0.5 });
    await click(spinButton());
    advance(460);
    await click(screen.getByTestId('pseudo-banner'));
    expect(stoppedCount()).toBe(6);
    expect(screen.queryByTestId('pseudo-banner')).not.toBeInTheDocument();
    expect(screen.getByTestId('spin-marks')).toHaveTextContent('擬似連 ×3');
    advance(3000);
    expect(screen.queryByTestId('pseudo-banner')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cut-in')).not.toBeInTheDocument();
  });

  it('後告知：止まった時点ではゴールド（+??）に見え、暗転 → 「昇格!!」でレインボーになってからカットイン', async () => {
    const disguise = [0, 0, ...Array<number>(10).fill(0.9)];
    await setupFull({ promote: 0, disguise });
    await click(spinButton());
    advance(460); // スキンケアが止まる
    const skincare = () => panel('スキンケア');
    expect(skincare()).toHaveAttribute('data-rarity', 'gold');
    expect(skincare()).toHaveAttribute('data-hidden', 'true');
    expect(within(skincare()).getByTestId('gain')).toHaveTextContent('+??GOLD');
    expect(within(skincare()).getByTestId('value')).toHaveTextContent('5');

    advance(840); // 1.30 秒：暗転
    expect(screen.getByTestId('promote')).toHaveAttribute('data-phase', 'dark');
    expect(skincare()).toHaveAttribute('data-rarity', 'gold');
    advance(460); // 1.76 秒：昇格
    expect(screen.getByTestId('promote')).toHaveAttribute('data-phase', 'shown');
    expect(skincare()).toHaveAttribute('data-rarity', 'rainbow');
    expect(within(skincare()).getByTestId('value')).toHaveTextContent('53');
    expect(screen.queryByTestId('cut-in')).not.toBeInTheDocument();
    advance(800); // 2.56 秒：「昇格!!」が消えて、お祝いのカットイン
    expect(screen.queryByTestId('promote')).not.toBeInTheDocument();
    expect(screen.getByTestId('cut-in')).toBeInTheDocument();
  });

  it('後告知の途中でスキップすると、化けていたマスもすぐ本当のレアリティ（レインボー）と数値になる', async () => {
    const disguise = [0, 0, ...Array<number>(10).fill(0.9)];
    await setupFull({ promote: 0, disguise });
    await click(spinButton());
    advance(460);
    expect(panel('スキンケア')).toHaveAttribute('data-hidden', 'true');

    await click(screen.getByRole('button', { name: '演出スキップ ▶▶' }));
    expect(panel('スキンケア')).toHaveAttribute('data-rarity', 'rainbow');
    expect(panel('スキンケア')).not.toHaveAttribute('data-hidden');
    expect(within(panel('スキンケア')).getByTestId('value')).toHaveTextContent('53');
    expect(screen.getByTestId('spin-marks')).toHaveTextContent('昇格!!');
    advance(3000);
    expect(screen.queryByTestId('promote')).not.toBeInTheDocument();
  });

  it('プレミアム：押した瞬間に暗転（1.8 秒）、明けてから約 2.4 秒出して（ロゴが読める）、そのあとでリールが止まり始める', async () => {
    await setupFull({}, premiumFirst());
    fireEvent.click(spinButton());
    // 保存が終わる前から暗転している（PREMIUM はまだ出さない）
    expect(screen.getByTestId('buildup')).toHaveAttribute('data-kind', 'blackout');
    expect(screen.queryByTestId('premium')).not.toBeInTheDocument();
    await act(async () => {});
    advance(1750);
    expect(screen.getByTestId('buildup')).toBeInTheDocument();
    advance(50); // 1.8 秒：暗転が明けて PREMIUM
    expect(screen.queryByTestId('buildup')).not.toBeInTheDocument();
    expect(screen.getByTestId('premium')).toBeInTheDocument();
    advance(2300);
    expect(screen.getByTestId('premium')).toBeInTheDocument();
    expect(stoppedCount()).toBe(0);
    advance(100); // 4.20 秒：消える
    expect(screen.queryByTestId('premium')).not.toBeInTheDocument();
    expect(stoppedCount()).toBe(0);
    advance(60); // 4.26 秒：確定ステージ（発展ビュー）に切り替わる（1.8 + 2.4 秒 + STOP_LEAD）
    expect(screen.getByTestId('develop')).toHaveAttribute('data-kind', 'premium');
    expect(screen.getByTestId('develop')).toHaveTextContent('👑 PREMIUM STAGE');
    expect(stoppedCount()).toBe(0);
    advance(2200); // 4.66 秒：6 マスが同時に止まる
    expect(stoppedCount()).toBe(6);
    advance(300); // 4.96 秒：確定!!
    expect(screen.getByTestId('develop-finish')).toHaveTextContent('確定!!');
  });

  it('プレミアムの暗転を保存が終わる前にタップしても、保存が終わりしだい結果がすぐ出る', async () => {
    await setupFull({}, premiumFirst());
    fireEvent.click(spinButton());
    fireEvent.click(screen.getByTestId('buildup'));
    expect(screen.queryByTestId('buildup')).not.toBeInTheDocument();
    expect(screen.queryByTestId('premium')).not.toBeInTheDocument();
    await act(async () => {});
    expect(stoppedCount()).toBe(6);
    expect(screen.queryAllByTestId('reel')).toHaveLength(0);
    advance(5000);
    expect(screen.queryByTestId('cut-in')).not.toBeInTheDocument();
    expect(screen.queryByTestId('premium')).not.toBeInTheDocument();
  });

  it('演出の途中（擬似連・昇格待ち）でも、次の「回す」で飛ばしてそのまま次を回せる', async () => {
    await setupFull({ pseudo: 0.5 });
    await click(spinButton());
    advance(460);
    expect(screen.getByTestId('pseudo-banner')).toBeInTheDocument();
    await click(spinButton());
    expect(screen.getByTestId('period')).toHaveTextContent('4歳（乳幼児）');
    expect(within(panel('スキンケア')).getByTestId('value')).toHaveTextContent('53');
    // 1 回目の残りのタイマーは片づいている：2 回目の ×2 は 0.45 秒後
    advance(300);
    expect(screen.queryByTestId('pseudo-banner')).not.toBeInTheDocument();
  });
});

describe('前兆・チャンスゾーンと特別ミッション（instant）', () => {
  const aura = () => screen.queryByTestId('chance-aura');
  const card = () => screen.queryByTestId('mission-card');

  it('前兆：回したあとに前兆に入ると、画面のふちにオーラ（白：ザワ…）と案内が出る。再読み込みしても残る', async () => {
    const storage = memoryStorage();
    const first = await setup(fakeSupabase(storage));
    expect(aura()).not.toBeInTheDocument();

    await first.user.click(spinButton());
    expect(aura()).toHaveAttribute('data-level', '1');
    expect(within(aura() ?? document.body).getAllByText('ザワ…')).toHaveLength(2);
    expect(screen.getByText('前兆：白のオーラ。次の1回はチャンスゾーン！')).toBeInTheDocument();
    expect(screen.getByText('🔮 前兆発生中…次の1回はチャンスゾーン！')).toBeInTheDocument();
    // シェイクの影響を受けないよう main の外に置く
    expect(screen.getByRole('main')).not.toContainElement(aura());
    first.unmount();

    await setup(fakeSupabase(storage));
    expect(aura()).toHaveAttribute('data-level', '1');
  });

  it('前兆に入らなかった回は、オーラも案内も出ない', async () => {
    // 0.1：前兆の抽選（8%）に外れる
    const { user } = await setup(fakeSupabase(), { rng: () => 0.1 });
    await user.click(spinButton());
    expect(aura()).not.toBeInTheDocument();
    expect(screen.queryByText(/前兆発生中/)).not.toBeInTheDocument();
  });

  it('チャンスゾーン：前兆の次の回は、ゾーン突入の音・しるし・ログが出る（予告の音の代わり）', async () => {
    const { player, calls } = recordingSound();
    const { user } = await setup(fakeSupabase(), { sound: player, settingsStorage: bgmOff() });
    await user.click(spinButton());
    expect(screen.getByTestId('spin-marks')).not.toHaveTextContent('チャンスゾーン');
    calls.length = 0;

    await user.click(spinButton());
    expect(calls.slice(0, 3)).toEqual(['unlock', 'startSpin', 'cue:zone']);
    expect(calls).not.toContain('cue:flash-blue');
    expect(screen.getByTestId('spin-marks')).toHaveTextContent('🌀 チャンスゾーン（白）');
    expect(screen.getByRole('list', { name: 'ログ' })).toHaveTextContent('🌀 チャンスゾーン突入！（白のオーラ）');
  });

  it('6 歳で特別ミッションが発生してカードが出る（再読み込みしても続く）。8 歳で達成すると全ステータス +15 でカードが消える', async () => {
    const storage = memoryStorage();
    const first = await setup(fakeSupabase(storage));
    await spinTimes(first.user, 2);
    expect(card()).not.toBeInTheDocument();

    await first.user.click(spinButton());
    expect(card()).toHaveTextContent('✨ 特別ミッション');
    expect(card()).toHaveTextContent('次の2回以内に、苦手のヘアをランクアップさせよ！');
    expect(screen.getByTestId('mission-turns')).toHaveTextContent('2');
    // instant では重ねて出すのは 1 つだけ（カットイン ＞ ミッション）
    expect(screen.getByTestId('cut-in')).toBeInTheDocument();
    expect(screen.queryByTestId('mission-banner')).not.toBeInTheDocument();
    first.unmount();

    const second = await setup(fakeSupabase(storage));
    expect(screen.getByTestId('mission-turns')).toHaveTextContent('2');
    await second.user.click(spinButton());
    // 149 + 48 + 15 = 212（C）、ヘア 71 + 22 + 15 = 108（E）
    expect(within(panel('スキンケア')).getByTestId('value')).toHaveTextContent('212');
    expect(within(panel('ヘア')).getByTestId('value')).toHaveTextContent('108');
    expect(within(panel('ヘア')).getByTestId('rank')).toHaveTextContent('E');
    expect(card()).not.toBeInTheDocument();
    expect(screen.getByTestId('log-success')).toHaveTextContent('🎉 ミッション達成!! 全ステータス +15');
  });

  it('期限までに達成できないとミッション失敗：成長ログに「ミッション失敗…」が出て、カードが消える', async () => {
    // 6 歳で「苦手のヘアをランクアップ」が発生。8・10 歳はヘアだけ BAD（−5）にして、ランクが上がらないようにする
    const rng = zeroExcept((s, k) => ((s === 3 || s === 4) && k === 2 ? 0.9999 : null));
    const { user } = await setup(fakeSupabase(), { rng });
    await spinTimes(user, 5);
    // 71 − 5 − 5 = 61（F のまま）
    expect(within(panel('ヘア')).getByTestId('value')).toHaveTextContent('61');
    expect(screen.getByTestId('log-failure')).toHaveTextContent('ミッション失敗… 次のチャンスに期待！');
    expect(card()).not.toBeInTheDocument();
  });

  it('ミッションの途中経過：レインボーの数・総合値の伸びと残りの回数がカードに出る', async () => {
    const { user } = await setup();
    await spinTimes(user, 6);
    expect(card()).toHaveTextContent('レインボーを合計2マス以上出せ！');
    expect(screen.getByTestId('mission-progress')).toHaveTextContent('レインボー 0／2');

    await spinTimes(user, 4);
    // 18 歳（9 回目）に発生、10 回目で +198
    expect(card()).toHaveTextContent('総合垢抜け値を+210以上伸ばせ！');
    expect(screen.getByTestId('mission-progress')).toHaveTextContent('+198／+210');
    expect(screen.getByTestId('mission-turns')).toHaveTextContent('1');

    // 11 回目（22 歳）：達成と同時に、社会人のミッションが発生
    await user.click(spinButton());
    expect(card()).toHaveTextContent('Aランク以上のステータスを1つ増やせ！');
    expect(screen.getByTestId('mission-turns')).toHaveTextContent('2');
    expect(screen.queryByTestId('mission-progress')).not.toBeInTheDocument();
  }, 30_000);
});

describe('マイナス成長（BAD のマス。第 8 週 ステップ 3 の受入基準）', () => {
  /** 新しい人生は 0（全ステータス 5）。1 回目だけスキンケア（得意）が BAD の最大（得意は半分で −8）、ほかは 0（虹） */
  function badFirstRng(): Rng {
    const draws = [...Array<number>(NEW_GAME_DRAWS).fill(0), 0.99, 0.9999];
    let i = 0;
    return () => draws[i++] ?? 0;
  }

  it('BAD のマスは黒×紫の枠で「−8 BAD」（得意は下がる量が半分）と出て、ステータスは 0 で止まる。成長ログにアクシデントの行が出る', async () => {
    const { user } = await setup(fakeSupabase(), { rng: badFirstRng() });
    await user.click(spinButton());
    const skin = panel('スキンケア');
    expect(skin).toHaveAttribute('data-rarity', 'bad');
    expect(within(skin).getByTestId('gain')).toHaveTextContent('−8BAD');
    expect(within(skin).getByTestId('gain')).toHaveAttribute('data-tone', 'bad');
    // 5 − 8 → 0（下限）。ランクアップの印は出ない
    expect(within(skin).getByTestId('value')).toHaveTextContent('0');
    expect(within(skin).getByTestId('rank')).toHaveTextContent('G');
    expect(within(skin).queryByTestId('rank-up')).not.toBeInTheDocument();
    // ほかのマスはいつもどおり伸びる
    expect(within(panel('メイク')).getByTestId('value')).toHaveTextContent('37');
    expect(screen.getByTestId('log-accident')).toHaveTextContent('⚡ おでかけで日焼け止めを塗り忘れ、ほっぺが真っ赤に…');
  });

  it('再読み込みしても、BAD のマス（負の数）の記録をそのまま読み込める', async () => {
    const storage = memoryStorage();
    const first = await setup(fakeSupabase(storage), { rng: badFirstRng() });
    await first.user.click(spinButton());
    first.unmount();
    await setup(fakeSupabase(storage));
    expect(within(panel('スキンケア')).getByTestId('value')).toHaveTextContent('0');
    expect(within(panel('スキンケア')).getByTestId('gain')).toHaveTextContent('−8');
  });
});

describe('ステージ移行と発展ビュー（instant：待ちなしでも、ステージ名の札としるしで分かる。第 7 週 ステップ 2 の受入基準）', () => {
  const label = () => screen.getByTestId('stage-label');

  it('ステージ名の札と背景：0 歳はゆりかご、6 歳でランドセルステージに変わる。シャッター・デビュー帯は出さない。背景は main の外', async () => {
    // 0.3：前兆に入らない（節目の前の 25% にも外れるので、チャンスゾーンにならない）
    const { user } = await setup(fakeSupabase(), { rng: () => 0.3 });
    expect(label()).toHaveTextContent('🍼 ゆりかごステージ');
    expect(screen.getByTestId('stage-backdrop')).toHaveAttribute('data-stage', 'cradle');
    expect(screen.getByRole('main')).not.toContainElement(screen.getByTestId('stage-backdrop'));
    await spinTimes(user, 2);
    expect(label()).toHaveTextContent('🍼 ゆりかごステージ');
    await user.click(spinButton());
    expect(screen.getByTestId('period')).toHaveTextContent('6歳（小学生）');
    expect(label()).toHaveTextContent('🎒 ランドセルステージ');
    expect(screen.getByTestId('stage-backdrop')).toHaveAttribute('data-stage', 'school');
    expect(screen.queryByTestId('debut-band')).not.toBeInTheDocument();
  });

  it('チャンスゾーンの回は、その回の間ステージ名が「✨ 垢抜けチャンスステージ ✨」になる', async () => {
    const { user } = await setup();
    await user.click(spinButton()); // 前兆に入る
    expect(label()).toHaveAttribute('data-stage', 'cradle');
    await user.click(spinButton()); // チャンスゾーン
    expect(label()).toHaveTextContent('✨ 垢抜けチャンスステージ ✨');
    expect(screen.queryByTestId('shutter')).not.toBeInTheDocument();
  });

  it('擬似連 ×3 の回は、ビューを出さずにしるしに「🔥 激アツ発展」', async () => {
    const { user } = await setup(fakeSupabase(), { effectRng: effectRngOf({ pseudo: 0.5 }) });
    await user.click(spinButton());
    expect(screen.queryByTestId('develop')).not.toBeInTheDocument();
    expect(screen.getByTestId('spin-marks')).toHaveTextContent('擬似連 ×3');
    expect(screen.getByTestId('spin-marks')).toHaveTextContent('🔥 激アツ発展');
  });

  it('ミッションの成否が決まった回も、全画面のビューにはしない（ログとカードで分かる）', async () => {
    const { user } = await setup();
    await spinTimes(user, 3);
    await user.click(spinButton());
    expect(screen.getByTestId('log-success')).toBeInTheDocument();
    expect(screen.queryByTestId('mission-card')).not.toBeInTheDocument();
    expect(screen.getByTestId('spin-marks')).not.toHaveTextContent('ミッション決着');
    expect(screen.queryByTestId('develop')).not.toBeInTheDocument();
  });
});

describe('前兆・チャンスゾーンと特別ミッションの時間割り（full：偽のタイマー）', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  async function setupFull(sound?: SoundPlayer) {
    render(
      <GameScreen
        backend={fakeSupabase()}
        fallback={createLocalBackend(memoryStorage())}
        rng={zero}
        animation="full"
        effectRng={effectRngOf()}
        {...(sound ? { sound, settingsStorage: bgmOff() } : {})}
      />,
    );
    await screen.findByRole('list', { name: 'ステータス' });
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'] });
  }
  async function click(el: HTMLElement) {
    fireEvent.click(el);
    await act(async () => {});
  }
  const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));
  /** 1 回回して、演出を最後まで進める */
  async function spinThrough(times: number) {
    for (let i = 0; i < times; i++) {
      await click(spinButton());
      advance(6000);
    }
  }
  const aura = () => screen.queryByTestId('chance-aura');
  const banner = () => screen.queryByTestId('mission-banner');
  const stageLabel = () => screen.getByTestId('stage-label');

  it('前兆のオーラはお祝いの時刻に出る。チャンスゾーンの回は、回しているあいだ帯が出てオーラは消える', async () => {
    await setupFull();
    await click(spinButton());
    expect(aura()).not.toBeInTheDocument();
    advance(1130); // お祝い
    expect(aura()).toHaveAttribute('data-level', '1');
    advance(5000);

    expect(stageLabel()).toHaveAttribute('data-stage', 'cradle');

    await click(spinButton());
    expect(screen.getByTestId('zone-strip')).toHaveTextContent('🌀 チャンスゾーン突入！（白のオーラ）');
    expect(aura()).not.toBeInTheDocument();
    // 白のオーラなので、シャッター（全画面）は出さずに、背景と札だけチャンスステージになる
    expect(screen.queryByTestId('shutter')).not.toBeInTheDocument();
    expect(stageLabel()).toHaveTextContent('✨ 垢抜けチャンスステージ ✨');
    expect(screen.getByTestId('stage-backdrop')).toHaveAttribute('data-stage', 'chance');
    advance(1130); // 1.13 秒：ふつうの回と同じ時刻にお祝い。年代のステージに戻る
    expect(screen.queryByTestId('zone-strip')).not.toBeInTheDocument();
    expect(aura()).toHaveAttribute('data-level', '1');
    expect(stageLabel()).toHaveTextContent('🍼 ゆりかごステージ');
  });

  it('赤オーラ（いちばん強い前兆）のチャンスゾーンの回だけ、シャッターが閉じて開いてから止まり始める', async () => {
    // 毎回のスピンの 14 個目（オーラの強さ）を 0.95 にして、赤のオーラにする
    const redAura = zeroExcept((_s, k) => (k === 13 ? 0.95 : null));
    render(
      <GameScreen
        backend={fakeSupabase()}
        fallback={createLocalBackend(memoryStorage())}
        rng={redAura}
        animation="full"
        effectRng={effectRngOf()}
      />,
    );
    await screen.findByRole('list', { name: 'ステータス' });
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'] });
    await spinThrough(1);
    expect(aura()).toHaveAttribute('data-level', '4');

    await click(spinButton());
    expect(screen.getByTestId('shutter')).toHaveTextContent('✨ 垢抜けチャンスステージ ✨');
    expect(stageLabel()).toHaveAttribute('data-stage', 'chance');
    advance(800); // 0.80 秒：シャッターが開く。マスはまだ止まらない
    expect(screen.queryByTestId('shutter')).not.toBeInTheDocument();
    expect(screen.queryAllByTestId('gain')).toHaveLength(0);
    advance(730); // 1.53 秒：お祝い
    expect(screen.queryAllByTestId('gain')).toHaveLength(6);
  });

  it('6 歳（白オーラのゾーンの回）：カットイン → デビュー帯が降りて背景がランドセルステージに → 「✨ 特別ミッション発生！」の帯とカード → 前兆のオーラ', async () => {
    const { player, calls } = recordingSound();
    await setupFull(player);
    await spinThrough(2);
    await click(spinButton());
    const band = () => screen.queryByTestId('debut-band');
    advance(1130); // 1.13 秒：お祝い（ふつうの回と同じ時刻）。カットイン
    expect(screen.getByTestId('cut-in')).toBeInTheDocument();
    expect(band()).not.toBeInTheDocument();
    expect(banner()).not.toBeInTheDocument();
    expect(screen.queryByTestId('mission-card')).not.toBeInTheDocument();
    // 年齢はもう 6 歳。ステージはチャンスステージのまま
    expect(screen.getByTestId('period')).toHaveTextContent('6歳（小学生）');
    expect(stageLabel()).toHaveAttribute('data-stage', 'chance');
    advance(2700); // 3.83 秒：カットインが消えて、デビュー帯。背景がランドセルステージに変わる
    expect(screen.queryByTestId('cut-in')).not.toBeInTheDocument();
    expect(band()).toHaveAttribute('data-stage', 'school');
    expect(band()).toHaveTextContent('🎒 小学校デビュー！');
    expect(band()).toHaveTextContent('🎒 ランドセルステージへ');
    expect(calls).toContain('cue:debut');
    expect(stageLabel()).toHaveTextContent('🎒 ランドセルステージ');
    expect(screen.getByTestId('stage-backdrop')).toHaveAttribute('data-stage', 'school');
    // 帯は画面を止めない（全画面ではなく、タップは下に通す）
    expect(band()).toHaveClass('pointer-events-none');
    expect(screen.queryByTestId('curtain')).not.toBeInTheDocument();
    advance(100); // 3.93 秒：ミッションの帯とカード（デビュー帯を待たない）
    expect(banner()).toHaveAttribute('data-result', 'issued');
    expect(banner()).toHaveTextContent('✨ 特別ミッション発生！次の2回以内に、苦手のヘアをランクアップさせよ！');
    expect(screen.getByTestId('mission-card')).toBeInTheDocument();
    expect(calls).toContain('cue:mission-issued');
    expect(aura()).not.toBeInTheDocument();
    advance(1900); // 5.83 秒：帯はまだ出ている（約 2 秒読める）
    expect(band()).toBeInTheDocument();
    expect(banner()).toBeInTheDocument();
    advance(500); // 6.33 秒：帯が消えて、次の前兆のオーラ
    expect(band()).not.toBeInTheDocument();
    expect(banner()).not.toBeInTheDocument();
    expect(aura()).toBeInTheDocument();
    expect(calls.at(-1)).toBe('cue:omen');
    expect(screen.queryByRole('button', { name: '演出スキップ ▶▶' })).not.toBeInTheDocument();
  });

  it('デビュー帯の途中でスキップすると、帯はすぐ消えて新しいステージのまま。あとから帯は出ない', async () => {
    await setupFull();
    await spinThrough(2);
    await click(spinButton());
    advance(4000);
    expect(screen.getByTestId('debut-band')).toBeInTheDocument();
    await click(screen.getByRole('button', { name: '演出スキップ ▶▶' }));
    expect(screen.queryByTestId('debut-band')).not.toBeInTheDocument();
    expect(stageLabel()).toHaveAttribute('data-stage', 'school');
    expect(screen.getByTestId('mission-card')).toBeInTheDocument();
    advance(5000);
    expect(screen.queryByTestId('debut-band')).not.toBeInTheDocument();
    expect(banner()).not.toBeInTheDocument();
  });

  it('ミッション達成：全画面のビューは出さず、お祝いのあとに「🎉 ミッション達成!!」の帯。そこで全ステータス +15 と総合値をまとめて反映', async () => {
    const { player, calls } = recordingSound();
    await setupFull(player);
    await spinThrough(3);
    const totalBefore = screen.getByTestId('total').textContent;
    await click(spinButton());
    advance(1130); // 1.13 秒：6 マスが止まってお祝い（カットイン）。ビューは出ない
    expect(screen.queryByTestId('develop')).not.toBeInTheDocument();
    expect(screen.queryByTestId('shutter')).not.toBeInTheDocument();
    expect(screen.queryAllByTestId('gain')).toHaveLength(6);
    // 149 + 48 = 197（ごほうびの前）。ネタバレ防止：総合値も回す前のまま
    expect(within(panel('スキンケア')).getByTestId('value')).toHaveTextContent('197');
    expect(screen.getByTestId('mission-card')).toBeInTheDocument();
    expect(screen.getByTestId('total').textContent).toBe(totalBefore);
    advance(2800); // 3.93 秒：カットインのあとに達成の帯。ごほうびが反映され、カードが消える
    expect(banner()).toHaveAttribute('data-result', 'success');
    expect(banner()).toHaveTextContent('🎉 ミッション達成!!全ステータス +15');
    expect(calls).toContain('cue:mission-success');
    expect(within(panel('スキンケア')).getByTestId('value')).toHaveTextContent('212');
    expect(screen.queryByTestId('mission-card')).not.toBeInTheDocument();
    expect(screen.getByTestId('total').textContent).not.toBe(totalBefore);
    expect(screen.getByTestId('total-diff')).toHaveTextContent('↑ +');
    advance(5000);
    expect(banner()).not.toBeInTheDocument();
    expect(aura()).toBeInTheDocument();
    expect(screen.queryByTestId('develop')).not.toBeInTheDocument();
  });

  it('ミッションの帯が出る前にスキップしても、ごほうびとカードは反映され、帯はあとから出ない', async () => {
    await setupFull();
    await spinThrough(3);
    await click(spinButton());
    advance(500);
    await click(screen.getByRole('button', { name: '演出スキップ ▶▶' }));
    expect(within(panel('スキンケア')).getByTestId('value')).toHaveTextContent('212');
    expect(screen.queryByTestId('mission-card')).not.toBeInTheDocument();
    expect(aura()).toBeInTheDocument();
    advance(5000);
    expect(banner()).not.toBeInTheDocument();
    expect(screen.queryByTestId('develop')).not.toBeInTheDocument();
  });
});

/** シェアの呼び出しを記録する偽物 */
function recordingSharer(opts: { canShare?: boolean; shareFails?: boolean; copyFails?: boolean } = {}) {
  const calls: { opened: string[]; shared: string[]; copied: string[] } = { opened: [], shared: [], copied: [] };
  const sharer: Sharer = {
    open: (url) => calls.opened.push(url),
    canShare: () => opts.canShare ?? false,
    share: (text) => {
      calls.shared.push(text);
      return opts.shareFails ? Promise.reject(new Error('share failed')) : Promise.resolve('shared');
    },
    copy: (text) => {
      calls.copied.push(text);
      return opts.copyFails ? Promise.reject(new Error('copy failed')) : Promise.resolve();
    },
  };
  return { sharer, calls };
}

/** LINE で送る画面の URL から文面を取り出す */
function lineText(url: string | undefined): string {
  const u = new URL(url ?? '');
  expect(`${u.origin}${u.pathname}`).toBe('https://line.me/R/share');
  return u.searchParams.get('text') ?? '';
}

/** 𝕏 の投稿画面の URL から文面を取り出す */
function tweetText(url: string | undefined): string {
  const u = new URL(url ?? '');
  expect(`${u.origin}${u.pathname}`).toBe('https://twitter.com/intent/tweet');
  return u.searchParams.get('text') ?? '';
}

describe('30 歳のリザルトの背景・決め台詞とシェア（第 6 週 ステップ 3 の受入基準）', () => {
  const result = () => screen.getByRole('region', { name: 'リザルト' });

  it('★10 のリザルトは虹のステージの背景で、30 歳の自分の決め台詞（吹き出し）が出る', async () => {
    const { user } = await setup();
    await spinTimes(user, 15);
    expect(result()).toHaveAttribute('data-stage', 'rainbow');
    expect(within(result()).getByText('背景：虹のステージ')).toBeInTheDocument();
    // いちばん高いのはスキンケア（美容の系統）
    const voice = within(result()).getByTestId('voice');
    expect(voice).toHaveTextContent(`「${VOICE_LINES.rainbow.beauty}」`);
    expect(voice).toHaveTextContent('― 30歳の私');
  }, 30_000);

  it('リザルトを出したら、予告・ナビなどのしるしと演出スキップは片づける（14 回目までは出ている）', async () => {
    const { user } = await setup();
    await spinTimes(user, 14);
    expect(screen.getByTestId('spin-marks')).toBeInTheDocument();
    await user.click(spinButton());
    expect(result()).toBeInTheDocument();
    expect(screen.queryByTestId('spin-marks')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '演出スキップ ▶▶' })).not.toBeInTheDocument();
    // ハートランプ・前兆のオーラも片づける
    expect(screen.getByTestId('heart-lamp')).not.toHaveAttribute('data-lit');
    expect(screen.queryByTestId('chance-aura')).not.toBeInTheDocument();
    expect(within(result()).getByRole('button', { name: /もう一度人生を始める/ })).toBeEnabled();
  }, 30_000);

  it('「𝕏 でシェア」「LINE で送る」で、最終称号・★・総合値・順位・いちばん育ったステータス・ハッシュタグ・URL 入りの投稿画面を開く', async () => {
    const { sharer, calls } = recordingSharer();
    const { user } = await setup(fakeSupabase(), { sharer });
    await spinTimes(user, 15);
    await user.click(within(result()).getByRole('button', { name: '𝕏 でシェア' }));

    expect(calls.opened).toHaveLength(1);
    const text = tweetText(calls.opened[0]);
    expect(text).toContain('30歳の最終称号は『頂点に立つ伝説の垢抜け女神』でした！');
    expect(text).toContain('評価 ★★★★★★★★★★（★10/10）');
    expect(text).toContain('総合垢抜け値 3,360／同世代100万人中 1位');
    expect(text).toMatch(/いちばん育ったのは .*スキンケア（Sランク）/);
    expect(text).toContain('#垢抜け人生スロット');
    expect(text).toContain('https://akanuke-slot.vercel.app');
    expect(calls.copied).toHaveLength(0);
    // 「LINE で送る」は同じ文面で LINE の画面を開く
    await user.click(within(result()).getByRole('button', { name: 'LINE で送る' }));
    expect(lineText(calls.opened[1])).toBe(text);
  }, 30_000);

  it('「📤 共有・コピー」：共有シートが使えないときはコピーして「コピーしました！」を 2 秒出す', async () => {
    const { sharer, calls } = recordingSharer();
    const { user } = await setup(fakeSupabase(), { sharer });
    await spinTimes(user, 15);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      fireEvent.click(within(result()).getByRole('button', { name: '📤 共有・コピー' }));
      await act(async () => {});
      expect(calls.copied).toHaveLength(1);
      expect(calls.copied[0]).toContain('『頂点に立つ伝説の垢抜け女神』');
      expect(calls.shared).toHaveLength(0);
      expect(within(result()).getByRole('status')).toHaveTextContent('コピーしました！');
      act(() => vi.advanceTimersByTime(1900));
      expect(within(result()).getByRole('status')).toHaveTextContent('コピーしました！');
      act(() => vi.advanceTimersByTime(200));
      expect(within(result()).getByRole('status')).toHaveTextContent('');
    } finally {
      vi.useRealTimers();
    }
  }, 30_000);

  it('共有シートが使えるとき（スマホ）は、共有シートで同じ文面を共有し、コピーはしない', async () => {
    const { sharer, calls } = recordingSharer({ canShare: true });
    const { user } = await setup(fakeSupabase(), { sharer });
    await spinTimes(user, 15);
    await user.click(within(result()).getByRole('button', { name: '📤 共有・コピー' }));
    expect(calls.shared).toHaveLength(1);
    expect(calls.shared[0]).toContain('#垢抜け人生スロット');
    expect(calls.copied).toHaveLength(0);
    expect(within(result()).getByRole('status')).toHaveTextContent('');
  }, 30_000);

  it('共有シートが開けなければコピーに切り替え、コピーもできなければ「コピーできませんでした」', async () => {
    const { sharer, calls } = recordingSharer({ canShare: true, shareFails: true, copyFails: true });
    const { user } = await setup(fakeSupabase(), { sharer });
    await spinTimes(user, 15);
    await user.click(within(result()).getByRole('button', { name: '📤 共有・コピー' }));
    expect(calls.shared).toHaveLength(1);
    expect(calls.copied).toHaveLength(1);
    expect(within(result()).getByRole('status')).toHaveTextContent('コピーできませんでした');
  }, 30_000);

  it('神引きのシェア：PREMIUM 確定の回は、しるしの横の「𝕏 シェア」で年齢入りの投稿画面を開く', async () => {
    const { sharer, calls } = recordingSharer();
    const { user } = await setup(fakeSupabase(), { sharer, rng: premiumFirst() });
    await user.click(spinButton());
    await user.click(screen.getByTestId('premium'));
    await user.click(screen.getByRole('button', { name: 'この神引きを𝕏でシェア' }));
    const text = tweetText(calls.opened[0]);
    expect(text.split('\n')[0]).toBe('2歳で「👑 PREMIUM 確定!!」を引きました！');
    expect(text).toContain('総合垢抜け値 228');
    expect(text).toContain('#垢抜け人生スロット');
  });

  it('神引きのシェア：PREMIUM 確定の回は、しるしの横の「LINE」で同じ文面の LINE で送る画面を開く', async () => {
    const { sharer, calls } = recordingSharer();
    const { user } = await setup(fakeSupabase(), { sharer, rng: premiumFirst() });
    await user.click(spinButton());
    await user.click(screen.getByTestId('premium'));
    await user.click(screen.getByRole('button', { name: 'この神引きをLINEで送る' }));
    expect(lineText(calls.opened[0]).split('\n')[0]).toBe('2歳で「👑 PREMIUM 確定!!」を引きました！');
  });

  it('神引きのシェア：S ランク到達の回にも出て、ふつうの回には出ない', async () => {
    const { sharer, calls } = recordingSharer();
    const { user } = await setup(fakeSupabase(), { sharer });
    await user.click(spinButton());
    // 虹のカットインだけの回は神引きにしない
    expect(screen.queryByRole('button', { name: 'この神引きを𝕏でシェア' })).not.toBeInTheDocument();
    await spinTimes(user, 7);
    await user.click(screen.getByRole('button', { name: 'この神引きを𝕏でシェア' }));
    expect(tweetText(calls.opened[0]).split('\n')[0]).toMatch(/^16歳で.*スキンケアがSランクに到達！$/);
    // 次の回（S 到達なし）では消える
    await user.click(spinButton());
    expect(screen.queryByRole('button', { name: 'この神引きを𝕏でシェア' })).not.toBeInTheDocument();
  }, 30_000);

  it('神引きのシェアボタンは、演出が終わってお祝いの時刻になってから出る（full）', async () => {
    render(
      <GameScreen
        backend={fakeSupabase()}
        fallback={createLocalBackend(memoryStorage())}
        rng={premiumFirst()}
        animation="full"
        effectRng={effectRngOf()}
      />,
    );
    await screen.findByRole('list', { name: 'ステータス' });
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'] });
    try {
      fireEvent.click(spinButton());
      await act(async () => {});
      act(() => vi.advanceTimersByTime(3800));
      expect(screen.queryByRole('button', { name: 'この神引きを𝕏でシェア' })).not.toBeInTheDocument();
      act(() => vi.advanceTimersByTime(5500));
      expect(screen.getByRole('button', { name: 'この神引きを𝕏でシェア' })).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});

/** 呼ばれた効果音・BGM を記録する偽物 */
function recordingSound() {
  const calls: string[] = [];
  /** 切り替えた BGM の曲（calls とは別に残す） */
  const tracks: BgmTrack[] = [];
  const player: SoundPlayer = {
    unlock: () => calls.push('unlock'),
    startSpin: () => calls.push('startSpin'),
    revealSpin: (rarities, rankUp) => calls.push(`reveal:${rarities.join(',')}:${rankUp ? 'rankUp' : 'noRankUp'}`),
    cue: (name) => calls.push(`cue:${name}`),
    cutIn: () => calls.push('cutIn'),
    toggledOn: () => calls.push('toggledOn'),
    startBgm: () => calls.push('startBgm'),
    stopBgm: () => calls.push('stopBgm'),
    setBgmTrack: (track) => {
      tracks.push(track);
    },
  };
  return { player, calls, tracks };
}

/** BGM を OFF にした設定（効果音だけを確かめるとき） */
const bgmOff = () => memoryStorage({ [BGM_SETTING_KEY]: 'off' });

describe('効果音', () => {
  // 乱数 0：全マスで虹を引くが、苦手のヘアは ×0.7 で +22 のゴールド
  const sixRainbow = 'rainbow,gold,rainbow,rainbow,rainbow,rainbow';

  it('回す → スタート音、結果 → 6 マスの停止音（レアリティつき）。カットインの回はファンファーレの代わりにカットインの音', async () => {
    const { player, calls } = recordingSound();
    const { user } = await setup(fakeSupabase(), { sound: player, settingsStorage: bgmOff() });
    expect(calls).toEqual([]);

    await user.click(spinButton());
    // 全マス虹（格 3）なので、演出を静かにしても予告は青が出る
    // 結果のあとで前兆に入るので、最後に前兆の音
    expect(calls).toEqual(['unlock', 'startSpin', 'cue:flash-blue', `reveal:${sixRainbow}:noRankUp`, 'cutIn', 'cue:omen']);
  });

  it('カットインがない回でランクアップしたら、ファンファーレつきの停止音だけ', async () => {
    const { player, calls } = recordingSound();
    // 0.1：全マスでゴールドを引く（得意のスキンケアは +30 以上で虹、苦手のヘアは +14 でノーマル）。虹 1 マス・合計も届かずカットインなし、
    // スキンケアが F に上がる。前兆には入らない（0.1 ≥ 8%）
    const { user } = await setup(fakeSupabase(), { sound: player, settingsStorage: bgmOff(), rng: () => 0.1 });
    await user.click(spinButton());
    expect(calls).toEqual(['unlock', 'startSpin', `reveal:rainbow,normal,${Array(4).fill('gold').join(',')}:rankUp`]);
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

/** 7 人ともすべての画像（立ち絵・カード・胸から上の絵）がある（URL は仮。どのヒロインも同じ URL）。ロゴはなし */
const ONE_HEROINE: ArtCatalog = Object.fromEntries(ART_KEYS.map((k) => [k, `/art/${k}.webp`]));
const ALL_ART: ArtLibrary = { heroines: Object.fromEntries(HEROINE_IDS.map((h) => [h, ONE_HEROINE])), logos: {} };
/** 胸から上の絵がない（第 8 週までの 10 枚だけ）。演出では立ち絵を肩から上に切り抜く */
const CHARA_ONLY: ArtCatalog = Object.fromEntries(ART_KEYS.filter((k) => !k.startsWith('bust-')).map((k) => [k, `/art/${k}.webp`]));
const CHARA_ONLY_ART: ArtLibrary = { heroines: Object.fromEntries(HEROINE_IDS.map((h) => [h, CHARA_ONLY])), logos: {} };
/** ロゴもある */
const WITH_LOGOS: ArtLibrary = { ...ALL_ART, logos: Object.fromEntries(LOGO_KEYS.map((k) => [k, `/art/${k}.webp`])) };

describe('女の子のイラスト（画像あり／なし・壊れた画像。第 7 週 ステップ 3 の受入基準）', () => {
  const chara = () => screen.getByTestId('period-chara');

  it('画像がないときは、年齢の帯の横に年代の絵文字（読み上げは「0〜5歳のわたし」）', async () => {
    await setup();
    expect(within(chara()).getByRole('img', { name: '0〜5歳のわたし' })).toHaveTextContent('👶');
    expect(screen.queryByTestId('art-image')).not.toBeInTheDocument();
  });

  it('画像があれば年代の立ち絵を出し、6 歳で小学生の立ち絵に変わる', async () => {
    const { user } = await setup(fakeSupabase(), { art: ALL_ART, rng: () => 0.3 });
    const img = () => within(chara()).getByRole('img');
    expect(img()).toHaveAttribute('src', '/art/chara-1-baby.webp');
    expect(img()).toHaveAccessibleName('0〜5歳のわたし');
    await spinTimes(user, 3);
    expect(img()).toHaveAttribute('src', '/art/chara-2-elementary.webp');
    expect(img()).toHaveAccessibleName('6〜11歳のわたし');
  });

  it('読み込めない画像（壊れたファイルなど）は、その場で絵文字に切り替わる', async () => {
    await setup(fakeSupabase(), { art: ALL_ART });
    fireEvent.error(within(chara()).getByTestId('art-image'));
    expect(within(chara()).queryByTestId('art-image')).not.toBeInTheDocument();
    expect(within(chara()).getByRole('img', { name: '0〜5歳のわたし' })).toHaveTextContent('👶');
  });

  it('カットインは、17 歳まではその年代の胸から上の絵、18 歳からは大当たりの画像（画像がなければ文字だけのカットイン）', async () => {
    const withArt = await setup(fakeSupabase(), { art: ALL_ART });
    await withArt.user.click(spinButton());
    // 乳幼児・小学生は 1 枚目（ランドセル）の胸から上の絵
    expect(within(screen.getByTestId('cut-in')).getByTestId('art-image')).toHaveAttribute('data-art', 'bust-1-child');
    await spinTimes(withArt.user, 7);
    expect(screen.getByTestId('period')).toHaveTextContent('16歳');
    expect(within(screen.getByTestId('cut-in')).getByTestId('art-image')).toHaveAttribute('data-art', 'bust-3-high');
    // 演出の立ち絵は肩から上だけ。年齢の帯の横は全身のまま
    expect(within(screen.getByTestId('cut-in')).getByTestId('art-bust')).toContainElement(
      within(screen.getByTestId('cut-in')).getByTestId('art-image'),
    );
    expect(within(screen.getByTestId('period-chara')).queryByTestId('art-bust')).not.toBeInTheDocument();
    await withArt.user.click(spinButton());
    expect(screen.getByTestId('period')).toHaveTextContent('18歳');
    expect(within(screen.getByTestId('cut-in')).getByTestId('art-image')).toHaveAttribute('data-art', 'cutin-jackpot');
    expect(within(screen.getByTestId('cut-in')).queryByTestId('art-bust')).not.toBeInTheDocument();
    withArt.unmount();

    // 胸から上の絵がなければ、その年代の立ち絵を肩から上に切り抜く（第 8 週までの画像のまま）
    const charaOnly = await setup(fakeSupabase(), { art: CHARA_ONLY_ART });
    await charaOnly.user.click(spinButton());
    expect(within(screen.getByTestId('cut-in')).getByTestId('art-image')).toHaveAttribute('data-art', 'chara-1-baby');
    expect(within(screen.getByTestId('cut-in')).getByTestId('art-bust')).toBeInTheDocument();
    charaOnly.unmount();

    const without = await setup();
    await without.user.click(spinButton());
    expect(within(screen.getByTestId('cut-in')).queryByTestId('art-image')).not.toBeInTheDocument();
    expect(within(screen.getByTestId('cut-in')).queryByTestId('art-emoji')).not.toBeInTheDocument();
  });

  it('30 歳のリザルト：★8 以上は最高ランクのイラスト', async () => {
    const { user } = await setup(fakeSupabase(), { art: ALL_ART });
    await spinTimes(user, 15);
    expect(screen.getByTestId('stars')).toHaveAccessibleName('評価 ★10（10 段階）');
    const img = within(screen.getByTestId('voice')).getByTestId('art-image');
    expect(img).toHaveAttribute('data-art', 'result-best');
    expect(img).toHaveAccessibleName('最高ランクを達成した30歳のわたし');
  }, 30_000);
});

describe('女の子のイラスト（full：発展ビューとデビュー帯）', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  async function setupFull(effect: EffectRolls) {
    render(
      <GameScreen
        backend={fakeSupabase()}
        fallback={createLocalBackend(memoryStorage())}
        rng={zero}
        animation="full"
        effectRng={effectRngOf(effect)}
        art={ALL_ART}
      />,
    );
    await screen.findByRole('list', { name: 'ステータス' });
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'] });
  }
  async function click(el: HTMLElement) {
    fireEvent.click(el);
    await act(async () => {});
  }
  const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));

  it('激アツ発展のビューの煽りに、その年代の胸から上の絵（2 歳は 1 枚目）が出る', async () => {
    await setupFull({ pseudo: 0.5 });
    await click(spinButton());
    advance(1860);
    expect(within(screen.getByTestId('develop')).getByTestId('art-image')).toHaveAttribute('data-art', 'bust-1-child');
    expect(within(screen.getByTestId('develop')).getByTestId('art-bust')).toBeInTheDocument();
  });

  it('デビュー帯に新しい年代の立ち絵が出る。年齢の帯の立ち絵は、帯が出て背景が切り替わるまで前の年代のまま', async () => {
    await setupFull({});
    for (let i = 0; i < 2; i++) {
      await click(spinButton());
      advance(6000);
    }
    await click(spinButton());
    const headerChara = () => within(screen.getByTestId('period-chara')).getByTestId('art-image');
    advance(3500); // カットインの途中：まだ前の年代
    expect(headerChara()).toHaveAttribute('data-art', 'chara-1-baby');
    advance(500); // 4.0 秒：デビュー帯が出て、背景が切り替わる
    expect(within(screen.getByTestId('debut-band')).getByRole('img')).toHaveAccessibleName('6〜11歳のわたし');
    expect(within(screen.getByTestId('debut-band')).getByTestId('art-bust')).toBeInTheDocument();
    expect(headerChara()).toHaveAttribute('data-art', 'chara-2-elementary');
  });
});

describe('成長アルバム（第 7 週 ステップ 4 の受入基準）', () => {
  const albumButton = () => screen.getByRole('button', { name: '📖 アルバム' });

  it('まだ 1 回もゴールしていなければ「30歳まで育てると、ここに人生が残ります」。「◀ ゲームに戻る」で戻る', async () => {
    const { user } = await setup();
    await user.click(albumButton());
    expect(await screen.findByTestId('album-empty')).toHaveTextContent('30歳まで育てると、ここに人生が残ります');
    expect(screen.queryByRole('button', { name: '回す' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '◀ ゲームに戻る' }));
    expect(spinButton()).toBeInTheDocument();
  });

  it('ゴールした人生がアルバムに残り、詳細で 0〜30 歳の推移と 2 歳ごとのストーリーが見られる。始め直しても、読み込み直しても残る', async () => {
    const storage = memoryStorage();
    const first = await setup(fakeSupabase(storage));
    await spinTimes(first.user, 15);
    const title = screen.getByTestId('final-title').textContent ?? '';

    // ゴールしたまま始め直していない人生も、いちばん上に出る
    await first.user.click(albumButton());
    const card = await screen.findByRole('button', { name: /^1周目の人生：/ });
    expect(card).toHaveAccessibleName(`1周目の人生：${title} ★10 / 10（くわしく見る）`);
    expect(card).toHaveTextContent('ゴールしたばかり');
    await first.user.click(screen.getByRole('button', { name: '◀ ゲームに戻る' }));

    await first.user.click(screen.getByRole('button', { name: '👶 もう一度人生を始める' }));
    expect(screen.getByTestId('period')).toHaveTextContent('0歳（乳幼児）');
    first.unmount();

    // 読み込み直しても残る
    const second = await setup(fakeSupabase(storage));
    await second.user.click(albumButton());
    const saved = await screen.findByRole('button', { name: /^1周目の人生：/ });
    expect(saved).not.toHaveTextContent('ゴールしたばかり');
    expect(saved).toHaveTextContent(/\d{4}\/\d{1,2}\/\d{1,2}/);
    expect(saved).toHaveTextContent('同世代100万人中');

    await second.user.click(saved);
    const steps = await screen.findAllByTestId('life-step');
    expect(steps).toHaveLength(15);
    expect(steps[0]).toHaveTextContent('2歳（乳幼児）');
    expect(steps[2]).toHaveTextContent('6歳（小学生）');
    expect(steps[14]).toHaveTextContent('30歳（社会人）');
    expect(screen.getByRole('img', { name: /^総合垢抜け値の推移：0歳 [\d,]+ → 30歳 [\d,]+$/ })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: '2歳ごとの成長' })).toHaveTextContent('🎉 ミッション達成 +15');
    expect(screen.getByRole('region', { name: '30歳のステータス' })).toHaveTextContent('得意');

    await second.user.click(screen.getByRole('button', { name: '◀ アルバムに戻る' }));
    expect(screen.getByRole('list', { name: 'アルバム' })).toBeInTheDocument();
  }, 30_000);

  it('アルバムを読み込めなかったら、エラーを出す（ゲームには戻れる）', async () => {
    const base = fakeSupabase();
    const broken: Backend = { ...base, game: { ...base.game, loadAlbum: () => Promise.reject(new Error('通信エラー')) } };
    const { user } = await setup(broken);
    await user.click(albumButton());
    expect(await screen.findByRole('alert')).toHaveTextContent('アルバムを読み込めませんでした：通信エラー');
    await user.click(screen.getByRole('button', { name: '◀ ゲームに戻る' }));
    expect(spinButton()).toBeInTheDocument();
  });
});

describe('確変モード（第 8 週 ステップ 5 の受入基準）', () => {
  const label = () => screen.getByTestId('stage-label');
  const strip = () => screen.queryByTestId('kakuhen-strip');
  const kakuhenLogs = () => within(screen.getByRole('region', { name: '成長ログ' })).queryAllByTestId('log-kakuhen');

  it('PREMIUM の回は必ず確変に突入：炎のステージ・「あと 3 回」の帯・ログ。3 回回すと継続の抽選に外れて終了（回数と伸び）', async () => {
    const { user } = await setup(fakeSupabase(), { rng: premiumFirst() });
    await user.click(spinButton());
    expect(label()).toHaveAttribute('data-stage', 'kakuhen');
    expect(label()).toHaveTextContent('🔥 SUPER KAKUHEN 🔥');
    expect(screen.getByTestId('stage-backdrop')).toHaveAttribute('data-stage', 'kakuhen');
    expect(strip()).toHaveTextContent('🔥 確変中 あと 3 回');
    expect(kakuhenLogs().map((l) => l.textContent)).toEqual(['🔥 確変突入！ SUPER KAKUHEN（👑 PREMIUM 確定）']);
    // 確変中は前兆に入らない
    expect(screen.queryByText(/前兆発生中/)).not.toBeInTheDocument();

    await user.click(spinButton());
    expect(strip()).toHaveTextContent('🔥 確変中 あと 2 回');
    await user.click(spinButton());
    expect(strip()).toHaveTextContent('🔥 確変中 あと 1 回');
    // 3 回目：継続の抽選（乱数 0）に外れて終了。年代のステージに戻る
    await user.click(spinButton());
    expect(strip()).not.toBeInTheDocument();
    expect(label()).toHaveAttribute('data-stage', 'school');
    expect(kakuhenLogs().at(-1)).toHaveTextContent(/^確変終了：3 回で 総合 \+[\d,]+$/);
  }, 30_000);

  it('継続の抽選に当たると「🔥 確変継続！ 2 セット目」で、もう 3 回', async () => {
    const rng = zeroExcept((s, k) => ((s === 0 && k === PREMIUM_DRAW) || (s === 3 && k === KAKUHEN_DRAW) ? 0.99 : null));
    const { user } = await setup(fakeSupabase(), { rng });
    await spinTimes(user, 4);
    expect(kakuhenLogs().at(-1)).toHaveTextContent('🔥 確変継続！ 2 セット目');
    expect(strip()).toHaveTextContent('🔥 確変中 あと 3 回（2 セット目）');
    expect(label()).toHaveAttribute('data-stage', 'kakuhen');
  }, 30_000);

  it('再読み込みしても、炎のステージと残りの回数が残る', async () => {
    const storage = memoryStorage();
    const first = await setup(fakeSupabase(storage), { rng: premiumFirst() });
    await spinTimes(first.user, 2);
    first.unmount();
    await setup(fakeSupabase(storage));
    expect(label()).toHaveAttribute('data-stage', 'kakuhen');
    expect(strip()).toHaveTextContent('🔥 確変中 あと 2 回');
  }, 30_000);

  describe('full：全画面の確変突入と継続の抽選', () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));
    /** 条件を満たすまで 50 ミリ秒ずつ進める（最大 max ミリ秒） */
    function advanceUntil(ok: () => boolean, max = 10_000) {
      for (let t = 0; t < max && !ok(); t += 50) advance(50);
      expect(ok()).toBe(true);
    }
    const overlay = () => screen.queryByTestId('kakuhen-overlay');

    async function setupFull(rng: Rng) {
      render(
        <GameScreen
          backend={fakeSupabase()}
          fallback={createLocalBackend(memoryStorage())}
          rng={rng}
          animation="full"
          effectRng={effectRngOf()}
        />,
      );
      await screen.findByRole('list', { name: 'ステータス' });
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'] });
    }
    async function click(el: HTMLElement) {
      fireEvent.click(el);
      await act(async () => {});
    }

    it('突入の回：お祝いのあとに「🔥 確変突入!!」の全画面が出て、背景が炎のステージに変わり、少しして消える', async () => {
      await setupFull(premiumFirst());
      await click(spinButton());
      // PREMIUM の暗転（1.8 秒）のぶん長く待つ
      advanceUntil(() => overlay() !== null, 15_000);
      expect(overlay()).toHaveAttribute('data-kind', 'enter');
      expect(overlay()).toHaveTextContent('🔥 確変突入!!');
      expect(overlay()).toHaveTextContent('👑 PREMIUM 確定で突入！');
      expect(screen.getByTestId('stage-backdrop')).toHaveAttribute('data-stage', 'kakuhen');
      advanceUntil(() => overlay() === null, 3000);
      expect(screen.getByTestId('kakuhen-strip')).toHaveTextContent('あと 3 回');
    });

    it('セットの最後：「🔥 継続抽選…」の煽りのあとに「🔥 確変継続!!」。タップで飛ばせる', async () => {
      await setupFull(zeroExcept((s, k) => ((s === 0 && k === PREMIUM_DRAW) || (s === 3 && k === KAKUHEN_DRAW) ? 0.99 : null)));
      // 1〜3 回目は演出を待たずに次を回す
      for (let i = 0; i < 3; i++) await click(spinButton());
      await click(spinButton());
      advanceUntil(() => overlay() !== null);
      expect(overlay()).toHaveAttribute('data-phase', 'tease');
      expect(overlay()).toHaveTextContent('🔥 継続抽選…');
      advanceUntil(() => overlay()?.getAttribute('data-phase') === 'result', 2000);
      expect(overlay()).toHaveTextContent('🔥 確変継続!!');
      expect(overlay()).toHaveTextContent('2 セット目');
      const el = overlay();
      if (el === null) throw new Error('確変の全画面がありません');
      fireEvent.click(el);
      expect(overlay()).not.toBeInTheDocument();
      advance(5000);
      expect(overlay()).not.toBeInTheDocument();
    });

    it('継続の抽選に外れた回は、全画面の抽選を出さず（ガセなし）、成長ログに「確変終了」と確変の回数と伸び', async () => {
      await setupFull(premiumFirst());
      for (let i = 0; i < 3; i++) await click(spinButton());
      await click(spinButton());
      advance(10_000);
      expect(overlay()).not.toBeInTheDocument();
      expect(screen.queryByTestId('kakuhen-strip')).not.toBeInTheDocument();
      expect(screen.getByRole('list', { name: 'ログ' })).toHaveTextContent(/確変終了：3 回で 総合 \+[\d,]+/);
    });
  });
});

describe('ヒロインと隠しルート「モンスター娘」（第 8 週 ステップ 6 の受入基準。本番公開後に 6 歳のデビューで分かれるように）', () => {
  /** 最初の人生はふつうのヒロイン、2 周目（15 回のあと）の以前のモンスター娘の抽選の乱数だけ当たり（いまは 0 歳で分かれない） */
  function monsterSecond(): Rng {
    let i = 0;
    return () => (i++ === NEW_GAME_DRAWS + 15 * SPIN_DRAWS + MONSTER_DRAW ? 0.99 : 0);
  }
  const log = () => screen.getByRole('list', { name: 'ログ' });
  /** その回の演出（instant ではカットインがタップまで残る）を閉じて、手が空いた状態にする */
  async function settle(user: ReturnType<typeof userEvent.setup>) {
    const cut = screen.queryByTestId('cut-in');
    if (cut) await user.click(cut);
  }

  it('新しく始めると 0 歳では隠しルートは出ない。6 歳のデビューで分かれたら、演出のあとに全画面の「👹 隠しルート解放!!」（タップで閉じる）とログ、ステージの札', async () => {
    const { user } = await setup(fakeSupabase(), { rng: monsterAtSix() });
    expect(screen.queryByTestId('monster-intro')).not.toBeInTheDocument();
    expect(screen.queryByTestId('route-label')).not.toBeInTheDocument();
    await spinTimes(user, 2);
    await settle(user);
    expect(screen.queryByTestId('monster-intro')).not.toBeInTheDocument();
    await user.click(spinButton());
    // その回の演出が終わるまでは、分かれたことを見せない（札も全画面もまだ）
    expect(screen.queryByTestId('monster-intro')).not.toBeInTheDocument();
    expect(screen.queryByTestId('route-label')).not.toBeInTheDocument();
    expect(log()).not.toHaveTextContent('👹 隠しルート解放!!');
    await settle(user);
    const intro = await screen.findByTestId('monster-intro');
    expect(intro).toHaveTextContent('👹 隠しルート解放!!');
    expect(intro).toHaveTextContent('モンスター娘の人生がはじまった…！');
    expect(log()).toHaveTextContent('👹 隠しルート解放!! モンスター娘の人生がはじまった…！');
    expect(screen.getByTestId('route-label')).toHaveTextContent('👹 モンスター娘ルート');
    await user.click(intro);
    expect(screen.queryByTestId('monster-intro')).not.toBeInTheDocument();
    // 画像がなければ、年代で進化する絵文字（6 歳は 😈）
    expect(within(screen.getByTestId('period-chara')).getByRole('img')).toHaveTextContent('😈');
  });

  it('もう一度人生を始めても、0 歳でモンスター娘ルートにはならない（以前の抽選の位置の乱数が当たっても）', async () => {
    const { user } = await setup(fakeSupabase(), { rng: monsterSecond() });
    await spinTimes(user, 15);
    await user.click(screen.getByRole('button', { name: /もう一度人生を始める/ }));
    expect(screen.queryByTestId('monster-intro')).not.toBeInTheDocument();
    expect(screen.queryByTestId('route-label')).not.toBeInTheDocument();
  }, 30_000);

  it('分かれたあとの成長ログはモンスター娘専用のストーリー（6 歳までは分かれる前の子のストーリー）。回すと全画面は閉じる', async () => {
    const { user } = await setup(fakeSupabase(), { rng: monsterAtSix() });
    await spinTimes(user, 3);
    await settle(user);
    expect(await screen.findByTestId('monster-intro')).toBeInTheDocument();
    expect(log()).not.toHaveTextContent(MONSTER_STORIES.baby.skincare[0] ?? '');
    await user.click(spinButton());
    expect(screen.queryByTestId('monster-intro')).not.toBeInTheDocument();
    const text = log().textContent ?? '';
    expect(MONSTER_STORIES.child.skincare.some((t) => text.includes(`8歳：${t}`))).toBe(true);
  });

  it('30 歳のリザルトはモンスター娘の称号（★10 は『伝説の美モンスター女神』）と決め台詞。アルバムに 👹 のしるし', async () => {
    const { user } = await setup(fakeSupabase(), { rng: monsterAtSix() });
    await spinTimes(user, 15);
    const card = screen.getByRole('region', { name: 'リザルト' });
    expect(card).toHaveTextContent('伝説の美モンスター女神');
    expect(card).toHaveTextContent('魔界から人間界にやってきて30年。');
    // 2 周目はふつうのヒロイン：全画面も札も出ない
    await user.click(screen.getByRole('button', { name: /もう一度人生を始める/ }));
    expect(screen.queryByTestId('monster-intro')).not.toBeInTheDocument();
    expect(screen.queryByTestId('route-label')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '📖 アルバム' }));
    const first = await screen.findByRole('button', { name: /1周目の人生：👹 モンスター娘ルート 『伝説の美モンスター女神』/ });
    expect(within(first).getByTestId('album-monster')).toHaveTextContent('👹');
  }, 30_000);

  it('6 歳で分かれたら、全画面と専用の音とログ', async () => {
    const { player, calls } = recordingSound();
    const { user } = await setup(fakeSupabase(), { rng: monsterAtSix(), sound: player, settingsStorage: bgmOff() });
    await spinTimes(user, 3);
    expect(calls).not.toContain('cue:monster');
    await settle(user);
    expect(await screen.findByTestId('monster-intro')).toBeInTheDocument();
    expect(calls).toContain('cue:monster');
    expect(log()).toHaveTextContent('👹 隠しルート解放!!');
    expect(screen.getByTestId('route-label')).toBeInTheDocument();
  });

  it('モンスター娘ルートは専用の BGM（解放が出た瞬間から。それまでは通常の曲）。アルバムを開いている間は通常の曲、戻るとまた専用の曲', async () => {
    const { player, tracks } = recordingSound();
    const { user } = await setup(fakeSupabase(), { rng: monsterAtSix(), sound: player });
    await spinTimes(user, 3);
    expect(tracks.at(-1)).toBe('normal');
    await settle(user);
    await screen.findByTestId('monster-intro');
    expect(tracks.at(-1)).toBe('monster');
    await user.click(screen.getByTestId('monster-intro'));
    await user.click(screen.getByRole('button', { name: '📖 アルバム' }));
    expect(tracks.at(-1)).toBe('normal');
    await user.click(await screen.findByRole('button', { name: '◀ ゲームに戻る' }));
    expect(tracks.at(-1)).toBe('monster');
  });

  it('モンスター娘ルートの確変（炎のステージ）の間は確変アレンジ、終わるとモンスター娘の曲に戻る', async () => {
    const { player, tracks } = recordingSound();
    const { user } = await setup(fakeSupabase(), {
      // 6 歳の回のあとは前兆に入らず（前兆の乱数は 12 個目。大きいと入らない）、8 歳の回が PREMIUM
      rng: monsterAtSix((s, k) => (s === 2 && k === 12 ? 0.99 : s === 3 && k === PREMIUM_DRAW ? 0.99 : null)),
      sound: player,
    });
    await spinTimes(user, 3);
    await settle(user);
    await screen.findByTestId('monster-intro');
    await user.click(spinButton());
    expect(screen.getByTestId('stage-label')).toHaveAttribute('data-stage', 'kakuhen');
    expect(tracks.at(-1)).toBe('monster-kakuhen');
    // 3 回で確変が終わる（継続の抽選は乱数 0 で外れ）
    await spinTimes(user, 3);
    expect(screen.queryByTestId('kakuhen-strip')).not.toBeInTheDocument();
    expect(tracks.at(-1)).toBe('monster');
  }, 30_000);

  it('ふつうのヒロインの人生は通常の BGM のまま。30 歳のリザルトまではモンスター娘の曲、次の人生がふつうなら通常の曲に戻る', async () => {
    const normal = recordingSound();
    const first = await setup(fakeSupabase(), { sound: normal.player });
    await first.user.click(spinButton());
    expect(normal.tracks.every((t) => t === 'normal')).toBe(true);
    first.unmount();

    const { player, tracks } = recordingSound();
    const { user } = await setup(fakeSupabase(), { rng: monsterAtSix(), sound: player });
    await spinTimes(user, 15);
    expect(screen.getByRole('region', { name: 'リザルト' })).toBeInTheDocument();
    expect(tracks.at(-1)).toBe('monster');
    await user.click(screen.getByRole('button', { name: /もう一度人生を始める/ }));
    expect(tracks.at(-1)).toBe('normal');
  }, 30_000);

  it('ヒロインのフォルダの絵を使う（分かれる前は着せ替えている子の絵、解放が出たらモンスター娘の絵）', async () => {
    const art: ArtLibrary = {
      heroines: { monster: { 'chara-2-elementary': '/art/monster/child.webp' }, brown: { 'chara-2-elementary': '/art/brown/child.webp' } },
      logos: {},
    };
    const { user } = await setup(fakeSupabase(), { rng: monsterAtSix(), art });
    await spinTimes(user, 3);
    expect(within(screen.getByTestId('period-chara')).getByRole('img')).toHaveAttribute('src', '/art/brown/child.webp');
    await settle(user);
    await screen.findByTestId('monster-intro');
    expect(within(screen.getByTestId('period-chara')).getByRole('img')).toHaveAttribute('src', '/art/monster/child.webp');
  });

  it('ロゴがあれば、大当たり・ゴールのカットインと PREMIUM の全画面に文字の代わりにロゴを出す', async () => {
    const first = await setup(fakeSupabase(), { art: WITH_LOGOS });
    await first.user.click(spinButton());
    expect(within(screen.getByTestId('cut-in')).getByTestId('cutin-logo')).toHaveAttribute('src', '/art/logo-jackpot.webp');
    await spinTimes(first.user, 14);
    expect(within(screen.getByTestId('cut-in')).getByTestId('cutin-logo')).toHaveAttribute('src', '/art/logo-goal.webp');
    first.unmount();

    const second = await setup(fakeSupabase(), { art: WITH_LOGOS, rng: premiumFirst() });
    await second.user.click(spinButton());
    expect(within(screen.getByTestId('premium')).getByTestId('premium-logo')).toHaveAttribute('src', '/art/logo-premium.webp');
    expect(screen.getByTestId('premium')).toHaveTextContent('確定!!');
  }, 30_000);
});

describe('溜め（パチスロ風の予兆：「これは…？」・暗転・カーテン。full：偽のタイマー）', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  async function setupFull(effect: EffectRolls, extra: { rng?: Rng; art?: ArtLibrary; sound?: SoundPlayer } = {}) {
    render(
      <GameScreen
        backend={fakeSupabase()}
        fallback={createLocalBackend(memoryStorage())}
        rng={extra.rng ?? zero}
        animation="full"
        effectRng={effectRngOf(effect)}
        settingsStorage={bgmOff()}
        {...(extra.art ? { art: extra.art } : {})}
        {...(extra.sound ? { sound: extra.sound } : {})}
      />,
    );
    await screen.findByRole('list', { name: 'ステータス' });
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'] });
  }
  async function click(el: HTMLElement) {
    fireEvent.click(el);
    await act(async () => {});
  }
  const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));
  const stoppedCount = () => screen.queryAllByTestId('gain').length;
  const buildup = () => screen.queryByTestId('buildup');

  it('大当たりの回の暗転：リールが回ったまま真っ暗になり、ロゴ「JACKPOT」が光って出て、明けてからリールが止まる', async () => {
    const { player, calls } = recordingSound();
    await setupFull({ buildup: 0.95 }, { art: WITH_LOGOS, sound: player });
    await click(spinButton());
    expect(buildup()).toHaveAttribute('data-kind', 'blackout');
    expect(within(buildup() ?? document.body).getByRole('img', { name: 'JACKPOT!!' })).toHaveAttribute('src', '/art/logo-jackpot.webp');
    expect(calls).toContain('cue:blackout-hit');
    advance(1750);
    expect(buildup()).toBeInTheDocument();
    expect(stoppedCount()).toBe(0);
    advance(50); // 1.8 秒：明ける
    expect(buildup()).not.toBeInTheDocument();
    expect(stoppedCount()).toBe(0);
    advance(460); // 2.26 秒：いちばん左が止まる（溜めのぶんだけ遅れる）
    expect(stoppedCount()).toBe(1);
    advance(3000);
    expect(stoppedCount()).toBe(6);
    expect(screen.getByTestId('cut-in')).toBeInTheDocument();
  });

  it('システムバグ：画面がバグって「ERROR」「システムに異常発生…」→「REBOOT…」→ ロゴ「JACKPOT」。明けてからリールが止まる（出たら当たり確定）', async () => {
    const { player, calls } = recordingSound();
    await setupFull({ buildup: 0.58 }, { art: WITH_LOGOS, sound: player });
    await click(spinButton());
    expect(buildup()).toHaveAttribute('data-kind', 'glitch');
    expect(buildup()).toHaveTextContent('ERROR');
    expect(buildup()).toHaveTextContent('システムに異常発生…');
    expect(buildup()).toHaveTextContent('REBOOT…');
    expect(within(buildup() ?? document.body).getByRole('img', { name: 'JACKPOT!!' })).toHaveAttribute('src', '/art/logo-jackpot.webp');
    expect(calls).toContain('cue:glitch');
    advance(2150);
    expect(buildup()).toBeInTheDocument();
    expect(stoppedCount()).toBe(0);
    advance(50); // 2.2 秒：明ける
    expect(buildup()).not.toBeInTheDocument();
    expect(stoppedCount()).toBe(0);
    advance(3500);
    expect(stoppedCount()).toBe(6);
    expect(screen.getByTestId('cut-in')).toBeInTheDocument();
  });

  it('システムバグはタップで飛ばせる', async () => {
    await setupFull({ buildup: 0.58 });
    await click(spinButton());
    const b = buildup();
    expect(b).toHaveAttribute('data-kind', 'glitch');
    if (b) await click(b);
    expect(buildup()).not.toBeInTheDocument();
  });

  it('ロゴの画像がなければ、文字のロゴを出す', async () => {
    await setupFull({ buildup: 0.95 });
    await click(spinButton());
    expect(screen.getByTestId('buildup-reveal')).toHaveTextContent('JACKPOT!!');
  });

  it('「これは…？」：画面は止めずに 6 マスの真ん中に文字だけ出て（ミッションのカードと重ならない）、1.6 秒で消える', async () => {
    await setupFull({ buildup: 0.7, buildupText: 0.99 });
    await click(spinButton());
    expect(buildup()).toHaveAttribute('data-kind', 'kore');
    expect(buildup()).toHaveTextContent('まさか…！？');
    // 6 マスの上に重ねる（ステータスの一覧と同じ枠の中）
    expect(screen.getByRole('list', { name: 'ステータス' }).parentElement).toContainElement(buildup());
    expect(screen.queryByTestId('buildup-reveal')).not.toBeInTheDocument();
    advance(1600);
    expect(buildup()).not.toBeInTheDocument();
  });

  it('溜めは「演出スキップ ▶▶」で飛ばせる（あとから溜めもカットインも出ない）', async () => {
    await setupFull({ buildup: 0.95 });
    await click(spinButton());
    expect(buildup()).toBeInTheDocument();
    await click(screen.getByRole('button', { name: '演出スキップ ▶▶' }));
    expect(buildup()).not.toBeInTheDocument();
    expect(stoppedCount()).toBe(6);
    advance(6000);
    expect(buildup()).not.toBeInTheDocument();
    expect(screen.queryByTestId('cut-in')).not.toBeInTheDocument();
  });

  it('暗転・カーテンはタップで飛ばせる', async () => {
    await setupFull({ buildup: 0.95 });
    await click(spinButton());
    await click(screen.getByTestId('buildup'));
    expect(buildup()).not.toBeInTheDocument();
    expect(stoppedCount()).toBe(6);
  });

  it('instant（自動テスト・視差効果を減らす設定）では溜めを出さない', async () => {
    const { user } = await setup(fakeSupabase(), { effectRng: effectRngOf({ buildup: 0.95 }) });
    await user.click(spinButton());
    expect(buildup()).not.toBeInTheDocument();
    expect(screen.getByTestId('cut-in')).toBeInTheDocument();
  });

  it('何もない回は、溜めの乱数が低ければ出ない', async () => {
    await setupFull({ buildup: 0.4 });
    await click(spinButton());
    expect(buildup()).not.toBeInTheDocument();
  });

  it('ステップアップ：青「おや…？」→ 緑「これは…？」→ 赤「激熱!!」とオーラと文字が昇格し、明けてからリールが止まる', async () => {
    const { player, calls } = recordingSound();
    await setupFull({ buildup: 0.8, buildupLevel: 0.99 }, { sound: player });
    await click(spinButton());
    const aura = () => screen.queryByTestId('step-aura');
    expect(buildup()).toHaveAttribute('data-step', '1');
    expect(buildup()).toHaveTextContent('おや…？');
    expect(aura()).toHaveAttribute('data-step', '1');
    advance(600);
    expect(buildup()).toHaveTextContent('これは…？');
    expect(aura()).toHaveAttribute('data-step', '2');
    advance(600);
    expect(buildup()).toHaveTextContent('激熱!!');
    expect(aura()).toHaveAttribute('data-step', '3');
    expect(calls).toEqual(expect.arrayContaining(['cue:step-blue', 'cue:step-green', 'cue:step-red']));
    expect(calls).not.toContain('cue:step-rainbow');
    advance(1150); // 2.35 秒：まだ回っている（3 段 × 0.6 秒 + 0.6 秒）
    expect(buildup()).toBeInTheDocument();
    expect(stoppedCount()).toBe(0);
    advance(50);
    expect(buildup()).not.toBeInTheDocument();
    expect(aura()).not.toBeInTheDocument();
    advance(3000);
    expect(stoppedCount()).toBe(6);
  });

  it('PUSH!!：押すたびに枠が 白 → 青 → 緑 → 赤 と昇格し、ロゴが飛び出してから止まり始める', async () => {
    const { player, calls } = recordingSound();
    await setupFull({ buildup: 0.9 }, { art: WITH_LOGOS, sound: player });
    await click(spinButton());
    const pushEl = () => screen.queryByTestId('push');
    const pushButton = () => screen.getByRole('button', { name: 'PUSH!!（連打）' });
    expect(pushEl()).toHaveAttribute('data-color', 'white');
    await click(pushButton());
    expect(pushEl()).toHaveAttribute('data-color', 'blue');
    await click(pushButton());
    expect(pushEl()).toHaveAttribute('data-color', 'green');
    await click(pushButton());
    expect(pushEl()).toHaveAttribute('data-color', 'red');
    expect(within(screen.getByTestId('push-reveal')).getByRole('img', { name: 'JACKPOT!!' })).toHaveAttribute(
      'src',
      '/art/logo-jackpot.webp',
    );
    expect(calls.filter((c) => c === 'cue:push')).toHaveLength(3);
    expect(calls).toContain('cue:push-hit');
    // 押している間もロゴが出ている間も、リールは回ったまま
    advance(1150);
    expect(pushEl()).toBeInTheDocument();
    expect(stoppedCount()).toBe(0);
    advance(50);
    expect(pushEl()).not.toBeInTheDocument();
    advance(3000);
    expect(stoppedCount()).toBe(6);
    expect(screen.getByTestId('cut-in')).toBeInTheDocument();
  });

  it('PUSH!! は 2.5 秒放っておくと自動で進む', async () => {
    await setupFull({ buildup: 0.9 });
    await click(spinButton());
    advance(2450);
    expect(screen.queryByTestId('push-reveal')).not.toBeInTheDocument();
    advance(50);
    expect(screen.getByTestId('push')).toHaveAttribute('data-color', 'red');
    expect(screen.getByTestId('push-reveal')).toHaveTextContent('JACKPOT!!');
    advance(1200);
    expect(screen.queryByTestId('push')).not.toBeInTheDocument();
    advance(3000);
    expect(stoppedCount()).toBe(6);
  });

  it('PUSH!! は「演出スキップ ▶▶」ですぐ結果が出る', async () => {
    await setupFull({ buildup: 0.9 });
    await click(spinButton());
    await click(screen.getByRole('button', { name: '演出スキップ ▶▶' }));
    expect(screen.queryByTestId('push')).not.toBeInTheDocument();
    expect(stoppedCount()).toBe(6);
    advance(6000);
    expect(screen.queryByTestId('push')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cut-in')).not.toBeInTheDocument();
  });

  it('逆転復活：ハズレ目（+??）で全部止まったあと、ヒビ「まだ終わらない…！」→「RETURN」で回り直し、本当の結果で止まる', async () => {
    const { player, calls } = recordingSound();
    await setupFull({ buildup: 0.86 }, { sound: player });
    const valueBefore = within(panel('スキンケア')).getByTestId('value').textContent ?? '';
    await click(spinButton());
    expect(buildup()).not.toBeInTheDocument();
    advance(1000); // 6 マスがハズレ目で止まる
    expect(stoppedCount()).toBe(6);
    expect(within(panel('スキンケア')).getByTestId('gain')).toHaveTextContent('+??');
    // 値も回す前のまま（ハズレ目に見せる）
    expect(within(panel('スキンケア')).getByTestId('value')).toHaveTextContent(valueBefore);
    expect(screen.queryByTestId('cut-in')).not.toBeInTheDocument();
    const cb = () => screen.queryByTestId('comeback');
    advance(600);
    expect(cb()).toHaveAttribute('data-phase', 'crack');
    expect(cb()).toHaveTextContent('まだ終わらない…！');
    expect(calls).toContain('cue:comeback');
    advance(1000);
    expect(cb()).toHaveAttribute('data-phase', 'return');
    expect(cb()).toHaveTextContent('RETURN');
    expect(stoppedCount()).toBe(0);
    advance(1100);
    expect(cb()).not.toBeInTheDocument();
    expect(stoppedCount()).toBe(6);
    expect(within(panel('スキンケア')).getByTestId('gain')).not.toHaveTextContent('+??');
    advance(200);
    expect(screen.getByTestId('cut-in')).toBeInTheDocument();
  });

  it('逆転復活はタップで飛ばせる', async () => {
    await setupFull({ buildup: 0.86 });
    await click(spinButton());
    advance(1600);
    await click(screen.getByTestId('comeback'));
    expect(screen.queryByTestId('comeback')).not.toBeInTheDocument();
    expect(within(panel('スキンケア')).getByTestId('gain')).not.toHaveTextContent('+??');
    advance(5000);
    expect(screen.queryByTestId('comeback')).not.toBeInTheDocument();
  });

  it('フリーズ（PREMIUM の一部）：押しても回る音もなく画面が 2 秒止まり、虹の閃光のあと SUPER PREMIUM', async () => {
    const { player, calls } = recordingSound();
    await setupFull({ buildup: 0.6 }, { rng: premiumFirst(), sound: player });
    await click(spinButton());
    expect(buildup()).toHaveAttribute('data-kind', 'freeze');
    expect(document.querySelector('[data-frozen="true"]')).not.toBeNull();
    expect(calls).not.toContain('startSpin');
    expect(calls).toContain('cue:freeze');
    expect(screen.queryByTestId('premium')).not.toBeInTheDocument();
    advance(2450);
    expect(buildup()).toBeInTheDocument();
    advance(50); // 2.5 秒：SUPER PREMIUM
    expect(buildup()).not.toBeInTheDocument();
    expect(document.querySelector('[data-frozen="true"]')).toBeNull();
    expect(screen.getByTestId('premium')).toHaveAttribute('data-super', 'true');
    expect(screen.getByTestId('premium')).toHaveTextContent('SUPER');
    expect(calls).toContain('startSpin');
    expect(calls).toContain('cue:premium');
  });

  it('誘惑 VS 垢抜け：カーテンが閉まって開くと誘惑とヒロインが対峙し、押し合いのあと「誘惑に打ち勝った！！」でロゴ → リールが止まる', async () => {
    const { player, calls } = recordingSound();
    await setupFull({ buildup: 0.62 }, { sound: player });
    await click(spinButton());
    const battle = () => screen.queryByTestId('battle');
    const curtain = () => screen.queryByTestId('curtain');
    // 先にカーテン（赤）：半分 → ガシャン → 最終煽り → 開くと VS
    expect(curtain()).toHaveAttribute('data-phase', 'half');
    expect(curtain()).toHaveTextContent('なにかが始まる…！？');
    expect(battle()).not.toBeInTheDocument();
    advance(1000);
    expect(curtain()).toHaveAttribute('data-phase', 'closed');
    expect(curtain()).toHaveAttribute('data-grade', 'red');
    advance(400);
    expect(curtain()).toHaveAttribute('data-phase', 'tease');
    advance(900); // 2.3 秒：開いて VS
    expect(curtain()).not.toBeInTheDocument();
    expect(battle()).toHaveAttribute('data-phase', 'vs');
    expect(screen.getByTestId('battle-temptation')).toHaveTextContent('😈');
    // 誘惑と対抗アクションは同じ組（0 歳の 1 組目）
    expect(screen.getByTestId('battle-temptation')).toHaveTextContent('おかしをもっと食べたい…');
    expect(screen.getByTestId('battle-heroine')).toHaveTextContent('おやつは決まった時間だけ！');
    expect(calls).toContain('cue:vs');
    expect(stoppedCount()).toBe(0);
    advance(1800);
    expect(battle()).toHaveAttribute('data-phase', 'result');
    expect(battle()).toHaveAttribute('data-outcome', 'win');
    expect(screen.getByTestId('battle-result')).toHaveTextContent('誘惑に打ち勝った！！');
    expect(screen.getByTestId('battle-result')).toHaveTextContent('WIN');
    expect(screen.getByTestId('buildup-reveal')).toHaveTextContent('JACKPOT!!');
    advance(1400);
    expect(battle()).not.toBeInTheDocument();
    expect(stoppedCount()).toBe(0);
    advance(3000);
    expect(stoppedCount()).toBe(6);
    expect(screen.getByTestId('cut-in')).toBeInTheDocument();
  });

  it('誘惑 VS 垢抜けはタップで飛ばせる', async () => {
    await setupFull({ buildup: 0.62 });
    await click(spinButton());
    advance(2500);
    await click(screen.getByTestId('battle'));
    expect(screen.queryByTestId('battle')).not.toBeInTheDocument();
    expect(stoppedCount()).toBe(6);
    advance(6000);
    expect(screen.queryByTestId('battle')).not.toBeInTheDocument();
  });

  /** 条件を満たすまで 50 ミリ秒ずつ進める（最大 max ミリ秒） */
  function advanceUntil(ok: () => boolean, max = 10_000) {
    for (let t = 0; t < max && !ok(); t += 50) advance(50);
    expect(ok()).toBe(true);
  }
  const curtain = () => screen.queryByTestId('curtain');

  it('ふつうの大当たりのカーテンは昇格しない（赤で閉まって、そのまま開いてロゴ）', async () => {
    await setupFull({ buildup: 0.99 }, { art: WITH_LOGOS });
    await click(spinButton());
    expect(curtain()).toHaveAttribute('data-phase', 'half');
    advance(1000);
    expect(curtain()).toHaveAttribute('data-grade', 'red');
    advance(1200);
    expect(curtain()).toHaveAttribute('data-grade', 'red');
    expect(screen.queryByText(/カーテンに昇格!!/)).not.toBeInTheDocument();
    advanceUntil(() => curtain()?.getAttribute('data-phase') === 'open');
    expect(within(curtain() ?? document.body).getByRole('img', { name: 'JACKPOT!!' })).toBeInTheDocument();
  });

  it('30 歳のタイムスリップ抽選：止まってからカーテンが赤で閉まり → 金 → 虹へ昇格 → 開いて「🌈 MIRACLE TIME SLIP!!」→ 20 歳へ戻る', async () => {
    const { player, calls } = recordingSound();
    await setupFull({}, { sound: player, rng: slipAt(0.99) });
    for (let i = 0; i < 14; i++) await click(spinButton());
    await click(spinButton());
    // 押した時には溜めのカーテンは出ない。6 マスが止まって演出が終わってから抽選
    expect(curtain()).not.toBeInTheDocument();
    advance(1100);
    expect(stoppedCount()).toBe(6);
    expect(curtain()).not.toBeInTheDocument();
    expect(screen.getByTestId('period')).toHaveTextContent('30歳');
    // ゴールのカットインとリザルトは、抽選の結果が出るまで出さない
    expect(screen.queryByTestId('cut-in')).not.toBeInTheDocument();
    advanceUntil(() => curtain() !== null);
    expect(curtain()).toHaveAttribute('data-phase', 'half');
    expect(curtain()).toHaveTextContent('運命のタイムスリップ抽選…！');
    expect(screen.queryByRole('region', { name: 'リザルト' })).not.toBeInTheDocument();
    expect(calls).toContain('cue:curtain');
    advance(1000);
    expect(curtain()).toHaveAttribute('data-phase', 'closed');
    expect(curtain()).toHaveAttribute('data-grade', 'red');
    expect(screen.getByTestId('curtain-grade')).toHaveTextContent('赤カーテン');
    advance(400);
    expect(curtain()).toHaveAttribute('data-grade', 'gold');
    expect(screen.getByTestId('curtain-grade')).toHaveTextContent('金カーテンに昇格!!');
    advance(800);
    expect(curtain()).toHaveAttribute('data-grade', 'rainbow');
    expect(screen.getByTestId('curtain-grade')).toHaveTextContent('虹カーテンに昇格!!');
    expect(calls).toContain('cue:step-rainbow');
    advance(800);
    expect(curtain()).toHaveAttribute('data-phase', 'tease');
    advance(900);
    expect(curtain()).toHaveAttribute('data-phase', 'open');
    expect(curtain()).toHaveTextContent('🌈 MIRACLE TIME SLIP!!');
    expect(curtain()).toHaveTextContent('10年前の20歳へ!!');
    expect(screen.getByTestId('period')).toHaveTextContent('30歳');
    advance(1200);
    expect(curtain()).not.toBeInTheDocument();
    expect(screen.getByTestId('time-slip')).toHaveAttribute('data-slip', 'rainbow');
    expect(calls).toContain('cue:time-slip');
    // 年齢だけ戻り、ステータスはそのまま
    expect(screen.getByTestId('period')).toHaveTextContent('20歳');
    expect(within(panel('スキンケア')).getByTestId('value')).toHaveTextContent('785');
    expect(screen.getByTestId('slip-label')).toHaveTextContent('🌈 MIRACLE TIME SLIP（20歳へ）');
    expect(screen.getByRole('list', { name: 'ログ' })).toHaveTextContent('10年前の20歳へ!!');
    expect(screen.queryByRole('region', { name: 'リザルト' })).not.toBeInTheDocument();
    advance(2600);
    expect(screen.queryByTestId('time-slip')).not.toBeInTheDocument();
    expect(spinButton()).toBeEnabled();

    // もう一度 30 歳に届いたら抽選はなし（1 人生に 1 回）。ゴールのカットインとリザルト
    for (let i = 0; i < 5; i++) await click(spinButton());
    advance(1300);
    expect(screen.getByTestId('cut-in')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'リザルト' })).toBeInTheDocument();
    advance(8000);
    expect(curtain()).not.toBeInTheDocument();
  }, 30_000);

  it('タイムスリップ抽選で赤（外れ）は、抽選のカーテンを出さずに（ガセなし）ゴールのカットイン・紙吹雪と一緒に 30 歳のリザルト', async () => {
    await setupFull({}, { art: WITH_LOGOS });
    for (let i = 0; i < 15; i++) await click(spinButton());
    advanceUntil(() => screen.queryByTestId('cut-in') !== null);
    expect(curtain()).not.toBeInTheDocument();
    expect(screen.getByTestId('confetti')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'リザルト' })).toBeInTheDocument();
    expect(screen.queryByTestId('time-slip')).not.toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'ログ' })).toHaveTextContent('🎉 30歳、ゴール！');
    advance(8000);
    expect(curtain()).not.toBeInTheDocument();
  }, 30_000);

  it('タイムスリップ抽選のカーテンは、タップで飛ばせる（金なら、飛ばしてもすぐ 6 年前の 24 歳へ）', async () => {
    await setupFull({}, { rng: slipAt(0.8) });
    for (let i = 0; i < 15; i++) await click(spinButton());
    advanceUntil(() => curtain() !== null);
    await click(screen.getByTestId('curtain'));
    expect(curtain()).not.toBeInTheDocument();
    expect(screen.queryByTestId('time-slip')).not.toBeInTheDocument();
    expect(screen.getByTestId('period')).toHaveTextContent('24歳');
    expect(screen.getByTestId('slip-label')).toHaveTextContent('⏳ TIME SLIP（24歳へ）');
    expect(screen.getByRole('list', { name: 'ログ' })).toHaveTextContent('⏳ TIME SLIP!! 6年前の24歳へ!!');
    advance(8000);
    expect(curtain()).not.toBeInTheDocument();
    expect(spinButton()).toBeEnabled();
  }, 30_000);

  it('覚醒ゾーン突入：押すとヒビ（ガシャン！）→ 破片が飛び散る → 光とロゴ「⚡ 覚醒ゾーン突入!! ⚡」。ロゴから覚醒ゾーンのステージと専用の曲', async () => {
    const { player, calls, tracks } = recordingSound();
    await setupFull({}, { sound: player, rng: awakenAfter(0) });
    await click(spinButton());
    advance(8000);
    // 突入が決まった回は、まだ何も出さない
    expect(screen.getByTestId('stage-label')).not.toHaveAttribute('data-stage', 'awakening');
    expect(screen.queryByTestId('awakening-frame')).not.toBeInTheDocument();
    await click(spinButton());
    const intro = () => screen.queryByTestId('awakening-intro');
    expect(intro()).toHaveAttribute('data-phase', 'crack');
    expect(calls).toContain('cue:glass');
    expect(buildup()).not.toBeInTheDocument();
    advance(600);
    expect(intro()).toHaveAttribute('data-phase', 'shatter');
    expect(stoppedCount()).toBe(0);
    advance(500);
    expect(intro()).toHaveAttribute('data-phase', 'logo');
    expect(intro()).toHaveTextContent('⚡ 覚醒ゾーン突入!! ⚡');
    expect(intro()).toHaveTextContent('AWAKENING ZONE');
    expect(calls).toContain('cue:awakening');
    expect(screen.getByTestId('stage-label')).toHaveAttribute('data-stage', 'awakening');
    expect(tracks.at(-1)).toBe('awakening');
    advance(1900);
    expect(intro()).not.toBeInTheDocument();
    expect(screen.getByTestId('awakening-frame')).toBeInTheDocument();
    expect(screen.getByTestId('awakening-strip')).toHaveTextContent('⚡ 覚醒ゾーン あと 3 回');
    expect(stoppedCount()).toBe(0);
    advanceUntil(() => stoppedCount() === 6);
    // 伸びは ×1.2（48 → 57）
    expect(within(panel('スキンケア')).getByTestId('gain')).toHaveTextContent('+57');
    advance(8000);
    expect(screen.getByTestId('awakening-strip')).toHaveTextContent('⚡ 覚醒ゾーン あと 2 回');
  }, 30_000);

  it('覚醒ゾーンの突入はタップで飛ばせる（すぐ覚醒ゾーンのステージになり、結果が出る）', async () => {
    await setupFull({}, { rng: awakenAfter(0) });
    await click(spinButton());
    advance(8000);
    await click(spinButton());
    advance(300);
    await click(screen.getByTestId('awakening-intro'));
    expect(screen.queryByTestId('awakening-intro')).not.toBeInTheDocument();
    expect(screen.getByTestId('stage-label')).toHaveAttribute('data-stage', 'awakening');
    expect(stoppedCount()).toBe(6);
    advance(8000);
    expect(screen.queryByTestId('awakening-intro')).not.toBeInTheDocument();
  }, 30_000);

  it('何もない回は、溜めの乱数がカーテンの位置でも溜めを出さない（ガセなし）。そのままリールが止まる', async () => {
    let i = 0;
    const cold: Rng = () => (i++ < NEW_GAME_DRAWS ? 0 : 0.5);
    await setupFull({ buildup: 0.9995, flash: 0.99, pseudo: 0.99, navi: 0.99 }, { rng: cold, art: WITH_LOGOS });
    await click(spinButton());
    expect(screen.queryByTestId('curtain')).not.toBeInTheDocument();
    expect(buildup()).not.toBeInTheDocument();
    advance(4000);
    expect(stoppedCount()).toBe(6);
    expect(screen.queryByTestId('cut-in')).not.toBeInTheDocument();
    expect(screen.queryByTestId('curtain')).not.toBeInTheDocument();
  });

  it('カーテンは閉まっている途中でも、タップ・「演出スキップ ▶▶」で飛ばせる', async () => {
    await setupFull({ buildup: 0.99 }, { art: WITH_LOGOS });
    await click(spinButton());
    advance(1500);
    await click(screen.getByTestId('curtain'));
    expect(screen.queryByTestId('curtain')).not.toBeInTheDocument();
    expect(stoppedCount()).toBe(6);
    advance(6000);
    expect(screen.queryByTestId('curtain')).not.toBeInTheDocument();
  }, 30_000);

  it('6 歳のデビューでモンスター娘ルートに分かれたら、その回の演出のあとにカーテンが閉まり「👹 ？？？」が浮かんでから隠しルートの全画面', async () => {
    const { player, calls } = recordingSound();
    await setupFull({}, { rng: monsterAtSix(), sound: player });
    for (let k = 0; k < 3; k++) await click(spinButton());
    const curtain = () => screen.queryByTestId('curtain');
    // その回の演出の間は、まだ何も見せない
    expect(curtain()).not.toBeInTheDocument();
    expect(screen.queryByTestId('route-label')).not.toBeInTheDocument();
    advanceUntil(() => curtain() !== null);
    expect(curtain()).toHaveAttribute('data-phase', 'half');
    expect(screen.queryByTestId('monster-intro')).not.toBeInTheDocument();
    expect(calls).toContain('cue:curtain');
    expect(calls).not.toContain('cue:monster');
    // 金カーテンで閉まり、虹カーテンへ昇格 → 最終煽り → 開くと「👹 ？？？」
    advance(1000);
    expect(curtain()).toHaveAttribute('data-grade', 'gold');
    advance(400);
    expect(curtain()).toHaveAttribute('data-grade', 'rainbow');
    advance(1700);
    expect(curtain()).toHaveAttribute('data-phase', 'open');
    expect(curtain()).toHaveTextContent('👹 ？？？');
    advance(1200);
    expect(curtain()).not.toBeInTheDocument();
    expect(screen.getByTestId('monster-intro')).toBeInTheDocument();
    expect(screen.getByTestId('route-label')).toBeInTheDocument();
    expect(calls).toContain('cue:monster');
  }, 30_000);

  it('モンスター娘のカーテンはタップすると、すぐ隠しルートの全画面になる', async () => {
    await setupFull({}, { rng: monsterAtSix() });
    for (let k = 0; k < 3; k++) await click(spinButton());
    advanceUntil(() => screen.queryByTestId('curtain') !== null);
    await click(screen.getByTestId('curtain'));
    expect(screen.queryByTestId('curtain')).not.toBeInTheDocument();
    expect(screen.getByTestId('monster-intro')).toBeInTheDocument();
    advance(3000);
    expect(screen.getByTestId('monster-intro')).toBeInTheDocument();
  }, 30_000);
});

describe('30 歳のタイムスリップと覚醒ゾーン（instant）', () => {
  const log = () => screen.getByRole('list', { name: 'ログ' });

  it('金のタイムスリップ：24 歳に戻ってステータスはそのまま。あと 3 回で 30 歳のリザルト。再読み込みしてもゴールのまま、アルバムに ⏳', async () => {
    const storage = memoryStorage();
    const first = await setup(fakeSupabase(storage), { rng: slipAt(0.8) });
    await spinTimes(first.user, 15);
    expect(screen.getByTestId('period')).toHaveTextContent('24歳');
    expect(within(panel('スキンケア')).getByTestId('value')).toHaveTextContent('785');
    expect(screen.getByTestId('slip-label')).toHaveTextContent('⏳ TIME SLIP（24歳へ）');
    expect(log()).toHaveTextContent('⏳ TIME SLIP!! 6年前の24歳へ!!');
    expect(screen.queryByRole('region', { name: 'リザルト' })).not.toBeInTheDocument();
    expect(spinButton()).toBeEnabled();
    // 2 回目の 24〜30 歳はデビューもミッションも出ない
    await spinTimes(first.user, 3);
    expect(screen.getByTestId('period')).toHaveTextContent('30歳（ゴール！）');
    expect(screen.getByRole('region', { name: 'リザルト' })).toBeInTheDocument();
    expect(log()).toHaveTextContent('🎉 30歳、ゴール！');
    expect(screen.queryByTestId('mission-card')).not.toBeInTheDocument();
    first.unmount();

    const second = await setup(fakeSupabase(storage));
    expect(screen.getByTestId('period')).toHaveTextContent('30歳（ゴール！）');
    expect(screen.getByTestId('slip-label')).toBeInTheDocument();
    await second.user.click(screen.getByRole('button', { name: /もう一度人生を始める/ }));
    expect(screen.queryByTestId('slip-label')).not.toBeInTheDocument();
    await second.user.click(screen.getByRole('button', { name: '📖 アルバム' }));
    const card = await screen.findByRole('button', { name: /^1周目の人生：/ });
    expect(within(card).getByTestId('album-slip')).toHaveTextContent('⏳');
  }, 30_000);

  it('タイムスリップ抽選に当たったまま閉じても、次に開くと戻った年齢から続く', async () => {
    const storage = memoryStorage();
    const backend = fakeSupabase(storage);
    // 30 歳に届いた回の保存のあと、戻った年齢の保存だけ失敗した
    const failing: Backend = {
      ...backend,
      game: { ...backend.game, saveTimeSlip: () => Promise.reject(new Error('network down')) },
    };
    const first = await setup(failing, { rng: slipAt(0.99) });
    await spinTimes(first.user, 15);
    expect(screen.getByRole('alert')).toHaveTextContent('ページを読み込み直すと');
    first.unmount();

    await setup(fakeSupabase(storage));
    expect(screen.getByTestId('period')).toHaveTextContent('20歳');
    expect(screen.getByTestId('slip-label')).toHaveTextContent('🌈 MIRACLE TIME SLIP（20歳へ）');
    expect(spinButton()).toBeEnabled();
  }, 30_000);

  it('覚醒ゾーン：突入が決まった次の回から 3 回。覚醒ゾーンのステージ・帯・ふちと専用の曲、伸びは ×1.2。終わると元に戻る', async () => {
    const { player, tracks } = recordingSound();
    const { user } = await setup(fakeSupabase(), { rng: awakenAfter(0), sound: player });
    const label = () => screen.getByTestId('stage-label');
    await user.click(spinButton());
    expect(label()).not.toHaveAttribute('data-stage', 'awakening');
    expect(tracks.at(-1)).toBe('normal');
    await user.click(spinButton());
    expect(label()).toHaveAttribute('data-stage', 'awakening');
    expect(label()).toHaveTextContent('覚醒ゾーン');
    expect(screen.getByTestId('awakening-strip')).toHaveTextContent('⚡ 覚醒ゾーン あと 2 回');
    expect(screen.getByTestId('awakening-frame')).toBeInTheDocument();
    expect(within(panel('スキンケア')).getByTestId('gain')).toHaveTextContent('+57');
    expect(screen.getByTestId('log-awakening')).toHaveTextContent('⚡ 覚醒ゾーン突入!! AWAKENING ZONE');
    expect(tracks.at(-1)).toBe('awakening');
    // ゾーンの間は前兆に入らない
    expect(screen.queryByTestId('chance-aura')).not.toBeInTheDocument();
    await user.click(spinButton());
    expect(screen.getByTestId('awakening-strip')).toHaveTextContent('⚡ 覚醒ゾーン あと 1 回');
    await user.click(spinButton());
    expect(label()).not.toHaveAttribute('data-stage', 'awakening');
    expect(screen.queryByTestId('awakening-strip')).not.toBeInTheDocument();
    expect(screen.queryByTestId('awakening-frame')).not.toBeInTheDocument();
    expect(tracks.at(-1)).toBe('normal');
    expect(screen.getAllByTestId('log-awakening')).toHaveLength(1);
  });

  it('アルバムを開いている間は、覚醒ゾーンの間でも通常の曲', async () => {
    const { player, tracks } = recordingSound();
    const { user } = await setup(fakeSupabase(), { rng: awakenAfter(0), sound: player });
    await spinTimes(user, 2);
    expect(tracks.at(-1)).toBe('awakening');
    await user.click(screen.getByRole('button', { name: '📖 アルバム' }));
    expect(tracks.at(-1)).toBe('normal');
    await user.click(await screen.findByRole('button', { name: '◀ ゲームに戻る' }));
    expect(tracks.at(-1)).toBe('awakening');
  });
});

describe('画面の並び（スマホでスクロールせずに「回す」を押せる）', () => {
  it('「回す」は 6 マスのすぐ下にあり、特別ミッションのカードはその下', async () => {
    const { user } = await setup();
    await spinTimes(user, 3);
    const card = screen.getByTestId('mission-card');
    const grid = screen.getByRole('list', { name: 'ステータス' });
    expect(grid.compareDocumentPosition(spinButton()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(spinButton().compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
