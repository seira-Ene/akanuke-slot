import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { AdminSessionExpiredError, type AdminLoginResult, type AdminRepository } from './data/adminRepository';
import { createLocalBackend, type Backend } from './data/backend';
import { LOCAL_GAME_KEY } from './data/gameRepository';
import { InquiryLimitError, type InquiryRepository } from './data/inquiryRepository';
import type { SettingsRepository } from './data/settingsRepository';
import type { AccessRepository } from './data/accessRepository';
import type { AccessPeriod, AccessStats, Visit } from './domain/access';
import type { Inquiry } from './domain/inquiry';
import { DEFAULT_MAINTENANCE_MESSAGE, type MaintenanceSettings } from './domain/maintenance';
import { INQUIRY_SEEN_KEY } from './InquiryCenter';
import type { Installer } from './install/installer';
import { memoryStorage } from './test/helpers';
// 管理画面は App で lazy に読み込む。全体を並列で流して重いときに初回の読み込みが findBy の待ち時間（1 秒）を超えないよう、先に読み込んでおく
import './AdminScreen';

/** テスト用の管理者パスワード（本番のパスワードはサーバーにハッシュだけがあり、ソースには置かない） */
const PASSWORD = 'test-password';
const TOKEN = 'token-1';

/**
 * サーバー（Supabase の関数と RLS）の代わり：パスワードを照合して通行証を出し、通行証を確かめてからメンテナンスの設定・返信を保存する。
 * 5 回続けて間違えるとロック。お問い合わせは 1 人ぶん（このテストの利用者）を持つ。10 分に 3 件まで
 */
function fakeServer(initial: MaintenanceSettings = { maintenance: false, message: DEFAULT_MAINTENANCE_MESSAGE }) {
  let settings = initial;
  let failures = 0;
  let validToken: string | null = null;
  let inquiries: Inquiry[] = [];
  let serial = 0;
  const visits: Visit[] = [];
  const statsRequests: AccessPeriod[] = [];
  const accessRepo: AccessRepository = {
    logVisit(visit) {
      visits.push(visit);
      return Promise.resolve();
    },
  };
  const settingsRepo: SettingsRepository = { loadMaintenance: () => Promise.resolve(settings) };
  const checkToken = (token: string) => (token === validToken ? null : new AdminSessionExpiredError());
  const inquiryRepo: InquiryRepository = {
    available: true,
    submit(draft) {
      if (inquiries.length >= 3) return Promise.reject(new InquiryLimitError());
      serial++;
      const contact = draft.contact.trim();
      inquiries = [
        {
          id: `q${serial}`,
          category: draft.category,
          body: draft.body.trim(),
          contact: contact === '' ? null : contact,
          status: 'open',
          reply: null,
          createdAt: `2026-12-1${serial}T10:00:00.000Z`,
          repliedAt: null,
        },
        ...inquiries,
      ];
      return Promise.resolve();
    },
    listMine: () => Promise.resolve(inquiries),
  };
  const admin: AdminRepository = {
    login(password): Promise<AdminLoginResult> {
      if (failures >= 5) return Promise.resolve({ status: 'locked' });
      if (password !== PASSWORD) {
        failures++;
        return Promise.resolve({ status: 'wrong' });
      }
      validToken = TOKEN;
      return Promise.resolve({ status: 'ok', token: TOKEN });
    },
    logout() {
      validToken = null;
      return Promise.resolve();
    },
    setMaintenance(token, next) {
      const err = checkToken(token);
      if (err) return Promise.reject(err);
      settings = next;
      return Promise.resolve();
    },
    listInquiries(token, status) {
      const err = checkToken(token);
      if (err) return Promise.reject(err);
      return Promise.resolve(inquiries.filter((q) => status === null || q.status === status));
    },
    replyInquiry(token, id, reply) {
      const err = checkToken(token);
      if (err) return Promise.reject(err);
      inquiries = inquiries.map((q) => (q.id === id ? { ...q, status: 'replied', reply: reply.trim(), repliedAt: '2026-12-20T09:00:00.000Z' } : q));
      return Promise.resolve();
    },
    accessStats(token, days) {
      const err = checkToken(token);
      if (err) return Promise.reject(err);
      statsRequests.push(days);
      return Promise.resolve(fakeAccessStats(days));
    },
  };
  return {
    settingsRepo,
    admin,
    inquiryRepo,
    accessRepo,
    visits,
    statsRequests,
    get inquiries() {
      return inquiries;
    },
    get settings() {
      return settings;
    },
    /** 通行証を切らす（2 時間たった） */
    expire() {
      validToken = null;
    },
  };
}

/** 集計の応答の代わり：毎日 訪問 d+1 回・人 1・新規 1・回した 10・人生 0（最後の日だけ 1） */
function fakeAccessStats(days: AccessPeriod): AccessStats {
  return {
    days: Array.from({ length: days }, (_, i) => ({
      date: new Date(Date.UTC(2026, 9, 1 + i)).toISOString().slice(0, 10),
      visits: i + 1,
      visitors: 1,
      newPlayers: 1,
      spins: 10,
      lives: i === days - 1 ? 1 : 0,
    })),
    visitors: days === 7 ? 5 : 20,
    devices: { mobile: 6, desktop: 3, app: 1 },
    referrers: [
      { host: null, visits: 7 },
      { host: 't.co', visits: 3 },
    ],
  };
}

function setup(
  opts: {
    server?: ReturnType<typeof fakeServer>;
    storage?: ReturnType<typeof memoryStorage>;
    settingsStorage?: ReturnType<typeof memoryStorage>;
    animation?: 'instant' | 'full';
    local?: boolean;
    installer?: Installer;
    visit?: Visit;
  } = {},
) {
  const server = opts.server ?? fakeServer();
  const storage = opts.storage ?? memoryStorage();
  const local = createLocalBackend(storage);
  const backend: Backend = opts.local
    ? local
    : { ...local, source: 'supabase', settings: server.settingsRepo, admin: server.admin, inquiries: server.inquiryRepo, access: server.accessRepo };
  const user = userEvent.setup();
  const settingsStorage = opts.settingsStorage ?? memoryStorage();
  const utils = render(
    <App
      backend={backend}
      fallback={createLocalBackend(memoryStorage())}
      animation={opts.animation ?? 'instant'}
      settingsStorage={settingsStorage}
      {...(opts.installer ? { installer: opts.installer } : {})}
      {...(opts.visit ? { visit: opts.visit } : {})}
    />,
  );
  return { user, storage, server, settingsStorage, unmount: utils.unmount };
}

const dataSource = () => screen.getByRole('button', { name: /データ：/ });
/** 管理者パスワードを入れる（1 文字ずつ打たずに、まとめて入れる） */
const enterPassword = (password: string) => fireEvent.change(screen.getByLabelText('管理者パスワード'), { target: { value: password } });

async function openLoginFromGame(user: ReturnType<typeof userEvent.setup>) {
  await screen.findByRole('list', { name: 'ステータス' });
  for (let i = 0; i < 5; i++) await user.click(dataSource());
}

async function loginAsAdmin(user: ReturnType<typeof userEvent.setup>) {
  await openLoginFromGame(user);
  enterPassword(PASSWORD);
  await user.click(screen.getByRole('button', { name: 'ログイン' }));
  await screen.findByRole('heading', { name: /管理画面/ });
}

/** 管理画面のメンテナンスのタブを開く */
async function openMaintenanceTab(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('tab', { name: '🛠️ メンテナンス' }));
}

afterEach(() => {
  vi.useRealTimers();
});

// 画面を何度も開き直す重いテストなので、ほかの重い画面テストと同じく 30 秒まで待つ
describe('管理者ログイン（隠しコマンド → 管理者パスワード。照合はサーバー）', { timeout: 30_000 }, () => {
  it('画面下の「データ：」を 5 回タップすると入力画面が出る（4 回では出ない）。キャンセルで閉じる', async () => {
    const { user } = setup();
    await screen.findByRole('list', { name: 'ステータス' });
    for (let i = 0; i < 4; i++) await user.click(dataSource());
    expect(screen.queryByRole('dialog', { name: '🔧 管理者ログイン' })).not.toBeInTheDocument();
    await user.click(dataSource());
    expect(screen.getByRole('dialog', { name: '🔧 管理者ログイン' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'キャンセル' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('違うパスワードでは入れず「パスワードが違います」。正しければ管理画面が開き、「◀ ゲームへ」で戻れる', async () => {
    const { user } = setup();
    await openLoginFromGame(user);
    enterPassword('12345678');
    await user.click(screen.getByRole('button', { name: 'ログイン' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('パスワードが違います');
    expect(screen.queryByRole('heading', { name: /管理画面/ })).not.toBeInTheDocument();

    enterPassword(PASSWORD);
    await user.click(screen.getByRole('button', { name: 'ログイン' }));
    expect(await screen.findByRole('heading', { name: /管理画面/ })).toBeInTheDocument();
    // 最初はお問い合わせのタブ
    expect(screen.getByRole('tab', { name: '✉ お問い合わせ' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: '🛠️ メンテナンス' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '🎬 演出ギャラリー' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '◀ ゲームへ' }));
    expect(await screen.findByRole('list', { name: 'ステータス' })).toBeInTheDocument();
    // ログイン中は、隠しコマンドで入力画面を出さずにそのまま管理画面へ
    for (let i = 0; i < 5; i++) await user.click(dataSource());
    expect(await screen.findByRole('heading', { name: /管理画面/ })).toBeInTheDocument();
  });

  it('失敗が続くとロックされ「しばらく時間をおいて」と出る', async () => {
    const { user } = setup();
    await openLoginFromGame(user);
    for (let i = 0; i < 5; i++) {
      enterPassword(`wrong-${i}`);
      await user.click(screen.getByRole('button', { name: 'ログイン' }));
      await screen.findByText('パスワードが違います');
    }
    enterPassword(PASSWORD);
    await user.click(screen.getByRole('button', { name: 'ログイン' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('しばらく時間をおいてから');
  });

  it('データベースにつながっていない（端末保存）ときはログインできないと出る', async () => {
    const { user } = setup({ local: true });
    await openLoginFromGame(user);
    enterPassword(PASSWORD);
    await user.click(screen.getByRole('button', { name: 'ログイン' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('データベースにつながっていないため');
  });
});

describe('メンテナンスモード', { timeout: 30_000 }, () => {
  it('ON の間は、ゲームの代わりにメンテナンスの画面（設定した文）が出る。OFF になって「もう一度確かめる」でゲームへ', async () => {
    const server = fakeServer({ maintenance: true, message: '12/31 の 10 時まで点検中です。' });
    const { user } = setup({ server });
    expect(await screen.findByTestId('maintenance-screen')).toBeInTheDocument();
    expect(screen.getByTestId('maintenance-message')).toHaveTextContent('12/31 の 10 時まで点検中です。');
    expect(screen.queryByRole('button', { name: '回す' })).not.toBeInTheDocument();

    // 管理者が OFF にした
    await server.admin.login(PASSWORD);
    await server.admin.setMaintenance(TOKEN, { maintenance: false, message: '12/31 の 10 時まで点検中です。' });
    await user.click(screen.getByRole('button', { name: 'もう一度確かめる' }));
    expect(await screen.findByRole('button', { name: '回す' })).toBeInTheDocument();
  });

  it('画面に戻ってきたときにも確かめて、ON ならメンテナンスの画面に切り替わる', async () => {
    const server = fakeServer();
    setup({ server });
    await screen.findByRole('button', { name: '回す' });
    await server.admin.login(PASSWORD);
    await server.admin.setMaintenance(TOKEN, { maintenance: true, message: 'ただいま点検中です。' });
    await server.admin.logout(TOKEN);
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(await screen.findByTestId('maintenance-screen')).toHaveTextContent('ただいま点検中です。');
  });

  it('設定を読めなかったときは、そのまま遊べる', async () => {
    const server = fakeServer();
    server.settingsRepo.loadMaintenance = () => Promise.reject(new Error('network'));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    setup({ server });
    expect(await screen.findByRole('button', { name: '回す' })).toBeInTheDocument();
    warn.mockRestore();
  });

  it('管理者が ON にして文を保存 → ログアウトするとメンテナンスの画面。メンテナンス中も隠しコマンドからログインして OFF にできる', async () => {
    const { user, server } = setup();
    await loginAsAdmin(user);
    await openMaintenanceTab(user);
    expect(screen.getByTestId('maintenance-state')).toHaveTextContent('公開中');
    await user.click(screen.getByRole('checkbox', { name: 'メンテナンスモードを ON にする' }));
    fireEvent.change(screen.getByLabelText(/利用者に出すメッセージ/), { target: { value: '新しいガチャの準備中です！' } });
    await user.click(screen.getByRole('button', { name: '保存する' }));
    expect(await screen.findByRole('status')).toHaveTextContent('保存しました');
    expect(server.settings).toEqual({ maintenance: true, message: '新しいガチャの準備中です！' });
    expect(screen.getByTestId('maintenance-state')).toHaveTextContent('メンテナンス中');

    // 管理者はメンテナンス中でもゲームで動作確認できる
    await user.click(screen.getByRole('button', { name: '◀ ゲームへ' }));
    expect(await screen.findByRole('button', { name: '回す' })).toBeInTheDocument();
    for (let i = 0; i < 5; i++) await user.click(dataSource());
    await user.click(await screen.findByRole('button', { name: 'ログアウト' }));
    expect(await screen.findByTestId('maintenance-message')).toHaveTextContent('新しいガチャの準備中です！');

    // メンテナンスの画面のいちばん下の文字を 5 回タップ → ログイン → OFF
    for (let i = 0; i < 5; i++) await user.click(screen.getByRole('button', { name: '垢抜けスロット' }));
    enterPassword(PASSWORD);
    await user.click(screen.getByRole('button', { name: 'ログイン' }));
    await screen.findByRole('heading', { name: /管理画面/ });
    await openMaintenanceTab(user);
    await user.click(screen.getByRole('checkbox', { name: 'メンテナンスモードを ON にする' }));
    await user.click(screen.getByRole('button', { name: '保存する' }));
    await screen.findByRole('status');
    await user.click(screen.getByRole('button', { name: 'ログアウト' }));
    expect(await screen.findByRole('button', { name: '回す' })).toBeInTheDocument();
  });

  it('メッセージが空なら保存しない。通行証が切れていたら、もう一度ログインを求める', async () => {
    const { user, server } = setup();
    await loginAsAdmin(user);
    await openMaintenanceTab(user);
    fireEvent.change(screen.getByLabelText(/利用者に出すメッセージ/), { target: { value: '   ' } });
    await user.click(screen.getByRole('button', { name: '保存する' }));
    expect(screen.getByRole('alert')).toHaveTextContent('メッセージを入れてください');

    fireEvent.change(screen.getByLabelText(/利用者に出すメッセージ/), { target: { value: '点検中' } });
    server.expire();
    await user.click(screen.getByRole('button', { name: '保存する' }));
    expect(await screen.findByRole('dialog', { name: '🔧 管理者ログイン' })).toBeInTheDocument();
  });
});

describe('お問い合わせ（利用者が送る → 管理者が返信 → 利用者が返信を見る）', { timeout: 30_000 }, () => {
  const inquiryButton = () => screen.getByRole('button', { name: /^お問い合わせ/ });

  it('「✉」から送れる。内容が空なら送らない。送ったものは「未対応」で一覧に出る', async () => {
    const { user, server } = setup();
    await screen.findByRole('button', { name: '回す' });
    await user.click(inquiryButton());
    const dialog = screen.getByRole('dialog', { name: '✉ お問い合わせ' });
    expect(within(dialog).getByText('まだ送ったお問い合わせはありません。')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: '送信する' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('お問い合わせの内容を入れてください');
    expect(server.inquiries).toHaveLength(0);

    await user.selectOptions(within(dialog).getByLabelText('カテゴリ'), 'request');
    fireEvent.change(within(dialog).getByLabelText('お問い合わせ内容（必須）'), { target: { value: '  BGM をもっと増やしてほしいです  ' } });
    fireEvent.change(within(dialog).getByLabelText(/ニックネーム・連絡先/), { target: { value: 'さくら' } });
    await user.click(within(dialog).getByRole('button', { name: '送信する' }));
    expect(await within(dialog).findByRole('status')).toHaveTextContent('送信しました');
    expect(server.inquiries).toEqual([expect.objectContaining({ category: 'request', body: 'BGM をもっと増やしてほしいです', contact: 'さくら', status: 'open' })]);
    const mine = await within(dialog).findByTestId('my-inquiry');
    expect(mine).toHaveAttribute('data-status', 'open');
    expect(mine).toHaveTextContent('ご要望');
    expect(mine).toHaveTextContent('未対応');
    // 送ったあとは入力が空に戻る
    expect(within(dialog).getByLabelText('お問い合わせ内容（必須）')).toHaveValue('');
    await user.click(within(dialog).getByRole('button', { name: '閉じる' }));
    expect(screen.queryByRole('dialog', { name: '✉ お問い合わせ' })).not.toBeInTheDocument();
    // 1 件送ったので、サポーター限定のキャラ（コーラルピンク）が解放されてお祝いが出る
    const unlock = screen.getByRole('dialog', { name: /新しいキャラ＆テーマカラーが解放されました/ });
    expect(within(unlock).getByTestId('unlock-theme')).toHaveTextContent('コーラルピンク');
    await user.click(within(unlock).getByRole('button', { name: 'あとで' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('管理者は未対応の件数のバッジと一覧を見て返信できる → 利用者には「●」が付き、開くと返信が読める', async () => {
    const server = fakeServer();
    const settingsStorage = memoryStorage();
    await server.inquiryRepo.submit({ category: 'bug', body: '確変中に画面が止まりました', contact: '' });
    await server.inquiryRepo.submit({ category: 'other', body: 'いつも楽しく遊んでいます', contact: '' });
    const first = setup({ server, settingsStorage });
    await loginAsAdmin(first.user);
    expect(await screen.findByTestId('open-count')).toHaveTextContent('2');
    const items = await screen.findAllByTestId('admin-inquiry');
    expect(items).toHaveLength(2);
    const bug = items.find((i) => i.textContent?.includes('確変中に画面が止まりました'));
    if (!bug) throw new Error('不具合報告が一覧にない');
    // 空の返信は保存しない
    await first.user.click(within(bug).getByRole('button', { name: '返信を保存' }));
    expect(within(bug).getByRole('alert')).toHaveTextContent('返信を入れてください');
    fireEvent.change(within(bug).getByLabelText(/^返信/), { target: { value: '直しました！ 次の版で確かめてください。' } });
    await first.user.click(within(bug).getByRole('button', { name: '返信を保存' }));
    // 返信すると未対応の一覧から消え、バッジが 1 に
    await screen.findByText('いつも楽しく遊んでいます');
    expect(await screen.findByTestId('open-count')).toHaveTextContent('1');
    expect(screen.queryByText('確変中に画面が止まりました')).not.toBeInTheDocument();
    expect(server.inquiries.find((q) => q.body === '確変中に画面が止まりました')).toEqual(
      expect.objectContaining({ status: 'replied', reply: '直しました！ 次の版で確かめてください。' }),
    );
    // 返信済みに絞り込むと出る
    await first.user.click(screen.getByRole('button', { name: '返信済み' }));
    expect(await screen.findByText('確変中に画面が止まりました')).toBeInTheDocument();
    first.unmount();

    // 利用者がアプリを開くと、まだ見ていない返信に「●」
    const second = setup({ server, settingsStorage });
    await screen.findByRole('button', { name: '回す' });
    expect(await screen.findByTestId('inquiry-unread')).toBeInTheDocument();
    await second.user.click(inquiryButton());
    const replied = (await screen.findAllByTestId('my-inquiry')).find((i) => i.getAttribute('data-status') === 'replied');
    expect(replied).toHaveTextContent('返信済み');
    expect(replied).toHaveTextContent('運営からの返信');
    expect(replied).toHaveTextContent('直しました！ 次の版で確かめてください。');
    // 見たので「●」は消え、端末に覚える
    expect(screen.queryByTestId('inquiry-unread')).not.toBeInTheDocument();
    expect(settingsStorage.data.get(INQUIRY_SEEN_KEY)).toContain('q1');
  });

  it('送りすぎたら「しばらくしてから」と出る', async () => {
    const server = fakeServer();
    for (let i = 0; i < 3; i++) await server.inquiryRepo.submit({ category: 'other', body: `メッセージ ${i}`, contact: '' });
    const { user } = setup({ server });
    await screen.findByRole('button', { name: '回す' });
    await user.click(inquiryButton());
    fireEvent.change(screen.getByLabelText('お問い合わせ内容（必須）'), { target: { value: 'もう 1 件' } });
    await user.click(screen.getByRole('button', { name: '送信する' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('送信が多すぎます');
  });

  it('データベースにつながっていない（端末保存）ときは、送れないと出る', async () => {
    const { user } = setup({ local: true });
    await screen.findByRole('button', { name: '回す' });
    await user.click(inquiryButton());
    expect(screen.getByRole('alert')).toHaveTextContent('データベースにつながっていないため');
    expect(screen.queryByRole('button', { name: '送信する' })).not.toBeInTheDocument();
  });
});

describe('📲 アプリとして保存（ホーム画面・デスクトップに追加）', { timeout: 30_000 }, () => {
  it('上のボタンの並びに「📲」があり、iPhone では押すと追加の手順が出る', async () => {
    // 本物と同じく、状態が変わらない間は同じオブジェクトを返す
    const state = { standalone: false, installed: false, canPrompt: false, platform: 'ios' } as const;
    const installer: Installer = {
      state: () => state,
      prompt: () => Promise.resolve('unavailable'),
      subscribe: () => () => {},
    };
    const { user } = setup({ installer });
    await screen.findByRole('button', { name: '回す' });
    await user.click(screen.getByRole('button', { name: 'アプリとして保存（ホーム画面・デスクトップに追加）' }));
    expect(screen.getByRole('dialog', { name: '📲 ホーム画面に追加する' })).toHaveTextContent('「ホーム画面に追加」');
  });

  it('アプリとして開いているときは「📲」を出さない', async () => {
    const state = { standalone: true, installed: false, canPrompt: true, platform: 'android' } as const;
    const installer: Installer = {
      state: () => state,
      prompt: () => Promise.resolve('unavailable'),
      subscribe: () => () => {},
    };
    setup({ installer });
    await screen.findByRole('button', { name: '回す' });
    expect(screen.queryByRole('button', { name: /アプリとして保存/ })).not.toBeInTheDocument();
  });
});

describe('演出ギャラリー（管理画面のタブ）', { timeout: 30_000 }, () => {
  async function openGallery(user: ReturnType<typeof userEvent.setup>) {
    await loginAsAdmin(user);
    await user.click(screen.getByRole('tab', { name: '🎬 演出ギャラリー' }));
  }

  it('演出を選ぶと、その回を用意したゲーム画面が開き「回す」でその演出が出る。本当の人生の保存は変わらない', async () => {
    const { user, storage } = setup();
    await openGallery(user);
    const saved = storage.getItem(LOCAL_GAME_KEY);
    const list = screen.getByRole('list', { name: '演出の一覧' });
    expect(within(list).getByRole('button', { name: /システムバグ/ })).toBeInTheDocument();
    expect(within(list).getByRole('button', { name: /タイムスリップ（虹）/ })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /予告（赤）とナビ/ }));
    await user.click(await screen.findByRole('button', { name: '回す' }));
    expect(screen.getByTestId('spin-marks')).toHaveTextContent('予告：赤');
    expect(screen.getAllByTestId('navi').some((n) => n.textContent === '激アツ！')).toBe(true);
    expect(screen.getByTestId('demo-bar')).toHaveTextContent('予告（赤）とナビ');
    // ギャラリーの中の画面には隠しコマンドがない（「データ：」はただの文字）
    expect(screen.queryByRole('button', { name: /データ：/ })).not.toBeInTheDocument();

    // 一覧へ（管理画面のタブのまま）→ BAD のマス
    await user.click(screen.getByRole('button', { name: '◀ 一覧へ' }));
    expect(screen.getByRole('tab', { name: '🎬 演出ギャラリー' })).toHaveAttribute('aria-selected', 'true');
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

  it('モンスター娘ルート解放は、6 歳のデビューの回を回すと「👹 隠しルート解放!!」が出る（開いた瞬間には出ない）', async () => {
    const { user } = setup();
    await openGallery(user);
    await user.click(screen.getByRole('button', { name: /モンスター娘ルート解放/ }));
    const spinButton = await screen.findByRole('button', { name: '回す' });
    expect(screen.queryByText(/隠しルート解放/)).not.toBeInTheDocument();
    await user.click(spinButton);
    // カットインを閉じて手が空いたら、全画面とログの両方に出る
    const cut = screen.queryByTestId('cut-in');
    if (cut) await user.click(cut);
    expect((await screen.findAllByText(/隠しルート解放/)).length).toBeGreaterThanOrEqual(1);
  });

  it('システムバグ（通常の速さ）：「回す」で画面がバグって ERROR → REBOOT… → ロゴが出る', async () => {
    const { user } = setup({ animation: 'full' });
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

describe('アクセスログ（開いたら記録 → 管理画面の「📊 アクセス」で集計を見る）', { timeout: 30_000 }, () => {
  const VISIT: Visit = { device: 'mobile', standalone: false, referrer: 't.co' };

  it('開いたときに 1 回だけ記録する（画面を切り替えても増えない）', async () => {
    const { user, server } = setup({ visit: VISIT });
    await screen.findByRole('list', { name: 'ステータス' });
    expect(server.visits).toEqual([VISIT]);
    await loginAsAdmin(user);
    await user.click(screen.getByRole('button', { name: '◀ ゲームへ' }));
    await screen.findByRole('list', { name: 'ステータス' });
    expect(server.visits).toHaveLength(1);
  });

  it('管理画面のタブで、合計・日ごとのグラフ・端末・どこから来たかが見られ、期間を切り替えられる', async () => {
    const { user, server } = setup();
    await loginAsAdmin(user);
    await user.click(screen.getByRole('tab', { name: '📊 アクセス' }));
    // 直近 7 日：訪問 1+2+…+7 = 28・人 5（サーバーが重ならないように数えた数）・人生 1
    expect(await screen.findByTestId('total-訪問数')).toHaveTextContent('28');
    expect(screen.getByTestId('total-訪問した人')).toHaveTextContent('5');
    expect(screen.getByTestId('total-新しく始めた人')).toHaveTextContent('7');
    expect(screen.getByTestId('total-回した回数')).toHaveTextContent('70');
    expect(screen.getByTestId('total-遊び切った人生')).toHaveTextContent('1');
    expect(screen.getAllByTestId('access-bar')).toHaveLength(7);
    expect(screen.getByRole('button', { name: '直近 7 日' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('📱 スマホ')).toBeInTheDocument();
    expect(screen.getByText('直接（ブックマーク・アプリなど）')).toBeInTheDocument();
    expect(screen.getByText('X（Twitter）')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '直近 30 日' }));
    expect(await screen.findByTestId('total-訪問数')).toHaveTextContent('465');
    expect(screen.getAllByTestId('access-bar')).toHaveLength(30);
    expect(server.statsRequests).toEqual([7, 30]);
  });

  it('通行証が切れていたら、もう一度ログインを求める', async () => {
    const { user, server } = setup();
    await loginAsAdmin(user);
    server.expire();
    await user.click(screen.getByRole('tab', { name: '📊 アクセス' }));
    expect(await screen.findByRole('dialog', { name: '🔧 管理者ログイン' })).toBeInTheDocument();
  });
});
