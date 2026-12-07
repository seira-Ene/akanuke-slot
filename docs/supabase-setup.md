# Supabase / Vercel のセットアップ手順

クレジットカード登録なしの無償枠で動かします。

## 1. Supabase プロジェクトを作る

1. https://supabase.com にログインし、New project を作成（Region は Tokyo 推奨）。
2. 左メニュー **SQL Editor** で、次の 2 つのファイルの中身を順番に貼り付けて Run する。
   1. `supabase/migrations/20261207000000_create_menu_tables.sql`（テーブルと読み取り専用ポリシー）
   2. `supabase/seed.sql`（6 カテゴリ × 8 項目の初期データ）
3. **Table Editor** で `categories` に 6 行、`items` に 48 行あることを確認する。

## 2. 接続情報をローカルに設定する

**Project Settings → API** から次の 2 つをコピーし、リポジトリ直下に `.env.local` を作って書く。

```
VITE_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=（anon public キー）
```

- `.env.local` は `.gitignore` 済み。**絶対にコミットしない**。
- 使うのは **anon（public）キーだけ**。`service_role` キーはブラウザに出すと全データを書き換えられるので、フロントエンドには絶対に入れない。
- anon キーはブラウザに配信される前提のキーで、守りは RLS（行単位セキュリティ）が担う。テーブルを追加するときは必ず RLS を有効にしてポリシーを書く。

`npm run dev` で開き、画面下の「データ：」が **Supabase** になっていれば接続成功。

## 3. Vercel に公開する

1. https://vercel.com で GitHub リポジトリ `seira-Ene/akanuke-slot` を Import（Framework Preset は Vite が自動選択される）。
2. **Settings → Environment Variables** に `VITE_SUPABASE_URL` と `VITE_SUPABASE_ANON_KEY` を登録（Production / Preview 両方）。
3. Deploy。以降は `main` に push するたびに自動デプロイされる。
4. 本番 URL を開き、画面下の「データ：」が **Supabase** になっていることを確認する。
   - 環境変数を後から追加した場合は **Redeploy** が必要（Vite はビルド時に値を埋め込むため）。

## 4. スロットの項目を変えたいとき

1. `src/data/sampleData.ts` を編集
2. `npm run db:seed` で `supabase/seed.sql` を再生成（テストが差分を検出するので忘れると CI が落ちる）
3. 生成された `seed.sql` を Supabase の SQL Editor で実行（重複は無視されるので何度実行しても安全。※削除した項目は DB からは消えないので、消すときは手動で delete する）
