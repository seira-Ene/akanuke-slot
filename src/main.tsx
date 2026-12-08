import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { artCatalog } from './art/artCatalog';
import { createWebAudioPlayer } from './audio/soundPlayer';
import { GameScreen } from './GameScreen';
import { createBackendFromEnv, createLocalBackend } from './data/backend';
import { createBrowserSharer } from './share/sharer';
import './index.css';

const root = document.getElementById('root');
if (!root) throw new Error('#root が見つかりません');

const backend = createBackendFromEnv(import.meta.env, window.localStorage);
const fallback = createLocalBackend(window.localStorage);
const sound = createWebAudioPlayer();
// 「視差効果を減らす」設定の利用者には、待ちやシェイクのない演出にする
const animation = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'full';

createRoot(root).render(
  <StrictMode>
    <GameScreen
      backend={backend}
      fallback={fallback}
      sound={sound}
      settingsStorage={window.localStorage}
      animation={animation}
      sharer={createBrowserSharer()}
      art={artCatalog}
    />
  </StrictMode>,
);
