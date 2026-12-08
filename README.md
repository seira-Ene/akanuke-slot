# 垢抜けスロット 🎰✨

回して、育てて、4年で垢抜ける。6 つのステータスを育てる育成スロットです。

**▶ https://akanuke-slot.vercel.app**

スキンケア・ヘア・メイク・ファッション・ボディ・生活習慣の 6 つのステータスが、スロットを回すたびに成長します。1 回で 1 年進み、4 回で卒業します。その年いちばん伸びたことは成長ログにストーリーとして残り、同世代 10,000 人中の順位も上がっていきます。効果音と BGM は Web Audio API で作ったシンセ音です。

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
