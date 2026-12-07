import { useEffect, useState } from 'react';
import { SlotCard } from './components/SlotCard';
import { sampleRepository, type DataSource, type MenuRepository } from './data/menuRepository';
import { pickMenu, sortCategories } from './domain/menu';
import type { Category, Rng, SlotResult } from './domain/types';

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; categories: Category[]; source: DataSource; notice: string | null }
  | { status: 'error'; message: string };

interface Props {
  /** スロットの中身の取得元（本番は Supabase） */
  repository: MenuRepository;
  /** repository が失敗したときの予備。省略時は端末内のサンプルデータ */
  fallback?: MenuRepository;
  /** 乱数。テストでは結果を固定するために差し替える */
  rng?: Rng;
}

function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

export function App({ repository, fallback = sampleRepository, rng = Math.random }: Props) {
  const [load, setLoad] = useState<LoadState>({ status: 'loading' });
  const [results, setResults] = useState<SlotResult[] | null>(null);
  const [spinCount, setSpinCount] = useState(0);
  const [spinError, setSpinError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function run() {
      try {
        const categories = await repository.fetchCategories();
        if (!cancelled) {
          setLoad({ status: 'ready', categories: sortCategories(categories), source: repository.source, notice: null });
        }
      } catch (e) {
        if (repository.source === fallback.source) {
          if (!cancelled) setLoad({ status: 'error', message: errorMessage(e) });
          return;
        }
        try {
          const categories = await fallback.fetchCategories();
          if (!cancelled) {
            setLoad({
              status: 'ready',
              categories: sortCategories(categories),
              source: fallback.source,
              notice: `データベースに接続できなかったため、サンプルデータで表示しています（${errorMessage(e)}）`,
            });
          }
        } catch (e2) {
          if (!cancelled) setLoad({ status: 'error', message: errorMessage(e2) });
        }
      }
    }

    void run();
    return () => {
      cancelled = true;
    };
  }, [repository, fallback]);

  const categories = load.status === 'ready' ? load.categories : [];
  const canSpin = load.status === 'ready' && categories.length > 0;

  function handleSpin() {
    if (!canSpin) return;
    try {
      setResults(pickMenu(categories, rng));
      setSpinCount((n) => n + 1);
      setSpinError(null);
    } catch (e) {
      setSpinError(errorMessage(e));
    }
  }

  const resultFor = (id: string) => results?.find((r) => r.category.id === id)?.item;

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-5 px-4 pt-6 pb-10">
      <header className="text-center">
        <p className="text-sm font-extrabold tracking-wider text-pink-500">今日の垢抜けメニューを決めよう</p>
        <h1 className="bg-gradient-to-r from-pink-500 to-violet-400 bg-clip-text text-3xl font-extrabold text-transparent">
          垢抜けスロット
        </h1>
      </header>

      {load.status === 'loading' && (
        <p role="status" className="text-center text-sm text-plum-500">
          スロットを準備中…
        </p>
      )}

      {load.status === 'error' && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-bold text-red-700">
          スロットの中身を読み込めませんでした：{load.message}
        </p>
      )}

      {load.status === 'ready' && categories.length === 0 && (
        <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm font-bold text-amber-800">
          カテゴリが登録されていません。Supabase の seed を実行してください。
        </p>
      )}

      {load.status === 'ready' && load.notice && (
        <p role="status" className="rounded-xl bg-amber-50 p-3 text-xs font-bold text-amber-800">
          {load.notice}
        </p>
      )}

      {categories.length > 0 && (
        <ul aria-label="スロット" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {categories.map((c) => (
            <SlotCard key={c.id} category={c} item={resultFor(c.id)} spinKey={spinCount} />
          ))}
        </ul>
      )}

      {spinError && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-bold text-red-700">
          {spinError}
        </p>
      )}

      <button
        type="button"
        onClick={handleSpin}
        disabled={!canSpin}
        className="mx-auto w-full max-w-xs rounded-2xl bg-gradient-to-b from-amber-200 to-amber-400 py-4 text-2xl font-extrabold tracking-widest text-amber-900 shadow-[0_5px_0_#c98600] transition active:translate-y-1 active:shadow-[0_1px_0_#c98600] disabled:opacity-50"
      >
        {results ? 'もう一回まわす' : '回す'}
      </button>

      <footer className="mt-auto text-center text-xs text-plum-500">
        データ：
        <span className="font-bold" data-testid="data-source">
          {load.status === 'ready' ? (load.source === 'supabase' ? 'Supabase' : 'サンプル（端末内）') : '—'}
        </span>
      </footer>
    </main>
  );
}
