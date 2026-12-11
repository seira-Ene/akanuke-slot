import { INSTALL_GUIDE, type InstallPlatform } from '../domain/install';

interface Props {
  platform: InstallPlatform;
  onClose: () => void;
}

/** ホーム画面・デスクトップに追加する手順（ブラウザの仕組みでそのまま追加できないとき） */
export function InstallGuideDialog({ platform, onClose }: Props) {
  const g = INSTALL_GUIDE[platform];
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 px-4" role="presentation">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="install-title"
        className="w-full max-w-sm rounded-2xl bg-night-900 p-5 text-ink shadow-xl ring-1 ring-white/15"
      >
        <h2 id="install-title" className="text-base font-extrabold">
          📲 {g.title}
        </h2>
        <p className="mt-1 text-[11px] text-ink-soft">追加すると、アイコンからすぐ開けて、全画面で遊べます。</p>
        <ol className="mt-3 flex list-decimal flex-col gap-2 pl-5 text-sm leading-relaxed">
          {g.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <p className="mt-3 rounded-xl bg-night-800 px-3 py-2 text-[11px] leading-relaxed text-ink-soft">{g.note}</p>
        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full rounded-full bg-pink-400 py-2 text-sm font-extrabold text-night-950"
        >
          わかった
        </button>
      </section>
    </div>
  );
}
