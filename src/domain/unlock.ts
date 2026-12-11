import { EFFECT_IDS, isEffectId, type EffectId } from './effectBook';
import { isHeroineId, type CharacterId } from './heroine';

/**
 * キャラ・テーマカラーの解放（👗 着せ替え）。
 * はじめは茶色のロング（ナチュラル・ローズ）だけ。条件を満たすとキャラとテーマカラーが 1 組ずつ解放され、
 * 6 人そろうとシークレットキャラ（オーロラ）が解放される。
 * 選んだキャラは次の人生から（その人生がまだ 0 歳ならすぐ）、テーマカラーはすぐ変わる。
 * 解放の状態は DB（collections）か端末（localStorage）に保存する（collectionRepository.ts）
 */

/** 解放の条件 */
export type UnlockCondition = 'start' | 'goal' | 'share' | 'app' | 'inquiry' | 'effects' | 'all';

export interface CharacterDef {
  readonly id: CharacterId;
  /** テーマカラーの名前 */
  readonly theme: string;
  /** キャラのタイプ */
  readonly persona: string;
  /** 見た目（絵の説明） */
  readonly look: string;
  readonly condition: UnlockCondition;
  /** 解放の条件の説明（未解放のカードを押すと出る） */
  readonly hint: string;
  /** テーマカラーの見本（濃い・ふつう・淡い） */
  readonly swatch: readonly [string, string, string];
}

/** はじめから選べる子 */
const FIRST: CharacterDef = {
  id: 'brown',
  theme: 'ナチュラル・ローズ',
  persona: 'はじまりの女の子',
  look: '茶色のロング',
  condition: 'start',
  hint: 'はじめから選べます',
  swatch: ['#db2777', '#f472b6', '#fbcfe8'],
};

/** 一覧の並び（解放していく順） */
export const CHARACTERS: readonly CharacterDef[] = [
  FIRST,
  {
    id: 'violet',
    theme: 'エレガント・パープル',
    persona: '大人びたお姉さん系',
    look: '紫のボブ',
    condition: 'goal',
    hint: '30 歳のゴールに 1 回たどり着くと解放！',
    swatch: ['#7c3aed', '#a78bfa', '#ddd6fe'],
  },
  {
    id: 'green',
    theme: 'フレッシュ・ミント',
    persona: 'インフルエンサー系',
    look: '緑の三つ編み',
    condition: 'share',
    hint: '結果や神引きを 𝕏・LINE・共有／コピーでシェアすると解放！',
    swatch: ['#059669', '#34d399', '#a7f3d0'],
  },
  {
    id: 'silver',
    theme: 'ロイヤル・ブルー',
    persona: 'クール＆知的系',
    look: '銀髪 × 青',
    condition: 'app',
    hint: '「📲」でホーム画面・デスクトップに追加して、アプリとして開くと解放！',
    swatch: ['#2563eb', '#60a5fa', '#bfdbfe'],
  },
  {
    id: 'pink',
    theme: 'コーラルピンク',
    persona: 'サポーター限定・開発応援ありがとう記念',
    look: 'ピンクのツインテール',
    condition: 'inquiry',
    hint: '「✉ お問い合わせ・ご意見・ご要望」から 1 件送ると解放！',
    swatch: ['#e8553e', '#fb8a72', '#fed0c4'],
  },
  {
    id: 'blonde',
    theme: 'スターライト・プラチナ',
    persona: '伝説の垢抜けマスター系',
    look: '金髪のツインテール',
    condition: 'effects',
    hint: 'アルバムの「🎬 演出図鑑」の演出をすべて集めると解放！',
    swatch: ['#0e7490', '#67e8f9', '#e0f2fe'],
  },
  {
    id: 'aurora',
    theme: '虹色・オーロラゴールド',
    persona: 'グランドフィナーレの最高レア',
    look: 'オーロラをまとう女の子',
    condition: 'all',
    hint: 'ほかのキャラを全員集めると解放！',
    swatch: ['#d97706', '#fbbf24', '#a5f3fc'],
  },
];

export const SECRET_CHARACTER: CharacterId = 'aurora';

export function characterOf(id: CharacterId): CharacterDef {
  return CHARACTERS.find((c) => c.id === id) ?? FIRST;
}

export function isCharacterId(v: unknown): v is CharacterId {
  return isHeroineId(v) && v !== 'monster';
}

/** 保存する解放の状態 */
export interface Collection {
  /** 解放したキャラ（一覧の並び） */
  readonly unlocked: readonly CharacterId[];
  /** 着せ替えで選んでいるキャラ（次の人生のヒロインとテーマカラー） */
  readonly selected: CharacterId;
  /** 演出図鑑で見た演出（図鑑の並び） */
  readonly seenEffects: readonly EffectId[];
  /** シェアのボタンを押したことがある */
  readonly shared: boolean;
}

export const INITIAL_COLLECTION: Collection = { unlocked: [FIRST.id], selected: FIRST.id, seenEffects: [], shared: false };

/** 解放の判定に使う事実（保存しているもの・その場で分かるもの） */
export interface UnlockFacts {
  /** 30 歳で終えた人生の数（アルバム＋いま終えている人生） */
  readonly goals: number;
  readonly shared: boolean;
  /** アプリとして開いている（ホーム画面・デスクトップから） */
  readonly app: boolean;
  /** 送ったお問い合わせの数 */
  readonly inquiries: number;
  readonly seenEffects: number;
}

/** 条件の進み具合（未解放のカードに出す） */
export interface Progress {
  readonly done: number;
  readonly total: number;
  /** 「演出 18/25」のような表示 */
  readonly label: string;
}

const NORMAL_COUNT = CHARACTERS.length - 1;

/** 条件の進み具合（others：シークレット以外で解放したキャラの数） */
export function progressOf(condition: UnlockCondition, facts: UnlockFacts, others: number): Progress {
  const once = (n: number, what: string): Progress => ({ done: Math.min(1, n), total: 1, label: `${what} ${Math.min(1, n)}/1` });
  const flag = (b: boolean): Progress => ({ done: b ? 1 : 0, total: 1, label: b ? '達成' : '未達成' });
  switch (condition) {
    case 'start':
      return { done: 1, total: 1, label: '達成' };
    case 'goal':
      return once(facts.goals, '30 歳のゴール');
    case 'share':
      return flag(facts.shared);
    case 'app':
      return flag(facts.app);
    case 'inquiry':
      return once(facts.inquiries, '送信');
    case 'effects': {
      const done = Math.min(EFFECT_IDS.length, facts.seenEffects);
      return { done, total: EFFECT_IDS.length, label: `演出 ${done}/${EFFECT_IDS.length}` };
    }
    case 'all': {
      const done = Math.min(NORMAL_COUNT, others);
      return { done, total: NORMAL_COUNT, label: `キャラ ${done}/${NORMAL_COUNT}` };
    }
  }
}

/**
 * 新しく解放するキャラ（一覧の並び。シークレットはほかの 6 人がそろったときだけ、いちばん最後）。
 * すでに解放したキャラは消さない
 */
export function newUnlocksOf(unlocked: readonly CharacterId[], facts: UnlockFacts): CharacterId[] {
  const have = new Set(unlocked);
  const fresh: CharacterId[] = [];
  for (const c of CHARACTERS) {
    if (have.has(c.id) || c.condition === 'all') continue;
    const p = progressOf(c.condition, facts, 0);
    if (p.done >= p.total) fresh.push(c.id);
  }
  const others = CHARACTERS.filter((c) => c.condition !== 'all' && (have.has(c.id) || fresh.includes(c.id))).length;
  if (!have.has(SECRET_CHARACTER) && others >= NORMAL_COUNT) fresh.push(SECRET_CHARACTER);
  return fresh;
}

/** 解放したキャラを一覧の並びで足す */
export function withUnlocked(c: Collection, more: readonly CharacterId[]): Collection {
  const all = new Set([...c.unlocked, ...more]);
  return { ...c, unlocked: CHARACTERS.filter((d) => all.has(d.id)).map((d) => d.id) };
}

/** シークレット以外で解放したキャラの数 */
export function othersUnlocked(unlocked: readonly CharacterId[]): number {
  return CHARACTERS.filter((c) => c.condition !== 'all' && unlocked.includes(c.id)).length;
}

/** 着せ替え（解放していないキャラは選べない） */
export function selectCharacter(c: Collection, id: CharacterId): Collection {
  if (!c.unlocked.includes(id)) throw new Error('まだ解放していないキャラです');
  return { ...c, selected: id };
}

/** 保存したものを読むときの確認（知らないキャラ・演出は捨てる。選んでいるキャラが未解放なら最初の子） */
export function normalizeCollection(raw: { unlocked: readonly unknown[]; selected: unknown; seenEffects: readonly unknown[]; shared: boolean }): Collection {
  const unlocked = CHARACTERS.filter((c) => c.condition === 'start' || raw.unlocked.includes(c.id)).map((c) => c.id);
  const seen = new Set(raw.seenEffects.filter(isEffectId));
  const selected = isCharacterId(raw.selected) && unlocked.includes(raw.selected) ? raw.selected : FIRST.id;
  return { unlocked, selected, seenEffects: EFFECT_IDS.filter((id) => seen.has(id)), shared: raw.shared };
}
