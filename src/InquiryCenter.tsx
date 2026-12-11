import { useEffect, useRef, useState } from 'react';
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

/**
 * お問い合わせの状態（開く・自分の送ったものと返信・まだ見ていない返信・送信）。
 * ボタンは置き場所ごとに出し（成長ログの下・30 歳のリザルトのシェアの並び）、画面と「●」はここで 1 つにまとめる。
 * repo が null（まだ読み込み中）なら何もしない。onCount：送ったお問い合わせの数が分かったとき（キャラの解放に使う）
 */
export function useInquiryCenter(
  repo: InquiryRepository | null,
  storage: KeyValueStorage | null,
  onOpen?: () => void,
  onCount?: (count: number) => void,
) {
  const countRef = useRef(onCount);
  useEffect(() => {
    countRef.current = onCount;
  });
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<InquiryDraft>(EMPTY_DRAFT);
  const [send, setSend] = useState<InquirySendState>({ status: 'idle' });
  const [mine, setMine] = useState<Inquiry[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [unread, setUnread] = useState(0);

  // 起動したときに、まだ見ていない返信があるかだけ確かめる（つながっていなければ何もしない）
  useEffect(() => {
    if (repo === null || !repo.available) return;
    const r = repo;
    let cancelled = false;
    async function run() {
      try {
        const list = await r.listMine();
        if (cancelled) return;
        setUnread(unreadReplies(list, readSeen(storage)));
        countRef.current?.(list.length);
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
  async function reload(r: InquiryRepository) {
    setListError(null);
    try {
      const list = await r.listMine();
      setMine(list);
      countRef.current?.(list.length);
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
    if (repo === null) return;
    onOpen?.();
    setOpen(true);
    setSend({ status: 'idle' });
    if (repo.available) {
      setMine(null);
      void reload(repo);
    }
  }

  async function submit(r: InquiryRepository) {
    const invalid = inquiryDraftError(draft);
    if (invalid !== null) {
      setSend({ status: 'error', message: invalid });
      return;
    }
    setSend({ status: 'sending' });
    try {
      await r.submit(draft);
      setDraft(EMPTY_DRAFT);
      setSend({ status: 'sent' });
      await reload(r);
    } catch (e) {
      console.warn('お問い合わせを送れませんでした', e);
      setSend({
        status: 'error',
        message: e instanceof InquiryLimitError ? e.message : '送信できませんでした。通信の状態を確かめて、もう一度送ってください',
      });
    }
  }

  const dialog =
    open && repo !== null ? (
      <InquiryDialog
        available={repo.available}
        draft={draft}
        onDraftChange={(d) => {
          setDraft(d);
          if (send.status !== 'sending') setSend({ status: 'idle' });
        }}
        onSubmit={() => void submit(repo)}
        send={send}
        mine={mine}
        listError={listError}
        onClose={() => setOpen(false)}
      />
    ) : null;

  return { unread, open: openDialog, dialog };
}
