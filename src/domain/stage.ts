import { ageOf, debutOf, lifeStageOf, type LifeStageName } from './life';
import { NO_PRESENTATION, type Presentation } from './presentation';
import { STAT_IDS, type MissionResult, type SpinGains } from './types';

/**
 * 画面全体の「ステージ」（背景のテーマとステージ名の札）と、全画面の発展ビュー。
 * どちらも状態と演出の抽選結果から決まる純粋関数で、保存はしない。
 */

/** 年代のステージ 6 つと、チャンスゾーンの特別ステージ */
export type StageId = 'cradle' | 'school' | 'afterschool' | 'youth' | 'campus' | 'city' | 'chance';

export interface StageInfo {
  /** 表示名（ステージ名の札・光のカーテン）。名前はすべてオリジナル */
  readonly name: string;
  readonly emoji: string;
}

export const STAGES: Readonly<Record<StageId, StageInfo>> = {
  cradle: { name: 'ゆりかごステージ', emoji: '🍼' },
  school: { name: 'ランドセルステージ', emoji: '🎒' },
  afterschool: { name: '放課後ステージ', emoji: '📚' },
  youth: { name: '青春きらめきステージ', emoji: '🏫' },
  campus: { name: 'キャンパスステージ', emoji: '🎓' },
  city: { name: 'シティナイトステージ', emoji: '💼' },
  chance: { name: '垢抜けチャンスステージ', emoji: '✨' },
};

const STAGE_OF_LIFE: Readonly<Record<LifeStageName, Exclude<StageId, 'chance'>>> = {
  乳幼児: 'cradle',
  小学生: 'school',
  中学生: 'afterschool',
  高校生: 'youth',
  大学生: 'campus',
  社会人: 'city',
};

/** 札に出す文字（例「🎒 ランドセルステージ」「✨ 垢抜けチャンスステージ ✨」） */
export function stageLabel(id: StageId): string {
  const s = STAGES[id];
  return id === 'chance' ? `${s.emoji} ${s.name} ${s.emoji}` : `${s.emoji} ${s.name}`;
}

/** その回数（turn）の年代のステージ */
export function lifeStageIdOf(turn: number): Exclude<StageId, 'chance'> {
  return STAGE_OF_LIFE[lifeStageOf(ageOf(turn)).name];
}

/** 画面のステージ。チャンスゾーンで回している間は特別ステージ、それ以外は年代のステージ */
export function stageOf(turn: number, zone: boolean): StageId {
  return zone ? 'chance' : lifeStageIdOf(turn);
}

/** 光のカーテンで移る先のステージ（年代の節目を迎えた回だけ。30 歳のゴールの回は出さない） */
export function curtainOf(beforeTurn: number, afterTurn: number): Exclude<StageId, 'chance'> | null {
  return debutOf(beforeTurn, afterTurn) === null ? null : lifeStageIdOf(afterTurn);
}

/** 全画面の発展ビューの種類。premium：確定ステージ／hot：激アツ発展／mission：ミッション決着 */
export type DevelopKind = 'premium' | 'hot' | 'mission';

export const DEVELOP_TITLES: Readonly<Record<DevelopKind, string>> = {
  premium: '👑 PREMIUM STAGE',
  hot: '🔥 激アツ発展!!',
  mission: '⚔️ ミッション決着!!',
};

/**
 * その回に出す発展ビュー（1 回に 1 つ。確定ステージ ＞ 激アツ発展 ＞ ミッション決着）。
 * うそをつかない：確定ステージは PREMIUM の回だけ、激アツ発展は擬似連 ×3 まで続いた回は必ず、ミッション決着は成否が決まった回だけ
 */
export function developOf(p: Presentation, missionResult: MissionResult | null): DevelopKind | null {
  if (p.premium) return 'premium';
  if (p.pseudo === 3) return 'hot';
  if (missionResult !== null) return 'mission';
  return null;
}

/** 発展ビューの回の演出：後告知（化けるマス）は使わない。結果はビューの中で本当のレアリティで一度に出す */
export function withDevelop(p: Presentation, develop: DevelopKind | null): Presentation {
  return develop === null ? p : { ...p, disguise: NO_PRESENTATION.disguise };
}

/** 発展ビューの最後の決めの文字 */
export function developFinish(kind: DevelopKind, gains: SpinGains, missionResult: MissionResult | null, bonus: number): string {
  if (kind === 'premium') return '確定!!';
  if (kind === 'mission') return missionResult === 'success' ? `🎉 達成!! 全ステータス +${bonus}` : 'ミッション失敗…';
  const rainbows = STAT_IDS.filter((id) => gains[id].rarity === 'rainbow').length;
  if (rainbows > 0) return `虹×${rainbows}!!`;
  const golds = STAT_IDS.filter((id) => gains[id].rarity === 'gold').length;
  return golds > 0 ? `GOLD×${golds} ラッシュ!` : 'チャンス!';
}
