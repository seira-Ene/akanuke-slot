import { useCallback, useState } from 'react';
import { AdminInquiries } from './AdminInquiries';
import { AdminAccess } from './AdminAccess';
import type { SoundPlayer } from './audio/soundPlayer';
import { AdminSessionExpiredError, type AdminRepository } from './data/adminRepository';
import type { KeyValueStorage } from './data/gameRepository';
import { DemoScreen } from './DemoScreen';
import type { ArtLibrary } from './domain/art';
import { MAINTENANCE_MESSAGE_MAX, maintenanceMessageError, type MaintenanceSettings } from './domain/maintenance';
import type { AnimationMode } from './effects/timeline';
import type { Sharer } from './share/sharer';
import type { ArtPreloader } from './art/preload';

/** 管理画面のタブ */
export type AdminTab = 'inquiries' | 'access' | 'maintenance' | 'gallery';

const TAB_LABEL: Readonly<Record<AdminTab, string>> = {
  inquiries: '✉ お問い合わせ',
  access: '📊 アクセス',
  maintenance: '🛠️ メンテナンス',
  gallery: '🎬 演出ギャラリー',
};
const TABS: readonly AdminTab[] = ['inquiries', 'access', 'maintenance', 'gallery'];

interface Props {
  /** 管理者の通行証（サーバーが発行。画面のメモリだけに持つ） */
  token: string;
  admin: AdminRepository;
  /** 今のメンテナンスの設定 */
  maintenance: MaintenanceSettings;
  /** 保存できたら、アプリの設定を新しいものにする */
  onMaintenanceSaved: (settings: MaintenanceSettings) => void;
  /** ゲームの画面へ（メンテナンス中でも管理者は動作確認できる） */
  onExitToGame: () => void;
  onLogout: () => void;
  /** 通行証が切れていた（ログインし直してもらう） */
  onSessionExpired: () => void;
  sound?: SoundPlayer;
  settingsStorage?: KeyValueStorage | null;
  animation?: AnimationMode;
  sharer?: Sharer;
  art?: ArtLibrary;
  preloader?: ArtPreloader;
}

type SaveState = { readonly status: 'idle' } | { readonly status: 'saving' } | { readonly status: 'saved' } | { readonly status: 'error'; readonly message: string };

/**
 * 管理画面（管理者パスワードでログインしたあと）。タブ：お問い合わせ（未対応の件数のバッジ）・メンテナンスの ON / OFF と文・演出ギャラリー。
 * 保存はサーバーの関数で、通行証を確かめてから行う
 */
export function AdminScreen({
  token,
  admin,
  maintenance,
  onMaintenanceSaved,
  onExitToGame,
  onLogout,
  onSessionExpired,
  sound,
  settingsStorage,
  animation,
  sharer,
  art,
  preloader,
}: Props) {
  const [tab, setTab] = useState<AdminTab>('inquiries');
  /** 未対応のお問い合わせの件数（お問い合わせのタブを開いたときに数える） */
  const [openCount, setOpenCount] = useState<number | null>(null);
  const onOpenCount = useCallback((n: number) => setOpenCount(n), []);
  const [enabled, setEnabled] = useState(maintenance.maintenance);
  const [message, setMessage] = useState(maintenance.message);
  const [save, setSave] = useState<SaveState>({ status: 'idle' });

  async function saveMaintenance() {
    const invalid = maintenanceMessageError(message);
    if (invalid !== null) {
      setSave({ status: 'error', message: invalid });
      return;
    }
    const next: MaintenanceSettings = { maintenance: enabled, message: message.trim() };
    setSave({ status: 'saving' });
    try {
      await admin.setMaintenance(token, next);
      setSave({ status: 'saved' });
      onMaintenanceSaved(next);
    } catch (e) {
      if (e instanceof AdminSessionExpiredError) {
        onSessionExpired();
        return;
      }
      setSave({ status: 'error', message: e instanceof Error ? e.message : String(e) });
    }
  }

  const header = (
    <div>
      <div className="flex items-center justify-between gap-2">
        <h1 className="font-extrabold">
          <span className="block text-[11px] text-ink-soft">管理者としてログイン中</span>
          <span className="block text-xl">🔧 管理画面</span>
        </h1>
        <div className="flex shrink-0 gap-1.5">
          <button type="button" onClick={onExitToGame} className="rounded-full bg-night-800 px-3 py-1.5 text-xs font-bold ring-1 ring-white/15">
            ◀ ゲームへ
          </button>
          <button type="button" onClick={onLogout} className="rounded-full bg-night-800 px-3 py-1.5 text-xs font-bold text-rose-200 ring-1 ring-rose-300/40">
            ログアウト
          </button>
        </div>
      </div>
      <div role="tablist" aria-label="管理画面のタブ" className="mt-4 flex gap-1.5 overflow-x-auto">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-extrabold ring-1 ${
              tab === t ? 'bg-pink-400 text-night-950 ring-pink-300' : 'bg-night-900 text-ink-soft ring-white/15'
            }`}
          >
            {TAB_LABEL[t]}
            {t === 'inquiries' && openCount !== null && openCount > 0 && (
              <span data-testid="open-count" className="ml-1 rounded-full bg-rose-500 px-1.5 text-[10px] text-white">
                {openCount}
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );

  if (tab === 'gallery') {
    return (
      <DemoScreen
        header={header}
        onExit={onExitToGame}
        {...(sound ? { sound } : {})}
        {...(settingsStorage !== undefined ? { settingsStorage } : {})}
        {...(animation ? { animation } : {})}
        {...(sharer ? { sharer } : {})}
        {...(art ? { art } : {})}
        {...(preloader ? { preloader } : {})}
      />
    );
  }

  if (tab === 'access') {
    return (
      <main className="min-h-dvh bg-night-950 px-4 py-5 text-ink">
        <div className="mx-auto max-w-3xl">
          {header}
          <AdminAccess token={token} admin={admin} onSessionExpired={onSessionExpired} />
        </div>
      </main>
    );
  }

  if (tab === 'inquiries') {
    return (
      <main className="min-h-dvh bg-night-950 px-4 py-5 text-ink">
        <div className="mx-auto max-w-3xl">
          {header}
          <AdminInquiries token={token} admin={admin} onSessionExpired={onSessionExpired} onOpenCount={onOpenCount} />
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-dvh bg-night-950 px-4 py-5 text-ink">
      <div className="mx-auto max-w-3xl">
        {header}
        <section aria-label="メンテナンスモード" className="mt-5 rounded-2xl bg-night-900 p-4 ring-1 ring-white/10">
          <h2 className="text-sm font-extrabold">メンテナンスモード</h2>
          <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">
            ON の間、利用者にはゲームの代わりにメンテナンスの画面を出します（開いたとき・画面に戻ってきたときに切り替わります）。管理者はログイン中ならゲームで動作確認できます。
          </p>
          <p className="mt-3 text-xs">
            いまの状態：
            <span data-testid="maintenance-state" className={`ml-1 font-extrabold ${maintenance.maintenance ? 'text-amber-300' : 'text-emerald-300'}`}>
              {maintenance.maintenance ? 'メンテナンス中' : '公開中'}
            </span>
          </p>
          <label className="mt-3 flex items-center gap-2 text-sm font-bold">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => {
                setEnabled(e.target.checked);
                setSave({ status: 'idle' });
              }}
              className="size-4 accent-pink-400"
            />
            メンテナンスモードを ON にする
          </label>
          <label className="mt-3 block text-xs font-bold text-ink-soft" htmlFor="maintenance-message">
            利用者に出すメッセージ（{MAINTENANCE_MESSAGE_MAX} 字まで）
          </label>
          <textarea
            id="maintenance-message"
            value={message}
            onChange={(e) => {
              setMessage(e.target.value);
              setSave({ status: 'idle' });
            }}
            rows={3}
            className="mt-1 w-full rounded-xl bg-night-800 px-3 py-2 text-sm text-ink ring-1 ring-white/20 outline-none focus:ring-2 focus:ring-pink-300"
          />
          <div className="mt-3 flex items-center gap-3">
            <button
              type="button"
              onClick={() => void saveMaintenance()}
              disabled={save.status === 'saving'}
              className="rounded-full bg-pink-400 px-5 py-2 text-sm font-extrabold text-night-950 disabled:opacity-60"
            >
              {save.status === 'saving' ? '保存中…' : '保存する'}
            </button>
            {save.status === 'saved' && (
              <span role="status" className="text-xs font-bold text-emerald-300">
                保存しました
              </span>
            )}
            {save.status === 'error' && (
              <span role="alert" className="text-xs font-bold text-rose-300">
                {save.message}
              </span>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
