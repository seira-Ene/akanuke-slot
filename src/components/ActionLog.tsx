import type { ActionResolution, Category, RealAction } from '../domain/types';

export interface LogEntry {
  readonly id: number;
  readonly text: string;
}

interface Props {
  action: RealAction | null;
  category: Category | undefined;
  busy: boolean;
  onResolve: (resolution: ActionResolution) => void;
  logs: readonly LogEntry[];
}

/** 今日のリアル垢抜けアクションと、メッセージログ */
export function ActionLog({ action, category, busy, onResolve, logs }: Props) {
  return (
    <section aria-label="今日のリアル垢抜けアクション" className="rounded-2xl bg-white/90 p-4 shadow-[0_6px_18px_rgba(181,140,255,0.18)]">
      <h2 className="text-xs font-extrabold tracking-wider text-pink-500">今日のリアル垢抜けアクション</h2>

      {action === null ? (
        <p className="mt-2 text-sm text-plum-500">回すと、いちばん伸びたカテゴリから今日やることが 1 つ決まります。</p>
      ) : (
        <div className="mt-2">
          <p className="text-[11px] font-bold text-plum-500">
            {category ? `${category.emoji} ${category.name}` : ''}
          </p>
          <p data-testid="action-title" className="text-base leading-snug font-extrabold text-plum-900">
            {action.title}
          </p>

          {action.status === 'pending' && (
            <div className="mt-3 grid grid-cols-[2fr_1fr] gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => onResolve('done')}
                className="rounded-xl bg-pink-500 py-2.5 text-sm font-extrabold text-white shadow-[0_3px_0_#be185d] active:translate-y-0.5 disabled:opacity-50"
              >
                完了
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => onResolve('skipped')}
                className="rounded-xl bg-zinc-100 py-2.5 text-sm font-bold text-plum-500 disabled:opacity-50"
              >
                スキップ
              </button>
            </div>
          )}
          {action.status === 'done' && (
            <p role="status" className="mt-2 text-sm font-extrabold text-pink-600">
              ✅ 完了！次の 1 回はレインボーが出やすい
            </p>
          )}
          {action.status === 'skipped' && (
            <p role="status" className="mt-2 text-sm font-bold text-plum-500">
              スキップしました
            </p>
          )}
        </div>
      )}

      {logs.length > 0 && (
        <ol aria-label="ログ" className="mt-3 space-y-1 border-t border-dashed border-pink-100 pt-2 text-xs text-plum-500">
          {logs.map((l) => (
            <li key={l.id}>{l.text}</li>
          ))}
        </ol>
      )}
    </section>
  );
}
