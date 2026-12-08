import { CHANCE_AURA } from '../domain/chance';
import type { FlashColor, Pseudo } from '../domain/presentation';
import type { ChanceLevel } from '../domain/types';

interface Props {
  flash: FlashColor | null;
  lamp: boolean;
  premium: boolean;
  /** ここまでに出た擬似連の段数（1 = なし） */
  pseudo: Pseudo;
  promoted: boolean;
  /** チャンスゾーンで回した回ならオーラの強さ */
  zone: ChanceLevel | null;
}

const FLASH_LABEL: Record<FlashColor, string> = { blue: '青', yellow: '黄', red: '赤', rainbow: '虹' };
const FLASH_STYLE: Record<FlashColor, string> = {
  blue: 'bg-sky-100 text-sky-700',
  yellow: 'bg-amber-100 text-amber-700',
  red: 'bg-rose-100 text-rose-600',
  rainbow: 'bg-[linear-gradient(90deg,#ff6b9a,#ffb800,#4ade80,#38bdf8,#a78bfa)] text-white',
};

/**
 * その回に出た演出のしるし（次の回まで残す）。
 * instant（視差効果を減らす設定）では動きのある演出を出さないので、ここで何が起きたかがわかる
 */
export function SpinMarks({ flash, lamp, premium, pseudo, promoted, zone }: Props) {
  const chip = 'rounded-full px-2 py-0.5 text-[11px] font-extrabold';
  if (!flash && !lamp && !premium && pseudo === 1 && !promoted && zone === null) return null;
  return (
    <ul aria-label="この回の演出" data-testid="spin-marks" className="flex flex-wrap justify-center gap-1.5">
      {zone !== null && <li className={`${chip} bg-fuchsia-100 text-fuchsia-600`}>🌀 チャンスゾーン（{CHANCE_AURA[zone].color}）</li>}
      {premium && <li className={`${chip} bg-gradient-to-r from-amber-300 to-pink-500 text-white`}>👑 PREMIUM</li>}
      {lamp && <li className={`${chip} bg-pink-100 text-pink-600`}>♥ 先告知</li>}
      {flash && <li className={`${chip} ${FLASH_STYLE[flash]}`}>予告：{FLASH_LABEL[flash]}</li>}
      {pseudo > 1 && <li className={`${chip} bg-violet-100 text-violet-600`}>擬似連 ×{pseudo}</li>}
      {promoted && <li className={`${chip} bg-rose-100 text-rose-600`}>昇格!!</li>}
    </ul>
  );
}
