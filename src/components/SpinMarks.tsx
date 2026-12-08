import { CHANCE_AURA } from '../domain/chance';
import type { FlashColor, Pseudo } from '../domain/presentation';
import type { DevelopKind } from '../domain/stage';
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
  /** 発展ビューの回なら種類（確定ステージは PREMIUM のしるしで分かるので出さない） */
  develop?: DevelopKind | null;
}

const FLASH_LABEL: Record<FlashColor, string> = { blue: '青', yellow: '黄', red: '赤', rainbow: '虹' };
const FLASH_STYLE: Record<FlashColor, string> = {
  blue: 'bg-sky-400/20 text-sky-200',
  yellow: 'bg-amber-400/20 text-amber-200',
  red: 'bg-rose-500/25 text-rose-200',
  rainbow: 'bg-[linear-gradient(90deg,#ff6b9a,#ffb800,#4ade80,#38bdf8,#a78bfa)] text-white',
};

/**
 * その回に出た演出のしるし（次の回まで残す）。
 * instant（視差効果を減らす設定）では動きのある演出を出さないので、ここで何が起きたかがわかる
 */
export function SpinMarks({ flash, lamp, premium, pseudo, promoted, zone, develop = null }: Props) {
  const chip = 'rounded-full px-2 py-0.5 text-[11px] font-extrabold';
  if (!flash && !lamp && !premium && pseudo === 1 && !promoted && zone === null && develop === null) return null;
  return (
    <ul aria-label="この回の演出" data-testid="spin-marks" className="flex flex-wrap justify-center gap-1.5">
      {zone !== null && <li className={`${chip} bg-fuchsia-500/20 text-fuchsia-200`}>🌀 チャンスゾーン（{CHANCE_AURA[zone].color}）</li>}
      {premium && <li className={`${chip} bg-gradient-to-r from-amber-300 to-pink-500 text-white`}>👑 PREMIUM</li>}
      {lamp && <li className={`${chip} bg-pink-500/20 text-pink-200`}>♥ 先告知</li>}
      {flash && <li className={`${chip} ${FLASH_STYLE[flash]}`}>予告：{FLASH_LABEL[flash]}</li>}
      {pseudo > 1 && <li className={`${chip} bg-violet-500/20 text-violet-200`}>擬似連 ×{pseudo}</li>}
      {promoted && <li className={`${chip} bg-rose-500/25 text-rose-200`}>昇格!!</li>}
      {develop === 'hot' && <li className={`${chip} bg-gradient-to-r from-rose-600/40 to-orange-500/40 text-orange-100`}>🔥 激アツ発展</li>}
      {develop === 'mission' && <li className={`${chip} bg-sky-500/25 text-sky-100`}>⚔️ ミッション決着</li>}
    </ul>
  );
}
