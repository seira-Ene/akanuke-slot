import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { artLibrary } from './art/artCatalog';
import { createWebAudioPlayer } from './audio/soundPlayer';
import { App } from './App';
import { createBackendFromEnv, createLocalBackend } from './data/backend';
import { createBrowserSharer } from './share/sharer';
import { createBrowserInstaller, registerServiceWorker } from './install/installer';
import { createBrowserPreloader } from './art/preload';
import { deviceOf, referrerHostOf } from './domain/access';
import './index.css';

const root = document.getElementById('root');
if (!root) throw new Error('#root が見つかりません');

const backend = createBackendFromEnv(import.meta.env, window.localStorage);
const fallback = createLocalBackend(window.localStorage);
const sound = createWebAudioPlayer();
// 「視差効果を減らす」設定の利用者には、待ちやシェイクのない演出にする
const animation = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'full';
// 「📲 アプリとして保存」：ブラウザのインストールの案内（beforeinstallprompt）を早めに受け取っておく
const installer = createBrowserInstaller(window);
if (import.meta.env.PROD) registerServiceWorker(window);
// アクセスログに残す、この訪問（IP アドレスや端末の名乗りの全文は残さない）
const installState = installer.state();
const visit = {
  device: deviceOf(installState.platform),
  standalone: installState.standalone,
  referrer: referrerHostOf(document.referrer, window.location.hostname),
};

createRoot(root).render(
  <StrictMode>
    <App
      backend={backend}
      fallback={fallback}
      sound={sound}
      settingsStorage={window.localStorage}
      animation={animation}
      sharer={createBrowserSharer()}
      art={artLibrary}
      installer={installer}
      preloader={createBrowserPreloader(window)}
      visit={visit}
      cache={window.localStorage}
    />
  </StrictMode>,
);
