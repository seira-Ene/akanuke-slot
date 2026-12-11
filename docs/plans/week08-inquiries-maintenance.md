# 変更計画書：お問い合わせとメンテナンスモード（第 8 週の仕上げ）

利用者の依頼：お問い合わせ（利用者が送る・管理者が確認して返信する・利用者が返信を見る）と、管理画面から切り替えるメンテナンスモード。
会話で計画を提示し、次の 3 点を利用者が選んで合意した。

1. 管理者の認証は、強い管理者パスワードをサーバー（Supabase の関数）で照合する。第 8 週に作った、ブラウザの中で照合する 8 桁のコードはやめる（照合用のハッシュが本番のファイルに入っていて数秒で割り出せるので、DB の権限には使えない）。
2. メンテナンスは画面だけの切り替え（遊んでいる途中の保存は止めない）。
3. 演出ギャラリーも管理者パスワードにまとめる（入口は 1 つ）。

## 利用者シナリオ（受入基準：`src/App.test.tsx`）

- 画面下の「データ：」を 5 回タップ → 管理者パスワード → 管理画面。違えば「パスワードが違います」、続けて失敗するとロック、データベースにつながっていなければ入れない。
- 管理画面でメンテナンスを ON にして文を保存 → 利用者が開くとメンテナンスの画面（設定した文）。メンテナンス中も隠しコマンドから管理者はログインして OFF にでき、ログイン中はゲームで動作確認できる。画面に戻ってきたときにも確かめる。設定を読めないときは遊べる。
- 利用者が「✉」からカテゴリ・内容・任意の連絡先を送る → 一覧に「未対応」。管理者は未対応の件数のバッジと一覧を見て返信 → 利用者のボタンに「●」、開くと「返信済み」と運営からの返信。送りすぎ・つながっていないときの表示。

## 設計

- サーバー：`supabase/migrations/20261228000000_inquiries_maintenance.sql`。
  - `app_settings`（誰でも読める）。
  - `inquiries`（自分の行だけ読める。直接の書き込みは誰にも許さない）。
  - `private` スキーマ（パスワードのハッシュ・通行証のハッシュ・ログインの記録。API から見えない）。
  - 関数：`submit_inquiry`・`admin_login`・`admin_logout`・`admin_list_inquiries`・`admin_reply_inquiry`・`admin_set_maintenance`（`security definer`・`set search_path = ''`、中で `private.require_admin` が通行証を確かめる）。
- データ層：`settingsRepository`・`adminRepository`・`inquiryRepository`（端末内は「使えない」版）、匿名サインインは `supabaseSession` で共有。
- 画面：`App`（切り替え・通行証）、`MaintenanceScreen`、`AdminLoginDialog`、`AdminScreen`（タブ）、`AdminInquiries`、`InquiryCenter`・`InquiryDialog`。
- 2 ステップ（1. 管理者ログインとメンテナンス／2. お問い合わせ）で、ステップごとに `npm run check`。

## 公開の順番

1. 実装して `npm run check` を通す（push はしない）。
2. 利用者がマイグレーションを実行し、管理者パスワードを設定する（docs/supabase-setup.md）。
3. push して、本番で「データ：Supabase」・メンテナンス・お問い合わせ・管理者ログインを確かめる。RLS は手動で確かめる（docs/supabase-setup.md の 5 章）。
