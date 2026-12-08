export interface LogEntry {
  /** 周と年から決まる ID（例：「0-1」「0-graduation」） */
  readonly id: string;
  /** 例：「1年目：スキンケアが軌道に乗り、肌の透明感がアップした！」 */
  readonly text: string;
  /** ランクが上がったステータス（例：「スキンケア→C」） */
  readonly rankUps: readonly string[];
}

interface Props {
  logs: readonly LogEntry[];
}

/** 成長ログ：その年いちばん伸びたステータスのストーリーと、ランクアップの結果（古い順） */
export function StoryLog({ logs }: Props) {
  return (
    <section aria-label="成長ログ" className="rounded-2xl bg-white/90 p-4 shadow-[0_6px_18px_rgba(181,140,255,0.18)]">
      <h2 className="text-xs font-extrabold tracking-wider text-pink-500">成長ログ</h2>
      {logs.length === 0 ? (
        <p className="mt-2 text-sm text-plum-500">回すと、その年いちばん伸びたことがストーリーになってここに残ります。</p>
      ) : (
        <ol aria-label="ログ" className="mt-2 space-y-2.5">
          {logs.map((l) => (
            <li key={l.id} className="animate-pop">
              <p className="text-sm leading-snug font-bold text-plum-900">{l.text}</p>
              {l.rankUps.length > 0 && (
                <p className="mt-1 flex flex-wrap items-center gap-1 text-[11px] font-extrabold">
                  <span className="text-pink-500">ランクアップ</span>
                  {l.rankUps.map((r) => (
                    <span key={r} className="rounded-full bg-pink-50 px-1.5 py-0.5 text-pink-600">
                      {r}
                    </span>
                  ))}
                </p>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
