# 変更計画書：育成スロットへの進化（第 2 週・第 3 週）

- 作成日：2026-12-07
- 状態：**合意済み（2026-12-07、1 章の決定事項はすべて推奨案）。第 2 週・第 3 週とも実装済み。**
- **第 4 週のピボットで一部を置き換えた**（[week04-pivot-tempo-bgm.md](week04-pivot-tempo-bgm.md)）：時間の進み方（1 回転 = 1 年・4 回で卒業）、リアルアクションと完了ブーストの廃止、成長値と同世代モデルの数値。この文書の該当部分は第 3 週時点の記録として残す。
- 実装時の変更点（第 3 週）：ランクのしきい値と同世代モデルの数値をシミュレーションで調整した（2.1・2.5 の注記を参照）。同世代順位は学年ごとではなくターンごとの分布で計算する（学年の切り替わりで順位が急に落ちないように）。
- 追加（第 3 週、2026-12-07 依頼）：Web Audio API のシンセ効果音（音声ファイルなし）。回すときのスタート音・回転音、6 マスが左から順に止まる停止音（ノーマル／ゴールド／レインボーで音数と音程が上がる）、完了の達成音、ランクアップのファンファーレ。上部の「効果音 ON / OFF」で切り替えて localStorage に保存。AudioContext は最初のクリックで用意する。成長値のチップは停止音に合わせて左から順に表示する（本格的なリールの演出は第 6 週）。
- 前提：第 1 週の土台（Vite + React + TypeScript、Supabase、Vercel、Vitest、CI）をそのまま使う。

---

## 0. ゴールと範囲

6 つのステータス（3 列 × 2 行）がスロットで成長し、季節・年数が進んでランクアップしていく「育成スロット」にする。回すたびに **現実でやる垢抜けアクション** が 1 つ出て、実際にやって「完了」を押すとゲーム内でボーナスがもらえる。ゲームの楽しさと、現実の行動につながることを両立させる。

参考画像からは **ジャンルの仕組み**（6 ステータスの育成、レアリティ付きの成長値、季節進行、イベント枠、バッジ、カットイン）だけを取り入れる。参考作品の名前・イベント名・画面デザイン・文言・画像はまねせず、すべてオリジナルで作る。

### 週ごとのスライス（提案）

| 週 | 利用者シナリオ（全層貫通） | 今回の計画で扱う範囲 |
|---|---|---|
| **第 2 週** | 「回す」と 6 マスに成長値（+3 青／+11 金／+18 虹）が出て、ランク（G〜S）と数値が上がる。ログ欄に今日のリアル垢抜けアクションが出て、「完了」を押すと次の回で虹が出やすくなる。再読み込みしても状態が残る（Supabase に保存）。 | ◎ 詳細設計 |
| **第 3 週** | 回すたびにターンが進み、上部に「1年目 春」と進行バー（1年〜4年〜社会人）が出る。下部に総合垢抜け値と「同世代 10,000 人中○位」が出て、成長を数字で実感できる。 | ◎ 詳細設計 |
| 第 4 週 | 利用者検証とピボット（当初計画どおり） | ― |
| 第 5 週 | 目標イベント 3 枠、特殊能力バッジ、学年でお題のランクが変わる仕組み、それぞれのテスト | ○ 型と土台だけ用意 |
| 第 6 週 | リール演出、ゾロ目のカットイン、スマホ最適化 | ○ 型と土台だけ用意 |
| 第 7 週 | 成長アルバム、最終リザルト画面（立ち絵＋称号） | ― |
| 第 8 週 | 実演（年数スキップ機能を使う） | ― |

> 当初の計画の「第 2 週：6 つの組み合わせを保存して達成チェック」「第 3 週：1 年サイクルと成長ゲージ」と同じ流れに、育成スロットの見た目と仕組みを重ねる形にした。合意できたら `docs/plan.md` の第 2 週〜第 8 週もこの表に合わせて書き換える。

---

## 1. 決めてほしいこと（実装前に必要）

| # | 論点 | 推奨 | 他の案 |
|---|---|---|---|
| D1 | 1 回のスピンで出すリアルアクションの数 | **1 つ**（いちばん伸びたカテゴリから選ぶ）。毎日 6 個は負担が大きく、第 4 週で想定している「大変」という声を先に避けられる | 6 つ（当初の第 2 週案）。各マスに 1 つずつ出して個別に達成チェック |
| D2 | 連続で回せるか | **前回のアクションを「完了」か「スキップ」するまで次を回せない**。何も考えずに連打されるのを防ぎ、現実の行動とゲームが結びつく | 回し放題（完了はボーナスのみ）／1 日 1 回まで（実時間で制限） |
| D3 | 時間の進み方 | **3 スピン = 1 季節**、12 スピン = 1 年、4 年（48 スピン）で卒業して社会人へ | 1 スピン = 1 季節（4 年が 16 スピンで終わり、短め） |
| D4 | データの保存方法 | **Supabase の匿名サインイン**。ログイン画面は作らず、端末ごとに見えない ID を発行する。RLS で「自分のデータしか読み書きできない」を DB 側で保証できる | 端末の localStorage だけに保存（DB を使わないので演習の「データ永続化」の層が薄くなる） |

以下は **すべて推奨案を採用した前提** で書いている。

---

## 2. ゲームのルール（ドメイン仕様）

### 2.1 ステータスとランク
- ステータスは 6 つで、ID は固定：`skincare` `makeup` `hair` `fashion` `body` `lifestyle`（画面の並びは categories.sort_order に従う。現在は上段がスキンケア・ヘア・メイク、下段がファッション・ボディ・生活習慣）。
- 値は 0〜999 の整数。初期値は 5〜15 のランダム。
- ランクのしきい値（定数として 1 か所にまとめ、バランス調整で変える）：

  | G | F | E | D | C | B | A | S |
  |---|---|---|---|---|---|---|---|
  | 0〜34 | 35〜74 | 75〜119 | 120〜169 | 170〜229 | 230〜299 | 300〜399 | 400〜 |

  > 第 3 週に調整（当初は 0/20/40/60/80/100/130/160）。当初の値では、どの完了率でも卒業時に 6 つ全部が S になったため。

- **得意／苦手**：ゲーム開始時に、得意カテゴリと苦手カテゴリをランダムで 1 つずつ決める（同じにはならない）。成長値は得意なら ×1.5、苦手なら ×0.7（端数切り捨て、最低 +1）。

### 2.2 成長ロール（1 回のスピン）
6 マスそれぞれで独立にレアリティを抽選し、そのレアリティの範囲から成長値を決める。

| レアリティ | 基本確率 | 成長値 | 色 |
|---|---|---|---|
| ノーマル | 75% | +1〜+5 | 青 |
| ゴールド | 20% | +8〜+12 | 金 |
| レインボー | 5% | +15〜+20 | 虹（グラデーション） |

- **ブースト**：前回のアクションを「完了」すると、次の 1 回だけレインボーの確率が 5% → 15% になる（その分ノーマルが減る）。
- 色だけに頼らず「NORMAL／GOLD／RAINBOW」の文字も表示する（アクセシビリティ）。

### 2.3 リアルアクション
- その回で **いちばん伸びたカテゴリ**（同点なら表示順で先のもの）の項目から 1 つをランダムに選ぶ。項目は第 1 週の `items` テーブルをそのまま使う。
- 状態は 3 つ：`pending`（未対応）→ `done`（完了）または `skipped`（スキップ）。`pending` が残っている間は回せない（D2）。
- 完了は自己申告。N=1 の自分用アプリなので不正対策はしない。

### 2.4 時間の進行（第 3 週）
- `turn`（0 始まりの累計スピン数）から、学年・季節・季節内の何回目かを純粋関数で計算する。
  - 季節 = `floor(turn / 3) % 4` → 春・夏・秋・冬
  - 学年 = `floor(turn / 12) + 1`。5 年目以降は「社会人」（卒業後も遊べる）
- 進行バーは「1 年 → 4 年 → 社会人」の 48 ターンに対する割合。

### 2.5 総合値と同世代順位（第 3 週）
- 総合値 = 6 ステータスの合計。
- 同世代順位 = ターンごとの「同世代の総合値の分布」（平均 = 60 + 26 × turn、標準偏差 = 20 + 5.5 × turn）に対する正規分布の上側確率 × 10,000 を、1〜10,000 位に丸める。**実在のユーザーとは比べない**架空の順位であることを UI の注記で示す。
- 調整結果（`npm run sim`、卒業時の中央値）：完了率 0% → 1,942 位・A 以上 1 個、70% → 273 位・A 以上 3 個、100% → 90 位・A 以上 4 個。初期状態は約 5,000 位。

### 2.6 第 5・6 週向けに型だけ用意するもの
- 特殊能力バッジ：`{ id, name, condition(state) => boolean }` の定義表（例：スキンケア A 以上で「透明感」、ヘア A 以上で「ツヤ髪」、ボディとファッションが B 以上で「スタイル優勝」、アクション 10 回完了で「愛され笑顔」）。
- 目標イベント：`{ id, name, year, season, requirement }`（例：1 年目夏「花火大会」、1 年目秋「学園祭」、2 年目冬「成人式」）。名前はすべてオリジナル。
- 演出のきっかけ：3 マス以上が同じ成長値ならゾロ目、7 が 3 つなら「ラッキーセブン」。判定は純粋関数で作り、演出は第 6 週で付ける。

---

## 3. データ構造

### 3.1 ドメインの型（`src/domain/`、React・Supabase に依存しない）

```ts
export const STAT_IDS = ['skincare', 'makeup', 'hair', 'fashion', 'body', 'lifestyle'] as const;
export type StatId = (typeof STAT_IDS)[number];
export type Rank = 'G' | 'F' | 'E' | 'D' | 'C' | 'B' | 'A' | 'S';
export type Rarity = 'normal' | 'gold' | 'rainbow';
export type Stats = Readonly<Record<StatId, number>>;

export interface StatGain { readonly delta: number; readonly rarity: Rarity; }
export type SpinGains = Readonly<Record<StatId, StatGain>>;

export type ActionStatus = 'pending' | 'done' | 'skipped';
export interface RealAction {
  readonly itemId: number;
  readonly statId: StatId;
  readonly title: string;
  readonly status: ActionStatus;
}

export interface SpinRecord {
  readonly turn: number;          // このスピンの時点の turn
  readonly gains: SpinGains;
  readonly action: RealAction;
  readonly boosted: boolean;      // ブーストがかかっていたか
}

export interface GameState {
  readonly turn: number;          // 累計スピン数
  readonly stats: Stats;
  readonly strong: StatId;        // 得意
  readonly weak: StatId;          // 苦手
  readonly boost: boolean;        // 次の 1 回はレインボーが出やすい
  readonly lastSpin: SpinRecord | null;
}
```

- 第 1 週の `CategoryId = string` は `StatId` に置き換える。`parseCategories` で ID が 6 種のどれかであることも検証する（知らない ID は型エラーではなく実行時エラーにする）。

### 3.2 ドメイン関数（すべて純粋関数。乱数は `Rng` を引数で受ける）

| ファイル | 関数 | 週 |
|---|---|---|
| `rank.ts` | `toRank(value): Rank` | 2 |
| `growth.ts` | `rollGains(state, rng): SpinGains`（確率・得意苦手・ブーストを反映） | 2 |
| `action.ts` | `pickAction(gains, categories, rng): RealAction` | 2 |
| `game.ts` | `newGame(rng)`、`canSpin(state)`、`applySpin(state, gains, action): GameState`、`resolveAction(state, 'done'｜'skipped')` | 2 |
| `calendar.ts` | `toPeriod(turn): { year, season, step, label, progress, graduated }` | 3 |
| `ranking.ts` | `totalOf(stats)`、`peerRank(total, year): number` | 3 |
| `combos.ts`・`badges.ts`・`events.ts` | 判定関数の型だけ（中身は第 5・6 週） | 5〜6 |

### 3.3 Supabase のテーブル（新しいマイグレーション `20261214000000_create_game_tables.sql`）

第 1 週の `categories`・`items` はそのまま使う（読み取り専用）。

```sql
-- プレイヤー（匿名サインインのユーザー 1 人につき 1 行）
create table public.players (
  id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  turn integer not null default 0 check (turn >= 0),
  stats jsonb not null,                      -- {"skincare": 12, ...}（アプリ側で検証）
  strong text not null references public.categories (id),
  weak text not null references public.categories (id),
  boost boolean not null default false,
  updated_at timestamptz not null default now(),
  check (strong <> weak)
);

-- スピンの記録（成長アルバム・振り返り・第 8 週の実演に使う）
create table public.spins (
  id bigint generated by default as identity primary key,
  player_id uuid not null references public.players (id) on delete cascade,
  turn integer not null,
  gains jsonb not null,                      -- {"skincare": {"delta": 3, "rarity": "normal"}, ...}
  boosted boolean not null,
  action_item_id bigint not null references public.items (id),
  action_status text not null default 'pending' check (action_status in ('pending','done','skipped')),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  unique (player_id, turn)                   -- 同じターンの二重保存を防ぐ
);

alter table public.players enable row level security;
alter table public.spins enable row level security;
-- 自分の行だけ読み書きできる（select / insert / update。delete は作らない）
create policy "own player" on public.players for all to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy "own spins" on public.spins for all to authenticated
  using (player_id = auth.uid()) with check (player_id = auth.uid());
```

- **スピンの保存はトランザクションにする**：Postgres 関数 `record_spin(p_expected_turn, p_stats, p_boost, p_turn, p_gains, p_boosted, p_action_item_id)`（`security invoker`）で、「`players.turn = p_expected_turn` のときだけ players を更新し、spins に insert する」を 1 回の呼び出しで行う。2 つのタブで同時に回したときの食い違いを防ぐため（楽観的ロック）。
- **ゲームの計算はクライアントの TypeScript で行い、DB は保存だけ**にする。ロジックを 1 か所にまとめてテストしやすくするため。
- 匿名サインインは Supabase ダッシュボードの Authentication → Providers → **Anonymous Sign-Ins** を有効にする必要がある（手順を `docs/supabase-setup.md` に追記する）。

### 3.4 データ層（`src/data/`）

```ts
export interface GameRepository {
  readonly source: 'supabase' | 'local';
  load(): Promise<GameState | null>;                               // まだ遊んでいなければ null
  create(state: GameState): Promise<void>;
  saveSpin(expectedTurn: number, next: GameState): Promise<void>;  // next.lastSpin を記録
  resolveAction(turn: number, status: 'done' | 'skipped', next: GameState): Promise<void>;
}
```

- `supabaseGameRepository`：匿名サインイン → `players` と最新の `spins` を読み、`parseGameState(unknown)` で検証してからドメイン型にする。
- `localGameRepository`：localStorage を使う予備（第 1 週と同じく、DB に接続できなくても遊べるようにする）。保存キーは `akanuke-slot:game:v1`。
- 第 1 週の `MenuRepository`（カテゴリと項目の取得）はそのまま使う。

---

## 4. 画面コンポーネントの分け方（スマホ縦画面が基準）

```
App
└─ GameScreen              ← 状態を持つのはここだけ（load / 回す / 完了 / 保存）
   ├─ PeriodHeader         [3] 「1年目 春 ●●○」と進行バー（1年〜4年〜社会人）
   ├─ EventSlots           [5] 目標イベント 3 枠（第 3 週は表示しない）
   ├─ StatGrid             [2] 3 列 × 2 行
   │   └─ StatPanel ×6     [2] カテゴリ名／ランク／数値／今回の +値（レアリティの色と文字）／得意・苦手バッジ
   ├─ SpinButton           [2] 大きな丸ボタン（アクション未対応の間は押せない理由を表示）
   ├─ SummaryBar           [3] 総合垢抜け値（前回との差）／同世代順位（↑上がった数）
   ├─ BadgeList            [5] 特殊能力バッジ
   ├─ ActionLog            [2] 今回のリアルアクション＋「完了」「スキップ」、過去数件のログ
   └─ CutIn                [6] ゾロ目などの演出オーバーレイ
ResultScreen               [7] 立ち絵＋最終称号（legacy/ の SVG キャラを流用するか検討）
```

- 表示用コンポーネント（`StatPanel` など）は props だけで描画し、状態や DB には触れない。
- `GameScreen` は `gameRepository`・`menuRepository`・`rng` を props で受け取る（テストで差し替えるため。第 1 週と同じ方針）。
- 第 1 週の `SlotCard` と `pickMenu` は使わなくなるので削除し、それぞれのテストも新しい受入テストに置き換える。

---

## 5. テスト計画

### 5.1 単体テスト（Vitest・ドメイン）

| 対象 | 確認すること |
|---|---|
| `toRank` | しきい値の境目（19/20、159/160 など）を表形式で全ランク確認 |
| `rollGains` | 乱数を固定するとレアリティと値が決まる／各値が範囲内／10 万回でレアリティの出現率が 75/20/5 ±1% 以内／ブースト時のレインボーが 15% ±1%／得意 ×1.5・苦手 ×0.7・最低 +1 |
| `pickAction` | いちばん伸びたカテゴリから選ぶ／同点なら表示順で先／項目 0 件ならエラー |
| `applySpin` | 元の state を変更しない／値が加算される（上限 999）／turn +1／ブーストが消費される |
| `canSpin`・`resolveAction` | pending の間は回せない／完了ならブースト ON、スキップならブーストなし／pending 以外の状態は変更できない |
| `toPeriod`（第 3 週） | turn 0 =「1年目 春 1/3」、2 → 春 3/3、3 → 夏、12 → 2年目 春、47 → 4年目 冬、48 → 社会人 |
| `peerRank`（第 3 週） | 1〜10,000 の範囲／総合値が増えると順位が下がらない（単調性）／平均なら約 5,000 位 |

### 5.2 データ層のテスト
- `parseGameState`：正常な行の変換、壊れた jsonb（ステータスの欠け、未知のレアリティ、負の値）を拒否する。
- `localGameRepository`：保存 → 読み込みで同じ状態に戻る。壊れた localStorage は `null` 扱い（初期化）。
- バランスのシミュレーション：`npm run sim:growth` で 48 ターン後の総合値・ランク分布を出す。「卒業時に平均的なプレイで A ランクが 2〜3 個」などの目標範囲をテストで固定する。

### 5.3 受入テスト（Testing Library・利用者シナリオ）

**第 2 週**
1. 初回表示で 6 パネル（3 × 2）が並び、それぞれにランクと数値、得意・苦手バッジが 1 つずつ出ている。
2. 「回す」を押すと、6 パネルすべてに `+N` とレアリティ表示が出て、数値が N だけ増え、必要ならランクが変わる。
3. ログ欄に、いちばん伸びたカテゴリのリアルアクションが表示され、「回す」が押せなくなる（理由も表示される）。
4. 「完了」を押すとログが「完了」になり、「回す」が再び押せ、ブースト表示が出る。
5. 画面を作り直しても（同じリポジトリで再マウントしても）ステータス・ターン・未対応のアクションが復元される。
6. Supabase に接続できないときは localStorage で動き、その旨を表示する。

**第 3 週**
7. 3 回回すと「1年目 春」が「1年目 夏」になり、進行バーの値（`aria-valuenow`）が増える。
8. 回すと総合値と同世代順位が更新され、前回との差（↑）が表示される。

### 5.4 DB（RLS）の確認
- 自動化が難しいため、第 2 週の完了条件に手動チェックを入れる。2 つのブラウザ（＝別の匿名ユーザー）で遊び、SQL Editor でそれぞれが自分の行しか読めないことを確認して、週次報告に記録する。

### 5.5 既存のハーネス
- `npm run check`（型検査・lint・テスト）と GitHub Actions CI はそのまま。`noUncheckedIndexedAccess` のおかげで `Record<StatId, …>` の取り違えはコンパイル時に検出される。

---

## 6. 作業の順番（1 ステップずつ `npm run check` を通す）

**第 2 週**
1. ドメインの型と `rank`・`growth`・`action`・`game` を作り、単体テストを書く（画面はまだ変えない）
2. マイグレーション（players / spins / RLS / `record_spin`）と、匿名サインインのセットアップ手順を書く
3. `parseGameState`・`localGameRepository`・`supabaseGameRepository` を作り、テストを書く
4. `GameScreen`・`StatGrid`・`StatPanel`・`SpinButton`・`ActionLog` を作り、第 1 週の画面を置き換える
5. 受入テスト 1〜6 を通す → スマホ幅のスクリーンショットで確認 → push → 本番で確認 → 週次報告

**第 3 週**
6. `calendar`・`ranking` とその単体テスト
7. `PeriodHeader`・`SummaryBar` と受入テスト 7〜8
8. バランスのシミュレーションでしきい値を調整 → push → 週次報告

## 7. リスクと対策

| リスク | 対策 |
|---|---|
| 演出（虹・カットイン）にこだわって第 2 週が終わらない | 第 2 週の虹は CSS のグラデーションだけにし、アニメーションは第 6 週にまとめる |
| 匿名サインインの設定ミスで本番が動かない | localStorage の予備で動き続ける。画面下に取得元を表示して、すぐ気づけるようにする |
| 数値バランスが崩れる（すぐ S になる、まったく上がらない） | 定数を 1 か所に集め、シミュレーションとテストで範囲を固定する |
| 参考作品に似すぎる | ジャンルの仕組みだけを取り入れ、名前・イベント名・文言・デザインはオリジナルにする |
