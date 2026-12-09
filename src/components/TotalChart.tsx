import type { Loop } from '../domain/types';

export interface ChartPoint {
  readonly age: number;
  readonly total: number;
  /** どちらの道のりか（タイムスリップで戻ったあとは 1） */
  readonly loop: Loop;
}

interface Props {
  points: readonly ChartPoint[];
}

const W = 320;
const H = 130;
const PAD = { left: 30, right: 10, top: 12, bottom: 20 };
const AXIS_AGES = [0, 6, 12, 18, 22, 30];

const fmt = (n: number) => n.toLocaleString('ja-JP');

/**
 * 総合垢抜け値の推移（0〜30 歳）の小さな折れ線グラフ。
 * タイムスリップした人生は、30 歳から戻った年齢へ点線で戻り、2 回目の道のりを金色の線で重ねる
 */
export function TotalChart({ points }: Props) {
  const firstLap = points.filter((p) => p.loop === 0);
  const secondLap = points.filter((p) => p.loop === 1);
  const first = points[0];
  const last = points.at(-1);
  if (first === undefined || last === undefined) return null;
  const max = Math.max(...points.map((p) => p.total), 1);
  const x = (age: number) => PAD.left + (age / 30) * (W - PAD.left - PAD.right);
  const y = (total: number) => PAD.top + (1 - total / max) * (H - PAD.top - PAD.bottom);
  const pathOf = (ps: readonly ChartPoint[]) => ps.map((p) => `${x(p.age).toFixed(1)},${y(p.total).toFixed(1)}`).join(' ');
  const line = pathOf(firstLap);
  const lapFirst = firstLap[0];
  const lapLast = firstLap.at(-1);
  const area =
    lapFirst && lapLast ? `${x(lapFirst.age).toFixed(1)},${y(0).toFixed(1)} ${line} ${x(lapLast.age).toFixed(1)},${y(0).toFixed(1)}` : '';
  // 2 回目の道のり：30 歳の値のまま戻った年齢へ（戻った年齢 = 2 回目の最初の点の 2 歳前）
  const second = secondLap[0];
  const slipFrom: ChartPoint | null = lapLast && second ? { age: second.age - 2, total: lapLast.total, loop: 1 } : null;
  const secondLine = slipFrom ? pathOf([slipFrom, ...secondLap]) : '';
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`総合垢抜け値の推移：${first.age}歳 ${fmt(first.total)} → ${last.age}歳 ${fmt(last.total)}`}
      data-testid="total-chart"
      className="w-full"
    >
      <defs>
        <linearGradient id="total-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f472b6" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#a78bfa" stopOpacity="0.05" />
        </linearGradient>
      </defs>
      {[0, 0.5, 1].map((r) => (
        <g key={r}>
          <line x1={PAD.left} x2={W - PAD.right} y1={y(max * r)} y2={y(max * r)} stroke="rgba(255,255,255,0.12)" strokeDasharray="3 3" />
          <text x={PAD.left - 4} y={y(max * r) + 3} textAnchor="end" fontSize="9" fill="#bdb2dc">
            {fmt(Math.round(max * r))}
          </text>
        </g>
      ))}
      {AXIS_AGES.map((age) => (
        <text key={age} x={x(age)} y={H - 5} textAnchor="middle" fontSize="9" fill="#bdb2dc">
          {age}歳
        </text>
      ))}
      {area !== '' && <polygon points={area} fill="url(#total-area)" />}
      {line !== '' && (
        <polyline points={line} fill="none" stroke="#f9a8d4" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      )}
      {slipFrom && lapLast && (
        <line
          data-testid="chart-slip"
          x1={x(lapLast.age)}
          y1={y(lapLast.total)}
          x2={x(slipFrom.age)}
          y2={y(slipFrom.total)}
          stroke="#fcd34d"
          strokeWidth="1.5"
          strokeDasharray="3 3"
        />
      )}
      {secondLine !== '' && (
        <polyline points={secondLine} fill="none" stroke="#fcd34d" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      )}
      {points
        .filter((p) => AXIS_AGES.includes(p.age))
        .map((p) => (
          <circle
            key={`${p.loop}-${p.age}`}
            cx={x(p.age)}
            cy={y(p.total)}
            r="3.5"
            fill="#fff"
            stroke={p.loop === 1 ? '#f59e0b' : '#ec4899'}
            strokeWidth="2"
          />
        ))}
    </svg>
  );
}
