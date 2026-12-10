import { useState } from 'react';
import type { SoundPlayer } from './audio/soundPlayer';
import type { Backend } from './data/backend';
import type { KeyValueStorage } from './data/gameRepository';
import { DemoScreen } from './DemoScreen';
import type { ArtLibrary } from './domain/art';
import type { AnimationMode } from './effects/timeline';
import { GameScreen } from './GameScreen';
import type { Sharer } from './share/sharer';

interface Props {
  backend: Backend;
  fallback: Backend;
  sound?: SoundPlayer;
  settingsStorage?: KeyValueStorage | null;
  animation?: AnimationMode;
  sharer?: Sharer;
  art?: ArtLibrary;
  /** 管理者コードの SHA-256（テストでは別のコードのハッシュに差し替える） */
  adminCodeHash?: string;
}

/**
 * ゲームの画面と、メンテナンス（演出ギャラリー）を切り替える。
 * メンテナンスは隠しコマンド（「データ：」を 5 回タップ → 管理者コード）で開く。もどるとゲームを読み込み直す
 */
export function App({ backend, fallback, sound, settingsStorage, animation, sharer, art, adminCodeHash }: Props) {
  const [mode, setMode] = useState<'game' | 'maintenance'>('game');
  const shared = {
    ...(sound ? { sound } : {}),
    ...(settingsStorage !== undefined ? { settingsStorage } : {}),
    ...(animation ? { animation } : {}),
    ...(sharer ? { sharer } : {}),
    ...(art ? { art } : {}),
  };
  if (mode === 'maintenance') return <DemoScreen {...shared} onExit={() => setMode('game')} />;
  return (
    <GameScreen
      backend={backend}
      fallback={fallback}
      {...shared}
      {...(adminCodeHash ? { adminCodeHash } : {})}
      onOpenMaintenance={() => setMode('maintenance')}
    />
  );
}
