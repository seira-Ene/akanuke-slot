import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import type { SoundPlayer } from './audio/soundPlayer';
import { AdminLoginDialog, type AdminLoginState } from './components/AdminLoginDialog';
import { MaintenanceScreen } from './components/MaintenanceScreen';
import type { Backend } from './data/backend';
import type { KeyValueStorage } from './data/gameRepository';
import { countAdminTap } from './domain/admin';
import type { ArtLibrary } from './domain/art';
import { MAINTENANCE_OFF, type MaintenanceSettings } from './domain/maintenance';
import type { AnimationMode } from './effects/timeline';
import { GameScreen } from './GameScreen';
import { DemoPlayer } from './DemoScreen';
import { DEMO_SCENARIOS } from './demo/scenarios';
import type { EffectId } from './domain/effectBook';
import type { CharacterId } from './domain/heroine';
import type { Sharer } from './share/sharer';
import type { Installer } from './install/installer';
import type { ArtPreloader } from './art/preload';
import type { Visit } from './domain/access';

interface Props {
  backend: Backend;
  fallback: Backend;
  sound?: SoundPlayer;
  settingsStorage?: KeyValueStorage | null;
  animation?: AnimationMode;
  sharer?: Sharer;
  art?: ArtLibrary;
  /** 「📲 アプリとして保存」（ブラウザ版は main.tsx で作る） */
  installer?: Installer;
  /** 画像の先読み（ブラウザ版は main.tsx で作る） */
  preloader?: ArtPreloader;
  /** アクセスログに残す、この訪問（端末の種類・アプリとして開いたか・どこから来たか）。省略時は記録しない */
  visit?: Visit;
  /** 開いた瞬間に出す「前回の画面」を覚えておく場所（本番は localStorage）。省略時はゲームの読み込みを待つ */
  cache?: KeyValueStorage | null;
}

/** 管理画面は運営だけが使うので、開くときに読み込む（遊ぶ人が最初に読み込む量を減らす） */
const AdminScreen = lazy(() => import('./AdminScreen').then((m) => ({ default: m.AdminScreen })));

/** メンテナンスの設定を読む。読めなかったときは遊べるようにする（くわしくはコンソールだけ） */
async function loadMaintenanceSafely(backend: Backend): Promise<MaintenanceSettings> {
  try {
    return await backend.settings.loadMaintenance();
  } catch (e) {
    console.warn('メンテナンスの設定を読めなかったため、そのまま遊べるようにします', e);
    return MAINTENANCE_OFF;
  }
}

/**
 * checking：メンテナンスか確かめている（ゲームの画面は先に出して読み込みも始めるが、確かめ終わるまで回せない）／
 * game：ゲーム／maintenance：メンテナンスの画面／admin：管理画面
 */
type Mode = 'checking' | 'game' | 'maintenance' | 'admin';

/**
 * 画面の切り替え：メンテナンスか確かめて、ゲームかメンテナンスの画面を出す（確かめている間もゲームの画面と読み込みは先に進める）。
 * 隠しコマンドで管理者ログイン → 管理画面。
 * メンテナンスは起動したときと、画面に戻ってきたときに確かめる（管理者としてログイン中はメンテナンス中でもゲームを出す）。
 * 管理者の通行証は、このコンポーネントのメモリだけに持つ（端末には保存しない）
 */
export function App({ backend, fallback, sound, settingsStorage, animation, sharer, art, installer, preloader, visit, cache }: Props) {
  const [mode, setMode] = useState<Mode>('checking');
  const [settings, setSettings] = useState<MaintenanceSettings>(MAINTENANCE_OFF);
  const [token, setToken] = useState<string | null>(null);
  const [login, setLogin] = useState<AdminLoginState | null>(null);
  /** 画面に戻ってきたときの確認で使う、いまの通行証（ログイン中はメンテナンスの画面にしない） */
  const tokenRef = useRef<string | null>(null);
  /** メンテナンスの画面の隠しコマンドのタップの時刻 */
  const taps = useRef<number[]>([]);

  /** 読んだ設定で、ゲームとメンテナンスの画面を切り替える（管理画面・ログイン中はそのまま） */
  const apply = useCallback((next: MaintenanceSettings) => {
    setSettings(next);
    setMode((m) => (m === 'admin' ? m : next.maintenance && tokenRef.current === null ? 'maintenance' : 'game'));
  }, []);

  const check = useCallback(async () => apply(await loadMaintenanceSafely(backend)), [apply, backend]);

  // アクセスログ：開いたときに 1 回だけ記録する（失敗しても遊ぶのには困らないので、コンソールだけ）
  const visitLogged = useRef(false);
  useEffect(() => {
    if (visit === undefined || visitLogged.current) return;
    visitLogged.current = true;
    backend.access.logVisit(visit).catch((e: unknown) => console.warn('アクセスを記録できませんでした', e));
  }, [backend, visit]);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      const next = await loadMaintenanceSafely(backend);
      if (!cancelled) apply(next);
    }
    void run();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void run();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [apply, backend]);

  function openLogin() {
    // ログイン中なら、入力画面を出さずにそのまま管理画面へ
    if (tokenRef.current !== null) {
      setMode('admin');
      return;
    }
    setLogin('idle');
  }

  async function submitLogin(password: string) {
    setLogin('busy');
    try {
      const r = await backend.admin.login(password);
      if (r.status !== 'ok') {
        setLogin(r.status);
        return;
      }
      tokenRef.current = r.token;
      setToken(r.token);
      setLogin(null);
      setMode('admin');
    } catch (e) {
      console.warn('管理者のログインに失敗しました', e);
      setLogin('error');
    }
  }

  function signOut() {
    if (token !== null) {
      backend.admin.logout(token).catch((e: unknown) => console.warn('ログアウトに失敗しました', e));
    }
    tokenRef.current = null;
    setToken(null);
    setMode(settings.maintenance ? 'maintenance' : 'game');
  }

  const shared = {
    ...(sound ? { sound } : {}),
    ...(settingsStorage !== undefined ? { settingsStorage } : {}),
    ...(animation ? { animation } : {}),
    ...(sharer ? { sharer } : {}),
    ...(art ? { art } : {}),
    ...(preloader ? { preloader } : {}),
  };

  /** 🎬 演出図鑑：見た演出を、演出ギャラリーと同じしくみ（保存はメモリだけ）でもう一度見る */
  const replay = (id: EffectId, theme: CharacterId, onBack: () => void) => {
    const scenario = DEMO_SCENARIOS.find((s) => s.id === id);
    return scenario === undefined ? null : <DemoPlayer key={id} scenario={scenario} theme={theme} onBack={onBack} {...shared} />;
  };

  const dialog = login !== null && (
    <AdminLoginDialog state={login} onSubmit={(p) => void submitLogin(p)} onCancel={() => setLogin(null)} />
  );

  if (mode === 'admin' && token !== null) {
    return (
      <Suspense
        fallback={
          <main className="flex min-h-dvh items-center justify-center bg-night-950 text-sm text-ink-soft" aria-busy="true">
            管理画面を読み込み中…
          </main>
        }
      >
        <AdminScreen
          {...shared}
          token={token}
          admin={backend.admin}
          maintenance={settings}
          onMaintenanceSaved={setSettings}
          onExitToGame={() => setMode('game')}
          onLogout={signOut}
          onSessionExpired={() => {
            signOut();
            setLogin('idle');
          }}
        />
      </Suspense>
    );
  }
  if (mode === 'maintenance') {
    return (
      <>
        <MaintenanceScreen
          message={settings.message}
          onRecheck={() => void check()}
          onSecretTap={() => {
            const r = countAdminTap(taps.current, Date.now());
            taps.current = r.taps;
            if (r.open) openLogin();
          }}
        />
        {dialog}
      </>
    );
  }
  return (
    <>
      <GameScreen
        backend={backend}
        fallback={fallback}
        {...shared}
        {...(installer ? { installer } : {})}
        {...(cache !== undefined ? { cache } : {})}
        locked={mode === 'checking'}
        onSecretCommand={openLogin}
        replay={replay}
      />
      {dialog}
    </>
  );
}
