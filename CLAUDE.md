# CLAUDE.md

このリポジトリで作業するエージェント（Claude Code など）向けの規範です。作業前に必ず読むこと。

## プロダクト

**垢抜けスロット** — 6 つのスロット（スキンケア／ヘア／メイク／ファッション／ボディ／生活習慣）を回して「今日の垢抜けメニュー」を決め、達成を積み重ねて年単位で成長していく Web アプリ。

- 本番: https://akanuke-slot.vercel.app （`main` への push で Vercel が自動デプロイ）
- リポジトリ: https://github.com/seira-Ene/akanuke-slot
- 大学の「ソフトウェア開発演習」（8 週間・毎週リリース）の制作物。計画は [docs/plan.md](docs/plan.md)。

## 開発の進め方（演習のルール）

1. **毎週 1 つの垂直スライス**（画面 → ロジック → DB → 公開まで貫通した利用者シナリオ）だけを作る。今週のスライス以外の機能を先回りして作らない。
2. **いきなりコードを変更しない。** まず調査して変更計画（触るファイル・型・テーブル・テスト）を提示し、合意してから実装する。
3. 変更は検証できる小さな単位に分ける。数百行を一度に生成しない。
4. **完了前に必ず `npm run check`（型検査・lint・テスト）を通す。** 通らないまま「完了」と報告しない。テストを消したり `skip` にして通すのは禁止。
5. 新しい利用者シナリオには、受入基準を表す画面テスト（`src/App.test.tsx` などに Testing Library で）を追加する。
6. 週の終わりに `docs/weekly/` に週次進捗報告を書く（テンプレ: [docs/weekly/TEMPLATE.md](docs/weekly/TEMPLATE.md)）。

### 現在の週: 第 1 週
「回す」ボタンで Supabase から取得した 6 カテゴリの項目がランダムに 6 枠に表示される。（保存・達成チェックは第 2 週）

## 技術構成

Vite + React 19 + TypeScript（strict）+ Tailwind CSS v4 + Supabase（PostgreSQL）+ Vitest + Testing Library。ホスティングは Vercel。

## コマンド

```bash
npm run dev        # 開発サーバー（http://localhost:5173）
npm run check      # 型検査 + lint + テスト（完了前に必須）
npm run test       # テストのみ
npm run build      # 本番ビルド（tsc + vite build）
npm run db:seed    # src/data/sampleData.ts から supabase/seed.sql を再生成
```

## ディレクトリと層の責務

```
src/
  domain/      純粋なドメインロジックと型。React・Supabase に依存しない（import 禁止）
    types.ts     Category / MenuItem / SlotResult など、層をまたぐ型はここだけで定義
    menu.ts      pickMenu（スロットを回す）など
  data/        データ取得。外部の値は必ずここで検証してからドメイン型にする
    menuRepository.ts  MenuRepository インターフェースと Supabase／サンプル実装
    parseCategories.ts Supabase の応答（unknown）を検証して Category[] に変換
    sampleData.ts      初期データ（seed の元・DB 障害時の予備）
    seedSql.ts         seed SQL の生成
  components/  表示用コンポーネント
  App.tsx      画面全体。repository と rng を props で受け取る（テストで差し替えるため）
supabase/
  migrations/  スキーマ変更 SQL（追記のみ。適用済みのファイルは書き換えない）
  seed.sql     自動生成。直接編集しない
docs/          計画・週次報告・セットアップ手順
legacy/        初期に作ったスロットゲームの試作（ビルド・lint・デプロイ対象外。参照用）
```

- UI は `MenuRepository` インターフェースにだけ依存する。コンポーネントから `supabase` クライアントを直接呼ばない。
- 乱数は `Rng` 型の関数を引数で受け取る（テストで固定できるように）。`Math.random` を深い所で直接呼ばない。

## コーディング規約

- TypeScript strict（`noUncheckedIndexedAccess`・`exactOptionalPropertyTypes` 有効）。`any` 禁止。`as` による型の握りつぶしや `!`（non-null assertion）は避け、ガードで絞り込む。
- 外部から来る値（Supabase の応答、localStorage 等）は `unknown` として受け、検証関数を通してからドメイン型にする。
- UI テキスト・コメント・テスト名は日本語。
- スタイルは Tailwind のユーティリティクラス。テーマ色・アニメーションは `src/index.css` の `@theme` に定義。
- 新しい依存パッケージを追加する前に、必要性を説明して合意を取る。

## データベース（Supabase）

- テーブル: `categories`（id text, name, emoji, sort_order）、`items`（id bigint, category_id → categories, title）。
- **全テーブルで RLS を有効にし、必要最小限のポリシーを書く。** 第 1 週は読み取り専用（anon に select のみ）。
- スキーマ変更は `supabase/migrations/` に新しいファイル（`YYYYMMDDHHMMSS_説明.sql`）を追加する。
- スロットの項目を変えるときは `src/data/sampleData.ts` を編集 → `npm run db:seed`。`seed.sql` がずれているとテストが失敗する。
- 手順の詳細: [docs/supabase-setup.md](docs/supabase-setup.md)

## 秘匿情報

- 接続情報は `.env.local`（gitignore 済み）と Vercel の環境変数にだけ置く。コードやドキュメントに実際の値を書かない。
- フロントエンドで使ってよいのは `VITE_SUPABASE_URL` と `VITE_SUPABASE_ANON_KEY` だけ。**`service_role` キーは絶対にフロントエンド・リポジトリに入れない。**
- 誤ってキーをコミットしたら、コミットを消すだけでなく Supabase でキーを再発行する。

## 動作確認

- `npm run check` が通ること。
- 画面下の「データ：」表示で取得元（Supabase／サンプル）を確認できる。本番で **Supabase** になっていることが第 1 週の完了条件。
- 見た目の確認はヘッドレス Chrome のスクリーンショットでもできる（最小幅 512px のため、スマホ幅は 375px の iframe に入れて撮る）。
