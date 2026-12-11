import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * 匿名サインイン（ログイン画面なし）。まだサインインしていなければサインインする
 * （セッションは端末の localStorage に保存され、次回も同じユーザーになる）。
 * ゲームの保存・管理者のログイン・お問い合わせで同じものを使う。同時に呼ばれても匿名ユーザーが 2 人作られないよう、実行中のサインインを共有する
 */
export function createEnsureSignedIn(client: SupabaseClient): () => Promise<void> {
  async function signIn(): Promise<void> {
    const { data, error } = await client.auth.getSession();
    if (error) throw new Error(`セッションの確認に失敗しました: ${error.message}`);
    if (data.session) return;
    const res = await client.auth.signInAnonymously();
    if (res.error) throw new Error(`匿名サインインに失敗しました: ${res.error.message}`);
  }
  let signingIn: Promise<void> | null = null;
  return () => {
    signingIn ??= signIn().catch((e: unknown) => {
      signingIn = null;
      throw e;
    });
    return signingIn;
  };
}
