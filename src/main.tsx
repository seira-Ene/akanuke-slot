import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { GameScreen } from './GameScreen';
import { createBackendFromEnv, createLocalBackend } from './data/backend';
import './index.css';

const root = document.getElementById('root');
if (!root) throw new Error('#root が見つかりません');

const backend = createBackendFromEnv(import.meta.env, window.localStorage);
const fallback = createLocalBackend(window.localStorage);

createRoot(root).render(
  <StrictMode>
    <GameScreen backend={backend} fallback={fallback} />
  </StrictMode>,
);
