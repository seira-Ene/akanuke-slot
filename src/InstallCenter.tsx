import { useState, useSyncExternalStore } from 'react';
import { InstallGuideDialog } from './components/InstallGuideDialog';
import { installActionOf } from './domain/install';
import type { Installer } from './install/installer';

/**
 * 「📲」（アプリとして保存）のボタン。押すと、使えるブラウザではすぐ「インストールしますか？」、
 * そうでなければ端末に合った追加の手順を出す。すでにアプリとして開いている・追加したあとは出さない
 */
export function InstallCenter({ installer, onOpen }: { installer: Installer; onOpen?: () => void }) {
  const state = useSyncExternalStore(installer.subscribe, installer.state);
  const [guide, setGuide] = useState(false);
  const action = installActionOf(state);
  if (action === 'hidden' && !guide) return null;
  return (
    <>
      {action !== 'hidden' && (
        <button
          type="button"
          onClick={() => {
            onOpen?.();
            if (action === 'guide') {
              setGuide(true);
              return;
            }
            // クリックの処理の中で（await より前に）ブラウザの案内を出す
            void installer.prompt().then((outcome) => {
              if (outcome === 'unavailable') setGuide(true);
            });
          }}
          aria-label="アプリとして保存（ホーム画面・デスクトップに追加）"
          title="アプリとして保存（ホーム画面・デスクトップに追加）"
          className="shrink-0 rounded-full bg-night-800 px-3 py-1.5 text-xs font-extrabold text-emerald-200 shadow-[0_2px_8px_rgba(0,0,0,0.3)] ring-1 ring-emerald-300/40"
        >
          📲
        </button>
      )}
      {guide && <InstallGuideDialog platform={state.platform} onClose={() => setGuide(false)} />}
    </>
  );
}
