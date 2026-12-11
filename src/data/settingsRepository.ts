import type { SupabaseClient } from '@supabase/supabase-js';
import { MAINTENANCE_MESSAGE_MAX, MAINTENANCE_OFF, type MaintenanceSettings } from '../domain/maintenance';
import { isRecord, requireBoolean, requireString } from './validate';

/** アプリ全体の設定（今はメンテナンスモードだけ）を読む。誰でも読める（サインイン不要） */
export interface SettingsRepository {
  loadMaintenance(): Promise<MaintenanceSettings>;
}

/** Supabase の app_settings の 1 行を検証して型にする */
export function parseMaintenance(raw: unknown): MaintenanceSettings {
  if (!isRecord(raw)) throw new Error('app_settings の形が正しくありません');
  const message = requireString(raw.maintenance_message, 'app_settings.maintenance_message');
  if ([...message].length > MAINTENANCE_MESSAGE_MAX) throw new Error('app_settings.maintenance_message が長すぎます');
  return { maintenance: requireBoolean(raw.maintenance, 'app_settings.maintenance'), message };
}

export function createSupabaseSettingsRepository(client: SupabaseClient): SettingsRepository {
  return {
    async loadMaintenance() {
      const { data, error } = await client.from('app_settings').select('maintenance, maintenance_message').eq('id', 1).maybeSingle();
      if (error) throw new Error(`メンテナンスの設定の取得に失敗しました: ${error.message}`);
      const raw: unknown = data;
      // まだマイグレーションを実行していない（行がない）ときは、メンテナンスではない
      return raw === null ? MAINTENANCE_OFF : parseMaintenance(raw);
    },
  };
}

/** 端末内（データベースにつながっていない）：いつもメンテナンスではない */
export const localSettingsRepository: SettingsRepository = {
  loadMaintenance: () => Promise.resolve(MAINTENANCE_OFF),
};
