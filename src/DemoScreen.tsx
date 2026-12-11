import { useState, type ReactNode } from 'react';
import type { SoundPlayer } from './audio/soundPlayer';
import { createLocalBackend, type Backend } from './data/backend';
import type { KeyValueStorage } from './data/gameRepository';
import { createMemoryStorage } from './data/memoryStorage';
import { DEMO_SCENARIOS, demoGameDraws, demoStartOf, scriptedRng, type DemoScenario } from './demo/scenarios';
import type { ArtLibrary } from './domain/art';
import type { Rng } from './domain/types';
import type { AnimationMode } from './effects/timeline';
import { GameScreen } from './GameScreen';
import type { Sharer } from './share/sharer';
import type { ArtPreloader } from './art/preload';

interface Props {
  sound?: SoundPlayer;
  settingsStorage?: KeyValueStorage | null;
  animation?: AnimationMode;
  sharer?: Sharer;
  art?: ArtLibrary;
  preloader?: ArtPreloader;
  /** 並びを使い切ったあとの乱数（テストでは固定する） */
  random?: Rng;
  /** ゲームの画面にもどる */
  onExit: () => void;
  /** 一覧の上に出す見出し（管理画面の見出しとタブ）。なければ「演出ギャラリー」の見出しと「ゲームにもどる」 */
  header?: ReactNode;
}

/** 開いている演出（attempt は「もう一度」で数える。画面を作り直すため） */
interface Run {
  readonly scenario: DemoScenario;
  readonly attempt: number;
  readonly backend: Backend;
  readonly rng: Rng;
  readonly effectRng: Rng;
}

/**
 * メンテナンス：演出ギャラリー。演出を選ぶと、その演出が出る回を用意した本物のゲーム画面を開く（「回す」で流れる）。
 * 保存はメモリだけ（本当の人生・アルバム・DB には触れない）。管理者コードで開く（GameScreen の隠しコマンド）
 */
export function DemoScreen({ sound, settingsStorage, animation, sharer, art, preloader, random = Math.random, onExit, header }: Props) {
  const [run, setRun] = useState<Run | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function open(scenario: DemoScenario, attempt: number) {
    setError(null);
    const backend = createLocalBackend(createMemoryStorage());
    try {
      // 見せるスピンの直前の状態まで、メモリの保存先に用意しておく
      const prepared = demoStartOf(scenario);
      if (prepared !== null) {
        await backend.game.create(prepared.start);
        for (const state of prepared.steps) await backend.game.saveSpin(state);
      }
      setRun({
        scenario,
        attempt,
        backend,
        rng: scriptedRng(demoGameDraws(scenario), random),
        effectRng: scriptedRng(scenario.effect, random),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  if (run !== null) {
    return (
      <>
        <GameScreen
          key={`${run.scenario.id}-${run.attempt}`}
          backend={run.backend}
          fallback={run.backend}
          rng={run.rng}
          effectRng={run.effectRng}
          {...(sound ? { sound } : {})}
          {...(settingsStorage !== undefined ? { settingsStorage } : {})}
          {...(animation ? { animation } : {})}
          {...(sharer ? { sharer } : {})}
          {...(art ? { art } : {})}
          {...(preloader ? { preloader } : {})}
        />
        <div
          data-testid="demo-bar"
          className="fixed inset-x-0 bottom-2 z-[90] mx-auto flex w-fit max-w-[calc(100vw-16px)] items-center gap-1.5 rounded-full bg-black/85 py-1 pr-1 pl-3 text-[11px] font-bold text-white shadow-lg ring-1 ring-white/25"
        >
          <span className="truncate">
            🔧 {run.scenario.emoji} {run.scenario.label}
          </span>
          <button
            type="button"
            onClick={() => void open(run.scenario, run.attempt + 1)}
            className="shrink-0 rounded-full bg-white/15 px-2.5 py-1"
          >
            ↺ もう一度
          </button>
          <button type="button" onClick={() => setRun(null)} className="shrink-0 rounded-full bg-pink-400 px-2.5 py-1 text-night-950">
            ◀ 一覧へ
          </button>
        </div>
      </>
    );
  }

  return (
    <main className="min-h-dvh bg-night-950 px-4 py-5 text-ink">
      <div className="mx-auto max-w-3xl">
        {header ?? (
        <div className="flex items-center justify-between gap-2">
          <h1 className="font-extrabold">
            <span className="block text-[11px] text-ink-soft">🔧 メンテナンス</span>
            <span className="block text-xl">演出ギャラリー</span>
          </h1>
          <button
            type="button"
            onClick={onExit}
            className="shrink-0 rounded-full bg-night-800 px-3 py-1.5 text-xs font-bold text-ink ring-1 ring-white/15"
          >
            ◀ ゲームにもどる
          </button>
        </div>
        )}
        <p className="mt-2 text-xs leading-relaxed text-ink-soft">
          演出を選ぶと、その演出が出る回を用意したゲーム画面が開きます。「回す」を押してください。保存はしません（本当の人生・アルバムはそのままです）。
        </p>
        {error !== null && (
          <p role="alert" className="mt-3 rounded-xl bg-rose-500/20 px-3 py-2 text-xs text-rose-200">
            用意できませんでした：{error}
          </p>
        )}
        <ul aria-label="演出の一覧" className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {DEMO_SCENARIOS.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => void open(s, 0)}
                className="flex h-full w-full items-start gap-2.5 rounded-2xl bg-night-900 p-3 text-left ring-1 ring-white/10 hover:ring-pink-300/60"
              >
                <span aria-hidden="true" className="text-2xl leading-none">
                  {s.emoji}
                </span>
                <span>
                  <span className="block text-sm font-extrabold">{s.label}</span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-ink-soft">{s.note}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
