import { BUILDUP_DRAWS } from '../domain/buildup';
import { newGame, SPIN_DRAWS, spin } from '../domain/game';
import type { GameState, Rng } from '../domain/types';

/**
 * 演出ギャラリー（メンテナンス）のシナリオ。
 * 演出ごとに「開始状態（新しい人生の乱数と、下準備のスピン）」と「見せるスピンの結果の乱数・演出の乱数」を決めておき、
 * 本物の GameScreen を開いて「回す」を押すと、その演出が最初から最後まで流れる。
 * 乱数の並びを使い切ったあとは、ふつうの乱数（fallback）に戻る。保存はメモリだけ（本当の人生・DB には触れない）。
 * それぞれの並びで本当にその演出が出ることは scenarios.test.ts で確かめている（乱数の順番を変えたらここも直す）。
 */

/** 新しい人生で使う結果の乱数の数（初期値 6・得意・苦手・ヒロイン 2） */
export const LIFE_DRAWS = 10;
/** 新しい人生の中の位置：モンスター娘ルートの抽選（1 − 7% 以上で当たり） */
const MONSTER_DRAW = 8;
/** 1 回のスピンの中の位置（6 マスは 0〜11：マスごとに レアリティ → 値） */
const ENTRY_DRAW = 12;
const LEVEL_DRAW = 13;
const PREMIUM_DRAW = 14;
const KAKUHEN_DRAW = 15;
const AWAKENING_DRAW = 16;
const SLIP_DRAW = 17;
/** 演出の乱数の数：presentationOf の 23 個（プレミアム・先告知・後告知・化け 12 個・予告・擬似連・ナビ 6 個）＋ 溜めの 3 個 */
export const EFFECT_DRAWS = 23 + BUILDUP_DRAWS;

export interface DemoScenario {
  readonly id: string;
  readonly emoji: string;
  readonly label: string;
  /** 一覧に出す説明（何が起きるか） */
  readonly note: string;
  /** 新しい人生の結果の乱数（10 個） */
  readonly life: readonly number[];
  /** 下準備のスピン（結果の乱数 18 個ずつ）。見せるスピンの直前の状態まで進めておく */
  readonly warmups: readonly (readonly number[])[];
  /** 見せるスピンの結果の乱数（18 個） */
  readonly spin: readonly number[];
  /** 見せるスピンの演出の乱数（26 個） */
  readonly effect: readonly number[];
  /** 保存を用意せず、画面を開いたときに人生を作る（モンスター娘ルートの解放は、人生を作ったときに出る） */
  readonly fresh?: boolean;
}

/**
 * 1 回のスピンの結果の乱数（18 個）。既定は全マスで虹を引く（値は範囲の最小）。
 * 前兆には入らない（入る乱数は小さいほうなので 0.99）。over で位置ごとに変える
 */
export function spinDraws(over: Readonly<Record<number, number>> = {}): number[] {
  return Array.from({ length: SPIN_DRAWS }, (_, k) => over[k] ?? (k === ENTRY_DRAW ? 0.99 : 0));
}

/** 演出の乱数（26 個）。既定は「静か」：先告知・後告知・擬似連・ナビ・溜めなし、予告は表のいちばん弱いもの */
export interface EffectRolls {
  readonly lamp?: number;
  readonly promote?: number;
  readonly disguise?: readonly number[];
  readonly flash?: number;
  readonly pseudo?: number;
  readonly navi?: number;
  readonly buildup?: number;
  readonly buildupText?: number;
  readonly buildupLevel?: number;
}

export function effectDraws(r: EffectRolls = {}): number[] {
  return [
    0.99,
    r.lamp ?? 0.99,
    r.promote ?? 0.99,
    ...(r.disguise ?? Array<number>(12).fill(0.99)),
    r.flash ?? 0,
    r.pseudo ?? 0,
    ...Array<number>(6).fill(r.navi ?? 0),
    r.buildup ?? 0,
    r.buildupText ?? 0,
    r.buildupLevel ?? 0,
  ];
}

/** 新しい人生：全ステータス 10、得意はファッション・苦手はメイク、ふつうのヒロイン */
const LIFE = Array<number>(LIFE_DRAWS).fill(0.5);
/** 下準備：0 歳から n 回、全マス虹で回す（前兆・確変・覚醒ゾーンには入らない） */
const plainWarmups = (n: number) => Array.from({ length: n }, () => spinDraws());
/** 全マス虹（苦手のメイクだけ ×0.7 でゴールド）の大当たりの回 */
const JACKPOT = spinDraws();

function scenario(
  id: string,
  emoji: string,
  label: string,
  note: string,
  spinRolls: readonly number[],
  effect: EffectRolls,
  warmups: readonly (readonly number[])[] = plainWarmups(1),
): DemoScenario {
  return { id, emoji, label, note, life: LIFE, warmups, spin: spinRolls, effect: effectDraws(effect) };
}

export const DEMO_SCENARIOS: readonly DemoScenario[] = [
  scenario('flash', '🚨', '予告（赤）とナビ「激アツ！」', '押した瞬間に赤い予告。虹のマスに「激アツ！」', JACKPOT, { flash: 0.5, navi: 0.9 }),
  scenario('pseudo', '🔥', '擬似連 ×3 → 激アツ発展', '×2 → ×3 の帯から全画面の発展ビュー。6 マスが「ドン！」', JACKPOT, { pseudo: 0.5 }),
  scenario('lamp', '💗', '先告知（ハートランプ）', '「キュイン！」とハートが光る（虹が確定）', JACKPOT, { lamp: 0.1 }),
  scenario('promote', '⬆️', '後告知（昇格）', 'ゴールドに見せたマスが、あとから虹に化ける', JACKPOT, {
    promote: 0,
    disguise: [0, 0, ...Array<number>(10).fill(0.9)],
  }),
  scenario('cutin', '🌈', '虹のカットイン', '虹 2 マス以上でカットイン・紙吹雪・シェイク', JACKPOT, {}),
  scenario('kore', '❓', '「これは…？」', '6 マスの真ん中に「まさか…！？」', JACKPOT, { buildup: 0.7, buildupText: 0.99 }),
  scenario('blackout', '🌑', '暗転 → JACKPOT', '急に真っ暗 → スポットライト → ロゴが光る', JACKPOT, { buildup: 0.95 }),
  scenario('curtain', '🎭', 'カーテン', '幕が閉まって、開くとロゴ', JACKPOT, { buildup: 0.99 }),
  scenario('push', '👆', 'PUSH!!', '押すたびに枠が昇格して、ロゴが飛び出す（放っておくと自動）', JACKPOT, { buildup: 0.9 }),
  scenario('comeback', '💥', '逆転復活', 'ハズレ目で止まったあと、ヒビ →「RETURN」で回り直す', JACKPOT, { buildup: 0.86 }),
  scenario('battle', '😈', '誘惑 VS 垢抜け', 'カーテン → 誘惑との対決 → 勝ってロゴ', JACKPOT, { buildup: 0.62 }),
  scenario('glitch', '📟', 'システムバグ', '画面がバグって ERROR → REBOOT… → ロゴ（出たら当たり確定）', JACKPOT, { buildup: 0.58 }),
  scenario(
    'stepup',
    '🪜',
    'ステップアップ（鉄板!!）',
    '青 → 緑 → 赤 → 虹とオーラが昇格（虹は確定）。そのまま確変突入',
    spinDraws({ [KAKUHEN_DRAW]: 0.99 }),
    { buildup: 0.5, buildupLevel: 0.99 },
  ),
  scenario(
    'kakuhen',
    '🔥',
    '確変突入（SUPER KAKUHEN）',
    'カーテンが開いて炎のステージ。「確変突入!!」',
    spinDraws({ [KAKUHEN_DRAW]: 0.99 }),
    { buildup: 0.9 },
  ),
  scenario(
    'kakuhen-continue',
    '♨️',
    '確変の継続抽選',
    '確変の 3 回目。「継続抽選…」→「継続!!」',
    spinDraws({ [KAKUHEN_DRAW]: 0.99 }),
    {},
    [...plainWarmups(1), spinDraws({ [KAKUHEN_DRAW]: 0.99 }), spinDraws(), spinDraws()],
  ),
  scenario('premium', '👑', 'PREMIUM', '暗転のあと「👑 PREMIUM 確定!!」と確定ステージ', spinDraws({ [PREMIUM_DRAW]: 0.99 }), {}),
  scenario(
    'freeze',
    '🧊',
    'フリーズ → SUPER PREMIUM',
    '押しても音も画面も 2 秒止まり、虹の閃光',
    spinDraws({ [PREMIUM_DRAW]: 0.99 }),
    { buildup: 0.6 },
  ),
  scenario(
    'shutter',
    '🚪',
    'チャンスゾーン（シャッター）',
    '赤オーラの前兆のあと、シャッターが閉まってチャンスゾーン',
    JACKPOT,
    {},
    [...plainWarmups(1), spinDraws({ [ENTRY_DRAW]: 0, [LEVEL_DRAW]: 0.95 })],
  ),
  scenario('mission', '🎯', '節目のデビューと特別ミッション', '6 歳の節目でデビュー帯と特別ミッション', JACKPOT, {}, plainWarmups(2)),
  scenario(
    'awakening',
    '⚡',
    '覚醒ゾーン突入',
    '画面にヒビ → 割れて飛び散る → AWAKENING ZONE と専用 BGM',
    JACKPOT,
    {},
    [...plainWarmups(1), spinDraws({ [AWAKENING_DRAW]: 0.99 })],
  ),
  scenario(
    'bad',
    '🖤',
    'BAD（マイナス）',
    'マスが黒×紫の「−15 BAD」。成長ログにアクシデント',
    spinDraws(Object.fromEntries([...Array<number>(12).keys()].map((k) => [k, k === 4 || k === 8 ? 0.99 : k === 5 ? 0.9999 : 0.5]))),
    {},
  ),
  scenario('slip-gold', '⏳', 'タイムスリップ（金）', '30 歳でカーテン → 赤から金に昇格 → 24 歳へ', spinDraws({ [SLIP_DRAW]: 0.8 }), {}, plainWarmups(14)),
  scenario(
    'slip-rainbow',
    '🌈',
    'タイムスリップ（虹）',
    '30 歳でカーテン → 赤 → 金 → 虹 → 20 歳へ',
    spinDraws({ [SLIP_DRAW]: 0.99 }),
    {},
    plainWarmups(14),
  ),
  scenario('goal', '🏆', '30 歳のゴールとリザルト', 'タイムスリップならず → ゴールのカットインと★のリザルト', JACKPOT, {}, plainWarmups(14)),
  {
    id: 'monster',
    emoji: '👹',
    label: 'モンスター娘ルート解放',
    note: '人生を始めた瞬間に「👹 隠しルート解放!!」と専用 BGM',
    life: LIFE.map((r, k) => (k === MONSTER_DRAW ? 0.99 : r)),
    warmups: [],
    spin: JACKPOT,
    effect: effectDraws(),
    fresh: true,
  },
];

/** 並びを使い切ったら fallback に戻る乱数 */
export function scriptedRng(draws: readonly number[], fallback: Rng): Rng {
  let i = 0;
  return () => {
    const r = draws[i];
    i++;
    return r ?? fallback();
  };
}

/** 見せるスピンの直前の状態（保存しておく状態）。fresh のシナリオは null（画面を開いたときに人生を作る） */
export function demoStartOf(s: DemoScenario): { start: GameState; steps: GameState[] } | null {
  if (s.fresh === true) return null;
  const start = newGame(scriptedRng(s.life, () => 0.5));
  const steps: GameState[] = [];
  let state = start;
  for (const w of s.warmups) {
    state = spin(state, scriptedRng(w, () => 0.5));
    steps.push(state);
  }
  return { start, steps };
}

/** 画面に渡す結果の乱数（fresh は人生の乱数 → 見せるスピン。それ以外は見せるスピンだけ） */
export function demoGameDraws(s: DemoScenario): number[] {
  return s.fresh === true ? [...s.life, ...s.spin] : [...s.spin];
}
