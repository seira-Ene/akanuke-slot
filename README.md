# 垢抜けスロット 🎰✨

0歳から30歳まで、垢抜け人生シミュレーション。6 つのステータスを育てる育成スロットです。

**▶ https://akanuke-slot.vercel.app**

スキンケア・ヘア・メイク・ファッション・ボディ・生活習慣の 6 つのステータスが、スロットを回すたびに成長します。1 回で 2 歳進み、15 回で 30 歳のゴールを迎えます。乳幼児・小学生・中高生・大学生・社会人と年代が進むにつれて、いちばん伸びたことが成長ログにストーリーとして残り、同世代 10,000 人中の順位も上がっていきます。レインボーや S ランク到達ではカットインと紙吹雪、小学校・中学・高校・大学・社会人の節目ではデビューイベント、30 歳では最終称号つきのリザルトが出ます。効果音と BGM は Web Audio API で作ったシンセ音です。

## 開発

```bash
npm install
cp .env.example .env.local   # Supabase の接続情報を書く（なくてもサンプルデータで動きます）
npm run dev
npm run check                # 型検査・lint・テスト
```

- 技術構成: Vite / React / TypeScript / Tailwind CSS / Supabase / Vitest / Vercel
- Supabase・Vercel の準備: [docs/supabase-setup.md](docs/supabase-setup.md)
- 制作計画: [docs/plan.md](docs/plan.md)
- 開発ルール: [CLAUDE.md](CLAUDE.md)
