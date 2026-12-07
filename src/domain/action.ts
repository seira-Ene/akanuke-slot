import { pickOne } from './random';
import type { Category, RealAction, Rng, SpinGains, StatId } from './types';

/** いちばん伸びたステータス。同点なら order（表示順）で先のもの */
export function topGainStat(gains: SpinGains, order: readonly StatId[]): StatId {
  let best: StatId | null = null;
  for (const id of order) {
    if (best === null || gains[id].delta > gains[best].delta) best = id;
  }
  if (best === null) throw new Error('ステータスの順番が空です');
  return best;
}

/** いちばん伸びたカテゴリの項目から、今日のリアル垢抜けアクションを 1 つ選ぶ */
export function pickAction(gains: SpinGains, categories: readonly Category[], rng: Rng): RealAction {
  const statId = topGainStat(
    gains,
    categories.map((c) => c.id),
  );
  const category = categories.find((c) => c.id === statId);
  if (!category) throw new Error(`カテゴリ「${statId}」が見つかりません`);
  if (category.items.length === 0) throw new Error(`カテゴリ「${category.name}」に項目がありません`);
  const item = pickOne(category.items, rng);
  return { itemId: item.id, statId, title: item.title, status: 'pending' };
}
