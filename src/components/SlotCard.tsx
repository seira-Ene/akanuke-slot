import type { Category, MenuItem } from '../domain/types';

interface Props {
  category: Category;
  /** まだ回していなければ undefined */
  item: MenuItem | undefined;
  /** 回すたびに変わる値。結果の表示アニメーションを毎回やり直すために使う */
  spinKey: number;
}

/** スロット 1 枠。カテゴリ名と、出た垢抜けメニューを表示する */
export function SlotCard({ category, item, spinKey }: Props) {
  return (
    <li
      aria-label={`${category.name}のスロット`}
      className="flex min-h-32 flex-col rounded-2xl bg-white/90 p-3 shadow-[0_6px_18px_rgba(181,140,255,0.18)] ring-1 ring-pink-100"
    >
      <div className="flex items-center gap-1.5 text-xs font-extrabold text-plum-500">
        <span aria-hidden="true" className="text-lg">
          {category.emoji}
        </span>
        {category.name}
      </div>
      <div className="mt-2 flex flex-1 items-center justify-center rounded-xl bg-pink-50 px-2 py-3 text-center">
        {item ? (
          <p key={spinKey} className="animate-pop text-sm leading-snug font-extrabold text-plum-900">
            {item.title}
          </p>
        ) : (
          <p className="text-2xl font-extrabold tracking-widest text-pink-200" aria-label="未抽選">
            ？？？
          </p>
        )}
      </div>
    </li>
  );
}
