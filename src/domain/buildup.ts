import { cutInKindOf } from './effects';
import { kakuhenEventOf, wins } from './kakuhen';
import { STAT_IDS, type GameState, type Rng } from './types';

/**
 * 溜め（予兆）の演出。熱い回でいきなり結果を出さず、リールが回っている間に「溜め」を作る。
 * 結果（spin）を見てから、演出の乱数（effectRng）で選ぶ（先に結果、あとから演出。結果には影響しない）。
 * - kore：「これは…？」のような文字が画面の下のほうに差し込まれる（画面は止めない）
 * - blackout：急に暗転してスポットライト。一瞬の無音のあと、ロゴが光って出る（ガセは何も出ずに明るく戻る）
 * - curtain：劇場のカーテンが左右から「ザッ！」と閉まり、ロゴや文字が浮かび上がって、開くと結果へ
 * ロゴ・文字（reveal）は本当の結果のときだけ出す（うそをつかない。buildup.test.ts の 10 万回の抽選で保証）
 */
export type BuildupKind = 'kore' | 'blackout' | 'curtain';

/** 溜めのあとに浮かび上がるもの（ロゴの種類か文字）。ガセ・PREMIUM（直後に PREMIUM の全画面が出る）は null */
export type BuildupReveal = { readonly logo: 'jackpot' | 'goal' } | { readonly title: string; readonly sub: string } | null;

export interface Buildup {
  readonly kind: BuildupKind;
  /** 溜めの間に出す文字（「これは…？」など） */
  readonly text: string;
  readonly reveal: BuildupReveal;
}

/** その回の熱さ（強い順）。premium：PREMIUM／goal：30 歳のゴール／kakuhen：確変突入／jackpot：大当たりのカットイン／small：小当たり／cold：それ以外 */
export type BuildupHeat = 'premium' | 'goal' | 'kakuhen' | 'jackpot' | 'small' | 'cold';

export interface HeatInput {
  readonly premium: boolean;
  readonly goal: boolean;
  /** この回で確変に突入するか（継続ではなく、新しく入るとき） */
  readonly kakuhenEnter: boolean;
  /** 大当たりのカットイン（虹 2 マス以上・S 到達・大成長）が出る回か */
  readonly jackpot: boolean;
  /** 小当たり（ゴールド 2 マス以上） */
  readonly small: boolean;
}

/** 回す前（before）と回したあと（after）の結果から、溜めを選ぶための材料。premium は結果の lastSpin.premium */
export function heatInputOf(before: GameState, after: GameState): HeatInput {
  const last = after.lastSpin;
  const cut = cutInKindOf(before, after);
  const golds = last === null ? 0 : STAT_IDS.filter((id) => last.gains[id].rarity === 'gold').length;
  return {
    premium: last?.premium ?? false,
    goal: cut?.kind === 'goal',
    kakuhenEnter: kakuhenEventOf(before, after)?.kind === 'enter',
    jackpot: cut !== null && cut.kind !== 'goal',
    small: golds >= SMALL_GOLDS,
  };
}

/** 小当たり：ゴールドがこのマス数以上 */
export const SMALL_GOLDS = 2;

export function heatOf(h: HeatInput): BuildupHeat {
  if (h.premium) return 'premium';
  if (h.goal) return 'goal';
  if (h.kakuhenEnter) return 'kakuhen';
  if (h.jackpot) return 'jackpot';
  if (h.small) return 'small';
  return 'cold';
}

/**
 * 熱さごとの溜めの出やすさ（1 回の抽選で、上から順に当たりを見る。合計が 1 を超えないこと）。
 * ガセ（cold の溜め）は少しだけ混ぜて期待感を出す。画面全体が切り替わる暗転・カーテンは熱い回が中心。
 * 目安（10 万回）：溜めは全スピンの約 19%（うち 30 歳のゴールのカーテンが約 7%）、ガセは約 1.7%。
 * ゴールの回を除くと、画面全体を覆う回は溜めで約 2 ポイント増える
 */
export const BUILDUP_TABLE: Readonly<Record<BuildupHeat, Readonly<Partial<Record<BuildupKind, number>>>>> = {
  premium: { blackout: 1 },
  goal: { curtain: 1 },
  kakuhen: { curtain: 0.65, kore: 0.35 },
  jackpot: { blackout: 0.1, kore: 0.3 },
  small: { kore: 0.06 },
  cold: { blackout: 0.01, kore: 0.03 },
};

/** 「これは…？」の文字（熱いほど「まさか…！？」が出やすい。どれも確定ではない） */
export const KORE_TEXTS = ['これは…？', 'なにかが起こる…？', 'まさか…！？'] as const;
const KORE_WEIGHTS: Readonly<Record<BuildupHeat, readonly [number, number, number]>> = {
  premium: [0.2, 0.3, 0.5],
  goal: [0.2, 0.3, 0.5],
  kakuhen: [0.2, 0.3, 0.5],
  jackpot: [0.2, 0.3, 0.5],
  small: [0.4, 0.4, 0.2],
  cold: [0.6, 0.35, 0.05],
};

/** 確変突入のカーテンに浮かび上がる文字 */
export const KAKUHEN_REVEAL = { title: '🔥 SUPER KAKUHEN', sub: '炎のステージへ…！' } as const;

/** 次の人生が隠しルート「モンスター娘」のとき、全画面の前に閉まるカーテン（人生の始まりは必ず出す） */
export const MONSTER_BUILDUP: Buildup = {
  kind: 'curtain',
  text: 'なにかが始まる…！？',
  reveal: { title: '👹 ？？？', sub: '封印が…とける…！' },
};

/** 溜めの抽選に使う演出の乱数の数（presentationOf の 23 個のあと） */
export const BUILDUP_DRAWS = 2;

/**
 * その回の溜め（なければ null）。乱数を必ず 2 個使う（演出の乱数の並びを固定するため）。
 * 抽選は「乱数が 1 − 確率 以上で当たり」（乱数 0 では確率 100% のものだけ当たる）
 */
export function buildupOf(h: HeatInput, rng: Rng): Buildup | null {
  const rKind = rng();
  const rText = rng();
  const heat = heatOf(h);
  const kind = pickKind(BUILDUP_TABLE[heat], rKind);
  if (kind === null) return null;
  return { kind, text: textOf(kind, heat, rText), reveal: revealOf(kind, heat) };
}

function pickKind(table: Readonly<Partial<Record<BuildupKind, number>>>, r: number): BuildupKind | null {
  // 当たりの範囲を 1 から下へ積み上げる（r が 1 − 累積 以上なら当たり）
  let total = 0;
  for (const kind of ['curtain', 'blackout', 'kore'] as const) {
    const rate = table[kind] ?? 0;
    if (rate <= 0) continue;
    total += rate;
    if (wins(r, Math.min(1, total))) return kind;
  }
  return null;
}

function textOf(kind: BuildupKind, heat: BuildupHeat, r: number): string {
  if (kind === 'blackout') return '……';
  if (kind === 'curtain') return heat === 'goal' ? '30年の集大成が…！' : 'なにかが始まる…！？';
  const [a, b] = KORE_WEIGHTS[heat];
  if (r < a) return KORE_TEXTS[0];
  if (r < a + b) return KORE_TEXTS[1];
  return KORE_TEXTS[2];
}

/** ロゴ・文字は本当の結果のときだけ。PREMIUM の暗転は、明けると PREMIUM の全画面（ロゴ）なので、ここでは出さない */
function revealOf(kind: BuildupKind, heat: BuildupHeat): BuildupReveal {
  if (kind === 'kore') return null;
  if (heat === 'goal') return { logo: 'goal' };
  if (heat === 'kakuhen') return KAKUHEN_REVEAL;
  if (heat === 'jackpot') return { logo: 'jackpot' };
  return null;
}

/** 画面全体を覆う溜め（暗転・カーテン）か。「これは…？」は画面を止めない */
export function isFullScreenBuildup(b: Buildup | null): boolean {
  return b !== null && b.kind !== 'kore';
}
