# Supabase / Vercel のセットアップ手順

クレジットカード登録なしの無償枠で動かします。

## 1. Supabase プロジェクトを作る

1. https://supabase.com にログインし、New project を作成（Region は Tokyo 推奨）。
2. 左メニュー **SQL Editor** で、次のファイルの中身を **上から順番に** 貼り付けて Run する。

   | 順 | ファイル | 内容 |
   |---|---|---|
   | 1 | `supabase/migrations/20261207000000_create_menu_tables.sql` | 第1週：カテゴリと項目のテーブル（読み取り専用） |
   | 2 | `supabase/seed.sql` | 6 カテゴリ × 8 項目の初期データ |
   | 3 | `supabase/migrations/20261214000000_create_game_tables.sql` | 第2週：プレイヤー・スピンのテーブル、RLS、保存用の関数 |
   | 4 | `supabase/migrations/20261221000000_four_year_cycle.sql` | 第4週（1 回目のピボット）：周（cycle）の列、保存用の関数の入れ替え |
   | 5 | `supabase/migrations/20261222000000_life_age.sql` | 第4週（2 回目のピボット）：年齢（age）の列、年齢つきの保存用の関数（0〜30 歳） |
   | 6 | `supabase/migrations/20261223000000_chance_and_mission.sql` | 第6週：前兆（chance）と特別ミッションの列・保存用の関数 |
   | 7 | `supabase/migrations/20261224000000_lives.sql` | 第7週：成長アルバム（lives）のテーブルと `start_new_cycle` |
   | 8 | `supabase/migrations/20261225000000_kakuhen_heroine_stars10.sql` | 第8週：確変・ヒロイン・★10 段階の列 |
   | 9 | `supabase/migrations/20261226000000_peer_million.sql` | 第8週：順位を同世代 100 万人中に（star_scale ごとの制約） |
   | 10 | `supabase/migrations/20261227000000_timeslip_awakening.sql` | 第8週の仕上げ：覚醒ゾーン（players.awakening・spins.awakening）と 30 歳のタイムスリップ（players.time_slip・spins.lap と time_slip・lives.time_slip）。スピンの一意を (player_id, cycle, lap, turn) にし、`record_cycle_spin`（17 引数）・`apply_time_slip`・`start_new_cycle` を入れ替える |
   | 11 | `supabase/migrations/20261228000000_inquiries_maintenance.sql` | 第8週の仕上げ：お問い合わせ（`inquiries`。自分の行だけ読める・送るのは `submit_inquiry`）、メンテナンスモード（`app_settings`。誰でも読める）、管理者のログイン（`admin_login`。パスワードのハッシュ・通行証は外から読めない `private` スキーマ）と管理者の関数（`admin_list_inquiries`・`admin_reply_inquiry`・`admin_set_maintenance`・`admin_logout`）。**実行したあと、下の「管理者パスワードを設定する」も行う** |
   | 12 | `supabase/migrations/20261229000000_access_logs.sql` | 第8週の仕上げ：アクセスログ（`access_logs`。開いた日時・匿名プレイヤー ID・スマホ／PC・アプリとして開いたか・どこから来たかのドメインだけ。IP アドレスは残さない。同じ人の 30 分以内の開き直しは数えない・180 日より古い記録は消す）。書くのは `log_visit`、読むのは管理者の `admin_access_stats`（直近 7・30・90 日の日ごとの集計）だけで、表は誰も直接読み書きできない |
   | 13 | `supabase/migrations/20261230000000_collections.sql` | 第8週の仕上げ：👗 キャラ・テーマカラーの解放と 🎬 演出図鑑（`collections`。1 人 1 行：解放したキャラ・選んでいるキャラ・見た演出・シェアしたか。RLS は自分の行だけ select / insert / update）。シークレットキャラ `aurora` をヒロインの制約（`players.heroine`・`lives.heroine`）に足す |
   | 14 | `supabase/migrations/20261231000000_monster_branch.sql` | 本番公開後の改善：モンスター娘ルートを 0 歳ではなく 6 歳のデビューで分かれるように。スピンといっしょにヒロインも保存する `record_cycle_spin`（18 引数。`p_heroine`）を足す（17 引数の版は公開の切り替えの間だけ残す）。使っていない 13 引数の版を消す。表・RLS の変更はなし |

3. **Table Editor** で `categories` に 6 行、`items` に 48 行、`players` と `spins` が存在することを確認する。

既に一部を実行済みのプロジェクトでは、**まだ実行していないものだけを、番号の順に**実行すればよい（第 3 週までを実行済みなら 4 → 5、4 まで実行済みなら 5 だけ）。どれも何度実行しても安全。**画面の新しい版を公開する前に実行する**こと。先に新しい画面が公開されると、必要な列（`cycle`・`age`）がないため DB を読めず、端末内保存に切り替わる。

- 4 を実行すると、既存のプレイヤーは 1 周目のまま残る。
- 5 を実行すると、既存のプレイヤーの年齢は「回した回数 × 2 歳（最大 30 歳）」で埋まり、その年齢から続きを遊べる。前のルールで成長したステータスのまま続くので、年齢のわりにランクが高いことがある。


10 を実行したあとの確認用の SQL：

```sql
select proname, pg_get_function_identity_arguments(oid) from pg_proc
where pronamespace = 'public'::regnamespace and proname in ('record_cycle_spin', 'apply_time_slip', 'start_new_cycle');
-- record_cycle_spin（p_awakening・p_spin_awakening・p_lap・p_time_slip つきの 17 引数）が 1 つ、apply_time_slip が 1 つ、start_new_cycle（9 引数）が 1 つ

select column_name from information_schema.columns
where table_schema = 'public' and table_name = 'spins' and column_name in ('lap', 'awakening', 'time_slip');
-- 3 行出ること
```

第 4 週の 4・5 の確認用の SQL（関数が入れ替わっていること）：

```sql
select proname from pg_proc where pronamespace = 'public'::regnamespace order by proname;
-- record_cycle_spin と start_new_cycle があり、record_spin と resolve_action がないこと

select pg_get_function_identity_arguments('public.record_cycle_spin'::regproc);
-- p_cycle integer, p_expected_turn integer, p_age integer, p_stats jsonb, p_gains jsonb（年齢つき）になっていること

select id, cycle, turn, age from public.players;
-- age = turn × 2（最大 30）になっていること
```

### 管理者パスワードを設定する（11 のあと・1 回だけ）

管理画面（お問い合わせ・メンテナンス・演出ギャラリー）には、画面下の「データ：」を 5 回タップ → 管理者パスワードで入ります。
パスワードの照合はサーバーで行い、bcrypt のハッシュだけを `private.admin_credentials` に置きます。**パスワードそのものは、リポジトリにもドキュメントにも書かない。**

SQL Editor で、`ここに管理者パスワード` を英数字 16 文字以上の強いパスワードに書き換えて実行する：

```sql
insert into private.admin_credentials (id, password_hash)
values (1, extensions.crypt('ここに管理者パスワード', extensions.gen_salt('bf', 12)))
on conflict (id) do update set password_hash = excluded.password_hash, updated_at = now();
```

- 実行したら、SQL Editor のそのスニペット（履歴）を消す（文の中にパスワードが残るため）。
- 変えたい・忘れたときは、同じ SQL をもう一度実行すれば上書きできる。
- ログインに 5 回続けて失敗すると、その人は 15 分、全体で 1 時間に 50 回失敗すると全員が 1 時間ログインできなくなる（総当たり対策）。
- ログインすると 2 時間有効の通行証が出る（画面のメモリだけに持つ。閉じるとログアウト）。

## 2. 匿名サインインを有効にする（第2週から必須）

ゲームの状態は「端末ごとの見えないユーザー」に紐づけて保存します。ログイン画面はありません。

1. Supabase ダッシュボードで対象のプロジェクトを開く。
2. 左メニュー **Authentication** → **Sign In / Providers**（画面によっては **Providers**）を開く。
3. **Anonymous Sign-Ins**（「Allow anonymous sign-ins」）のスイッチを **ON** にして **Save**。
4. 確認：アプリを開いて 1 回回したあと、**Authentication → Users** に「Anonymous」と表示されたユーザーが 1 人増え、**Table Editor → players** にそのユーザーの行が 1 行できていれば成功。

補足

- 匿名ユーザーも Postgres 上では `authenticated` ロールになり、`auth.uid()` で本人を識別できます。RLS のポリシーで「自分の行だけ読み書きできる」ようにしてあります。
- セッションはブラウザの localStorage に保存されるので、同じ端末・同じブラウザなら次回も同じユーザーで続きから遊べます。**ブラウザのデータを消す・別の端末やシークレットウィンドウで開くと、別のユーザー（最初から）になります。**
- 匿名サインインは IP アドレスあたり 1 時間 30 回までの制限があります（Authentication → Rate Limits で確認可）。公開して不特定多数に使ってもらう段階になったら、CAPTCHA（Authentication → Attack Protection）の有効化を検討してください。
- 匿名サインインが OFF のままだと、アプリは「データベースに接続できなかったため、この端末内に保存して遊んでいます（匿名サインインに失敗しました…）」と表示し、端末内保存で動きます。

## 3. 接続情報をローカルに設定する

**Project Settings → API**（または **Connect**）から次の 2 つをコピーし、リポジトリ直下に `.env.local` を作って書く。

```
VITE_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=（anon public キー）
```

- `.env.local` は `.gitignore` 済み。**絶対にコミットしない**。
- 使うのは **anon（public）キーだけ**。`service_role` キーはブラウザに出すと RLS を無視して全データを書き換えられるので、フロントエンドには絶対に入れない。
- anon キーはブラウザに配信される前提のキーで、守りは RLS が担う。テーブルを追加するときは必ず RLS を有効にしてポリシーを書く。

`npm run dev` で開き、画面下の「データ：」が **Supabase** になっていれば接続成功。

## 4. Vercel に公開する

1. https://vercel.com で GitHub リポジトリ `seira-Ene/akanuke-slot` を Import（Framework Preset は Vite が自動選択される）。
2. **Settings → Environment Variables** に `VITE_SUPABASE_URL` と `VITE_SUPABASE_ANON_KEY` を登録（Production / Preview 両方）。
3. Deploy。以降は `main` に push するたびに自動デプロイされる。
4. 本番 URL を開き、画面下の「データ：」が **Supabase** になっていることを確認する。
   - 環境変数を後から追加した場合は **Redeploy** が必要（Vite はビルド時に値を埋め込むため）。

## 5. RLS の動作確認（第2週の完了条件・手動）

自動テストでは本物の RLS までは確かめられないので、週に 1 回、手動で確認して週次報告に記録します。

1. 通常のウィンドウとシークレットウィンドウで本番 URL を開き、それぞれ 1 回ずつ回す（＝匿名ユーザーが 2 人できる）。
2. それぞれの画面のステータスが別々であること（片方で回しても、もう片方は変わらない）を確認する。
3. SQL Editor で次を実行し、ポリシーが想定どおりであることを確認する。

   ```sql
   select tablename, policyname, cmd, roles from pg_policies
   where schemaname = 'public' order by tablename, policyname;
   ```

   `players` と `spins` に select / insert / update の 3 つずつ（`authenticated` のみ）、delete がないこと。
   `lives`（第 7 週の成長アルバム）は select / insert の 2 つだけ（`authenticated` のみ）で、update・delete がないこと。
4. 第 7 週から：通常のウィンドウで 30 歳まで回して「もう一度人生を始める」を押し、「📖 アルバム」に 1 周目が出ることを確認する。
   シークレットウィンドウの「📖 アルバム」には、その人生が出ない（自分の人生しか見えない）ことを確認する。
5. 第 8 週の仕上げから（お問い合わせ・メンテナンス・管理者）：
   - 通常のウィンドウで「✉」からお問い合わせを送り、シークレットウィンドウの「✉」の一覧には出ないことを確認する（自分の分しか見えない）。
   - 3 のクエリで、`inquiries` は select の 1 つだけ（`authenticated`。自分の行）、`app_settings` は select の 1 つだけ（`anon`・`authenticated`）で、insert・update・delete がないこと。
   - 次のクエリで、表を直接書き換える権限が `anon`・`authenticated` にないこと（`inquiries`・`app_settings` は SELECT だけ）と、`private` スキーマの表が API から見えないことを確認する。

     ```sql
     select table_schema, table_name, grantee, privilege_type from information_schema.role_table_grants
      where grantee in ('anon', 'authenticated') and table_name in ('inquiries', 'app_settings', 'admin_credentials', 'admin_sessions', 'admin_login_attempts')
      order by table_name, grantee, privilege_type;
     ```

   - 管理者としてログインして返信すると、送った人の「✉」に返信が出る。違うパスワードでは管理画面に入れないことを確認する。
   - 管理画面でメンテナンスを ON にして、シークレットウィンドウで開くとメンテナンスの画面になることを確認し、OFF に戻す。
6. アクセスログ（12 のあと）：
   - 次のクエリが 0 行であること（`access_logs` は `anon`・`authenticated` から直接読み書きできない。ポリシーもない）。

     ```sql
     select grantee, privilege_type from information_schema.role_table_grants
      where grantee in ('anon', 'authenticated') and table_name = 'access_logs';
     ```

   - 本番を開いてから、管理画面の「📊 アクセス」で今日の訪問数が 1 以上になっていることを確認する（同じ人が 30 分以内に開き直しても増えない）。
7. キャラの解放と演出図鑑（13 のあと）：
   - 3 のクエリで、`collections` は select・insert・update の 3 つだけ（`authenticated`。自分の行）で、delete がないこと。
   - 通常のウィンドウで「📖 アルバム」→「👗 キャラ」を開いて着せ替え、シークレットウィンドウで開くと、はじめの子（ナチュラル・ローズ）のままであることを確認する（自分の行しか見えない）。
   - 次のクエリで、ヒロインの制約に `aurora` が入っていることを確認する（`players`・`lives` の 2 行）。

     ```sql
     select conrelid::regclass, pg_get_constraintdef(oid) from pg_constraint
      where contype = 'c' and conrelid in ('public.players'::regclass, 'public.lives'::regclass)
        and pg_get_constraintdef(oid) like '%heroine%';
     ```

## 6. スロットの項目を変えたいとき

1. `src/data/sampleData.ts` を編集
2. `npm run db:seed` で `supabase/seed.sql` を再生成（テストが差分を検出するので忘れると CI が落ちる）
3. 生成された `seed.sql` を Supabase の SQL Editor で実行（重複は無視されるので何度実行しても安全。※削除した項目は DB からは消えない。スピンの記録が参照している項目は消せないので、消すときは注意）
