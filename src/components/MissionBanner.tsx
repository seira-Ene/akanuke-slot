import type { MissionResult } from '../domain/types';

interface Props {
  /** この回の判定（なければ null） */
  result: MissionResult | null;
  /** 達成のごほうび（全ステータスに足した値） */
  bonus: number;
  /** この回に新しく発生したミッションの説明（なければ null） */
  issued: string | null;
  /** タップで残りの演出を飛ばす */
  onSkip: () => void;
  /** 達成のロゴ（MISSION CLEAR!!）。なければ文字 */
  logoUrl?: string | null;
}

/** ミッションの帯：発生／達成／失敗（判定と新しい発生が同じ回なら、判定を先に並べる） */
export function MissionBanner({ result, bonus, issued, onSkip, logoUrl = null }: Props) {
  const tone =
    result === 'success'
      ? 'from-amber-400 via-pink-500 to-amber-400'
      : result === 'failure'
        ? 'from-slate-500 via-slate-400 to-slate-500'
        : 'from-violet-500 via-fuchsia-500 to-violet-500';
  return (
    <button
      type="button"
      data-testid="mission-banner"
      data-result={result ?? 'issued'}
      onClick={onSkip}
      aria-label="特別ミッション（タップで閉じる）"
      className={`fixed inset-x-0 top-1/2 z-50 animate-banner cursor-pointer bg-gradient-to-r px-4 py-3 text-center font-extrabold text-white shadow-[0_0_30px_rgba(255,255,255,0.7)] motion-reduce:animate-none ${tone}`}
    >
      {result === 'success' && (
        <span className="block">
          {logoUrl !== null ? (
            <img
              src={logoUrl}
              alt="🎉 ミッション達成!!"
              data-testid="mission-logo"
              className="mx-auto -my-2 block h-auto w-[88vw] max-w-[26rem] drop-shadow-[0_0_12px_rgba(255,255,255,0.8)]"
            />
          ) : (
            <span className="block text-[28px] leading-tight">🎉 ミッション達成!!</span>
          )}
          <span className="block text-base">全ステータス +{bonus}</span>
        </span>
      )}
      {result === 'failure' && (
        <span className="block">
          <span className="block text-2xl leading-tight">ミッション失敗…</span>
          <span className="block text-sm">次のチャンスに期待！</span>
        </span>
      )}
      {issued && (
        <span className={`block ${result ? 'mt-2 border-t border-white/50 pt-2' : ''}`}>
          <span className="block text-2xl leading-tight">✨ 特別ミッション発生！</span>
          <span className="block text-sm leading-snug">{issued}</span>
        </span>
      )}
    </button>
  );
}
