# 垢抜けスロット 🎰✨

6 つのスロットを回して、今日の垢抜けメニューを決めよう。

**▶ https://akanuke-slot.vercel.app**

スキンケア・ヘア・メイク・ファッション・ボディ・生活習慣の 6 カテゴリから 1 つずつ、今日やることがランダムに決まります。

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
