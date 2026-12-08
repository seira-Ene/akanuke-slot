import { useEffect, useState } from 'react';
import { revealDelay } from './audio/schedule';
import { silentSoundPlayer, type SoundPlayer } from './audio/soundPlayer';
import { loadBgmEnabled, loadSoundEnabled, saveBgmEnabled, saveSoundEnabled } from './audio/soundSetting';
import { AudioToggle } from './components/AudioToggle';
import { GraduationCard } from './components/GraduationCard';
import { PeriodHeader } from './components/PeriodHeader';
import { SpinButton } from './components/SpinButton';
import { StatGrid } from './components/StatGrid';
import { StoryLog, type LogEntry } from './components/StoryLog';
import { SummaryBar } from './components/SummaryBar';
import type { Backend } from './data/backend';
import type { KeyValueStorage } from './data/gameRepository';
import { toPeriod } from './domain/calendar';
import { canSpin, isGraduated, newGame, restart, spin, totalOf } from './domain/game';
import { requireGameCategories } from './domain/menu';
import { RANK_MIN, toRank } from './domain/rank';
import { peerRank } from './domain/ranking';
import { yearStory } from './domain/story';
import { STAT_IDS, type Category, type GameState, type Rng } from './domain/types';

type Phase =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; backend: Backend; categories: Category[]; notice: string | null };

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

export function GameScreen({ backend, fallback, rng = Math.random, sound = silentSoundPlayer, settingsStorage = null }: Props) {
  const [phase, setPhase] = useState<Phase>({ status: 'loading' });
  const [game, setGame] = useState<GameState | null>(null);
  const [busy, setBusy] = useState(false);
  const [fresh, setFresh] = useState(false);
  const [opError, setOpError] = useState<string | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  /** 直前のスピン前の総合値と順位（この画面で回したときだけ。差分表示用） */
  const [previous, setPrevious] = useState<{ total: number; peerRank: number } | null>(null);
  const [soundOn, setSoundOn] = useState(() => loadSoundEnabled(settingsStorage));
  const [bgmOn, setBgmOn] = useState(() => loadBgmEnabled(settingsStorage));
  /** 回した直後、最初のマスの成長値を出すまでの遅れ（秒） */
  const [delay, setDelay] = useState(0);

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
        setPhase({ status: 'ready', backend, categories: r.categories, notice: null });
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
  const graduated = isGraduated(current);
  const nameOf = (id: string): string => categories.find((c) => c.id === id)?.name ?? id;
  const total = totalOf(current.stats);

  async function handleSpin() {
    if (busy || !canSpin(current)) return;
    setBusy(true);
    setOpError(null);
    const clickedAt = nowSeconds();
    if (soundOn) {
      // 自動再生制限があるので、クリックの中（await より前）で AudioContext を用意する
      sound.unlock();
      sound.startSpin();
    }
    try {
      const next = spin(current, rng);
      await active.game.saveSpin(next);
      setDelay(revealDelay(nowSeconds() - clickedAt));
      setGame(next);
      setFresh(true);
      setPrevious({ total, peerRank: peerRank(total, current.turn) });
      const last = next.lastSpin;
      if (last) {
        const rankUps = STAT_IDS.filter((id) => toRank(next.stats[id]) !== toRank(current.stats[id]));
        if (soundOn) {
          sound.revealSpin(
            categories.map((c) => last.gains[c.id].rarity),
            rankUps.length > 0,
          );
        }
        const story = yearStory(
          last.gains,
          categories.map((c) => c.id),
          toPeriod(current.turn).year,
        );
        const entries: LogEntry[] = [
          {
            id: `${next.cycle}-${last.turn}`,
            text: story.text,
            rankUps: rankUps.map((id) => `${nameOf(id)}→${toRank(next.stats[id])}`),
          },
        ];
        if (isGraduated(next)) {
          entries.push({ id: `${next.cycle}-graduation`, text: '🎓 卒業！ 4年間でこんなに垢抜けた！', rankUps: [] });
        }
        setLogs((prev) => [...prev, ...entries]);
      }
    } catch (e) {
      setOpError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function handleRestart() {
    if (busy || !graduated) return;
    setBusy(true);
    setOpError(null);
    try {
      const next = restart(current, rng);
      await active.game.startNewCycle(next);
      setGame(next);
      setFresh(false);
      setPrevious(null);
      setLogs([]);
    } catch (e) {
      setOpError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const rank = peerRank(total, current.turn);

  return (
    <Shell toggle={toggle}>
      <PeriodHeader turn={current.turn} cycle={current.cycle} />

      {phase.notice && (
        <p role="status" className="rounded-xl bg-amber-50 p-3 text-xs font-bold text-amber-800">
          {phase.notice}
        </p>
      )}

      <StatGrid categories={categories} game={current} fresh={fresh} revealDelay={delay} />

      {graduated ? (
        <GraduationCard
          total={total}
          peerRank={rank}
          countA={STAT_IDS.filter((id) => current.stats[id] >= RANK_MIN.A).length}
          busy={busy}
          onRestart={() => void handleRestart()}
        />
      ) : (
        <SpinButton onSpin={() => void handleSpin()} disabled={busy} />
      )}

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

function Shell({ children, toggle }: { children: React.ReactNode; toggle: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 px-4 pt-3 pb-8">
      <div className="flex justify-end gap-2">{toggle}</div>
      <header className="-mt-2 text-center">
        <p className="text-xs font-extrabold tracking-wider text-pink-500">回して、育てて、4年で垢抜ける</p>
        <h1 className="bg-gradient-to-r from-pink-500 to-violet-400 bg-clip-text text-3xl font-extrabold text-transparent">
          垢抜けスロット
        </h1>
      </header>
      {children}
    </main>
  );
}
