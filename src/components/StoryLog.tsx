export type LogEntry =
  | {
      readonly kind: 'story';
      /** 周と回数から決まる ID（例：「0-1」） */
      readonly id: string;
      /** 例：「6歳：お気に入りの服を自分で選んで、おしゃれの楽しさを知った！」 */
      readonly text: string;
      /** ランクが上がったステータス（例：「スキンケア→C」） */
      readonly rankUps: readonly string[];
    }
  | {
      /** ライフステージの節目のデビューイベント */
      readonly kind: 'debut';
      /** 例：「0-3-debut」 */
      readonly id: string;
      /** 例：「🏫 高校デビュー大成功！」 */
      readonly title: string;
      readonly message: string;
    }
  | {
      /** チャンスゾーン・特別ミッションの出来事 */
      readonly kind: 'event';
      /** 例：「0-3-mission」 */
      readonly id: string;
      readonly tone: 'zone' | 'issued' | 'success' | 'failure';
      readonly text: string;
    }
  | {
      readonly kind: 'goal';
      /** 例：「0-goal」 */
      readonly id: string;
      readonly text: string;
    };

interface Props {
  logs: readonly LogEntry[];
}

/** 成長ログ：その 2 年でいちばん伸びたステータスと年代のストーリー、デビューイベント、チャンスゾーン・ミッション、ゴール（古い順） */
export function StoryLog({ logs }: Props) {
  return (
    <section aria-label="成長ログ" className="rounded-2xl bg-white/90 p-4 shadow-[0_6px_18px_rgba(181,140,255,0.18)]">
      <h2 className="text-xs font-extrabold tracking-wider text-pink-500">成長ログ</h2>
      {logs.length === 0 ? (
        <p className="mt-2 text-sm text-plum-500">回すと 2 歳ずつ成長し、いちばん伸びたことがストーリーになってここに残ります。</p>
      ) : (
        <ol aria-label="ログ" className="mt-2 space-y-2.5">
          {logs.map((l) => (
            <li key={l.id} className="animate-pop">
              <Entry entry={l} />
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

const EVENT_STYLE = {
  zone: 'bg-fuchsia-50 text-fuchsia-600',
  issued: 'bg-violet-50 text-violet-600',
  success: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
  failure: 'bg-slate-100 text-slate-500',
} as const;

function Entry({ entry }: { entry: LogEntry }) {
  switch (entry.kind) {
    case 'story':
      return (
        <>
          <p className="text-sm leading-snug font-bold text-plum-900">{entry.text}</p>
          {entry.rankUps.length > 0 && (
            <p className="mt-1 flex flex-wrap items-center gap-1 text-[11px] font-extrabold">
              <span className="text-pink-500">ランクアップ</span>
              {entry.rankUps.map((r) => (
                <span key={r} className="rounded-full bg-pink-50 px-1.5 py-0.5 text-pink-600">
                  {r}
                </span>
              ))}
            </p>
          )}
        </>
      );
    case 'debut':
      return (
        <div
          data-testid="debut-card"
          className="rounded-xl bg-gradient-to-r from-amber-300 via-pink-300 to-violet-300 p-[2px] shadow-[0_4px_14px_rgba(244,114,182,0.3)]"
        >
          <div className="rounded-[10px] bg-gradient-to-br from-amber-50 via-white to-pink-50 px-3 py-2">
            <p className="text-[11px] font-extrabold tracking-wider text-amber-600">✨ デビューイベント達成</p>
            <p className="text-base leading-snug font-extrabold text-plum-900">{entry.title}</p>
            <p className="text-sm leading-snug font-bold text-plum-500">{entry.message}</p>
          </div>
        </div>
      );
    case 'event':
      return (
        <p data-testid={`log-${entry.tone}`} className={`rounded-xl px-3 py-1.5 text-sm leading-snug font-extrabold ${EVENT_STYLE[entry.tone]}`}>
          {entry.text}
        </p>
      );
    case 'goal':
      return (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm leading-snug font-extrabold text-amber-700 ring-1 ring-amber-200">
          {entry.text}
        </p>
      );
  }
}
