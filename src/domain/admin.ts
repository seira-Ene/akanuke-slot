/**
 * 管理画面（メンテナンス・お問い合わせ・演出ギャラリー）を開く隠しコマンド。
 * 画面下の「データ：」（メンテナンス中は画面下の文字）を 2 秒以内に 5 回タップすると、管理者パスワードの入力画面が出る。
 * パスワードの照合と管理者の権限の確認は、すべてサーバー（Supabase の関数）で行う（src/data/adminRepository.ts）
 */

/** 入力画面を出すタップの回数と、その回数を数える時間（ミリ秒） */
export const ADMIN_TAPS = 5;
export const ADMIN_TAP_WINDOW = 2000;

/**
 * 隠しコマンドのタップを数える。taps はこれまでのタップの時刻（ミリ秒）。
 * 返り値：数え直したタップの時刻と、入力画面を出すか（出したら数え直す）
 */
export function countAdminTap(taps: readonly number[], now: number): { taps: number[]; open: boolean } {
  const recent = [...taps.filter((t) => now - t <= ADMIN_TAP_WINDOW), now];
  if (recent.length >= ADMIN_TAPS) return { taps: [], open: true };
  return { taps: recent, open: false };
}
