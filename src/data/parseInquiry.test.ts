import { describe, expect, it } from 'vitest';
import { parseInquiries, parseInquiry } from './parseInquiry';

const row = {
  id: 'f0c1',
  category: 'request',
  body: 'BGM を増やして',
  contact: null,
  status: 'open',
  reply: null,
  created_at: '2026-12-11T01:00:00+00:00',
  replied_at: null,
};

describe('お問い合わせ（inquiries）の検証', () => {
  it('1 行を型にする', () => {
    expect(parseInquiry(row)).toEqual({
      id: 'f0c1',
      category: 'request',
      body: 'BGM を増やして',
      contact: null,
      status: 'open',
      reply: null,
      createdAt: '2026-12-11T01:00:00+00:00',
      repliedAt: null,
    });
    expect(parseInquiry({ ...row, status: 'replied', reply: 'はい', replied_at: '2026-12-12T00:00:00+00:00' }).reply).toBe('はい');
  });

  it('カテゴリ・状態が知らない値、返信と状態が合わない、配列でないときは読まない', () => {
    expect(() => parseInquiry({ ...row, category: 'spam' })).toThrow();
    expect(() => parseInquiry({ ...row, status: 'closed' })).toThrow();
    expect(() => parseInquiry({ ...row, status: 'replied' })).toThrow();
    expect(() => parseInquiry({ ...row, reply: 'はい', replied_at: '2026-12-12T00:00:00+00:00' })).toThrow();
    expect(() => parseInquiries({})).toThrow();
    expect(parseInquiries([row])).toHaveLength(1);
  });
});
