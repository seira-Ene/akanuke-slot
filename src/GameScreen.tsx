import { useEffect, useState } from 'react';
import { ActionLog, type LogEntry } from './components/ActionLog';
import { SpinButton } from './components/SpinButton';
import { StatGrid } from './components/StatGrid';
import { RARITY_LABEL } from './components/StatPanel';
import type { Backend } from './data/backend';
import { canSpin, newGame, resolveAction, spin } from './domain/game';
import { requireGameCategories } from './domain/menu';
import { toRank } from './domain/rank';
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

export function GameScreen({ backend, fallback, rng = Math.random }: Props) {
  const [phase, setPhase] = useState<Phase>({ status: 'loading' });
  const [game, setGame] = useState<GameState | null>(null);
  const [busy, setBusy] = useState(false);
  const [fresh, setFresh] = useState(false);
  const [opError, setOpError] = useState<string | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);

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
      <Shell>
        <p role="status" className="text-center text-sm text-plum-500">
          読み込み中…
        </p>
      </Shell>
    );
  }
  if (phase.status === 'error' || game === null) {
    return (
      <Shell>
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-bold text-red-700">
          読み込めませんでした：{phase.status === 'error' ? phase.message : ''}
        </p>
      </Shell>
    );
  }

  const { categories, backend: active } = phase;
  const current = game;
  const pending = current.lastSpin?.action.status === 'pending';
  const nameOf = (id: string) => categories.find((c) => c.id === id)?.name ?? id;

  function addLog(text: string) {
    setLogs((prev) => [{ id: Date.now() + Math.random(), text }, ...prev].slice(0, MAX_LOGS));
  }

  async function handleSpin() {
    if (busy || !canSpin(current)) return;
    setBusy(true);
    setOpError(null);
    try {
      const next = spin(current, categories, rng);
      await active.game.saveSpin(next);
      setGame(next);
      setFresh(true);
      const last = next.lastSpin;
      if (last) {
        const top = last.action.statId;
        const g = last.gains[top];
        const rankUps = STAT_IDS.filter((id) => toRank(next.stats[id]) !== toRank(current.stats[id]));
        addLog(
          `${next.turn}回目：${nameOf(top)} +${g.delta}（${RARITY_LABEL[g.rarity]}）がいちばん伸びた！` +
            rankUps.map((id) => ` ${nameOf(id)}が${toRank(next.stats[id])}ランクに！`).join(''),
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
    try {
      const next = resolveAction(current, resolution);
      await active.game.resolveAction(next);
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
    <Shell>
      <p className="text-center text-xs font-bold text-plum-500" data-testid="turn">
        {current.turn === 0 ? 'はじめての 1 回を回そう' : `${current.turn} 回目まで回した`}
      </p>

      {phase.notice && (
        <p role="status" className="rounded-xl bg-amber-50 p-3 text-xs font-bold text-amber-800">
          {phase.notice}
        </p>
      )}

      <StatGrid categories={categories} game={current} fresh={fresh} />

      <SpinButton
        onSpin={() => void handleSpin()}
        disabled={busy || pending}
        reason={pending ? '今日のアクションを「完了」か「スキップ」すると、次を回せます' : null}
        boost={current.boost}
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

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 px-4 pt-5 pb-8">
      <header className="text-center">
        <p className="text-xs font-extrabold tracking-wider text-pink-500">回して、育てて、現実でも垢抜ける</p>
        <h1 className="bg-gradient-to-r from-pink-500 to-violet-400 bg-clip-text text-3xl font-extrabold text-transparent">
          垢抜けスロット
        </h1>
      </header>
      {children}
    </main>
  );
}
