import { useEffect, useRef, useState } from 'react';
import { AdminSessionExpiredError, type AdminRepository } from './data/adminRepository';
import {
  formatInquiryDate,
  INQUIRY_CATEGORY_LABEL,
  INQUIRY_REPLY_MAX,
  INQUIRY_STATUS_LABEL,
  replyError,
  type Inquiry,
  type InquiryStatus,
} from './domain/inquiry';

/** 一覧の絞り込み（all はすべて） */
type Filter = InquiryStatus | 'all';
const FILTERS: readonly Filter[] = ['open', 'replied', 'all'];
const FILTER_LABEL: Readonly<Record<Filter, string>> = { open: '未対応', replied: '返信済み', all: 'すべて' };

interface Props {
  token: string;
  admin: AdminRepository;
  /** 通行証が切れていた（ログインし直してもらう） */
  onSessionExpired: () => void;
  /** 未対応の件数が変わった（タブのバッジ） */
  onOpenCount: (count: number) => void;
}

type ReplyState = { readonly id: string; readonly status: 'saving' | 'saved' } | { readonly id: string; readonly status: 'error'; readonly message: string };

/** 管理画面のお問い合わせ：一覧（未対応・返信済み・すべて）と、1 件ずつの返信（保存すると「返信済み」） */
export function AdminInquiries({ token, admin, onSessionExpired, onOpenCount }: Props) {
  const [filter, setFilter] = useState<Filter>('open');
  const [list, setList] = useState<Inquiry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Readonly<Record<string, string>>>({});
  const [reply, setReply] = useState<ReplyState | null>(null);
  const [version, setVersion] = useState(0);
  // 期限切れの知らせは最新の関数を呼ぶ（親が描き直されても、一覧を読み直さない）
  const expiredRef = useRef(onSessionExpired);
  useEffect(() => {
    expiredRef.current = onSessionExpired;
  });

  useEffect(() => {
    let cancelled = false;
    async function run() {
      try {
        const [shown, open] = await Promise.all([
          admin.listInquiries(token, filter === 'all' ? null : filter),
          admin.listInquiries(token, 'open'),
        ]);
        if (cancelled) return;
        setList(shown);
        setError(null);
        onOpenCount(open.length);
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
  }, [admin, token, filter, version, onOpenCount]);

  async function saveReply(q: Inquiry) {
    const text = drafts[q.id] ?? q.reply ?? '';
    const invalid = replyError(text);
    if (invalid !== null) {
      setReply({ id: q.id, status: 'error', message: invalid });
      return;
    }
    setReply({ id: q.id, status: 'saving' });
    try {
      await admin.replyInquiry(token, q.id, text);
      setReply({ id: q.id, status: 'saved' });
      setVersion((v) => v + 1);
    } catch (e) {
      if (e instanceof AdminSessionExpiredError) {
        onSessionExpired();
        return;
      }
      setReply({ id: q.id, status: 'error', message: e instanceof Error ? e.message : String(e) });
    }
  }

  return (
    <section aria-label="お問い合わせの一覧" className="mt-5">
      <div role="group" aria-label="絞り込み" className="flex gap-1.5">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={filter === f}
            onClick={() => {
              setList(null);
              setFilter(f);
            }}
            className={`rounded-full px-3 py-1 text-xs font-bold ring-1 ${
              filter === f ? 'bg-sky-300 text-night-950 ring-sky-200' : 'bg-night-900 text-ink-soft ring-white/15'
            }`}
          >
            {FILTER_LABEL[f]}
          </button>
        ))}
      </div>
      {error !== null && (
        <p role="alert" className="mt-3 text-xs text-rose-300">
          {error}
        </p>
      )}
      {list === null && error === null && <p className="mt-3 text-xs text-ink-soft">読み込み中…</p>}
      {list !== null && list.length === 0 && <p className="mt-3 text-xs text-ink-soft">{FILTER_LABEL[filter]}のお問い合わせはありません。</p>}
      {list !== null && list.length > 0 && (
        <ul className="mt-3 flex flex-col gap-3">
          {list.map((q) => {
            const r = reply?.id === q.id ? reply : null;
            return (
              <li key={q.id} data-testid="admin-inquiry" data-status={q.status} className="rounded-2xl bg-night-900 p-4 ring-1 ring-white/10">
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="font-extrabold">{INQUIRY_CATEGORY_LABEL[q.category]}</span>
                  <span className="text-ink-soft">{formatInquiryDate(q.createdAt)}</span>
                  {q.contact !== null && <span className="text-ink-soft">／ {q.contact}</span>}
                  <span
                    className={`ml-auto rounded-full px-2 py-0.5 font-extrabold ${
                      q.status === 'replied' ? 'bg-emerald-400/20 text-emerald-200' : 'bg-amber-400/20 text-amber-200'
                    }`}
                  >
                    {INQUIRY_STATUS_LABEL[q.status]}
                  </span>
                </div>
                <p className="mt-2 text-sm leading-relaxed whitespace-pre-wrap">{q.body}</p>
                <label className="mt-3 block text-[11px] font-bold text-ink-soft" htmlFor={`reply-${q.id}`}>
                  {q.status === 'replied' ? '返信（書き直せます）' : '返信'}（{INQUIRY_REPLY_MAX} 字まで）
                </label>
                <textarea
                  id={`reply-${q.id}`}
                  value={drafts[q.id] ?? q.reply ?? ''}
                  onChange={(e) => {
                    setDrafts((d) => ({ ...d, [q.id]: e.target.value }));
                    if (r !== null) setReply(null);
                  }}
                  rows={3}
                  className="mt-1 w-full rounded-xl bg-night-800 px-3 py-2 text-sm text-ink ring-1 ring-white/20 outline-none focus:ring-2 focus:ring-pink-300"
                />
                <div className="mt-2 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void saveReply(q)}
                    disabled={r?.status === 'saving'}
                    className="rounded-full bg-pink-400 px-4 py-1.5 text-xs font-extrabold text-night-950 disabled:opacity-60"
                  >
                    {r?.status === 'saving' ? '保存中…' : '返信を保存'}
                  </button>
                  {r?.status === 'saved' && (
                    <span role="status" className="text-xs font-bold text-emerald-300">
                      返信しました
                    </span>
                  )}
                  {r?.status === 'error' && (
                    <span role="alert" className="text-xs font-bold text-rose-300">
                      {r.message}
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
