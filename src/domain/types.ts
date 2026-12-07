/** アプリ全体で使うドメインの型。UI・データ層はこの型だけを介してやり取りする。 */

/** カテゴリ ID（例: "skincare"）。DB の categories.id と同じ値。 */
export type CategoryId = string;

/** スロットに出てくる「垢抜けメニュー」の 1 項目 */
export interface MenuItem {
  readonly id: number;
  readonly title: string;
}

/** スロット 1 枠ぶんのカテゴリと、その中の候補項目 */
export interface Category {
  readonly id: CategoryId;
  readonly name: string;
  readonly emoji: string;
  /** 画面に並べる順番（小さいほど左上） */
  readonly sortOrder: number;
  readonly items: readonly MenuItem[];
}

/** スロットを回した結果（1 枠ぶん） */
export interface SlotResult {
  readonly category: Category;
  readonly item: MenuItem;
}

/** 0 以上 1 未満の数を返す乱数関数。テストでは固定値を返す関数を渡す。 */
export type Rng = () => number;
