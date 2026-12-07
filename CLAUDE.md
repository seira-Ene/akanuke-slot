# CLAUDE.md

このリポジトリで作業するエージェント（Claude Code など）向けの規範です。作業前に必ず読むこと。

## プロダクト

**垢抜けスロット** — 6 つのステータス（スキンケア／ヘア／メイク／ファッション／ボディ／生活習慣）がスロットで成長していく育成ゲーム。回すたびに「今日のリアル垢抜けアクション」が 1 つ出て、現実でやって「完了」するとゲーム内でボーナスがもらえる。

- 本番: https://akanuke-slot.vercel.app （`main` への push で Vercel が自動デプロイ）
- リポジトリ: https://github.com/seira-Ene/akanuke-slot
- 大学の「ソフトウェア開発演習」（8 週間・毎週リリース）の制作物。計画は [docs/plan.md](docs/plan.md)、第2・3週の設計は [docs/plans/week02-03-growth-slot.md](docs/plans/week02-03-growth-slot.md)。

## 開発の進め方（演習のルール）

1. **毎週 1 つの垂直スライス**（画面 → ロジック → DB → 公開まで貫通した利用者シナリオ）だけを作る。今週のスライス以外の機能を先回りして作らない。
2. **いきなりコードを変更しない。** まず調査して変更計画（触るファイル・型・テーブル・テスト）を提示し、合意してから実装する。
3. 変更は検証できる小さな単位に分ける。数百行を一度に生成しない。
4. **完了前に必ず `npm run check`（型検査・lint・テスト）を通す。** 通らないまま「完了」と報告しない。テストを消したり `skip` にして通すのは禁止。
5. 新しい利用者シナリオには、受入基準を表す画面テスト（`src/App.test.tsx` などに Testing Library で）を追加する。
6. 週の終わりに `docs/weekly/` に週次進捗報告を書く（テンプレ: [docs/weekly/TEMPLATE.md](docs/weekly/TEMPLATE.md)）。

### 現在の週: 第 3 週（実装済み・公開待ち）
第 2 週（3×2 の育成スロット、ランク G〜S、リアルアクションの完了／スキップ、匿名サインインで保存）に加えて、上部に「1年目 春」と卒業までの進行バー（3 スピン = 1 季節、12 スピン = 1 年、48 スピンで卒業 → 社会人）、下部に総合垢抜け値と同世代 10,000 人中の順位（前回からの伸びつき）を表示する。あわせて Web Audio API のシンセ効果音（スタート・回転・停止音（レアリティ別）・達成音・ランクアップのファンファーレ）と、上部の「効果音 ON / OFF」切り替え（localStorage に保存）を入れた。
次は第 4 週（利用者検証とピボット）。第 5 週以降の予定は docs/plan.md。

## 技術構成

Vite + React 19 + TypeScript（strict）+ Tailwind CSS v4 + Supabase（PostgreSQL）+ Vitest + Testing Library。ホスティングは Vercel。

## コマンド

```bash
npm run dev        # 開発サーバー（http://localhost:5173）
npm run check      # 型検査 + lint + テスト（完了前に必須）
npm run test       # テストのみ
npm run build      # 本番ビルド（tsc + vite build）
npm run db:seed    # src/data/sampleData.ts から supabase/seed.sql を再生成
npm run sim        # バランス確認（完了率ごとの卒業時のランク・順位）
```

## ディレクトリと層の責務

```
src/
  domain/      純粋なドメインロジックと型。React・Supabase に依存しない（import 禁止）
    types.ts     StatId / Category / GameState / SpinRecord など層をまたぐ型。mapStatIds
    rank.ts      ランク G〜S としきい値
    growth.ts    成長ロール（レアリティ確率・成長値の範囲・得意苦手の倍率）
    action.ts    いちばん伸びたカテゴリからリアルアクションを選ぶ
    calendar.ts  turn → 学年・季節・卒業（toPeriod）
    ranking.ts   同世代順位（正規分布モデル）
    simulate.ts  バランス確認用のシミュレーション（npm run sim・balance.test.ts）
    game.ts      newGame / canSpin / spin / applySpin / resolveAction（状態遷移）
    menu.ts      カテゴリの並べ替え・6 カテゴリそろっているかの検証
    random.ts    randomInt / pickOne
  data/        データ取得・保存。外部の値は必ずここで検証してからドメイン型にする
    backend.ts         Backend（カテゴリ取得 + ゲーム保存の組）。Supabase／端末内を環境変数で選ぶ
    menuRepository.ts  カテゴリと項目の取得
    gameRepository.ts  ゲーム状態の保存（Supabase 匿名サインイン／localStorage）
    parseCategories.ts・parseGameState.ts  unknown を検証してドメイン型にする
    validate.ts        検証用の小さな関数
    sampleData.ts      初期データ（seed の元・DB 障害時の予備）
    seedSql.ts         seed SQL の生成
  audio/       効果音（音声ファイルは使わず Web Audio API のシンセ音）
    schedule.ts     いつ・どの高さの音を鳴らすか（Note[] を返す純粋関数。停止のタイミングは表示の遅延と共通）
    soundPlayer.ts  SoundPlayer インターフェース、Web Audio 版、テスト用の無音版
    soundSetting.ts 効果音 ON / OFF の保存（localStorage）
  components/  表示用コンポーネント（props だけで描画。状態や DB に触れない）
  GameScreen.tsx  画面全体。状態を持つのはここだけ。backend・fallback・rng・sound・settingsStorage を props で受け取る
  test/        テスト用ヘルパー（sequenceRng・seededRng・memoryStorage）
supabase/
  migrations/  スキーマ変更 SQL（追記のみ。適用済みのファイルは書き換えない）
  seed.sql     自動生成。直接編集しない
docs/          計画・週次報告・セットアップ手順
legacy/        初期に作ったスロットゲームの試作（ビルド・lint・デプロイ対象外。参照用）
```

- UI は `Backend`（`MenuRepository`・`GameRepository`）インターフェースにだけ依存する。コンポーネントから `supabase` クライアントを直接呼ばない。
- カテゴリと保存先は必ず同じ `Backend` のものを組み合わせる（items の ID を保存に使うため）。
- ゲームの計算は `src/domain/` の純粋関数だけで行う。DB は保存だけ（ロジックを SQL に書かない）。
- 保存は「保存が成功してから画面の状態を進める」。失敗したらエラーを表示して状態は進めない。
- 効果音は `SoundPlayer` インターフェース経由で鳴らす（`AudioContext` を直接触るのは `soundPlayer.ts` だけ）。ブラウザの自動再生制限があるので、`unlock()` は必ずクリックの処理の中（`await` より前）で呼ぶ。音の内容（音程・タイミング）を変えるときは `schedule.ts` を直し、`schedule.test.ts` で確かめる。
- 乱数は `Rng` 型の関数を引数で受け取る（テストで固定できるように）。`Math.random` を深い所で直接呼ばない。乱数を使う順番を変えるとテストの期待値が変わるので、変えるときはテストも直す。
- バランスの数値（ランクのしきい値・確率・成長値の範囲・倍率・時間の進み方・同世代モデル）は `rank.ts`・`growth.ts`・`game.ts`・`calendar.ts`・`ranking.ts` の定数にまとめる。**変えたら `npm run sim` で確認し、`balance.test.ts` の目標（完了率 70% で卒業時に A 以上 2〜3 個、完了するほど順位が良い 等）を満たすこと。**

## コーディング規約

- TypeScript strict（`noUncheckedIndexedAccess`・`exactOptionalPropertyTypes` 有効）。`any` 禁止。`as` による型の握りつぶしや `!`（non-null assertion）は避け、ガードで絞り込む。
- 外部から来る値（Supabase の応答、localStorage 等）は `unknown` として受け、検証関数を通してからドメイン型にする。
- UI テキスト・コメント・テスト名は日本語。
- スタイルは Tailwind のユーティリティクラス。テーマ色・アニメーションは `src/index.css` の `@theme` に定義。
- 新しい依存パッケージを追加する前に、必要性を説明して合意を取る。

## データベース（Supabase）

- テーブル: `categories`・`items`（お題。誰でも読み取りのみ）、`players`（1 ユーザー 1 行：turn・stats jsonb・strong・weak・boost）、`spins`（スピンの記録：gains jsonb・action_item_id・action_status）。
- 認証は **匿名サインイン**（ログイン画面なし）。`players.id = auth.uid()`。
- **全テーブルで RLS を有効にし、必要最小限のポリシーを書く。** players / spins は「自分の行だけ select / insert / update」。delete ポリシーは作らない。
- 複数の表を同時に更新するときは Postgres 関数（`security invoker`・`set search_path = ''`）で 1 トランザクションにする（`record_spin`・`resolve_action`）。`record_spin` は turn による楽観的ロックつき。
- スキーマ変更は `supabase/migrations/` に新しいファイル（`YYYYMMDDHHMMSS_説明.sql`）を追加する。
- スロットの項目を変えるときは `src/data/sampleData.ts` を編集 → `npm run db:seed`。`seed.sql` がずれているとテストが失敗する。
- 手順の詳細: [docs/supabase-setup.md](docs/supabase-setup.md)

## 秘匿情報

- 接続情報は `.env.local`（gitignore 済み）と Vercel の環境変数にだけ置く。コードやドキュメントに実際の値を書かない。
- フロントエンドで使ってよいのは `VITE_SUPABASE_URL` と `VITE_SUPABASE_ANON_KEY` だけ。**`service_role` キーは絶対にフロントエンド・リポジトリに入れない。**
- 誤ってキーをコミットしたら、コミットを消すだけでなく Supabase でキーを再発行する。

## 動作確認

- `npm run check` が通ること。
- 画面下の「データ：」表示で取得元（Supabase／この端末内）を確認できる。本番で **Supabase** になっていることが毎週の完了条件。
- RLS は自動テストで確かめられないので、手動で確認して週次報告に書く（手順: docs/supabase-setup.md の 5 章）。
- 見た目の確認はヘッドレス Chrome のスクリーンショットでもできる（最小幅 512px のため、スマホ幅は 375px の iframe に入れて撮る）。
