import { useEffect, useRef } from 'react';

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
      readonly tone: 'zone' | 'issued' | 'success' | 'failure' | 'accident' | 'kakuhen' | 'monster' | 'awakening' | 'slip';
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
  // PC（lg 以上）はログの枠の中だけスクロールするので、増えたら最新（いちばん下）まで送る（スマホは枠がのびるので何も起きない）
  const list = useRef<HTMLOListElement>(null);
  const last = logs.at(-1)?.id;
  useEffect(() => {
    const el = list.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [last]);
  return (
    <section
      aria-label="成長ログ"
      className="rounded-2xl p-4 bg-night-900/85 ring-1 ring-white/10 shadow-[0_6px_18px_rgba(0,0,0,0.35)] lg:flex lg:min-h-0 lg:flex-1 lg:flex-col lg:p-3.5"
    >
      <h2 className="text-xs font-extrabold tracking-wider text-pink-300">成長ログ</h2>
      {logs.length === 0 ? (
        <p className="mt-2 text-sm text-ink-soft">回すと 2 歳ずつ成長し、いちばん伸びたことがストーリーになってここに残ります。</p>
      ) : (
        <ol ref={list} aria-label="ログ" className="mt-2 space-y-2.5 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pr-1">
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
  zone: 'bg-fuchsia-500/15 text-fuchsia-200',
  kakuhen: 'bg-gradient-to-r from-red-600/30 to-orange-500/25 text-orange-100 ring-1 ring-orange-400/40',
  monster: 'bg-gradient-to-r from-violet-700/35 to-fuchsia-600/25 text-fuchsia-100 ring-1 ring-fuchsia-400/40',
  issued: 'bg-violet-500/15 text-violet-200',
  success: 'bg-amber-400/15 text-amber-200 ring-1 ring-amber-300/40',
  failure: 'bg-white/5 text-slate-400',
  accident: 'bg-black/50 text-violet-200 ring-1 ring-violet-500/50',
  awakening: 'bg-gradient-to-r from-indigo-600/40 to-cyan-500/30 text-cyan-50 ring-1 ring-cyan-300/50',
  slip: 'bg-gradient-to-r from-amber-500/30 to-fuchsia-500/25 text-amber-50 ring-1 ring-amber-200/50',
} as const;

function Entry({ entry }: { entry: LogEntry }) {
  switch (entry.kind) {
    case 'story':
      return (
        <>
          <p className="text-sm leading-snug font-bold text-ink">{entry.text}</p>
          {entry.rankUps.length > 0 && (
            <p className="mt-1 flex flex-wrap items-center gap-1 text-[11px] font-extrabold">
              <span className="text-pink-300">ランクアップ</span>
              {entry.rankUps.map((r) => (
                <span key={r} className="rounded-full bg-pink-400/15 px-1.5 py-0.5 text-pink-200">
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
          <div className="rounded-[10px] bg-gradient-to-br from-amber-400/15 via-night-900 to-pink-500/15 bg-night-900 px-3 py-2">
            <p className="text-[11px] font-extrabold tracking-wider text-amber-300">✨ デビューイベント達成</p>
            <p className="text-base leading-snug font-extrabold text-ink">{entry.title}</p>
            <p className="text-sm leading-snug font-bold text-ink-soft">{entry.message}</p>
          </div>
        </div>
      );
    case 'event':
      return (
        <p
          data-testid={`log-${entry.tone}`}
          className={`rounded-xl px-3 py-1.5 text-sm leading-snug font-extrabold ${EVENT_STYLE[entry.tone]}`}
        >
          {entry.text}
        </p>
      );
    case 'goal':
      return (
        <p className="rounded-xl bg-amber-400/15 px-3 py-2 text-sm leading-snug font-extrabold text-amber-200 ring-1 ring-amber-300/40">
          {entry.text}
        </p>
      );
  }
}
