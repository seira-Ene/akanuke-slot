import {
  formatInquiryDate,
  INQUIRY_BODY_MAX,
  INQUIRY_CATEGORIES,
  INQUIRY_CATEGORY_LABEL,
  INQUIRY_CONTACT_MAX,
  INQUIRY_STATUS_LABEL,
  isInquiryCategory,
  type Inquiry,
  type InquiryDraft,
} from '../domain/inquiry';

/** 送信の状態 */
export type InquirySendState =
  | { readonly status: 'idle' }
  | { readonly status: 'sending' }
  | { readonly status: 'sent' }
  | { readonly status: 'error'; readonly message: string };

interface Props {
  /** データベースにつながっていて送れるか */
  available: boolean;
  draft: InquiryDraft;
  onDraftChange: (draft: InquiryDraft) => void;
  onSubmit: () => void;
  send: InquirySendState;
  /** 自分の送ったもの（読み込み中は null） */
  mine: readonly Inquiry[] | null;
  /** 一覧を読めなかったとき */
  listError: string | null;
  onClose: () => void;
}

/** お問い合わせの画面：送る（カテゴリ・内容・任意のニックネームや連絡先）と、送ったものの状態・運営からの返信 */
export function InquiryDialog({ available, draft, onDraftChange, onSubmit, send, mine, listError, onClose }: Props) {
  const sending = send.status === 'sending';
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 px-3 py-4" role="presentation">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="inquiry-title"
        className="flex max-h-full w-full max-w-md flex-col rounded-2xl bg-night-900 text-ink shadow-xl ring-1 ring-white/15"
      >
        <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
          <h2 id="inquiry-title" className="text-base font-extrabold">
            ✉ お問い合わせ
          </h2>
          <button type="button" onClick={onClose} className="rounded-full bg-night-800 px-3 py-1 text-xs font-bold ring-1 ring-white/15">
            閉じる
          </button>
        </div>
        <div className="overflow-y-auto px-4 py-3">
          {!available ? (
            <p role="alert" className="rounded-xl bg-night-800 px-3 py-2 text-xs leading-relaxed text-ink-soft">
              データベースにつながっていないため、今はお問い合わせを送れません。時間をおいて開き直してください。
            </p>
          ) : (
            <form
              aria-label="お問い合わせを送る"
              onSubmit={(e) => {
                e.preventDefault();
                onSubmit();
              }}
            >
              <label className="block text-xs font-bold text-ink-soft" htmlFor="inquiry-category">
                カテゴリ
              </label>
              <select
                id="inquiry-category"
                value={draft.category}
                onChange={(e) => {
                  const v = e.target.value;
                  if (isInquiryCategory(v)) onDraftChange({ ...draft, category: v });
                }}
                className="mt-1 w-full rounded-xl bg-night-800 px-3 py-2 text-sm text-ink ring-1 ring-white/20"
              >
                {INQUIRY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {INQUIRY_CATEGORY_LABEL[c]}
                  </option>
                ))}
              </select>
              <label className="mt-3 block text-xs font-bold text-ink-soft" htmlFor="inquiry-body">
                お問い合わせ内容（必須）
              </label>
              <textarea
                id="inquiry-body"
                value={draft.body}
                onChange={(e) => onDraftChange({ ...draft, body: e.target.value })}
                rows={5}
                className="mt-1 w-full rounded-xl bg-night-800 px-3 py-2 text-sm text-ink ring-1 ring-white/20 outline-none focus:ring-2 focus:ring-pink-300"
              />
              <p className="text-right text-[10px] text-ink-soft">
                {[...draft.body.trim()].length} / {INQUIRY_BODY_MAX} 字
              </p>
              <label className="mt-2 block text-xs font-bold text-ink-soft" htmlFor="inquiry-contact">
                ニックネーム・連絡先（任意・{INQUIRY_CONTACT_MAX} 字まで）
              </label>
              <input
                id="inquiry-contact"
                value={draft.contact}
                onChange={(e) => onDraftChange({ ...draft, contact: e.target.value })}
                className="mt-1 w-full rounded-xl bg-night-800 px-3 py-2 text-sm text-ink ring-1 ring-white/20 outline-none focus:ring-2 focus:ring-pink-300"
              />
              <p className="mt-1 text-[10px] leading-relaxed text-ink-soft">
                メールアドレスなどの個人情報は、必要なときだけ書いてください。返信はこの画面に届きます。
              </p>
              <div className="mt-3 flex items-center gap-3">
                <button
                  type="submit"
                  disabled={sending}
                  className="shrink-0 rounded-full bg-pink-400 px-5 py-2 text-sm font-extrabold whitespace-nowrap text-night-950 disabled:opacity-60"
                >
                  {sending ? '送信中…' : '送信する'}
                </button>
                {send.status === 'sent' && (
                  <span role="status" className="text-xs font-bold text-emerald-300">
                    送信しました。ありがとうございます！
                  </span>
                )}
                {send.status === 'error' && (
                  <span role="alert" className="text-xs font-bold text-rose-300">
                    {send.message}
                  </span>
                )}
              </div>
            </form>
          )}

          {available && (
            <section aria-label="送ったお問い合わせ" className="mt-5">
              <h3 className="text-sm font-extrabold">送ったお問い合わせ</h3>
              {listError !== null && <p className="mt-2 text-xs text-rose-300">{listError}</p>}
              {mine === null && listError === null && <p className="mt-2 text-xs text-ink-soft">読み込み中…</p>}
              {mine !== null && mine.length === 0 && <p className="mt-2 text-xs text-ink-soft">まだ送ったお問い合わせはありません。</p>}
              {mine !== null && mine.length > 0 && (
                <ul className="mt-2 flex flex-col gap-2">
                  {mine.map((q) => (
                    <li key={q.id} data-testid="my-inquiry" data-status={q.status} className="rounded-xl bg-night-800 p-3 ring-1 ring-white/10">
                      <div className="flex items-center gap-2 text-[11px]">
                        <span className="font-bold text-ink-soft">{INQUIRY_CATEGORY_LABEL[q.category]}</span>
                        <span className="text-ink-soft">{formatInquiryDate(q.createdAt)}</span>
                        <span
                          className={`ml-auto rounded-full px-2 py-0.5 font-extrabold ${
                            q.status === 'replied' ? 'bg-emerald-400/20 text-emerald-200' : 'bg-white/10 text-ink-soft'
                          }`}
                        >
                          {INQUIRY_STATUS_LABEL[q.status]}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed whitespace-pre-wrap">{q.body}</p>
                      {q.reply !== null && (
                        <div className="mt-2 rounded-lg bg-pink-400/15 p-2 ring-1 ring-pink-300/30">
                          <p className="text-[10px] font-extrabold text-pink-200">運営からの返信{q.repliedAt !== null ? `（${formatInquiryDate(q.repliedAt)}）` : ''}</p>
                          <p className="mt-1 text-xs leading-relaxed whitespace-pre-wrap">{q.reply}</p>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      </section>
    </div>
  );
}
