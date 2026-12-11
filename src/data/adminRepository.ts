import type { SupabaseClient } from '@supabase/supabase-js';
import type { Inquiry, InquiryStatus } from '../domain/inquiry';
import type { MaintenanceSettings } from '../domain/maintenance';
import { parseInquiries } from './parseInquiry';
import type { AccessPeriod, AccessStats } from '../domain/access';
import { parseAccessStats } from './parseAccessStats';

/**
 * 管理者のログイン結果。ok：通行証（2 時間有効。画面のメモリだけに持ち、端末には保存しない）／wrong：パスワードが違う／
 * locked：失敗が多すぎて一時ロック中／unavailable：データベースにつながっていない（端末内）のでログインできない
 */
export type AdminLoginResult =
  | { readonly status: 'ok'; readonly token: string }
  | { readonly status: 'wrong' }
  | { readonly status: 'locked' }
  | { readonly status: 'unavailable' };

/** 通行証が切れた・無効のとき（画面はログインし直しを促す） */
export class AdminSessionExpiredError extends Error {
  constructor() {
    super('管理者のログインの期限が切れました。もう一度ログインしてください');
    this.name = 'AdminSessionExpiredError';
  }
}

/**
 * 管理者の操作。パスワードの照合も権限の確認も、すべてサーバー（Supabase の関数）で行う。
 * 画面はパスワード・通行証を端末に保存しない
 */
export interface AdminRepository {
  login(password: string): Promise<AdminLoginResult>;
  logout(token: string): Promise<void>;
  setMaintenance(token: string, settings: MaintenanceSettings): Promise<void>;
  /** お問い合わせの一覧（status が null ならすべて。新しい順に 200 件まで） */
  listInquiries(token: string, status: InquiryStatus | null): Promise<Inquiry[]>;
  /** 返信を保存して「返信済み」にする（書き直しもできる） */
  replyInquiry(token: string, id: string, reply: string): Promise<void>;
  /** アクセスの集計（直近 7・30・90 日。日本時間の日ごと） */
  accessStats(token: string, days: AccessPeriod): Promise<AccessStats>;
}

/** Supabase の関数のエラーを、通行証切れかどうかで分ける */
export function adminErrorOf(message: string, what: string): Error {
  return message.includes('admin_required') ? new AdminSessionExpiredError() : new Error(`${what}に失敗しました: ${message}`);
}

export function createSupabaseAdminRepository(client: SupabaseClient, ensureSignedIn: () => Promise<void>): AdminRepository {
  return {
    async login(password) {
      await ensureSignedIn();
      const { data, error } = await client.rpc('admin_login', { p_password: password });
      if (error) {
        if (error.message.includes('admin_locked')) return { status: 'locked' };
        throw new Error(`管理者のログインに失敗しました: ${error.message}`);
      }
      const raw: unknown = data;
      return typeof raw === 'string' && raw.length > 0 ? { status: 'ok', token: raw } : { status: 'wrong' };
    },
    async logout(token) {
      await ensureSignedIn();
      const { error } = await client.rpc('admin_logout', { p_token: token });
      if (error) throw new Error(`ログアウトに失敗しました: ${error.message}`);
    },
    async setMaintenance(token, settings) {
      await ensureSignedIn();
      const { error } = await client.rpc('admin_set_maintenance', {
        p_token: token,
        p_enabled: settings.maintenance,
        p_message: settings.message.trim(),
      });
      if (error) throw adminErrorOf(error.message, 'メンテナンスの設定の保存');
    },
    async listInquiries(token, status) {
      await ensureSignedIn();
      const { data, error } = await client.rpc('admin_list_inquiries', { p_token: token, p_status: status });
      if (error) throw adminErrorOf(error.message, 'お問い合わせの取得');
      return parseInquiries(data);
    },
    async replyInquiry(token, id, reply) {
      await ensureSignedIn();
      const { error } = await client.rpc('admin_reply_inquiry', { p_token: token, p_id: id, p_reply: reply.trim() });
      if (error) throw adminErrorOf(error.message, '返信の保存');
    },
    async accessStats(token, days) {
      await ensureSignedIn();
      const { data, error } = await client.rpc('admin_access_stats', { p_token: token, p_days: days });
      if (error) throw adminErrorOf(error.message, 'アクセスの集計の取得');
      return parseAccessStats(data);
    },
  };
}

/** 端末内（データベースにつながっていない）：管理者はログインできない */
export const localAdminRepository: AdminRepository = {
  login: () => Promise.resolve({ status: 'unavailable' }),
  logout: () => Promise.resolve(),
  setMaintenance: () => Promise.reject(new Error('データベースにつながっていないため、保存できません')),
  listInquiries: () => Promise.resolve([]),
  replyInquiry: () => Promise.reject(new Error('データベースにつながっていないため、保存できません')),
  accessStats: () => Promise.reject(new Error('データベースにつながっていないため、集計できません')),
};
