import { useEffect, useRef, useState } from 'react';
import { AdminSessionExpiredError, type AdminRepository } from './data/adminRepository';
import { ACCESS_PERIODS, formatAccessDay, referrerLabel, totalsOf, type AccessPeriod, type AccessStats } from './domain/access';

interface Props {
  token: string;
  admin: AdminRepository;
  /** 通行証が切れていた（ログインし直してもらう） */
  onSessionExpired: () => void;
}

const fmt = (n: number) => n.toLocaleString('ja-JP');
const pct = (n: number, total: number) => (total === 0 ? '0%' : `${Math.round((n / total) * 100)}%`);

/**
 * 管理画面の「📊 アクセス」：直近 7・30・90 日の、日ごとの訪問数（棒グラフ。棒に重ねると数）・合計のタイル・
 * 端末の内訳・どこから来たかの上位。グラフは表でも見られる。訪問数はこの機能を入れた日から数える
 */
export function AdminAccess({ token, admin, onSessionExpired }: Props) {
  const [period, setPeriod] = useState<AccessPeriod>(7);
  const [stats, setStats] = useState<AccessStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const expiredRef = useRef(onSessionExpired);
  useEffect(() => {
    expiredRef.current = onSessionExpired;
  });

  useEffect(() => {
    let cancelled = false;
    async function run() {
      try {
        const s = await admin.accessStats(token, period);
        if (!cancelled) {
          setStats(s);
          setError(null);
        }
      } catch (e) {
        if (cancelled) return;
        if (e instanceof AdminSessionExpiredError) {
          expiredRef.current();
          return;
        }
        setError(e instanceof Error ? e.message : String(e));
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [admin, token, period]);

  const totals = stats ? totalsOf(stats) : null;
  const max = stats ? Math.max(1, ...stats.days.map((d) => d.visits)) : 1;
  const deviceTotal = stats ? stats.devices.mobile + stats.devices.desktop + stats.devices.app : 0;

  return (
    <section aria-label="アクセスの集計" className="mt-5">
      <div role="group" aria-label="期間" className="flex gap-1.5">
        {ACCESS_PERIODS.map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={period === p}
            onClick={() => {
              setStats(null);
              setPeriod(p);
            }}
            className={`rounded-full px-3 py-1 text-xs font-bold ring-1 ${
              period === p ? 'bg-pink-400 text-night-950 ring-pink-200' : 'bg-night-900 text-ink-soft ring-white/15'
            }`}
          >
            直近 {p} 日
          </button>
        ))}
      </div>
      {error !== null && (
        <p role="alert" className="mt-3 text-xs text-rose-300">
          {error}
        </p>
      )}
      {stats === null && error === null && <p className="mt-3 text-xs text-ink-soft">読み込み中…</p>}
      {stats !== null && totals !== null && (
        <>
          <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
            {(
              [
                ['訪問数', totals.visits],
                ['訪問した人', totals.visitors],
                ['新しく始めた人', totals.newPlayers],
                ['回した回数', totals.spins],
                ['遊び切った人生', totals.lives],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="rounded-2xl bg-night-900 p-3 ring-1 ring-white/10">
                <dt className="text-[11px] font-bold text-ink-soft">{label}</dt>
                <dd data-testid={`total-${label}`} className="mt-1 text-2xl font-extrabold tabular-nums">
                  {fmt(value)}
                </dd>
              </div>
            ))}
          </dl>

          <div className="mt-4 rounded-2xl bg-night-900 p-4 ring-1 ring-white/10">
            <h3 className="text-sm font-extrabold">日ごとの訪問数</h3>
            <p className="mt-0.5 text-[10px] text-ink-soft">棒に重ねると、その日の数が出ます（日本時間）。訪問数はアクセスログを入れた日から数えます。</p>
            <div className="mt-3 flex items-end gap-1" style={{ height: 140 }}>
              <span className="self-start text-[10px] text-ink-soft tabular-nums">{fmt(max)}</span>
              <ol aria-label="日ごとの訪問数のグラフ" className="flex h-full flex-1 items-end gap-0.5 border-b border-white/20">
                {stats.days.map((d) => (
                  <li key={d.date} className="group relative flex h-full flex-1 items-end">
                    <span
                      data-testid="access-bar"
                      aria-label={`${formatAccessDay(d.date)} 訪問 ${d.visits}・人 ${d.visitors}`}
                      className="block w-full rounded-t-[4px] bg-pink-500"
                      style={{ height: `${(d.visits / max) * 100}%`, minHeight: d.visits > 0 ? 2 : 0 }}
                    />
                    <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 rounded-lg bg-night-800 px-2 py-1 text-[10px] whitespace-nowrap text-ink shadow ring-1 ring-white/15 group-hover:block">
                      {formatAccessDay(d.date)}：訪問 {fmt(d.visits)}・人 {fmt(d.visitors)}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
            <div className="mt-1 flex justify-between pl-6 text-[10px] text-ink-soft">
              <span>{formatAccessDay(stats.days[0]?.date ?? '')}</span>
              <span>{formatAccessDay(stats.days.at(-1)?.date ?? '')}</span>
            </div>
            <details className="mt-3 text-xs">
              <summary className="cursor-pointer font-bold text-ink-soft">表で見る</summary>
              <table className="mt-2 w-full text-right tabular-nums">
                <thead className="text-[10px] text-ink-soft">
                  <tr>
                    <th className="text-left font-bold">日付</th>
                    <th className="font-bold">訪問</th>
                    <th className="font-bold">人</th>
                    <th className="font-bold">新規</th>
                    <th className="font-bold">回した</th>
                    <th className="font-bold">人生</th>
                  </tr>
                </thead>
                <tbody>
                  {[...stats.days].reverse().map((d) => (
                    <tr key={d.date} className="border-t border-white/5">
                      <td className="py-0.5 text-left">{formatAccessDay(d.date)}</td>
                      <td>{fmt(d.visits)}</td>
                      <td>{fmt(d.visitors)}</td>
                      <td>{fmt(d.newPlayers)}</td>
                      <td>{fmt(d.spins)}</td>
                      <td>{fmt(d.lives)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-night-900 p-4 ring-1 ring-white/10">
              <h3 className="text-sm font-extrabold">端末</h3>
              <table className="mt-2 w-full text-xs tabular-nums">
                <tbody>
                  {(
                    [
                      ['📱 スマホ', stats.devices.mobile],
                      ['💻 PC', stats.devices.desktop],
                      ['📲 アプリとして開いた', stats.devices.app],
                    ] as const
                  ).map(([label, n]) => (
                    <tr key={label} className="border-t border-white/5 first:border-0">
                      <td className="py-1">{label}</td>
                      <td className="text-right">{fmt(n)}</td>
                      <td className="w-12 text-right text-ink-soft">{pct(n, deviceTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="rounded-2xl bg-night-900 p-4 ring-1 ring-white/10">
              <h3 className="text-sm font-extrabold">どこから来たか（上位 5）</h3>
              {stats.referrers.length === 0 ? (
                <p className="mt-2 text-xs text-ink-soft">まだ記録がありません。</p>
              ) : (
                <table className="mt-2 w-full text-xs tabular-nums">
                  <tbody>
                    {stats.referrers.map((r) => (
                      <tr key={r.host ?? 'direct'} className="border-t border-white/5 first:border-0">
                        <td className="py-1">{referrerLabel(r.host)}</td>
                        <td className="text-right">{fmt(r.visits)}</td>
                        <td className="w-12 text-right text-ink-soft">{pct(r.visits, totals.visits)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
