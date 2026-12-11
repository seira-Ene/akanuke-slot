import { useEffect, useState, type ReactNode } from 'react';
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
import type { CharacterId } from './domain/heroine';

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
  readonly attempt: number;
  readonly backend: Backend;
  readonly rng: Rng;
  readonly effectRng: Rng;
}

/** 見せるスピンの直前の状態まで、メモリの保存先に用意する */
async function prepareRun(scenario: DemoScenario, attempt: number, random: Rng): Promise<Run> {
  const backend = createLocalBackend(createMemoryStorage());
  const prepared = demoStartOf(scenario);
  if (prepared !== null) {
    await backend.game.create(prepared.start);
    for (const state of prepared.steps) await backend.game.saveSpin(state);
  }
  return { attempt, backend, rng: scriptedRng(demoGameDraws(scenario), random), effectRng: scriptedRng(scenario.effect, random) };
}

interface PlayerProps extends Omit<Props, 'onExit' | 'header'> {
  scenario: DemoScenario;
  /** 「◀ 一覧へ」 */
  onBack: () => void;
  /** 着せ替えているキャラのテーマカラー（演出図鑑から見るとき） */
  theme?: CharacterId;
}

/**
 * 1 つの演出を、その回を用意した本物のゲーム画面で見せる（「回す」で流れる）。保存はメモリだけ。
 * 管理画面の演出ギャラリーと、アルバムの演出図鑑で使う
 */
export function DemoPlayer({ scenario, sound, settingsStorage, animation, sharer, art, preloader, random = Math.random, onBack, theme }: PlayerProps) {
  const [run, setRun] = useState<Run | null>(null);
  const [error, setError] = useState<string | null>(null);

  // 開いたらすぐ用意する（用意はメモリだけなので、すぐ終わる）
  useEffect(() => {
    let cancelled = false;
    async function run() {
      try {
        const r = await prepareRun(scenario, 0, random);
        if (!cancelled) setRun(r);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [scenario, random]);

  /** 「↺ もう一度」：同じ演出をはじめから */
  async function again(attempt: number) {
    try {
      setRun(await prepareRun(scenario, attempt, random));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  if (run === null) {
    return (
      <main className="min-h-dvh bg-night-950 px-4 py-5 text-ink">
        <p role={error === null ? 'status' : 'alert'} className="text-center text-sm text-ink-soft">
          {error === null ? '演出を用意しています…' : `用意できませんでした：${error}`}
        </p>
        <div className="mt-3 text-center">
          <button type="button" onClick={onBack} className="rounded-full bg-night-800 px-3 py-1.5 text-xs font-bold text-ink ring-1 ring-white/15">
            ◀ 一覧へ
          </button>
        </div>
      </main>
    );
  }

  return (
    <>
      <GameScreen
        key={`${scenario.id}-${run.attempt}`}
        backend={run.backend}
        fallback={run.backend}
        rng={run.rng}
        effectRng={run.effectRng}
        collect={false}
        {...(theme ? { theme } : {})}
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
          🎬 {scenario.emoji} {scenario.label}
        </span>
        <button type="button" onClick={() => void again(run.attempt + 1)} className="shrink-0 rounded-full bg-white/15 px-2.5 py-1">
          ↺ もう一度
        </button>
        <button type="button" onClick={onBack} className="shrink-0 rounded-full bg-pink-400 px-2.5 py-1 text-night-950">
          ◀ 一覧へ
        </button>
      </div>
    </>
  );
}

/**
 * メンテナンス：演出ギャラリー。演出を選ぶと、その演出が出る回を用意した本物のゲーム画面を開く（「回す」で流れる）。
 * 保存はメモリだけ（本当の人生・アルバム・DB には触れない）。管理者コードで開く（GameScreen の隠しコマンド）
 */
export function DemoScreen({ onExit, header, ...player }: Props) {
  const [scenario, setScenario] = useState<DemoScenario | null>(null);

  if (scenario !== null) return <DemoPlayer key={scenario.id} scenario={scenario} onBack={() => setScenario(null)} {...player} />;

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
        <ul aria-label="演出の一覧" className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {DEMO_SCENARIOS.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => setScenario(s)}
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
