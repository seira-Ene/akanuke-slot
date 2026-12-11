import type { SupabaseClient } from '@supabase/supabase-js';
import type { Inquiry, InquiryDraft } from '../domain/inquiry';
import { parseInquiries } from './parseInquiry';

/** 送りすぎ（10 分に 3 件・1 日 20 件まで） */
export class InquiryLimitError extends Error {
  constructor() {
    super('送信が多すぎます。しばらくしてから送ってください');
    this.name = 'InquiryLimitError';
  }
}

/** データベースにつながっていない（端末内）ので送れない */
export class InquiryUnavailableError extends Error {
  constructor() {
    super('データベースにつながっていないため、今はお問い合わせを送れません');
    this.name = 'InquiryUnavailableError';
  }
}

/** 利用者のお問い合わせ：送る（サーバーの関数）・自分の送ったものと返信を見る（RLS：自分の行だけ） */
export interface InquiryRepository {
  readonly available: boolean;
  submit(draft: InquiryDraft): Promise<void>;
  listMine(): Promise<Inquiry[]>;
}

export const INQUIRY_COLUMNS = 'id, category, body, contact, status, reply, created_at, replied_at';

export function createSupabaseInquiryRepository(client: SupabaseClient, ensureSignedIn: () => Promise<void>): InquiryRepository {
  return {
    available: true,
    async submit(draft) {
      await ensureSignedIn();
      const { error } = await client.rpc('submit_inquiry', {
        p_category: draft.category,
        p_body: draft.body.trim(),
        p_contact: draft.contact.trim() === '' ? null : draft.contact.trim(),
      });
      if (error) {
        if (error.message.includes('inquiry_limit')) throw new InquiryLimitError();
        throw new Error(`お問い合わせの送信に失敗しました: ${error.message}`);
      }
    },
    async listMine() {
      await ensureSignedIn();
      const { data, error } = await client.from('inquiries').select(INQUIRY_COLUMNS).order('created_at', { ascending: false }).limit(50);
      if (error) throw new Error(`お問い合わせの取得に失敗しました: ${error.message}`);
      return parseInquiries(data);
    },
  };
}

/** 端末内（データベースにつながっていない）：送れない・一覧は空 */
export const localInquiryRepository: InquiryRepository = {
  available: false,
  submit: () => Promise.reject(new InquiryUnavailableError()),
  listMine: () => Promise.resolve([]),
};
