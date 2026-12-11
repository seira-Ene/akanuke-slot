import { isInquiryCategory, isInquiryStatus, type Inquiry } from '../domain/inquiry';
import { isRecord, requireString } from './validate';

const optionalString = (v: unknown, where: string): string | null => {
  if (v === null || v === undefined) return null;
  return requireString(v, where);
};

/** Supabase の inquiries の 1 行（自分の分・管理者の一覧）を検証して型にする */
export function parseInquiry(raw: unknown): Inquiry {
  if (!isRecord(raw)) throw new Error('お問い合わせの形が正しくありません');
  const category = raw.category;
  const status = raw.status;
  if (!isInquiryCategory(category)) throw new Error('inquiries.category が正しくありません');
  if (!isInquiryStatus(status)) throw new Error('inquiries.status が正しくありません');
  const reply = optionalString(raw.reply, 'inquiries.reply');
  const repliedAt = optionalString(raw.replied_at, 'inquiries.replied_at');
  if ((status === 'replied') !== (reply !== null && repliedAt !== null)) throw new Error('inquiries の返信と状態が合いません');
  return {
    id: requireString(raw.id, 'inquiries.id'),
    category,
    body: requireString(raw.body, 'inquiries.body'),
    contact: optionalString(raw.contact, 'inquiries.contact'),
    status,
    reply,
    createdAt: requireString(raw.created_at, 'inquiries.created_at'),
    repliedAt,
  };
}

/** 一覧（配列）を検証する */
export function parseInquiries(raw: unknown): Inquiry[] {
  if (!Array.isArray(raw)) throw new Error('お問い合わせの一覧の形が正しくありません');
  return raw.map((row: unknown) => parseInquiry(row));
}
