import { useEffect, useState } from 'react';
import { InquiryDialog, type InquirySendState } from './components/InquiryDialog';
import type { KeyValueStorage } from './data/gameRepository';
import { InquiryLimitError, type InquiryRepository } from './data/inquiryRepository';
import { inquiryDraftError, unreadReplies, type Inquiry, type InquiryDraft } from './domain/inquiry';

/** 見た返信の id（端末に残して、まだ見ていない返信に「●」を付ける） */
export const INQUIRY_SEEN_KEY = 'akanuke-slot:inquiry-seen';

function readSeen(storage: KeyValueStorage | null): Set<string> {
  try {
    const raw: unknown = JSON.parse(storage?.getItem(INQUIRY_SEEN_KEY) ?? '[]');
    return new Set(Array.isArray(raw) ? raw.filter((v): v is string => typeof v === 'string') : []);
  } catch {
    return new Set();
  }
}

const EMPTY_DRAFT: InquiryDraft = { category: 'bug', body: '', contact: '' };

interface Props {
  repo: InquiryRepository;
  /** 見た返信を覚えておく場所（本番は localStorage）。null なら覚えない */
  storage: KeyValueStorage | null;
}

/**
 * 「✉」（お問い合わせ）のボタンと画面。PC の狭い右の列でもほかのボタンと並ぶよう、ボタンはアイコンだけ（読み上げ・マウスを重ねると「お問い合わせ」）。開くと送る画面と自分の送ったもの（状態・返信）を出し、返信を見たことを覚える。
 * まだ見ていない返信があれば、ボタンに「●」を付ける（開いたときに読み込み直す）
 */
export function InquiryCenter({ repo, storage }: Props) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<InquiryDraft>(EMPTY_DRAFT);
  const [send, setSend] = useState<InquirySendState>({ status: 'idle' });
  const [mine, setMine] = useState<Inquiry[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [unread, setUnread] = useState(0);

  // 起動したときに、まだ見ていない返信があるかだけ確かめる（つながっていなければ何もしない）
  useEffect(() => {
    if (!repo.available) return;
    let cancelled = false;
    async function run() {
      try {
        const list = await repo.listMine();
        if (!cancelled) setUnread(unreadReplies(list, readSeen(storage)));
      } catch (e) {
        console.warn('お問い合わせの返信を確かめられませんでした', e);
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [repo, storage]);

  /** 自分の送ったものを読み込み直し、返信を見たことを覚える */
  async function reload() {
    setListError(null);
    try {
      const list = await repo.listMine();
      setMine(list);
      const seen = readSeen(storage);
      for (const q of list) if (q.status === 'replied') seen.add(q.id);
      try {
        storage?.setItem(INQUIRY_SEEN_KEY, JSON.stringify([...seen]));
      } catch {
        // 覚えられなくても見るのには困らない
      }
      setUnread(0);
    } catch (e) {
      console.warn('お問い合わせの一覧を読めませんでした', e);
      setListError('送ったお問い合わせを読み込めませんでした');
    }
  }

  function openDialog() {
    setOpen(true);
    setSend({ status: 'idle' });
    if (repo.available) {
      setMine(null);
      void reload();
    }
  }

  async function submit() {
    const invalid = inquiryDraftError(draft);
    if (invalid !== null) {
      setSend({ status: 'error', message: invalid });
      return;
    }
    setSend({ status: 'sending' });
    try {
      await repo.submit(draft);
      setDraft(EMPTY_DRAFT);
      setSend({ status: 'sent' });
      await reload();
    } catch (e) {
      console.warn('お問い合わせを送れませんでした', e);
      setSend({
        status: 'error',
        message: e instanceof InquiryLimitError ? e.message : '送信できませんでした。通信の状態を確かめて、もう一度送ってください',
      });
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={openDialog}
        aria-label={unread > 0 ? `お問い合わせ（新しい返信 ${unread} 件）` : 'お問い合わせ'}
        title="お問い合わせ"
        className="relative shrink-0 rounded-full bg-night-800 px-3 py-1.5 text-xs font-extrabold text-sky-200 shadow-[0_2px_8px_rgba(0,0,0,0.3)] ring-1 ring-sky-300/40"
      >
        ✉
        {unread > 0 && (
          <span data-testid="inquiry-unread" className="absolute -top-1 -right-1 size-2.5 rounded-full bg-rose-400 ring-2 ring-night-950" />
        )}
      </button>
      {open && (
        <InquiryDialog
          available={repo.available}
          draft={draft}
          onDraftChange={(d) => {
            setDraft(d);
            if (send.status !== 'sending') setSend({ status: 'idle' });
          }}
          onSubmit={() => void submit()}
          send={send}
          mine={mine}
          listError={listError}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
