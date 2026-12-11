import type { SupabaseClient } from '@supabase/supabase-js';
import type { Visit } from '../domain/access';

/** 開いたことを記録する（サーバーの関数。同じ人が 30 分以内に開き直したら数えない） */
export interface AccessRepository {
  logVisit(visit: Visit): Promise<void>;
}

export function createSupabaseAccessRepository(client: SupabaseClient, ensureSignedIn: () => Promise<void>): AccessRepository {
  return {
    async logVisit(visit) {
      await ensureSignedIn();
      const { error } = await client.rpc('log_visit', { p_device: visit.device, p_standalone: visit.standalone, p_referrer: visit.referrer });
      if (error) throw new Error(`アクセスの記録に失敗しました: ${error.message}`);
    },
  };
}

/** 端末内（データベースにつながっていない）：記録しない */
export const localAccessRepository: AccessRepository = { logVisit: () => Promise.resolve() };
