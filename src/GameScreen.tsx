import { useEffect, useRef, useState } from 'react';
import { revealDelay } from './audio/schedule';
import { silentSoundPlayer, type SoundPlayer } from './audio/soundPlayer';
import { loadBgmEnabled, loadSoundEnabled, saveBgmEnabled, saveSoundEnabled } from './audio/soundSetting';
import { AudioToggle } from './components/AudioToggle';
import { Confetti } from './components/Confetti';
import { CutInOverlay } from './components/CutInOverlay';
import { PeriodHeader } from './components/PeriodHeader';
import { ResultCard } from './components/ResultCard';
import { SpinButton } from './components/SpinButton';
import { StatGrid, type SpinShow } from './components/StatGrid';
import { StoryLog, type LogEntry } from './components/StoryLog';
import { SummaryBar } from './components/SummaryBar';
import type { Backend } from './data/backend';
import type { KeyValueStorage } from './data/gameRepository';
import { cutInOf, type CutIn } from './domain/effects';
import { canSpin, isGoal, newGame, restart, spin, totalOf } from './domain/game';
import { ageOf, debutOf } from './domain/life';
import { requireGameCategories } from './domain/menu';
import { toRank } from './domain/rank';
import { peerRank } from './domain/ranking';
import { resultOf } from './domain/result';
import { lifeStory } from './domain/story';
import { STAT_IDS, type Category, type GameState, type Rng } from './domain/types';
import { revealTimeline, type AnimationMode } from './effects/timeline';

type Phase =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | {
      status: 'ready';
      backend: Backend;
      categories: Category[];
      notice: string | null;
    };

interface Props {
  /** 本番は Supabase */
  backend: Backend;
  /** backend が使えないときの予備（端末内） */
  fallback: Backend;
  /** 乱数。テストでは結果を固定するために差し替える */
  rng?: Rng;
  /** 効果音と BGM。省略時は鳴らさない（本番は Web Audio API） */
  sound?: SoundPlayer;
  /** 効果音・BGM の ON/OFF を保存する場所（本番は localStorage）。null なら保存しない */
  settingsStorage?: KeyValueStorage | null;
  /** 演出の速さ。full：通常／instant：待たずにすぐ結果とお祝いを出す（自動テスト・視差効果を減らす設定） */
  animation?: AnimationMode;
}

/** 回した回の演出の状態。時間割り（revealTimeline）に沿ってタイマーで進める */
interface Show extends SpinShow {
  /** 紙吹雪の配置を決める値（周と回数から決まる） */
  readonly seed: number;
  readonly cutIn: CutIn | null;
  readonly cutInVisible: boolean;
  readonly shake: boolean;
  readonly confetti: boolean;
  /** デビュー（ライフステージの節目）で進行バーを光らせる */
  readonly flash: boolean;
}

function rollingShow(before: GameState): Show {
  return {
    before,
    saved: false,
    stopped: 0,
    celebrated: false,
    rankUps: [],
    seed: 0,
    cutIn: null,
    cutInVisible: false,
    shake: false,
    confetti: false,
    flash: false,
  };
}

/** 演出の途中か（スキップできるか） */
function inProgress(show: Show | null, panels: number): boolean {
  if (show === null || !show.saved) return false;
  return show.stopped < panels || !show.celebrated || show.cutInVisible || show.shake || show.confetti || show.flash;
}

/** 経過時間の計測用（クリックの処理の中だけで使う） */
function nowSeconds(): number {
  return performance.now() / 1000;
}

function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

/** カテゴリを読み込み、保存済みのゲームを復元する（なければ新しく始める） */
async function boot(backend: Backend, rng: Rng): Promise<{ categories: Category[]; game: GameState }> {
  const categories = requireGameCategories(await backend.menu.fetchCategories());
  let game = await backend.game.load();
  if (game === null) {
    await backend.game.create(newGame(rng));
    // 同時に作成された場合も、保存されたほうに合わせる
    game = await backend.game.load();
    if (game === null) throw new Error('ゲームの作成に失敗しました');
  }
  return { categories, game };
}

export function GameScreen({
  backend,
  fallback,
  rng = Math.random,
  sound = silentSoundPlayer,
  settingsStorage = null,
  animation = 'full',
}: Props) {
  const [phase, setPhase] = useState<Phase>({ status: 'loading' });
  const [game, setGame] = useState<GameState | null>(null);
  const [busy, setBusy] = useState(false);
  /** この画面で回した直後の演出（なければ静止表示） */
  const [show, setShow] = useState<Show | null>(null);
  /** 演出のタイマー。スキップ・次のスピン・画面を閉じたときに片づける */
  const timers = useRef<number[]>([]);
  const [opError, setOpError] = useState<string | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  /** 直前のスピン前の総合値と順位（この画面で回したときだけ。差分表示用） */
  const [previous, setPrevious] = useState<{
    total: number;
    peerRank: number;
  } | null>(null);
  const [soundOn, setSoundOn] = useState(() => loadSoundEnabled(settingsStorage));
  const [bgmOn, setBgmOn] = useState(() => loadBgmEnabled(settingsStorage));

  function clearTimers() {
    for (const id of timers.current) window.clearTimeout(id);
    timers.current = [];
  }

  /** at 秒後に fn を実行する。0 以下ならすぐ実行する（instant のとき） */
  function schedule(at: number, fn: () => void) {
    if (at <= 0) fn();
    else timers.current.push(window.setTimeout(fn, at * 1000));
  }

  /** 残りの演出を飛ばして、結果をすぐ出す */
  function skipShow() {
    clearTimers();
    setShow((s) =>
      s && s.saved
        ? {
            ...s,
            stopped: STAT_IDS.length,
            celebrated: true,
            cutInVisible: false,
            shake: false,
            confetti: false,
            flash: false,
          }
        : s,
    );
  }

  useEffect(() => {
    return () => {
      for (const id of timers.current) window.clearTimeout(id);
    };
  }, []);

  function toggleSound() {
    const next = !soundOn;
    setSoundOn(next);
    saveSoundEnabled(settingsStorage, next);
    if (next) {
      sound.unlock();
      sound.toggledOn();
    }
  }

  function toggleBgm() {
    const next = !bgmOn;
    setBgmOn(next);
    saveBgmEnabled(settingsStorage, next);
    if (next) {
      sound.unlock();
      sound.startBgm();
    } else {
      sound.stopBgm();
    }
  }

  const toggle = (
    <>
      <AudioToggle kind="se" enabled={soundOn} onToggle={toggleSound} />
      <AudioToggle kind="bgm" enabled={bgmOn} onToggle={toggleBgm} />
    </>
  );

  // BGM は自動再生できないので、画面を最初にクリック（またはキー操作）したときに流し始める。
  // キャプチャで受けるので、ボタンの処理より先に動く（最初のクリックが「BGM OFF」でも、流し始め → すぐ止める の順になる）
  useEffect(() => {
    if (!bgmOn) return;
    const events = ['click', 'keydown'] as const;
    const start = () => {
      sound.unlock();
      sound.startBgm();
      for (const e of events) window.removeEventListener(e, start, true);
    };
    for (const e of events) window.addEventListener(e, start, true);
    return () => {
      for (const e of events) window.removeEventListener(e, start, true);
    };
  }, [bgmOn, sound]);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      try {
        const r = await boot(backend, rng);
        if (cancelled) return;
        setGame(r.game);
        setPhase({
          status: 'ready',
          backend,
          categories: r.categories,
          notice: null,
        });
      } catch (e) {
        if (backend.source === fallback.source) {
          if (!cancelled) setPhase({ status: 'error', message: errorMessage(e) });
          return;
        }
        try {
          const r = await boot(fallback, rng);
          if (cancelled) return;
          setGame(r.game);
          setPhase({
            status: 'ready',
            backend: fallback,
            categories: r.categories,
            notice: `データベースに接続できなかったため、この端末内に保存して遊んでいます（${errorMessage(e)}）`,
          });
        } catch (e2) {
          if (!cancelled) setPhase({ status: 'error', message: errorMessage(e2) });
        }
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [backend, fallback, rng]);

  if (phase.status === 'loading' || (phase.status === 'ready' && game === null)) {
    return (
      <Shell toggle={toggle}>
        <p role="status" className="text-center text-sm text-plum-500">
          読み込み中…
        </p>
      </Shell>
    );
  }
  if (phase.status === 'error' || game === null) {
    return (
      <Shell toggle={toggle}>
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-bold text-red-700">
          読み込めませんでした：{phase.status === 'error' ? phase.message : ''}
        </p>
      </Shell>
    );
  }

  const { categories, backend: active } = phase;
  const current = game;
  const goal = isGoal(current);
  const nameOf = (id: string): string => categories.find((c) => c.id === id)?.name ?? id;
  const total = totalOf(current.stats);

  async function handleSpin() {
    if (busy || !canSpin(current)) return;
    // 前の回の演出が残っていれば飛ばして、そのまま次を回す
    clearTimers();
    setBusy(true);
    setOpError(null);
    setShow(rollingShow(current));
    const clickedAt = nowSeconds();
    if (soundOn) {
      // 自動再生制限があるので、クリックの中（await より前）で AudioContext を用意する
      sound.unlock();
      sound.startSpin();
    }
    try {
      const next = spin(current, rng);
      await active.game.saveSpin(next);
      const delay = revealDelay(nowSeconds() - clickedAt);
      setGame(next);
      setPrevious({ total, peerRank: peerRank(total, current.turn) });
      const last = next.lastSpin;
      if (!last) {
        setShow(null);
        return;
      }
      const rankUps = STAT_IDS.filter((id) => toRank(next.stats[id]) !== toRank(current.stats[id]));
      const rarities = categories.map((c) => last.gains[c.id].rarity);
      const cutIn = cutInOf(current, next, categories);
      const debut = debutOf(current.turn, next.turn);
      if (soundOn) {
        // カットインの回はファンファーレを鳴らさず、カットインの音だけにする
        sound.revealSpin(rarities, rankUps.length > 0 && cutIn === null);
      }

      const story = lifeStory(
        last.gains,
        categories.map((c) => c.id),
        ageOf(next.turn),
      );
      const entries: LogEntry[] = [
        {
          kind: 'story',
          id: `${next.cycle}-${last.turn}`,
          text: story.text,
          rankUps: rankUps.map((id) => `${nameOf(id)}→${toRank(next.stats[id])}`),
        },
      ];
      if (debut) {
        entries.push({
          kind: 'debut',
          id: `${next.cycle}-${last.turn}-debut`,
          title: debut.title,
          message: debut.message,
        });
      }
      if (isGoal(next)) {
        entries.push({
          kind: 'goal',
          id: `${next.cycle}-goal`,
          text: '🎉 30歳、ゴール！ 0歳からこんなに垢抜けた！',
        });
      }
      setLogs((prev) => [...prev, ...entries]);

      // 演出：左から順に止まり、最後のマスのあとにお祝い（カットイン・シェイク・紙吹雪・バーの光・ランクアップ）
      const t = revealTimeline(categories.length, delay, animation);
      const party = cutIn !== null || rarities.includes('rainbow');
      setShow({
        ...rollingShow(current),
        saved: true,
        rankUps,
        seed: next.cycle * 100 + next.turn,
        cutIn,
      });
      t.stops.forEach((at, i) => {
        schedule(at, () => setShow((s) => s && { ...s, stopped: Math.max(s.stopped, i + 1) }));
      });
      schedule(t.celebrate, () => {
        setShow(
          (s) =>
            s && {
              ...s,
              stopped: categories.length,
              celebrated: true,
              cutInVisible: cutIn !== null,
              shake: party,
              confetti: party,
              flash: debut !== null,
            },
        );
        if (cutIn && soundOn) sound.cutIn();
      });
      schedule(t.shakeEnd, () => setShow((s) => s && { ...s, shake: false }));
      schedule(t.cutInEnd, () => setShow((s) => s && { ...s, cutInVisible: false }));
      schedule(t.confettiEnd, () => setShow((s) => s && { ...s, confetti: false, flash: false }));
    } catch (e) {
      setShow(null);
      setOpError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function handleRestart() {
    if (busy || !goal) return;
    setBusy(true);
    setOpError(null);
    try {
      const next = restart(current, rng);
      await active.game.startNewCycle(next);
      clearTimers();
      setGame(next);
      setShow(null);
      setPrevious(null);
      setLogs([]);
    } catch (e) {
      setOpError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const rank = peerRank(total, current.turn);
  const playing = inProgress(show, categories.length);
  // ゴールの回は、お祝いの時刻になってからリザルトを出す
  const showResult = goal && (show === null || show.celebrated);

  return (
    <Shell
      toggle={toggle}
      shake={show?.shake ?? false}
      overlay={
        <>
          {show?.confetti && <Confetti seed={show.seed} />}
          {show?.cutIn && show.cutInVisible && <CutInOverlay cutIn={show.cutIn} onSkip={skipShow} />}
        </>
      }
    >
      <PeriodHeader turn={current.turn} cycle={current.cycle} flash={show?.flash ?? false} />

      {phase.notice && (
        <p role="status" className="rounded-xl bg-amber-50 p-3 text-xs font-bold text-amber-800">
          {phase.notice}
        </p>
      )}

      <StatGrid categories={categories} game={current} show={show} />

      {showResult ? (
        <ResultCard result={resultOf(current, categories)} categories={categories} busy={busy} onRestart={() => void handleRestart()} />
      ) : (
        <SpinButton onSpin={() => void handleSpin()} disabled={busy || goal} />
      )}
      <div className="-mt-2 flex h-7 justify-center">
        {playing && (
          <button
            type="button"
            onClick={skipShow}
            className="rounded-full bg-white/80 px-3 py-1 text-xs font-extrabold text-plum-500 shadow-sm ring-1 ring-pink-100"
          >
            演出スキップ ▶▶
          </button>
        )}
      </div>

      <SummaryBar total={total} peerRank={rank} previous={previous} />

      {opError && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-bold text-red-700">
          {opError}
        </p>
      )}

      <StoryLog logs={logs} />

      <footer className="mt-auto text-center text-xs text-plum-500">
        データ：
        <span className="font-bold" data-testid="data-source">
          {active.source === 'supabase' ? 'Supabase' : 'この端末内'}
        </span>
      </footer>
    </Shell>
  );
}

interface ShellProps {
  children: React.ReactNode;
  toggle: React.ReactNode;
  shake?: boolean;
  /** 画面全体に重ねる演出（カットイン・紙吹雪）。シェイクの transform の影響を受けないよう main の外に置く */
  overlay?: React.ReactNode;
}

function Shell({ children, toggle, shake = false, overlay = null }: ShellProps) {
  return (
    <>
      <main
        data-shake={shake ? 'true' : undefined}
        className={`mx-auto flex min-h-dvh max-w-md flex-col gap-4 px-4 pt-3 pb-8 ${shake ? 'animate-shake motion-reduce:animate-none' : ''}`}
      >
        <div className="flex justify-end gap-2">{toggle}</div>
        <header className="-mt-2 text-center">
          <p className="text-xs font-extrabold tracking-wider text-pink-500">0歳から30歳まで、垢抜け人生シミュレーション</p>
          <h1 className="bg-gradient-to-r from-pink-500 to-violet-400 bg-clip-text text-3xl font-extrabold text-transparent">
            垢抜けスロット
          </h1>
        </header>
        {children}
      </main>
      {overlay}
    </>
  );
}
