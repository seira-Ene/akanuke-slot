/**
 * お問い合わせ。利用者が送り（カテゴリ・内容・任意のニックネームや連絡先）、自分の送ったものの状態と管理者の返信を見られる。
 * 管理者は一覧を見て返信を書くと「返信済み」になる。保存・権限の確認はサーバー（Supabase の関数と RLS）で行う
 */
export const INQUIRY_CATEGORIES = ['bug', 'request', 'other'] as const;
export type InquiryCategory = (typeof INQUIRY_CATEGORIES)[number];
export const INQUIRY_CATEGORY_LABEL: Readonly<Record<InquiryCategory, string>> = { bug: '不具合報告', request: 'ご要望', other: 'その他' };

export const INQUIRY_STATUSES = ['open', 'replied'] as const;
export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];
export const INQUIRY_STATUS_LABEL: Readonly<Record<InquiryStatus, string>> = { open: '未対応', replied: '返信済み' };

export const INQUIRY_BODY_MAX = 2000;
export const INQUIRY_CONTACT_MAX = 100;
export const INQUIRY_REPLY_MAX = 2000;

export interface Inquiry {
  readonly id: string;
  readonly category: InquiryCategory;
  readonly body: string;
  /** ニックネームや連絡先（任意） */
  readonly contact: string | null;
  readonly status: InquiryStatus;
  readonly reply: string | null;
  /** 送った日時（ISO 8601） */
  readonly createdAt: string;
  readonly repliedAt: string | null;
}

/** 送る前の入力 */
export interface InquiryDraft {
  readonly category: InquiryCategory;
  readonly body: string;
  readonly contact: string;
}

export const isInquiryCategory = (v: unknown): v is InquiryCategory => INQUIRY_CATEGORIES.some((c) => c === v);
export const isInquiryStatus = (v: unknown): v is InquiryStatus => INQUIRY_STATUSES.some((s) => s === v);

/** 文字数（絵文字も 1 字と数える） */
const lengthOf = (text: string) => [...text].length;

/** 送る前の確認（内容は前後の空白を除いて 1〜2000 字・連絡先は 100 字まで）。よければ null、だめなら理由 */
export function inquiryDraftError(draft: InquiryDraft): string | null {
  const body = draft.body.trim();
  if (body.length === 0) return 'お問い合わせの内容を入れてください';
  if (lengthOf(body) > INQUIRY_BODY_MAX) return `内容は ${INQUIRY_BODY_MAX} 字までです`;
  if (lengthOf(draft.contact.trim()) > INQUIRY_CONTACT_MAX) return `ニックネーム・連絡先は ${INQUIRY_CONTACT_MAX} 字までです`;
  return null;
}

/** 返信の確認（前後の空白を除いて 1〜2000 字） */
export function replyError(text: string): string | null {
  const reply = text.trim();
  if (reply.length === 0) return '返信を入れてください';
  if (lengthOf(reply) > INQUIRY_REPLY_MAX) return `返信は ${INQUIRY_REPLY_MAX} 字までです`;
  return null;
}

/** まだ見ていない返信の数（返信済みで、見たことのない id） */
export function unreadReplies(inquiries: readonly Inquiry[], seen: ReadonlySet<string>): number {
  return inquiries.filter((q) => q.status === 'replied' && !seen.has(q.id)).length;
}

/** 日時の表示（例「12/31 10:05」。読めなければそのまま） */
export function formatInquiryDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
