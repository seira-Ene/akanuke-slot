# CLAUDE.md

このリポジトリで作業するエージェント（Claude Code など）向けの規範です。作業前に必ず読むこと。

## プロダクト

**垢抜けスロット** — 一人の女の子が 0 歳から 30 歳になるまでの「垢抜け人生」を、6 つのステータス（スキンケア／ヘア／メイク／ファッション／ボディ／生活習慣）を育てるスロットで体験する育成ゲーム。1 回回すと 2 歳進み、15 回で 30 歳のゴールを迎える。その 2 年でいちばん伸びたステータスが、年代に合った短いストーリーとして成長ログに残る。ゴール後は「もう一度人生を始める」で次の周を遊べる。

- 本番: https://akanuke-slot.vercel.app （`main` への push で Vercel が自動デプロイ）
- リポジトリ: https://github.com/seira-Ene/akanuke-slot
- 大学の「ソフトウェア開発演習」（8 週間・毎週リリース）の制作物。計画は [docs/plan.md](docs/plan.md)。設計は [第2・3週](docs/plans/week02-03-growth-slot.md) → [第4週のピボット（1 回目：テンポと BGM）](docs/plans/week04-pivot-tempo-bgm.md) → [2 回目：0〜30 歳の人生](docs/plans/week04-pivot2-life-0-30.md) の順に、あとのものが前のものを一部置き換えている。

## 開発の進め方（演習のルール）

1. **毎週 1 つの垂直スライス**（画面 → ロジック → DB → 公開まで貫通した利用者シナリオ）だけを作る。今週のスライス以外の機能を先回りして作らない。
2. **いきなりコードを変更しない。** まず調査して変更計画（触るファイル・型・テーブル・テスト）を提示し、合意してから実装する。
3. 変更は検証できる小さな単位に分ける。数百行を一度に生成しない。
4. **完了前に必ず `npm run check`（型検査・lint・テスト）を通す。** 通らないまま「完了」と報告しない。テストを消したり `skip` にして通すのは禁止。
5. 新しい利用者シナリオには、受入基準を表す画面テスト（`src/App.test.tsx` などに Testing Library で）を追加する。
6. 週の終わりに `docs/weekly/` に週次進捗報告を書く（テンプレ: [docs/weekly/TEMPLATE.md](docs/weekly/TEMPLATE.md)）。

### これまでの経過と現在の週（第 8 週・完了）
- 1 回目のピボット：第 3 週の版を遊んで見つかった「アクションの完了待ちでテンポが止まる」「1 年に 12 回は長い」への対応。リアルアクションを廃止して連続スピンにし、成長ログとループ BGM を追加した。
- 2 回目のピボット：舞台を 0 歳〜30 歳の人生に広げた。
  - 1 回転 = 2 歳、15 回で 30 歳ゴール。ゴール後は「もう一度人生を始める」で次の周。
  - 上部は「6歳（小学生）」のような年齢とライフステージ、15 段階の進行バー（節目 0・6・12・18・22・30 歳）。
  - 成長ログは年代（乳幼児・小学生・中高生・大学生・社会人）× いちばん伸びたステータスのストーリー。
- 総合垢抜け値・同世代の順位・効果音・BGM は継続（順位は第 7 週に「同世代 41 億人中」、第 8 週から「同世代 100 万人中」）。
- 第 6 週の先取り（変更計画書: [docs/plans/week06-effects-preview.md](docs/plans/week06-effects-preview.md)）：豪華演出を 1 本通した。
  - リールの回転・ゴールド／レインボーの発光・ランクアップのバッジ。
  - 虹 2 マス以上・S 到達・大成長・ゴールのカットイン（専用の音つき）と紙吹雪・画面シェイク。
  - ライフステージの節目のデビューイベント（進行バーが光り、ログにカード）。
  - 30 歳の金枠リザルト（最終称号・★・30 年の振り返り）。
  - 演出は「演出スキップ ▶▶」・カットインのタップ・次の「回す」で飛ばせる。DB の変更はなし。
- 第 6 週の本体（変更計画書: [docs/plans/week06-slot-presentation.md](docs/plans/week06-slot-presentation.md)）：スロットの期待度演出。
  - ステップ 1 は実装済み：予告フラッシュ・ナビ・擬似連・ハートランプの先告知・昇格の後告知・PREMIUM。
  - ステップ 2 も実装・公開済み：前兆のオーラとチャンスゾーン、節目の特別ミッション（6・12・18・22 歳。2 回以内に達成で全ステータス +15）。
    - DB の変更あり（`20261223000000_chance_and_mission.sql`。Supabase で実行済み）。
    - バランスを再調整した（成長値の範囲・同世代モデル。ミッションの成功率は全体 4〜6 割）。
  - 仕上げに画面全体をダーク背景に刷新した（演出の発光が映えるように）。
  - ステップ 3 も実装済み：30 歳のリザルトの背景（★で 4 種）と決め台詞の吹き出し、結果の SNS シェア（𝕏・共有シート／コピー）、神引き（PREMIUM・S 到達）の回のシェア。DB の変更はなし。
- 第 7 週（変更計画書: [docs/plans/week07-stage-art-album.md](docs/plans/week07-stage-art-album.md)）：ステージ移行と発展ビュー、立ち絵・カットイン画像（フォールバックつき）、成長アルバム、41 億人ランキングを 4 ステップで入れる。
  - ステップ 1 は実装・公開済み：同世代の順位を「41 億人中」にした（モデルと★のしきい値を合わせ直し。DB の変更はなし）。
  - ステップ 2 も実装・公開済み：画面全体のステージ（年代 6 つ＋チャンス。背景とステージ名の札）、チャンスゾーンのシャッター、節目（6・12・16・18・22 歳）の光のカーテン、全画面の発展ビュー（確定ステージ ＞ 激アツ発展（×3）＞ ミッション決着。6 マスが「ドン！」と同時に止まる）。DB の変更はなし。
  - ステップ 4 も実装・公開済み：成長アルバム。「📖 アルバム」で終えた人生の一覧（称号・★・総合値・順位・いちばん輝いたステータス）と詳細（0〜30 歳の総合値のグラフ・2 歳ごとのストーリー・ゾーンとミッション・30 歳のランク）。DB の変更あり（`20261224000000_lives.sql`）。端末内で遊んでいるときも同じ形で残す。
  - ステップ 3 も実装・公開済み：女の子のイラストの組み込み。`src/assets/art/` に決まった名前の画像（立ち絵 6・カットイン・★5 のリザルト・任意 2）を置くと、年齢の帯の横・節目の帯・カットイン・発展ビュー・30 歳のリザルトに出る。ない画像・壊れた画像は絵文字。仕様は `src/assets/art/README.md`。DB の変更はなし。
- 第 8 週の前半（変更計画書: [docs/plans/week08-thrill-heroines.md](docs/plans/week08-thrill-heroines.md)）：ネタバレ防止・全画面の演出を絞る・マイナス成長（BAD）・★10 段階と 100 万人中・確変モード・ヒロイン 7 人とモンスター娘ルートを 6 ステップで入れる（6 ステップとも実装・公開済み）。
  - ステップ 6 は実装・公開済み：ヒロイン 7 人と隠しルート「モンスター娘」。人生を始めるとき（`newGame`。乱数は 8 個 → 10 個）に 7% でモンスター娘、残りは 6 人（green・pink・violet・silver・blonde・brown）から等しく 1 人（`src/domain/heroine.ts`。能力の差はなし）。絵は `src/assets/art/<ヒロインID>/` の 10 枚（シートから切り出した WebP）、ロゴは直下の `logo-jackpot`・`logo-premium`・`logo-goal`（大当たり・ゴールのカットインと PREMIUM の全画面の文字の代わり）。17 歳までの大当たり・PREMIUM のカットインは、その年代の立ち絵（`cutInArt`。カードは 18 歳から）。モンスター娘は 0 歳の全画面「👹 隠しルート解放!!」（タップ・回すで閉じる。専用の音 `monster`）とログ、ステージの札の横に「👹 モンスター娘ルート」、専用のストーリー 60 文・アクシデント 6 つ（`MONSTER_STORIES`・`MONSTER_ACCIDENTS`）、称号 10 段階（`MONSTER_TITLES`。★10 は『伝説の美モンスター女神』）と決め台詞、画像がないときは年代で進化する絵文字、アルバムの 👹・シェアの一行。DB は `20261225000000` の列（players.heroine・lives.heroine。ない記録は brown）。
  - ステップ 5 は実装・公開済み：確変（SUPER KAKUHEN）。突入・継続は結果の乱数で決めて保存する（`src/domain/kakuhen.ts`。PREMIUM も結果の側 `lastSpin.premium` に移した）。突入は PREMIUM（必ず）・虹 3 マス以上（1/2）・ミッション達成（1/6）、1 セット 3 回、セットの最後に継続の抽選 50%。確変中はゴールド 40%・レインボー 22%・BAD なし・前兆なし。抽選は「乱数が 1 − 確率 以上で当たり」（乱数 0 では当たらない）。画面は炎のステージ（確変 ＞ チャンス ＞ 年代）・「🔥 確変中 あと N 回」の帯・全画面の「確変突入!!」と「継続抽選… → 継続!! ／ 終了」（`KakuhenOverlay`。instant では出さない）・ログ・アルバムの 🔥。人生の約 36% が突入。★のしきい値と同世代モデルを合わせ直した。DB は `20261225000000` の列（players.kakuhen は残りの回数だけ。読み込むときにスピンの記録からセット・伸びを組み立て直す）。
  - ステップ 4 は実装・公開済み：★1〜★10 と同世代 100 万人中。★は 30 歳の総合値のしきい値で決める（`RESULT_TIERS`。第 8 週の仕上げで ★5 を頂点にした山なりに合わせ直した：★1 約 3.5%・★2 約 6%・★3 約 11%・★4 約 19%・★5 約 23%・★6 約 17%・★7 約 12%・★8 約 6%・★9 約 2%・★10 約 0.5%。タイムスリップ・覚醒ゾーンを入れたときに、最後の 30 歳の総合値で合わせ直した）。背景は ★1〜3 昼／4〜7 夕方／8 星空／9〜10 虹、`result-best` は ★8 以上（星空・虹・特別なイラストは約 9% のレア枠）。リザルトは ★5 個ずつ 2 段（★10 は虹色）、アルバムは「★7 / 10」。第 7 週に終えた人生は `starScale` 5 のまま「★4 / 5」「41億人中」で出す（`peerLabelOf`）。`start_new_cycle` は 9 引数版（`p_heroine` は次の人生のヒロイン）。DB の制約は star_scale ごと（★5 段階は 41 億位以内、★10 段階は 100 万位以内。`20261226000000_peer_million.sql`）。
  - ステップ 3 も実装・公開済み：マイナス成長。レアリティに BAD（1 マス 10%・ゾーンは 5%（はじめは 6%・3%。第 8 週の仕上げで増やした）・−5〜−15・倍率なし）。ステータスは 0 で止まる（`addStat`）。リールは黒×紫の「−9 BAD」、成長ログ・アルバムに年代 × ステータスのアクシデント（`accidentStory`）。ランクが下がることがあるので、ランクアップの判定は `isRankUp`。同世代モデルの伸びを 88 に。DB の変更はなし（gains の delta が負の数になる）。
  - ステップ 2 も実装・公開済み：画面全体が切り替わる演出を熱い回だけに絞った（シャッターは赤オーラのゾーンだけ、発展ビューは PREMIUM・×3 だけ。節目は光のカーテンをやめて、画面を止めない「デビュー帯」と背景のクロスフェード。ミッションの決着は帯とカード）。全スピンの約 52% → 約 6%。DB の変更はなし。
  - ステップ 1 は実装・公開済み：ネタバレ防止。総合値・順位と成長ログは、6 マスの停止・後告知・ミッションのボーナスまで終わった時刻（`revealTimeline` の `summary`）にまとめて更新する。それまでは回す前の値。スキップ・次の「回す」ですぐ更新。DB の変更はなし。

- 第 8 週の仕上げ：DB に接続できないときのエラー文を画面から外し（`console.warn` だけ）、`VITE_SUPABASE_URL` を origin にそろえた。カットイン・ロゴ・帯を 1.8〜2.6 秒の読める長さにした。
  - パチスロ風の溜め（予兆。`src/domain/buildup.ts`・`BuildupOverlay`）：「これは…？」の文字（画面は止めない）・急な暗転（スポットライト → 一瞬の無音 → ロゴが光る）・劇場のカーテン（閉まる → ロゴ・文字が浮かぶ → 開く）。
  - 熱さ（PREMIUM ＞ 30 歳のゴール ＞ 確変突入 ＞ 大当たりのカットイン ＞ 小当たり（ゴールド 2 マス以上）＞ なし）ごとの抽選表 `BUILDUP_TABLE`。PREMIUM は必ず暗転、30 歳のゴールの回は押した時には溜めない（止まってからタイムスリップ抽選）、確変突入はカーテン（「🔥 SUPER KAKUHEN」。開くと炎のステージ）か「これは…？」。ガセ（何もない回の溜め）は約 1.7%。溜めは全スピンの約 19%。
  - ロゴ・文字は本当の結果のときだけ（`buildup.test.ts` の 10 万回の抽選）。溜めは押した瞬間から 1.6〜2.4 秒（`BUILDUP_DURATION`）、明けてからプレミアム・シャッター・停止。instant では出さない。もう一度人生を始めてモンスター娘ルートになったときも、カーテン（「👹 ？？？」）のあとで全画面。タップ・「演出スキップ ▶▶」・次の「回す」で飛ばせる。DB の変更はなし。
  - 激熱パターンを追加（見せ方だけ。結果の抽選・バランスは変えていない）：
    - ステップアップ予告（青「おや…？」→ 緑「これは…？」→ 赤「激熱!!」→ 虹「鉄板!!」。赤以上は約 93% が大当たり・確変、虹は PREMIUM・確変突入だけ）。
    - PUSH!!（押すたびに枠が 白 → 青 → 緑 → 赤 → 虹。届いたらロゴがバウンドして飛び出す。2.5 秒放置で自動。大当たりは赤まで、確変突入は虹まで。時間割りは PUSH が終わってから組む）。
    - フリーズ（PREMIUM の 3 割。押しても音も画面も 2 秒止まり、虹の閃光のあと SUPER PREMIUM）。
    - 逆転復活（大当たり・確変突入の一部。ハズレ目（+??）で 6 マスが止まり、0.6 秒後にヒビと「まだ終わらない…！」→「RETURN」で回り直して本当の結果で一度に止まる。発展ビュー・後告知の回は使わない）。
    - 「これは…？」とステップアップの文字は 6 マスの真ん中に出す（特別ミッションのカードと重ならない）。溜めは全スピンの約 22.5%、ガセは約 3%。
  - 誘惑 VS 垢抜け（`BattleOverlay`。buildup の kind `battle`）：カーテン → 😈 誘惑と ✨ 垢抜け（立ち絵と対抗アクション）が対峙（誘惑と対抗アクションは年代ごとの 1 対 1 の組 `BATTLE_LINES` から出す）して押し合い → 決着。勝ち（大当たり・確変突入だけ）は「誘惑に打ち勝った！！ WIN」でロゴ、小当たりは引き分け、何もない回はまれに負け（ガセ）。
  - ★のしきい値を ★5 が頂点の山なりに合わせ直した（下の★の目安）。
  - リンクの OGP：`public/ogp.png`（1200×630）と index.html の og:* / twitter:*（summary_large_image・絶対 URL。`src/ogp.test.ts`）。
  - モンスター娘ルートの専用 BGM（`bgmTrackNotes('monster')`。ニ短調のオルゴールと揺れるベースの妖しい曲）。「👹 隠しルート解放!!」が出た瞬間から 30 歳のリザルトまで流し、炎のステージの間は速いアレンジ（`monster-kakuhen`）、確変が終わると戻る。アルバムを開いている間・ふつうのヒロインの人生は通常の曲。曲は `GameScreen` の `bgmTrackOf` で決めて `sound.setBgmTrack` で切り替える（0.3 秒のフェード。BGM が OFF のときは曲だけ覚えておく）。ステージは画面に出ているもので決めるので、曲で結果をばらさない。
  - 特別なイラスト（`result-best`）と星空・虹の背景は ★8 以上（約 9%）にした。
  - カーテンを段階制にした（`CurtainPlan`・`CURTAIN_TABLE`・`BATTLE_CURTAIN_TABLE`、時間割りは `curtainStepsOf`、画面は `CurtainOverlay`）：半分まで閉まってチラ見せ（1 秒）→ ガシャン！（0.4 秒）→ 幕の昇格（1 段 0.8 秒。赤 → 金 → 虹）→ 隙間から光が漏れて震える最終煽り（0.9 秒）→ 開いてロゴ（1.2 秒）。幕はうそをつかない：金は大当たり以上、虹は PREMIUM・確変突入（とモンスター娘ルート）だけ。幕の色が昇格する（赤 → 金 → 虹）のは誘惑 VS 垢抜けの前のカーテンと 30 歳のタイムスリップ抽選だけで、ふつうの大当たり・確変・PREMIUM のカーテンは最初から最後まで 1 色（`CURTAIN_TABLE`）。小当たり・何もない回のカーテンは半分で開き直すガセ。対決の前のカーテンも同じ段階で、開くと VS（金・虹なら勝ち確定）。PREMIUM の 2 割もカーテン。溜めの合計の出現率は変えていない（新しいカーテンの分は暗転・「これは…？」から回した）。
  - 6 マスの主役は「この回に増えた値」（+24 GOLD など。いちばん大きな文字）。ランクと累計値はその下の控えめなサブ表示。総合値の欄も、累計より「↑ +97」の増えた分を大きく出す。
  - レスポンシブ：縦の短いスマホ（幅 767px 以下・高さ 760px 以下）は `short:` の variant（index.css の `@custom-variant`）で余白と文字を詰める。「回す」は 6 マスのすぐ下、ミッションのカードはその下。タブレット（md）は `.cabinet` のアーケード筐体の枠（上下にランプ）で真ん中に引き締める。PC（lg 以上・幅 1024px〜）は 1 画面（100dvh・縦スクロールなし）の横広の筐体：上の段にタイトルとボタン、左の列に年齢・ステージ・横 1 列の 6 マス・大きな「回す」（ゴールは横 2 列のリザルト）、右の列にミッション・総合値と順位・成長ログ（枠の中だけスクロールして最新を見せる）。アルバムは一覧が 2 列、詳細は左に称号・ステータス・グラフ、右に 2 歳ごとの成長。縦の短い PC（高さ 820px 以下）は `lg-short:`、さらに短い PC（700px 以下。ツールバーを引いた 600〜700px の表示領域）は `lg-tiny:` で詰め、それでも入らないときは左の列の中だけスクロールできる（「もう一度人生を始める」が押せなくならない）。リザルトを出したら予告などのしるしと演出スキップは片づける。`Shell` の `columns` で 2 列にし、列の入れ物はスマホでは `contents`（今までどおり縦 1 列）。

- タイムスリップ抽選と覚醒ゾーン（変更計画は会話で合意。DB は `20261227000000_timeslip_awakening.sql`）：
  - 30 歳に初めて届いた回は、6 マスが止まって演出が終わってから（`TIME_SLIP_LEAD` 0.8 秒）カーテンが赤で閉まり「運命のタイムスリップ抽選…！」。色は結果の乱数で決めて保存してある（`src/domain/timeslip.ts`）：赤 約 67%（「タイムスリップならず…」→ ゴールのカットイン・紙吹雪とリザルト）／金 約 24%（赤 → 金に昇格。「⏳ TIME SLIP!! 6年前の24歳へ!!」・残り 3 回）／虹 約 9%（赤 → 金 → 虹。「🌈 MIRACLE TIME SLIP!! 10年前の20歳へ!!」・残り 5 回）。ステータス・ランク・得意・苦手はそのまま年齢だけ戻り、札の横に「⏳ TIME SLIP（24歳へ）」、成長ログ・アルバムに ⏳。1 人生 1 回まで（もう一度 30 歳に届いたら抽選なしでゴール）。戻ったあとはデビュー・特別ミッションを出さない。
  - 保存は 2 段：30 歳に届いたスピン（lastSpin.timeSlip つき）を `record_cycle_spin` で保存したら、すぐ戻った状態を `saveTimeSlip`（`apply_time_slip`）で保存する（画面はカーテンが開いてから戻す。スキップ・アルバム・次の操作でもすぐ反映）。間で閉じたら、次に開いたときに `boot` が戻った状態にする。人生を終えたかは `isFinished`（ゴールで、戻る抽選が残っていない）。
  - 覚醒ゾーン（`src/domain/awakening.ts`）：突入できる回（確変中・ゾーン中・30 歳以外）の 3%（全スピンの約 2.3%・人生の約 33%）。突入はスピンの結果で決めて保存し、次の「回す」で画面にヒビ（「ガシャン！」`glass`）→ 破片が飛び散る → 光とロゴ「⚡ 覚醒ゾーン突入!! ⚡ AWAKENING ZONE」（`awakening`。合わせて 3 秒 `AWAKENING_INTRO`。この回は溜めを出さない）。ロゴから稲妻のステージ（覚醒ゾーン ＞ 確変 ＞ チャンス ＞ 年代）・画面のふちの電光（`AwakeningFrame`）・「⚡ 覚醒ゾーン あと N 回」の帯と専用の BGM（`awakening`。0.3 秒のフェード、BGM OFF なら曲だけ覚える）。3 回の間はゴールド 40%・レインボー 20%・BAD なし・伸び ×1.2・前兆なし。終わる・30 歳・アルバム・始め直しで元の曲に戻る。タップ・「演出スキップ ▶▶」で飛ばせる。instant では割れる演出を出さない。
  - バランス（`npm run sim`）：成長値の範囲を下げ（ふつう 9〜15・ゴールド 20〜26・レインボー 32〜38）、★のしきい値と同世代モデル（伸び 89.1・ばらつき 17）を合わせ直した。30 歳の総合値の中央値は 赤 約 1,740／金 約 2,040／虹 約 2,230。溜めの抽選表も少し下げた（何もない回の暗転・対決、大当たりの PUSH）。
- 演出の出現率を下げた（演出が出るのがふつうに見えないように。見せ方だけで、結果の抽選・バランスは変えていない）：何かしらの演出が出るスピンは約 79% → 約 60%。予告フラッシュ 43% → 約 25%・擬似連 22% → 約 12%・注目ナビ 55% → 約 34%（`presentation.ts` の表）、溜め 17.5% → 約 12%（`BUILDUP_TABLE`：何もない回・小当たりは半分、大当たり・確変突入は 8 割、PREMIUM はそのまま。ガセは約 1.5%）。外れ寄りの回を中心に減らしたので、赤予告の信頼度は約 59% → 約 63%、擬似連 ×3 は約 65% → 約 82% に上がった。カットイン（約 17%）は結果のお祝いで、溜めの「大当たり」の判定にも使うのでそのまま。
- BAD（マイナス）のマスを増やした：1 マス 6% → 10%・チャンスゾーン 3% → 5%（`RARITY_ODDS`・`CHANCE_ODDS`）。BAD が出るスピンは約 24% → 約 37%、1 人生で約 4 マス → 約 7 マス。30 歳の総合値が下がるぶん、★のしきい値（`RESULT_TIERS`。★の割合は前と同じ山なり）と同世代モデル（伸び 89.1 → 83.5・ばらつき 17 → 18）を合わせ直した。30 歳の順位は中央値 約 6.4 万位・上位 10% 約 1,300 位・1 位 約 0.25%。
- マスの色は値で決める：+0〜9 青・+10〜19 赤（どちらも NORMAL）・+20〜29 ゴールド・+30 以上 虹・マイナスは BAD（`growth.ts` の `rarityOfDelta`・`toneOf`。表示は `StatPanel`・`DevelopView` の `data-tone`）。抽選したレアリティは値の範囲を決めるだけで、マスのレアリティは得意 ×1.5・苦手 ×0.7・覚醒 ×1.2 をかけた最後の値で決め直す（得意のゴールドは必ず虹、苦手の虹はゴールド）。なので虹の予告・先告知・「虹 2 マス」のカットイン・ミッション・確変突入（虹 3 マス）と色が必ず一致する。虹が増えすぎないよう、ふだんの確率を 虹 8% → 5%・ゴールド 22% → 25% にした（確変に入る人生 約 42%）。得意のステータスは崩れにくく、BAD で下がる量は半分（切り上げ。−3〜−8）。★のしきい値と同世代モデル（伸び 80.5・ばらつき 18.5）を合わせ直した（★5 が最頻の山なり・中央値 約 6 万位・1 位 約 0.3%）。
- バグる演出「システムバグ」（buildup の kind `glitch`。`BuildupOverlay`・index.css の `.glitch-*`・音 `glitch`）：画面がガクガク揺れて色がずれ、ノイズの横線と「ERROR」「システムに異常発生…」がちらつく（1.25 秒）→ 電源が落ちて真っ暗 →「REBOOT…」と読み込みのバー → 閃光とロゴ（合わせて 2.2 秒 `BUILDUP_DURATION.glitch`。明けてからリールが止まる）。大当たり（3%）・確変突入（8%）だけで、出たら当たり確定（ガセなし。全スピンの約 0.6%・10 人生に 1 回くらい。`buildup.test.ts` の 10 万回の抽選で保証）。抽選の順 `KIND_ORDER` の最後に置いたので、ほかの溜めの当たりの範囲は変わらない。PREMIUM の溜め（暗転・フリーズ・カーテン）はそのまま。視差効果を減らす設定では揺れ・ノイズ・閃光を出さない。タップ・「演出スキップ ▶▶」で飛ばせる。
- 演出ギャラリー：管理画面のタブ。演出 25 種（`src/demo/scenarios.ts` の `DEMO_SCENARIOS`：予告・擬似連・先告知・後告知・カットイン・溜め 8 種・確変突入と継続・PREMIUM・フリーズ・シャッター・ミッション・覚醒ゾーン・BAD・タイムスリップ金／虹・30 歳のゴール・モンスター娘）。選ぶと、見せるスピンの直前の状態をメモリの保存先（`createMemoryStorage`）に用意し、結果と演出の乱数を決まった並びにした本物の `GameScreen` を開く（「回す」で流れる。並びを使い切ったらふつうの乱数）。下の帯の「↺ もう一度」「◀ 一覧へ」。それぞれの並びで本当にその演出が出ることは `scenarios.test.ts` で確かめる（乱数の順番を変えたらシナリオも直す）。
- 管理者・お問い合わせ・メンテナンスモード（変更計画書: [docs/plans/week08-inquiries-maintenance.md](docs/plans/week08-inquiries-maintenance.md)。DB は `20261228000000_inquiries_maintenance.sql`）：
  - 管理者ログイン：画面下の「データ：」（メンテナンス中は画面下の「垢抜けスロット」）を 2 秒以内に 5 回タップ（隠しコマンド。見た目はただの文字）→ 管理者パスワード（`AdminLoginDialog`）。**照合も権限の確認もすべてサーバー**（`admin_login` が bcrypt で照合し、2 時間有効の通行証を返す。通行証は `App` のメモリだけに持ち、端末に保存しない。サーバーにはハッシュだけ）。失敗は 1 人 15 分に 5 回・全体で 1 時間に 50 回でロック。パスワードはリポジトリ・ドキュメントに書かない（利用者が SQL Editor で設定。docs/supabase-setup.md）。第 8 週に作った、ブラウザの中で照合する 8 桁のコードはやめた（ハッシュが本番のファイルに入っていて割り出せるため）。データベースにつながっていないときは管理画面に入れない。
  - 管理画面（`AdminScreen`）：タブ「✉ お問い合わせ」（未対応の件数のバッジ。一覧を未対応／返信済み／すべてで絞り込み、1 件ずつ返信を保存すると「返信済み」。`AdminInquiries`）・「📊 アクセス」（`AdminAccess`）・「🛠️ メンテナンス」（ON / OFF と利用者に出す文 1〜300 字）・「🎬 演出ギャラリー」。「◀ ゲームへ」（メンテナンス中でも管理者は動作確認できる）・「ログアウト」。通行証が切れていたらログインし直し（`AdminSessionExpiredError`）。
  - お問い合わせ（利用者）：成長ログの下と、30 歳のリザルトのシェアの並びの「✉ お問い合わせ・ご意見・ご要望」（`components/InquiryButton`。どちらも同じ画面と「●」：`useInquiryCenter`・`InquiryDialog`）。カテゴリ（不具合報告・ご要望・その他）・内容（必須・2000 字まで）・ニックネームや連絡先（任意・100 字まで）。送ったものの状態（未対応／返信済み）と運営からの返信が見られ、まだ見ていない返信があればボタンに「●」（見た返信の id は端末に `INQUIRY_SEEN_KEY`）。送るのはサーバーの関数（10 分に 3 件・1 日 20 件・全体で 1 時間に 200 件まで）。プレイヤー ID（匿名サインインの ID）を自動で記録する。データベースにつながっていないときは送れない。
- 👗 キャラ・テーマカラーの解放と 🎬 演出図鑑（変更計画は会話で合意。DB は `20261230000000_collections.sql`）：
  - 7 人（`src/domain/unlock.ts` の `CHARACTERS`。キャラと色は 1 組）：茶色のロング × ナチュラル・ローズ（はじめから・今までのピンク）／紫のボブ × エレガント・パープル（30 歳のゴールに 1 回）／緑の三つ編み × フレッシュ・ミント（𝕏・LINE・端末の共有シートでシェアして、外のアプリ・タブから戻ってきたとき。リザルトでも神引きでも。押しただけ・コピーでは解放しない。押してから 1 分以内に画面が隠れ（hidden）、戻って（visible）から 1.5 秒後に解放してお祝いをふわっと出す。共有シートを閉じたら待つのをやめる。`src/share/shareReturn.ts` の `useShareReturn`。visibilitychange を見るのはここだけ）／銀髪 × 青 × ロイヤル・ブルー（アプリとして開く。匿名サインインだけでアカウントのしくみがないので、ログインの代わり）／ピンクのツインテール × コーラルピンク（お問い合わせを 1 件送る）／金髪のツインテール × スターライト・プラチナ（演出図鑑 25 種をそろえる）／シークレット aurora × 虹色・オーロラゴールド（ほかの 6 人がそろう。新しいヒロインで、絵は `src/assets/art/aurora/` に置くまで絵文字）。
  - 人生のヒロインは着せ替えで選んでいる子（`newGame(rng, cycle, choice)`・`rollHeroine(rng, choice)`。乱数は今までどおり 2 個で、7% のモンスター娘ルートはどの子でも入る）。はじめは茶色の子だけなので、6 人がランダムに出るのは choice がないとき（演出ギャラリー）だけ。テーマカラーはすぐ、キャラは次の人生から。いまの人生が 0 歳（まだ回していない・モンスター娘でない）ならこの人生の子もすぐ変える（`GameRepository.saveHeroine`）。
  - テーマカラー：`Shell` の一番外の `[data-theme]`（index.css）でアクセントの `pink-100〜600` を差し替える（マスの色は変わらない）。オーロラは `.aurora-veil` のゆれる光も。演出ギャラリー・見返しの画面は `GameScreen` の `theme`。
  - 判定（`useCollection`・`src/CollectionCenter.tsx`）：開いたとき（アルバムの人生の数・いま終えている人生・アプリとして開いているか・モンスター娘ルート）、30 歳で人生を終えた回、シェアを押したとき、お問い合わせの数が分かったとき（`useInquiryCenter` の onCount）、回した回（`effectsOfSpin`）。新しく解放した子はお祝いの順番待ちに並び、回した演出がすべて終わって手が空いてから（instant ではカットインを閉じてから）1 つずつ出す（`UnlockDialog`：「🎉 新しいキャラ＆テーマカラーが解放されました！」「👗 今すぐ着せ替える」「あとで」・「ほかにも あと N 件」。シークレットは全画面で、虹の幕 → ？？？ → 幕が開いてオーロラの中から。instant・視差効果を減らす設定では最後の姿だけ）。出したらオートを止める。音は mission-success、シークレットは premium。
  - 保存は見た目だけのデータなので、画面をすぐ進めて保存は後ろで順に行う（失敗はコンソールだけ。次の保存で丸ごと書き直す）。読み込みに失敗したら、その間は保存しない（上書きして消さない）。端末内は `LOCAL_COLLECTION_KEY`。
  - アルバムのタブ「📖 人生」「👗 キャラ」（`CharacterBook`：解放 n/7、未解放は「？？？ 🔒」で押すと条件と進み具合「演出 18/25」「キャラ 5/6」）「🎬 演出図鑑」（`EffectBook`：演出ギャラリーと同じ 25 種・同じ順・同じ名前（`src/domain/effectBook.ts` の `EFFECT_BOOK`。`scenarios.test.ts` でそろっているか、それぞれのシナリオを遊ぶと図鑑に入るかを確かめる）。見たものは「▶ 見る」で、演出ギャラリーと同じしくみ（`DemoPlayer`。保存はメモリだけ）で見返す。App が `replay` で渡す）。見たかどうかはその回の演出の抽選で選ばれたか（高速オート・instant で画面に出なかった回も数える）。そろえるのは中央値 約 40 人生（25〜99 人生。いちばん最後に残りやすいのはフリーズ）。
- アクセスログ（`src/domain/access.ts`・`AdminAccess`。DB は `20261229000000_access_logs.sql`）：開いたときに 1 回だけ `log_visit`（端末の種類 スマホ／PC・アプリとして開いたか・どこから来たかのドメインだけ。IP アドレスや User-Agent の全文は残さない。`main.tsx` で `visit` を作って `App` に渡し、`backend.access.logVisit`。失敗は `console.warn` だけ。端末内では記録しない）。サーバーで、同じ人の 30 分以内の開き直しは数えない・全体で 1 分に 600 件まで・180 日より古い記録は消す。`access_logs` は RLS を有効にしてポリシー・権限なし（誰も直接読み書きできない）。管理画面のタブ「📊 アクセス」（`admin_access_stats`。直近 7・30・90 日、日本時間の日ごと）：合計のタイル（訪問数・訪問した人・新しく始めた人・回した回数・遊び切った人生）、日ごとの訪問数の棒グラフ（重ねると数・表でも見られる）、端末（スマホ・PC・アプリ）、どこから来たかの上位 5。訪問数はこの機能を入れた日から、新しく始めた人・回した回数・人生はそれまでの記録も数える。
- オートプレイ（`src/domain/autoplay.ts`・`AutoPlayBar`。DB の変更はなし）：「回す」の下の「▶ オート」（演出をぜんぶ見てから次を回す）・「⏩ 高速オート」（その回を演出なし（instant の時間割り）で回し、カットインなどの重ね表示もすぐ片づける）・「🔥で止める」（ON なら熱い回 `hotEventOf`：PREMIUM・確変突入・覚醒ゾーン突入の回・タイムスリップに当たった回でオートを止めて「〇〇！ オートを止めました」。その回の演出は最後まで見せる。設定は端末に `AUTO_STOP_HOT_KEY`、既定は OFF）。押すとすぐ 1 回目を回し、もう一度押すと止まる。前の回の演出が終わってから `AUTO_DELAY`（0.6 秒／高速 0.25 秒）で次を回す（`GameScreen` の effect。「回す」は ref で呼ぶ）。30 歳で人生を終えた・アルバム・お問い合わせ・📲 を開いた・保存に失敗したときに止まる。オートの状態は覚えない（次に開いたときは止まっている）。
- 画像のラグ対策：その人生のヒロインの絵とロゴを、すきま時間に先読みして decode しておく（`preloadUrlsOf`：ロゴ → 胸から上・カットイン・最高ランク → 立ち絵。ほかの子の絵は読まない。ブラウザを触るのは `src/art/preload.ts` だけ）。`vercel.json` で `/assets/` に `Cache-Control: public, max-age=31536000, immutable`（ファイル名に中身のハッシュが付くので、新しい版は名前が変わる）。
- 「📲 アプリとして保存」（PWA。DB の変更・新しいパッケージはなし）：上のボタンの並びの「📲」（`InstallCenter`）。Android の Chrome・PC の Chrome / Edge は、押すとブラウザの「インストールしますか？」（`beforeinstallprompt` を `main.tsx` の `createBrowserInstaller` で早めに受け取っておき、クリックの処理の中で `prompt()`）。iPhone・iPad（外から追加する仕組みがない）とそのほかのブラウザは、端末に合った追加の手順（`InstallGuideDialog`・`INSTALL_GUIDE`）。すでにアプリとして開いている（display-mode: standalone）・追加したあとは出さない。端末の見分けと押したときの動きは `src/domain/install.ts`、ブラウザを触るのは `src/install/installer.ts` だけ（`Installer`。テストでは偽物。`state()` は状態が変わらない間は同じオブジェクトを返す：useSyncExternalStore のため）。`public/manifest.webmanifest`（名前・全画面・テーマの色・アイコン）・`public/icons/`（192・512・maskable 512・iPhone 用 180。今は仮に、ピンクの子の胸から上の絵の顔のあたり。利用者が作ったら同じ名前で差し替える）・`public/sw.js`（何も覚えない・fetch も横取りしないサービスワーカー。本番だけ登録。古い版が残って更新されない、を起こさない）・index.html の manifest・apple-touch-icon・apple-mobile-web-app-*。ボタンの並び（アルバム・📲・効果音・BGM）が 1 行に入るよう、効果音・BGM はスマホと lg〜xl では名前を隠して「🔊 ON」「🎵 ON」（読み上げの名前は aria-label のまま）。
  - メンテナンスモード：`App` が起動したときと画面に戻ってきたとき（visibilitychange）に `app_settings` を読み、ON ならゲームの代わりに `MaintenanceScreen`（設定した文・「もう一度確かめる」）。画面だけの切り替えで、遊んでいる途中の保存は止めない。設定を読めないときは遊べるようにする（`console.warn` だけ）。管理者としてログイン中はメンテナンス中でもゲームを出す。
- LINE でシェア（DB の変更はなし）：30 歳のリザルトのシェアの並びを 3 つ（「𝕏 でシェア」「LINE で送る」「📤 共有・コピー」。375px では文字を少し小さく）に、神引きの「𝕏 シェア」の横に「LINE」。どちらも 𝕏 と同じ文面で、LINE の公式の送る画面を開く（スマホは LINE のアプリで送る相手を選ぶ、PC は LINE の Web の画面）。開くのは `sharer.open`（クリックの処理の中ですぐ）。
- 画像を増やした（利用者が作った絵。DB の変更はなし）：ロゴ 5 枚（`logo-kakuhen`・`logo-continue`・`logo-awakening`・`logo-timeslip`・`logo-mission`。確変突入の全画面とカーテンの SUPER KAKUHEN・継続!!・覚醒ゾーン突入・タイムスリップ・ミッション達成で、文字の代わりに出す）と、ヒロイン 7 人の演出用の胸から上の絵（`bust-1-child`〜`bust-5-adult` は年代ごと、`bust-6-special` は PREMIUM・確変の全画面と 17 歳までの PREMIUM のカットイン）。17 歳までのカットイン・発展ビュー・誘惑 VS 垢抜け・デビュー帯は胸から上の絵を枠いっぱいに出す（`bustArt`。なければ今までどおり立ち絵の切り抜き → 絵文字）。18 歳からのカットインはカードのまま、年齢の帯の横・リザルト・アルバムは全身の立ち絵のまま。仕様は `src/assets/art/README.md`。
- 本番公開後の改善（変更計画は会話で合意。DB は `20261231000000_monster_branch.sql`）。**ここに書いたことは、上の古い記述より優先する**：
  - いい目 ⇔ 演出の完全連動：いい目（大当たり級）は `src/domain/jackpot.ts` の `isJackpotSpin(before, after)` 1 か所で決める（PREMIUM・確変突入・虹 2 マス以上・S 到達・合計 +160 以上。覚醒ゾーン突入・タイムスリップの当たりは結果の側で必ず演出つき）。演出（予告・ナビ・擬似連・先告知・後告知・溜め・シャッター）は**いい目の回にだけ**出し、いい目の回は**必ず 1 つ以上**出す（ほかに何も選ばれなかったら予告フラッシュ `sureFlashTable`）。ガセはなし（`BUILDUP_TABLE` の small・cold は空、カーテンの半開きのガセ・対決の引き分け／負けは出ない）。シャッターは `shutterOf(zone, premium, jackpot)`。確変の判定の全画面は継続のときだけ（終了はログだけ）。タイムスリップ抽選のカーテンは金・虹に当たったときだけ（赤はそのままゴールのカットイン）。演出が出るスピンは約 60% → 約 22%（＝いい目の割合）。`presentation.test.ts` の 10 万回の抽選で「演出あり ⇔ いい目」を両方向に確かめる。ゴールド・虹 1 マスだけの回はマスの色だけで見せる。
  - モンスター娘ルートは 6 歳のデビューで分岐（`heroine.ts` の `MONSTER_BRANCH_TURN` = 3・`monsterBranchOf`・`branchedToMonster`）。turn 3 のスピンの 18 個目の乱数（30 歳のタイムスリップ抽選と同じ位置。turn 3 では使わない）で 7%。`rollHeroine` は乱数 2 個のまま、モンスター娘は返さない（人生のはじめ・0 歳は必ず選んでいる子）。分岐した回は、そのスピンの演出が終わるまでヒロインを伏せておき（`veiled`）、金 → 虹のカーテン → 「👹 隠しルート解放!!」とログ。伏せている間に「回す」を押したらログだけで明かす。分岐はオートを必ず止める。保存は `record_cycle_spin` の 18 引数版（`p_heroine`）。0 歳でモンスター娘の古い人生は、読み込むときに選んでいる子（はじめは茶色）に直す。
  - オートの「🎬 演出で止める」（`hotEventOf(before, after, fresh)`。設定の保存先は `AUTO_STOP_HOT_KEY` のまま）：PREMIUM・確変突入・覚醒ゾーン・タイムスリップ・モンスター娘・確変継続・大当たり（いい目）・演出図鑑に新しく入った演出で止まる。止める回は高速オートでも演出をぜんぶ（full の時間割りで）見せてから止める。
  - 起動の高速化：Supabase の応答を待たずに、前回の状態（`src/data/snapshot.ts`・`SNAPSHOT_KEY`。壊れていたら無視）か、なければ茶色の 0 歳をすぐ出し、裏で同期する（カテゴリ・コレクションとアルバム・ゲームを並列）。同期が終わるまで「回す」は「準備中…」で押せない（`locked`）、画面下は「同期中…」。メンテナンスの確認も待たない（確認中はゲームを locked で出し、ON ならメンテナンスの画面に替える）。管理画面は `lazy` で読み込む。index.html の Google Fonts は読み込みを止めない形にし、`#root` に読み込み中のスプラッシュ。先読みは茶色（いまの人生の子）と選んでいる子の絵だけ。

マイグレーションは `20261227000000_timeslip_awakening.sql` まで Supabase で実行済み（本番のプロジェクトでは `20261222000000_life_age.sql` の列の部分だけ後から実行した）。`20261228000000_inquiries_maintenance.sql` は、利用者が実行して管理者パスワードを設定してから push する。`20261229000000_access_logs.sql` は利用者が Supabase で実行してから push する。`20261230000000_collections.sql` は利用者が Supabase で実行してから push する。`20261231000000_monster_branch.sql` は利用者が Supabase で実行してから push する。`20261227000000_timeslip_awakening.sql` は利用者が Supabase で実行してから push する。新しいマイグレーションを足したときは、利用者が実行してから push する。第 5 週以降の予定は docs/plan.md。

## 技術構成

Vite + React 19 + TypeScript（strict）+ Tailwind CSS v4 + Supabase（PostgreSQL）+ Vitest + Testing Library。ホスティングは Vercel。

## コマンド

```bash
npm run dev        # 開発サーバー（http://localhost:5173）
npm run check      # 型検査 + lint + テスト（完了前に必須）
npm run test       # テストのみ
npm run build      # 本番ビルド（tsc + vite build）
npm run db:seed    # src/data/sampleData.ts から supabase/seed.sql を再生成
npm run sim        # バランス確認（30 歳ゴール時のランク・順位、年齢ごとの順位）
```

## ディレクトリと層の責務

```
src/
  domain/      純粋なドメインロジックと型。React・Supabase に依存しない（import 禁止）
    types.ts     StatId / Category / GameState / SpinRecord など層をまたぐ型。mapStatIds
    rank.ts      ランク G〜S としきい値
    growth.ts    成長ロール（レアリティ確率・成長値の範囲・得意苦手の倍率。BAD はマイナス・倍率なし・得意は半分）、マスのレアリティと色は最後の値で決める（rarityOfDelta・toneOf：青・赤・ゴールド・虹・BAD）、下限 0・上限 999 で足す addStat、表示用の formatDelta
    story.ts     いちばん伸びたステータス（topGainStat）と、年代ごとの成長ストーリー（lifeStory）、BAD のマスのアクシデント（accidentStory）
    life.ts      turn → 年齢・ライフステージ・ゴール（ageOf / toPeriod）。1 回転 = 2 歳、15 回で 30 歳ゴール。節目のデビュー（debutOf）
    effects.ts   カットインを出すかの判定と台詞（cutInOf。ゴール > S 到達 > 虹 2 マス以上 > 合計 +160 以上）
    buildup.ts   パチスロ風の溜め（「これは…？」・ステップアップ・暗転・カーテン・PUSH・フリーズ・逆転復活・システムバグ）。結果の熱さ（heatInputOf）から演出の乱数で選ぶ（buildupOf。乱数 3 個）。ロゴ・確定のしるしは本当の結果のときだけ
    presentation.ts  スロットの期待度演出の抽選（先に結果、あとから演出）。予告・ナビ・擬似連・先告知・後告知（プレミアムは結果の lastSpin.premium をそのまま出す）
    heroine.ts   ヒロイン 8 人の ID（シークレットの aurora を含む）・はじめの子 DEFAULT_CHARACTER（茶色）・抽選（rollHeroine。着せ替えで選んでいる子）・6 歳のモンスター娘ルートの分岐（monsterBranchOf・branchedToMonster。7%）・モンスター娘の絵文字と文言
    jackpot.ts   いい目（大当たり級）の判定 isJackpotSpin。演出はこの回にだけ、この回は必ず出す
    awakening.ts ⚡ 覚醒ゾーン（突入 nextAwakening・3 回・確率表 AWAKENING_ODDS・伸び ×1.2・画面に出してよいか awakeningShown）
    timeslip.ts  30 歳のタイムスリップ抽選（rollTimeSlip・1 人生 1 回の timeSlipOf・戻る turn slipTurnOf・applyTimeSlip・抽選のカーテン timeSlipCurtainOf・文字）
    kakuhen.ts   確変（突入・継続の抽選 nextKakuhen、その回の出来事 kakuhenEventOf、読み込むときの組み立て直し restoreKakuhen、PREMIUM の抽選の条件）
    chance.ts    前兆とチャンスゾーン（前兆に入る確率・オーラの色・ゾーンでのレアリティの確率表。rollChance / rarityOddsOf）
    album.ts     成長アルバム（LifeRecord・lifeRecordOf・30 歳から逆にたどる各年齢の軌跡 lifeTrack・並び albumOf）
    stage.ts     画面のステージ（stageOf・年代のステージ）、節目のデビュー帯で移るステージ（debutStageOf）、シャッターを出す回（shutterOf：赤オーラのゾーンで、いい目の回だけ）、発展ビューの種類（developOf：PREMIUM ＞ ×3）と決めの文字。画面全体が切り替わる演出は熱い回だけ（fullScreenOf。第 7 週の約 52% → 約 6%）
    mission.ts   特別ミッション（節目で発生・2 回以内の達成判定・ごほうび +15。settleMission / missionText）
    result.ts    30 歳のリザルト（総合値のしきい値で ★1〜★10 と最終称号 10 段階・振り返りのメッセージ・背景・決め台詞。resultOf / starsOf）
    art.ts       イラストのファイル名（ART_KEYS・LOGO_KEYS）、ヒロインごとのカタログ（ArtLibrary・catalogOf）、年代 → 立ち絵、年齢に合わせたカットイン、使う所 → 画像の候補（なければ次の候補 → 絵文字）、フォルダのファイルからライブラリ（catalogFromFiles）
    share.ts     シェアの文面（resultShareText / luckyShareText）と 𝕏 の投稿画面の URL（tweetUrlOf）・LINE で送る画面の URL（lineShareUrlOf：line.me/R/share?text=）
    ranking.ts   同世代 100 万人中の順位（正規分布モデル。第 7 週の 41 億人中は OLD_PEER_*。上側確率は erfc の近似で、1 位の近くでも精度が落ちない）
    simulate.ts  バランス確認用のシミュレーション（npm run sim・balance.test.ts）
    game.ts      newGame / canSpin / spin / applySpin / isGoal / restart（状態遷移）
    menu.ts      カテゴリの並べ替え・6 カテゴリそろっているかの検証
    admin.ts     管理画面の隠しコマンド（countAdminTap：2 秒以内に 5 回）。パスワードの照合はサーバー
    inquiry.ts   お問い合わせの型（カテゴリ・状態）・入力と返信の確認・まだ見ていない返信の数
    maintenance.ts  メンテナンスモードの設定の型・既定の文・文の確認
    access.ts    アクセスログ（この訪問 Visit・端末の種類・どこから来たかのドメイン・集計の型と合計・表示）
    unlock.ts    👗 キャラ・テーマカラーの解放（7 人の CHARACTERS・条件・進み具合 progressOf・新しく解放する子 newUnlocksOf・保存する Collection）
    effectBook.ts  🎬 演出図鑑（25 種の EFFECT_BOOK・その回に出会った演出 effectsOfSpin・人生の状態で分かる演出 effectsOfGame）
    random.ts    randomInt / pickOne
  data/        データ取得・保存。外部の値は必ずここで検証してからドメイン型にする
    backend.ts         Backend（カテゴリ取得 + ゲーム保存の組）。Supabase／端末内を環境変数で選ぶ
    menuRepository.ts  カテゴリと項目の取得
    supabaseSession.ts 匿名サインイン（ゲームの保存・管理者・お問い合わせで共有）
    settingsRepository.ts・adminRepository.ts・inquiryRepository.ts  メンテナンスの設定を読む／管理者のログインと操作（サーバーの関数。アクセスの集計 accessStats も）／お問い合わせを送る・自分の分を読む。端末内は「使えない」版
    accessRepository.ts・parseAccessStats.ts  開いたことを記録する（端末内は何もしない）／アクセスの集計の応答を検証して型にする
    collectionRepository.ts・parseCollection.ts  キャラの解放と演出図鑑の保存（Supabase の collections／localStorage）と検証
    parseInquiry.ts    お問い合わせの行を検証して型にする
    memoryStorage.ts   メモリだけの保存先（演出ギャラリー）
    snapshot.ts        起動をすぐ出すための前回の状態のキャッシュ（localStorage。読むときに検証し、壊れていたら無視）
    gameRepository.ts  ゲーム状態とアルバムの保存（Supabase 匿名サインイン／localStorage。端末内ではスピンの記録とアルバムも別のキーに残す）
    parseCategories.ts・parseGameState.ts・parseLife.ts  unknown を検証してドメイン型にする
    validate.ts        検証用の小さな関数
    sampleData.ts      初期データ（seed の元・DB 障害時の予備）
    seedSql.ts         seed SQL の生成
  audio/       効果音と BGM（音声ファイルは使わず Web Audio API のシンセ音）
    schedule.ts     いつ・どの高さの音を鳴らすか（Note[] を返す純粋関数。停止のタイミングは表示の遅延と共通）
    bgm.ts          ループ BGM の楽譜（Note[] を返す純粋関数。音量は効果音より小さく）。曲は 4 つ（BgmTrack：normal／monster＝モンスター娘ルート／monster-kakuhen＝その確変中のアレンジ／awakening＝覚醒ゾーン（テンポ 172 の Am–F–G–E））
    soundPlayer.ts  SoundPlayer インターフェース、Web Audio 版（効果音の間は BGM を下げる）、テスト用の無音版
    soundSetting.ts 効果音・BGM の ON / OFF の保存（localStorage）
  art/         artCatalog.ts：src/assets/art/ の画像を import.meta.glob で集める（URL だけ）。preload.ts：その人生のヒロインの絵とロゴをすきま時間に先読み
  assets/art/  イラストの置き場所：<ヒロインID>/ に 10 枚ずつ、直下にロゴ 3 つ（README.md に名前・縦横比・大きさ）。決まりにない名前・フォルダのファイルがあると artCatalog.test.ts が失敗する
  share/       シェアに使うブラウザの機能（sharer.ts：Sharer インターフェース。新しいタブ・共有シート・クリップボード。テストでは偽物に差し替える）。shareReturn.ts：シェアで外へ出て戻ってきたかの判定（純粋な状態遷移と useShareReturn）
  effects/     演出の時間割り（timeline.ts：いつ止めて、いつお祝いを出すか。シャッター・発展ビュー・デビュー帯の時刻、総合値と順位をまとめて更新する時刻 summary も。full / instant）と紙吹雪の配置（confetti.ts：シードから決まる）
  components/  表示用コンポーネント（props だけで描画。状態や DB に触れない）。Reel・BuildupOverlay（溜め）・AwakeningOverlay（画面が割れる突入・ゾーンのふちと帯）・TimeSlipOverlay（TIME SLIP のカットイン）・CutInOverlay・Confetti・ResultCard・HeartLamp・SpinMarks・PresentationOverlays・ChanceAura・MissionCard・MissionBanner・Stage（背景の層と札）・StageTransitions（シャッター・節目のデビュー帯）・DevelopView は演出用。AlbumView・LifeDetail・TotalChart はアルバムの画面。ArtImage はイラストか絵文字を出し分ける（読み込みに失敗したら onError で絵文字に。演出では `bustClassName` の枠で全身の立ち絵を肩から上だけに切り抜く（見せる割合は art.ts の `bustShowOf`）。年齢の帯の横・リザルト・アルバムは全身）
  InstallCenter.tsx「📲」のボタンと追加の手順。install/installer.ts はブラウザのインストールの仕組み（ここだけがブラウザを触る）
  App.tsx         メンテナンスか確かめて、ゲーム・メンテナンスの画面・管理画面を切り替える。隠しコマンドからの管理者ログイン（通行証はここのメモリだけ）。AdminScreen.tsx は管理画面（タブ）、AdminInquiries.tsx はそのお問い合わせ、AdminAccess.tsx はアクセスの集計、InquiryCenter.tsx は利用者の「✉」と画面。CollectionCenter.tsx は 👗 キャラの解放と 🎬 演出図鑑の状態（useCollection）。DemoScreen.tsx は演出ギャラリー（一覧と、選んだ演出の画面 DemoPlayer。演出図鑑の見返しでも使う）。demo/scenarios.ts は演出ごとの開始状態と乱数の並び
  GameScreen.tsx  画面全体。ゲームの状態を持つのはここだけ（App・DemoScreen は開いている画面だけを持つ）。backend・fallback・rng・sound・settingsStorage・animation・effectRng・sharer・art（画像のカタログ。テストでは画像あり／なしを差し替える）を props で受け取る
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
- 効果音は `SoundPlayer` インターフェース経由で鳴らす（`AudioContext` を直接触るのは `soundPlayer.ts` だけ）。ブラウザの自動再生制限があるので、`unlock()` は必ずクリックの処理の中（`await` より前）で呼ぶ。BGM は画面の最初のクリック（キャプチャ）か BGM ボタンで流し始める。曲の切り替えは `setBgmTrack`（同じ曲なら何もしない）。音の内容（音程・タイミング）を変えるときは `schedule.ts`・`bgm.ts` を直し、それぞれのテストで確かめる。BGM の 1 音は効果音の主な音より小さくする（`bgm.test.ts`）。
- シェアは `Sharer` インターフェース経由で行う（`window.open`・`navigator.share`・`navigator.clipboard` を直接触るのは `src/share/sharer.ts` だけ）。ポップアップ止めとクリップボードの制限があるので、開く・コピーはクリックの処理の中で、`await` の前に呼ぶ。文面は `src/domain/share.ts` の純粋関数で作る。
- 演出（リール・カットイン・紙吹雪など）は `GameScreen` が `revealTimeline` の時刻どおりにタイマーで進める。タイマーはスキップ・次のスピン・アンマウントで必ず片づける。`animation` は `full`（通常）／`instant`（待ちなし。自動テストと「視差効果を減らす」設定の利用者）。画面テストは `instant` で書き、時間の流れは偽のタイマー（`vi.useFakeTimers`）で `full` を確かめる。カットイン・紙吹雪のような画面全体に重ねる要素は、シェイク（transform）の影響を受けないよう `<main>` の外に置く。アニメーションは `src/index.css` の `@theme` に `--animate-*` として定義する（使われない `@keyframes` は出力されないので、変数から参照しないものは `@theme` の外に書く）。
- 期待度演出は「先に結果、あとから演出」。結果は `spin(state, rng)`（1 回 18 個＝`SPIN_DRAWS`：6 マス 12 個・前兆・オーラ・PREMIUM・確変・覚醒ゾーンの突入・30 歳のタイムスリップ抽選）、演出は結果を見て `presentationOf(before, after, effectRng)` と `buildupOf(heatInputOf(before, after), effectRng)` で選ぶ（別の乱数なので結果に影響しない）。PREMIUM と確変の突入・継続、覚醒ゾーンの突入、タイムスリップ抽選の色は結果の側で決める。演出はいい目（`isJackpotSpin`）の回にだけ出し、いい目の回は必ず 1 つ以上出す（ガセなし）。**確定演出（虹の予告・先告知・プレミアム・昇格で化けるマス・確変突入／継続）はうそをつかないこと**を `presentation.test.ts` の 10 万回の抽選で保証している。発展ビューも同じく `stage.test.ts` の 10 万回の抽選で、条件どおりにしか出ない（×3 なら必ず激アツ発展、発展の回は後告知なし）ことを確かめている。抽選表を変えたら `npm run sim` で出現率と信頼度を確かめる。画面テストでは `effectRng` を固定する（1 回のスピンで 26 個を決まった順に使う：presentationOf の 23 個 → 溜めの 3 個（種類・文字・段階）。instant でも使う）。溜めのロゴ・確定のしるし（虹のオーラ・虹の枠・フリーズ）も `buildup.test.ts` の 10 万回の抽選で、本当の結果のときだけ出ることを確かめている。
- 乱数は `Rng` 型の関数を引数で受け取る（テストで固定できるように）。`Math.random` を深い所で直接呼ばない。乱数を使う順番を変えるとテストの期待値が変わるので、変えるときはテストも直す。
- バランスの数値（ランクのしきい値・確率・成長値の範囲・倍率・時間の進み方・同世代モデル）は `rank.ts`・`growth.ts`・`game.ts`・`life.ts`・`ranking.ts` の定数にまとめる。**変えたら `npm run sim` で確認し、`balance.test.ts` の目標（30 歳のゴール時に中央値で A 以上 2〜3 個、得意は S、8 割以上のスピンでランクアップ、年代の節目ごとに順位が上がる、30 歳の順位は 100 万人中で中央値が数万〜十数万位・上位 10% は数千位以内・上位 0.5% は数十位以内・1 位は 0.1〜0.5%、★ は ★5 を頂点にした山なり（★5 が最頻・両端ほどレア） 等）を満たすこと。**

## コーディング規約

- TypeScript strict（`noUncheckedIndexedAccess`・`exactOptionalPropertyTypes` 有効）。`any` 禁止。`as` による型の握りつぶしや `!`（non-null assertion）は避け、ガードで絞り込む。
- 外部から来る値（Supabase の応答、localStorage 等）は `unknown` として受け、検証関数を通してからドメイン型にする。
- UI テキスト・コメント・テスト名は日本語。
- スタイルは Tailwind のユーティリティクラス。テーマ色・アニメーションは `src/index.css` の `@theme` に定義。
- 画面幅：スマホ 375〜430px で「回す」までスクロールなしで見えること（縦が短い端末は `short:`）。md 以上は `.cabinet` の筐体、lg 以上は 1 画面に収まる 2 列（縦が短い PC は `lg-short:`）。見た目を変えたら 375×667・430×932・768×1024・1280×720・1366×768・1440×900 で撮って確かめる（PC は縦スクロールが出ないこと）。
- 画面はダーク背景（[docs/plans/week06-dark-theme.md](docs/plans/week06-dark-theme.md)）。面は `night-950`（画面）・`night-900`（カード）・`night-800`（一段明るい面）、文字は `ink`（ふつう）・`ink-soft`（補足）、アクセントは 200〜400 番台の明るい色。淡い色の面は「色 / 15〜25%」にする。30 歳のリザルトのカードだけは明るい面のままで、中の文字は `plum-*` の濃い色。
- 新しい依存パッケージを追加する前に、必要性を説明して合意を取る。

## データベース（Supabase）

- テーブル: `categories`・`items`（お題。誰でも読み取りのみ）、`players`（1 ユーザー 1 行：cycle・turn・age・stats jsonb・strong・weak・chance（前兆 1〜4）・mission jsonb（進行中のミッション）・kakuhen（確変の残りの回数）・heroine（この人生のヒロイン）・awakening（覚醒ゾーンの残り 1〜3）・time_slip（この人生でタイムスリップした種類 gold／rainbow））、`spins`（スピンの記録：cycle・turn・age（スピンのあとの年齢）・gains jsonb・chance（ゾーンだった回）・mission_result・bonus・awakening（覚醒ゾーンの回）・lap（道のり：0＝1 回目・1＝タイムスリップのあと。`loop` は PL/pgSQL の予約語なので lap）・time_slip（30 歳に届いた回の抽選の色 red／gold／rainbow）。一意は (player_id, cycle, lap, turn)）、`lives`（成長アルバム：終えた人生 1 周 1 行。cycle・stats・strong・weak・title・stars・star_scale（5 か 10）・total・peer_rank（bigint。star_scale 5 は 41 億人中、10 は 100 万人中）・finished_at・heroine・time_slip。一意は (player_id, cycle)）。年齢はアプリが `turn × 2` で計算して保存し、読み込むときに一致を確かめる。第 3 週までの `players.boost`・`spins.action_item_id`・`action_status`・`boosted` は過去の記録として残っているが、今は使わない。items は第 4 週からゲームでは使っていない。
- 認証は **匿名サインイン**（ログイン画面なし）。`players.id = auth.uid()`。
- **全テーブルで RLS を有効にし、必要最小限のポリシーを書く。** players / spins は「自分の行だけ select / insert / update」、lives は「自分の行だけ select / insert」。delete ポリシーは作らない。
- キャラの解放と演出図鑑（`20261230000000`）：`collections`（1 人 1 行：player_id（既定 auth.uid()）・unlocked text[]・selected・seen_effects text[]・shared）。RLS は自分の行だけ select / insert / update（delete なし）。判定はアプリ、DB は保存だけ。ヒロインの制約に aurora を足した。
- アクセスログ（`20261229000000`）：`access_logs`（player_id・visited_at・device mobile／desktop・standalone・referrer（ドメインだけ））。RLS を有効にしてポリシー・権限なし。書くのは `log_visit`（security definer）、読むのは管理者の `admin_access_stats` だけ。
- お問い合わせとメンテナンス・管理者（`20261228000000`）：`inquiries`（player_id・category・body・contact・status open／replied・reply・created_at・replied_at。RLS は「自分の行だけ select」だけで、insert・update は誰にも許さない。送るのは `submit_inquiry`）、`app_settings`（1 行：maintenance・maintenance_message。誰でも select、変えるのは管理者の関数だけ）、`private` スキーマ（API から見えない：`admin_credentials` の bcrypt のハッシュ・`admin_sessions` の通行証の sha256・`admin_login_attempts`）。管理者の関数（`admin_login`・`admin_logout`・`admin_list_inquiries`・`admin_reply_inquiry`・`admin_set_maintenance`）は `security definer`・`set search_path = ''` で、中で `private.require_admin` が通行証（このサインインの人が発行した期限内のもの）を確かめる。
- 複数の表を同時に更新するときは Postgres 関数（`security invoker`・`set search_path = ''`）で 1 トランザクションにする（`record_cycle_spin`：周と turn による楽観的ロック／`apply_time_slip`：30 歳でまだタイムスリップしていないときだけ、戻った turn・年齢にする／`start_new_cycle`：周による楽観的ロック。終えた人生を lives に残してから次の周にする。称号・★・順位はアプリが計算して渡す）。ゲームのルール（ゴールの判定・年齢の計算など）は SQL に書かない。
- スキーマ変更は `supabase/migrations/` に新しいファイル（`YYYYMMDDHHMMSS_説明.sql`）を追加する。
- スロットの項目を変えるときは `src/data/sampleData.ts` を編集 → `npm run db:seed`。`seed.sql` がずれているとテストが失敗する。
- 手順の詳細: [docs/supabase-setup.md](docs/supabase-setup.md)

## 秘匿情報

- 接続情報は `.env.local`（gitignore 済み）と Vercel の環境変数にだけ置く。コードやドキュメントに実際の値を書かない。
- フロントエンドで使ってよいのは `VITE_SUPABASE_URL` と `VITE_SUPABASE_ANON_KEY` だけ。**`service_role` キーは絶対にフロントエンド・リポジトリに入れない。**
- 誤ってキーをコミットしたら、コミットを消すだけでなく Supabase でキーを再発行する。

## 動作確認

- `npm run check` が通ること。
- 画面下の小さな「データ：」表示で取得元（Supabase／端末保存）を確認できる。本番で **Supabase** になっていることが毎週の完了条件。DB に接続できなかったときは画面にエラー文を出さず、くわしい内容は開発者ツールのコンソール（`console.warn`）にだけ出す。`VITE_SUPABASE_URL` は末尾のスラッシュや `/rest/v1/` のような余分なパスがあっても、読み込むときに origin だけにそろえる（`normalizeSupabaseUrl`）。
- RLS は自動テストで確かめられないので、手動で確認して週次報告に書く（手順: docs/supabase-setup.md の 5 章）。
- 見た目の確認はヘッドレス Chrome のスクリーンショットでもできる（最小幅 512px のため、スマホ幅は 375px の iframe に入れて撮る）。
