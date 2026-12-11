import { describe, expect, it } from 'vitest';
import { formatInquiryDate, INQUIRY_BODY_MAX, INQUIRY_CONTACT_MAX, inquiryDraftError, replyError, unreadReplies, type Inquiry } from './inquiry';

const base: Inquiry = {
  id: 'a',
  category: 'bug',
  body: '止まった',
  contact: null,
  status: 'open',
  reply: null,
  createdAt: '2026-12-11T01:02:00.000Z',
  repliedAt: null,
};

describe('お問い合わせの入力の確認', () => {
  it('内容は前後の空白を除いて 1〜2000 字、連絡先は 100 字まで', () => {
    expect(inquiryDraftError({ category: 'bug', body: '止まりました', contact: '' })).toBeNull();
    expect(inquiryDraftError({ category: 'bug', body: '  \n ', contact: '' })).toBe('お問い合わせの内容を入れてください');
    expect(inquiryDraftError({ category: 'bug', body: 'あ'.repeat(INQUIRY_BODY_MAX + 1), contact: '' })).toBe(`内容は ${INQUIRY_BODY_MAX} 字までです`);
    expect(inquiryDraftError({ category: 'other', body: 'あ', contact: 'x'.repeat(INQUIRY_CONTACT_MAX + 1) })).toBe(
      `ニックネーム・連絡先は ${INQUIRY_CONTACT_MAX} 字までです`,
    );
  });

  it('返信は前後の空白を除いて 1〜2000 字', () => {
    expect(replyError('直しました')).toBeNull();
    expect(replyError('  ')).toBe('返信を入れてください');
    expect(replyError('あ'.repeat(2001))).toBe('返信は 2000 字までです');
  });

  it('まだ見ていない返信の数は、返信済みで見たことのない id だけ', () => {
    const list: Inquiry[] = [
      base,
      { ...base, id: 'b', status: 'replied', reply: 'はい', repliedAt: base.createdAt },
      { ...base, id: 'c', status: 'replied', reply: 'はい', repliedAt: base.createdAt },
    ];
    expect(unreadReplies(list, new Set())).toBe(2);
    expect(unreadReplies(list, new Set(['b']))).toBe(1);
  });

  it('日時は「月/日 時:分」（読めなければそのまま）', () => {
    expect(formatInquiryDate('2026-12-11T10:05:00')).toBe('12/11 10:05');
    expect(formatInquiryDate('不明')).toBe('不明');
  });
});
