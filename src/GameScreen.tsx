import { useEffect, useState } from 'react';
import { revealDelay } from './audio/schedule';
import { silentSoundPlayer, type SoundPlayer } from './audio/soundPlayer';
import { loadSoundEnabled, saveSoundEnabled } from './audio/soundSetting';
import { ActionLog, type LogEntry } from './components/ActionLog';
import { PeriodHeader } from './components/PeriodHeader';
import { SoundToggle } from './components/SoundToggle';
import { SpinButton } from './components/SpinButton';
import { StatGrid } from './components/StatGrid';
import { SummaryBar } from './components/SummaryBar';
import { RARITY_LABEL } from './components/StatPanel';
import type { Backend } from './data/backend';
import type { KeyValueStorage } from './data/gameRepository';
import { seasonChanged, toPeriod } from './domain/calendar';
import { canSpin, newGame, resolveAction, spin, totalOf } from './domain/game';
import { requireGameCategories } from './domain/menu';
import { toRank } from './domain/rank';
import { peerRank } from './domain/ranking';
import { STAT_IDS, type ActionResolution, type Category, type GameState, type Rng } from './domain/types';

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
  /** 効果音。省略時は鳴らさない（本番は Web Audio API） */
  sound?: SoundPlayer;
  /** 効果音の ON/OFF を保存する場所（本番は localStorage）。null なら保存しない */
  settingsStorage?: KeyValueStorage | null;
}

const MAX_LOGS = 5;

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
  const toggle = <SoundToggle enabled={soundOn} onToggle={toggleSound} />;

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
  const pending = current.lastSpin?.action.status === 'pending';
  const nameOf = (id: string): string => categories.find((c) => c.id === id)?.name ?? id;

  function addLog(text: string) {
    setLogs((prev) => [{ id: Date.now() + Math.random(), text }, ...prev].slice(0, MAX_LOGS));
  }

  async function handleSpin() {
    if (busy || !canSpin(current)) return;
    setBusy(true);
    setOpError(null);
    const clickedAt = performance.now();
    if (soundOn) {
      // 自動再生制限があるので、クリックの中（await より前）で AudioContext を用意する
      sound.unlock();
      sound.startSpin();
    }
    try {
      const next = spin(current, categories, rng);
      await active.game.saveSpin(next);
      const d = revealDelay((performance.now() - clickedAt) / 1000);
      setDelay(d);
      setGame(next);
      setFresh(true);
      const beforeTotal = totalOf(current.stats);
      setPrevious({ total: beforeTotal, peerRank: peerRank(beforeTotal, current.turn) });
      const last = next.lastSpin;
      if (last) {
        const top = last.action.statId;
        const g = last.gains[top];
        const rankUps = STAT_IDS.filter((id) => toRank(next.stats[id]) !== toRank(current.stats[id]));
        if (soundOn) {
          sound.revealSpin(
            categories.map((c) => last.gains[c.id].rarity),
            rankUps.length > 0,
          );
        }
        addLog(
          `${next.turn}回目：${nameOf(top)} +${g.delta}（${RARITY_LABEL[g.rarity]}）がいちばん伸びた！` +
            rankUps.map((id) => ` ${nameOf(id)}が${toRank(next.stats[id])}ランクに！`).join(''),
        );
      }
      if (seasonChanged(current.turn, next.turn)) {
        const p = toPeriod(next.turn);
        addLog(
          p.graduated && !toPeriod(current.turn).graduated
            ? '🎓 卒業おめでとう！社会人になった'
            : `季節がめぐって「${p.label}」になった`,
        );
      }
    } catch (e) {
      setOpError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function handleResolve(resolution: ActionResolution) {
    if (busy) return;
    setBusy(true);
    setOpError(null);
    if (soundOn) sound.unlock();
    try {
      const next = resolveAction(current, resolution);
      await active.game.resolveAction(next);
      if (soundOn && resolution === 'done') sound.complete();
      setGame(next);
      setFresh(false);
      const title = next.lastSpin?.action.title ?? '';
      addLog(resolution === 'done' ? `「${title}」を完了！次はレインボーが出やすい🌈` : `「${title}」をスキップ`);
    } catch (e) {
      setOpError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const action = current.lastSpin?.action ?? null;

  return (
    <Shell toggle={toggle}>
      <PeriodHeader turn={current.turn} />

      {phase.notice && (
        <p role="status" className="rounded-xl bg-amber-50 p-3 text-xs font-bold text-amber-800">
          {phase.notice}
        </p>
      )}

      <StatGrid categories={categories} game={current} fresh={fresh} revealDelay={delay} />

      <SpinButton
        onSpin={() => void handleSpin()}
        disabled={busy || pending}
        reason={pending ? '今日のアクションを「完了」か「スキップ」すると、次を回せます' : null}
        boost={current.boost}
      />

      <SummaryBar
        total={totalOf(current.stats)}
        peerRank={peerRank(totalOf(current.stats), current.turn)}
        previous={previous}
      />

      {opError && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-bold text-red-700">
          {opError}
        </p>
      )}

      <ActionLog
        action={action}
        category={categories.find((c) => c.id === action?.statId)}
        busy={busy}
        onResolve={(r) => void handleResolve(r)}
        logs={logs}
      />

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
      <div className="flex justify-end">{toggle}</div>
      <header className="-mt-2 text-center">
        <p className="text-xs font-extrabold tracking-wider text-pink-500">回して、育てて、現実でも垢抜ける</p>
        <h1 className="bg-gradient-to-r from-pink-500 to-violet-400 bg-clip-text text-3xl font-extrabold text-transparent">
          垢抜けスロット
        </h1>
      </header>
      {children}
    </main>
  );
}
