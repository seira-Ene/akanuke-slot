import { cutInKindOf } from './effects';
import { kakuhenEventOf, wins } from './kakuhen';
import { ageOf } from './life';
import { storyEraOf, type StoryEra } from './story';
import { STAT_IDS, type GameState, type Rng } from './types';

/**
 * 溜め（予兆）の演出。熱い回でいきなり結果を出さず、リールが回っている間に「溜め」を作る。
 * 結果（spin）を見てから、演出の乱数（effectRng）で選ぶ（先に結果、あとから演出。結果には影響しない）。
 * - kore：「これは…？」のような文字が画面の下のほうに差し込まれる（画面は止めない）
 * - blackout：急に暗転してスポットライト。一瞬の無音のあと、ロゴが光って出る（ガセは何も出ずに明るく戻る）
 * - curtain：劇場のカーテン。半分まで閉まってチラ見せ（予兆）→ ガシャン！と完全に閉まる（本閉鎖。幕の色がそのまま期待度）
 *   → 隙間から光が漏れて幕が震える（最終煽り）→ 一気に開いてロゴ・文字。半分で開き直すガセもある（CurtainPlan）。
 *   幕の昇格（赤 → 金 → 虹）は「誘惑 VS 垢抜け」の対決の前のカーテンと、30 歳のタイムスリップ抽選（timeslip.ts）だけ
 * - stepup：ステップアップ予告。オーラが 青「おや…？」→ 緑「これは…？」→ 赤「激熱!!」→ 虹「鉄板!!」と昇格する
 * - push：画面の真ん中に「PUSH!!」のデカボタン。押すたびに枠が 白 → 青 → 緑 → 赤 → 虹 と昇格し、最後にロゴが飛び出す
 * - freeze：PREMIUM 専用。押してもリールも画面も動かない完全硬直のあと、虹の閃光で SUPER PREMIUM
 * - battle：カーテンが開くと「😈 誘惑 VS ✨ 垢抜け」の対決。押し合いと火花のあと、勝てば大当たり・確変へ（負け・引き分けもある）
 * - comeback：逆転復活。一度ハズレ目で全部止まったあと、ヒビ・「まだ終わらない…！」「RETURN」で回り直して本当の結果へ
 * - glitch：システムバグ。画面がガクガク揺れて色がずれ、ノイズと「ERROR」「システムに異常発生…」がちらつく
 *   → 電源が落ちたように真っ暗 →「REBOOT…」→ 閃光とロゴ。大当たり・確変突入だけ（出たら当たり確定。ガセはない）
 * ロゴ・文字（reveal）と確定のしるし（虹のオーラ・虹の枠・フリーズ）は本当の結果のときだけ出す
 * （うそをつかない。buildup.test.ts の 10 万回の抽選で保証）
 */
export type BuildupKind = 'kore' | 'blackout' | 'curtain' | 'battle' | 'stepup' | 'push' | 'freeze' | 'comeback' | 'glitch';

/** 対決の結末：win は大当たり・確変だけ、draw は小当たり、lose はガセ */
export type BattleOutcome = 'win' | 'draw' | 'lose';

export interface Battle {
  readonly outcome: BattleOutcome;
  /** 😈 誘惑（年代に合わせる） */
  readonly temptation: string;
  /** ✨ 垢抜けの対抗アクション（誘惑と同じ組の BattleLine から） */
  readonly resolve: string;
}

/** 😈 誘惑と、それに打ち勝つ ✨ 垢抜けの対抗アクション（1 対 1 の組） */
export interface BattleLine {
  readonly temptation: string;
  readonly resolve: string;
}

/** 年代ごとの誘惑と対抗アクションの組（3 組から選ぶ。誘惑と決意は必ず同じ組から出す。すべてオリジナル） */
export const BATTLE_LINES: Readonly<Record<StoryEra, readonly [BattleLine, BattleLine, BattleLine]>> = {
  baby: [
    { temptation: 'おかしをもっと食べたい…', resolve: 'おやつは決まった時間だけ！' },
    { temptation: 'ねんねしたくない夜ふかし', resolve: '8時にはおふとんでねんね！' },
    { temptation: 'はみがきイヤイヤ', resolve: 'しあげみがきでピカピカの歯！' },
  ],
  child: [
    { temptation: 'ゲームで夜ふかし', resolve: 'ゲームは1日1時間、早寝する！' },
    { temptation: 'おやつのドカ食い', resolve: 'おやつより外で元気に遊ぶ！' },
    { temptation: '寝ぐせのまま学校へ', resolve: '鏡の前で髪をとかしてから行く！' },
  ],
  teen: [
    { temptation: '深夜のスマホ沼で気づけば朝4時…', resolve: '23時にスマホを置いて美容睡眠！' },
    { temptation: '深夜の動画マラソン', resolve: '動画は1本だけ、パックしながら！' },
    { temptation: '寝ぐせのまま登校', resolve: '5分早起きして髪をブロー！' },
  ],
  college: [
    { temptation: 'オールで夜ふかし', resolve: '終電で帰って、しっかり睡眠！' },
    { temptation: '飲み会の暴飲暴食', resolve: '野菜から食べて、お水もたっぷり！' },
    { temptation: 'メイクしたまま寝落ち', resolve: 'どんなに眠くてもクレンジング！' },
  ],
  adult: [
    { temptation: '残業あとの深夜ドカ食い', resolve: '夜は温かいスープで軽めに！' },
    { temptation: '週末はベッドでスマホ沼', resolve: 'スマホを置いて朝ヨガ＆散歩！' },
    { temptation: '「今日くらいスキンケアいいや」', resolve: '3分でもスキンケアは欠かさない！' },
  ],
};

/** 対決の決着の文字 */
export const BATTLE_RESULT: Readonly<Record<BattleOutcome, { readonly title: string; readonly sub: string }>> = {
  win: { title: '誘惑に打ち勝った！！', sub: 'WIN' },
  draw: { title: '引き分け…！', sub: '小当たり止まり' },
  lose: { title: '誘惑に負けた…', sub: 'LOSE' },
};

/** ステップアップのオーラの段階（1 青・2 緑・3 赤・4 虹） */
export type StepLevel = 1 | 2 | 3 | 4;
export const STEP_LEVELS: readonly StepLevel[] = [1, 2, 3, 4];
export const STEP_LABELS: Readonly<Record<StepLevel, { readonly color: 'blue' | 'green' | 'red' | 'rainbow'; readonly text: string }>> = {
  1: { color: 'blue', text: 'おや…？' },
  2: { color: 'green', text: 'これは…？' },
  3: { color: 'red', text: '激熱!!' },
  4: { color: 'rainbow', text: '鉄板!!' },
};

/** PUSH の枠の色（押すたびに 1 つ昇格。0 白・1 青・2 緑・3 赤・4 虹） */
export const PUSH_COLORS = ['white', 'blue', 'green', 'red', 'rainbow'] as const;
export type PushColor = (typeof PUSH_COLORS)[number];

/** 溜めのあとに浮かび上がるもの（ロゴの種類か文字）。ガセ・PREMIUM（直後に PREMIUM の全画面が出る）は null */
export type BuildupReveal = { readonly logo: 'jackpot' | 'goal' } | { readonly title: string; readonly sub: string } | null;

export interface Buildup {
  readonly kind: BuildupKind;
  /** 溜めの間に出す文字（「これは…？」など） */
  readonly text: string;
  readonly reveal: BuildupReveal;
  /** 最後に届く段階（stepup：オーラ 1〜4、push：枠 3 赤／4 虹。ほかは 0） */
  readonly level: number;
  /** 誘惑 VS 垢抜けの対決（battle だけ） */
  readonly battle?: Battle;
  /** カーテンの段階（curtain と、対決の前に閉まる battle だけ） */
  readonly curtain?: CurtainPlan;
}

/**
 * カーテンの幕のランク（期待度）。red：深紅のベルベット（チャンス・対決）／gold：黄金と刺繍（大当たり以上）／
 * rainbow：虹のオーロラ（PREMIUM・確変突入・モンスター娘ルート＝確定）。
 * 30 歳のタイムスリップ抽選では、赤＝失敗・金＝24 歳へ・虹＝20 歳へ（timeslip.ts）
 */
export type CurtainGrade = 'red' | 'gold' | 'rainbow';
export const CURTAIN_GRADES: readonly CurtainGrade[] = ['red', 'gold', 'rainbow'];
export const CURTAIN_GRADE_LABEL: Readonly<Record<CurtainGrade, string>> = { red: '赤カーテン', gold: '金カーテン', rainbow: '虹カーテン' };

/**
 * カーテンの段階。grades：閉まったときの幕から、昇格して最後に届く幕まで（例：['red', 'gold'] は「赤 → 金へ昇格！」）。
 * fake：半分まで閉まったところで開き直すガセ（何も出ない。小当たり・何もない回だけ）
 */
export interface CurtainPlan {
  readonly grades: readonly [CurtainGrade, ...CurtainGrade[]];
  readonly fake: boolean;
}

/**
 * カーテンの幕の抽選表（熱さごと。乱数で上から順に選ぶ）。幕はうそをつかない：
 * 金は大当たり以上、虹は PREMIUM・確変突入だけ。小当たり・何もない回のカーテンは半分で開き直すガセ。
 * 道中のカーテンは昇格しない（閉まったときの幕のまま。昇格は対決とタイムスリップ抽選だけ）。
 * 30 歳のゴールの回は押したときのカーテンを使わず、止まったあとにタイムスリップ抽選のカーテンが閉まる
 */
type CurtainRow = readonly [rate: number, grades: readonly [CurtainGrade, ...CurtainGrade[]]];
export const CURTAIN_TABLE: Readonly<Record<BuildupHeat, readonly CurtainRow[]>> = {
  premium: [
    [0.4, ['gold']],
    [0.6, ['rainbow']],
  ],
  goal: [[1, ['red']]],
  kakuhen: [
    [0.4, ['gold']],
    [0.6, ['rainbow']],
  ],
  jackpot: [
    [0.4, ['red']],
    [0.6, ['gold']],
  ],
  small: [[1, ['red']]],
  cold: [[1, ['red']]],
};
/** 対決の前に閉まるカーテン（赤が中心。金・虹なら勝ち確定） */
export const BATTLE_CURTAIN_TABLE: Readonly<Record<BuildupHeat, readonly CurtainRow[]>> = {
  premium: [[1, ['rainbow']]],
  goal: [[1, ['gold']]],
  kakuhen: [
    [0.35, ['red']],
    [0.2, ['red', 'gold']],
    [0.2, ['gold', 'rainbow']],
    [0.25, ['rainbow']],
  ],
  jackpot: [
    [0.6, ['red']],
    [0.2, ['red', 'gold']],
    [0.2, ['gold']],
  ],
  small: [[1, ['red']]],
  cold: [[1, ['red']]],
};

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
  /** 回したあとの年齢（対決の誘惑を年代に合わせる。省略時は 0 歳） */
  readonly age?: number;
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
    age: ageOf(after.turn),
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
 * 目安（20 万回）：溜めは全スピンの約 12%、ガセは約 1.5%（演出が出るのがふつうに見えないよう、外れ・小当たりの回は控えめ）。
 * 30 歳のゴールの回は押したときの溜めを出さず、止まったあとにタイムスリップ抽選のカーテン（timeslip.ts）が必ず閉まる。
 * ステップアップの赤以上は大半が大当たり・確変、虹は 100%。PUSH 約 1.1%・逆転復活 約 0.9%・フリーズ 約 0.1%。
 * システムバグ（glitch）は大当たり・確変突入だけ（出たら当たり確定）で、全スピンの約 0.6%（10 人生に 1 回くらい）。
 * 抽選の順（KIND_ORDER）の最後に置いているので、ほかの溜めの当たりの範囲は変わらない
 */
export const BUILDUP_TABLE: Readonly<Record<BuildupHeat, Readonly<Partial<Record<BuildupKind, number>>>>> = {
  premium: { curtain: 0.2, freeze: 0.3, blackout: 0.5 },
  goal: {},
  kakuhen: { curtain: 0.2, battle: 0.08, push: 0.12, comeback: 0.08, stepup: 0.2, kore: 0.12, glitch: 0.08 },
  jackpot: { curtain: 0.024, blackout: 0.04, battle: 0.048, push: 0.052, comeback: 0.048, stepup: 0.096, kore: 0.092, glitch: 0.03 },
  small: { curtain: 0.003, battle: 0.0085, stepup: 0.02, kore: 0.0285 },
  cold: { curtain: 0.0005, blackout: 0.004, battle: 0.002, stepup: 0.015, kore: 0.016 },
};

/** 抽選で当たりを見る順（上の表の合計を 1 から下へ積み上げる） */
const KIND_ORDER: readonly BuildupKind[] = ['curtain', 'freeze', 'blackout', 'push', 'comeback', 'stepup', 'kore', 'battle', 'glitch'];

/**
 * ステップアップで最後に届くオーラ（熱さごと。虹は PREMIUM・確変突入だけ＝確定。赤は大半が大当たり・確変）。
 * PREMIUM・ゴールはステップアップを使わない
 */
export const STEP_TABLE: Readonly<Record<BuildupHeat, Readonly<Record<StepLevel, number>>>> = {
  premium: { 4: 1, 3: 0, 2: 0, 1: 0 },
  goal: { 4: 0, 3: 1, 2: 0, 1: 0 },
  kakuhen: { 4: 0.45, 3: 0.45, 2: 0.1, 1: 0 },
  jackpot: { 4: 0, 3: 0.55, 2: 0.35, 1: 0.1 },
  small: { 4: 0, 3: 0.06, 2: 0.44, 1: 0.5 },
  cold: { 4: 0, 3: 0.02, 2: 0.3, 1: 0.68 },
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
  level: 0,
  curtain: { grades: ['gold', 'rainbow'], fake: false },
};

/** 逆転復活の文字 */
export const COMEBACK_TEXT = 'まだ終わらない…！';

/** 溜めの抽選に使う演出の乱数の数（presentationOf の 23 個のあと：種類・文字・段階） */
export const BUILDUP_DRAWS = 3;

/**
 * その回の溜め（なければ null）。乱数を必ず 3 個使う（演出の乱数の並びを固定するため）。
 * 抽選は「乱数が 1 − 確率 以上で当たり」（乱数 0 では確率 100% のものだけ当たる）。
 * comebackOk：逆転復活を使える回か（発展ビュー・後告知の回は、結果の見せ方が重なるので使わず「これは…？」にする）
 */
export function buildupOf(h: HeatInput, rng: Rng, comebackOk = true): Buildup | null {
  const rKind = rng();
  const rText = rng();
  const rLevel = rng();
  const heat = heatOf(h);
  const picked = pickKind(BUILDUP_TABLE[heat], rKind);
  if (picked === null) return null;
  const kind = picked === 'comeback' && !comebackOk ? 'kore' : picked;
  const base = { kind, text: textOf(kind, heat, rText), reveal: revealOf(kind, heat), level: levelOf(kind, heat, rLevel) };
  if (kind === 'battle')
    return { ...base, battle: battleOf(heat, h.age ?? 0, rText), curtain: curtainOf(BATTLE_CURTAIN_TABLE[heat], false, rLevel) };
  if (kind === 'curtain') {
    // 小当たり・何もない回のカーテンは半分で開き直すガセ
    const fake = heat === 'small' || heat === 'cold';
    return { ...base, curtain: curtainOf(CURTAIN_TABLE[heat], fake, rLevel) };
  }
  return base;
}

/** カーテンの幕の段階を表から選ぶ（r が小さいほど上の行） */
function curtainOf(rows: readonly CurtainRow[], fake: boolean, r: number): CurtainPlan {
  let total = 0;
  for (const [rate, grades] of rows) {
    total += rate;
    if (r < total) return { grades, fake };
  }
  const last = rows.at(-1);
  return { grades: last ? last[1] : ['red'], fake };
}

/** 対決の結末と文字（勝つのは大当たり・確変突入だけ。小当たりは引き分け、ほかは負け） */
function battleOf(heat: BuildupHeat, age: number, r: number): Battle {
  const era = storyEraOf(age).id;
  const list = BATTLE_LINES[era];
  // 誘惑と対抗アクションは同じ組から出す（噛み合わない組み合わせにならない）
  const line = list[Math.min(list.length - 1, Math.floor(r * list.length))] ?? list[0];
  const outcome: BattleOutcome = heat === 'jackpot' || heat === 'kakuhen' ? 'win' : heat === 'small' ? 'draw' : 'lose';
  return { outcome, temptation: line.temptation, resolve: line.resolve };
}

function pickKind(table: Readonly<Partial<Record<BuildupKind, number>>>, r: number): BuildupKind | null {
  // 当たりの範囲を 1 から下へ積み上げる（r が 1 − 累積 以上なら当たり）
  let total = 0;
  for (const kind of KIND_ORDER) {
    const rate = table[kind] ?? 0;
    if (rate <= 0) continue;
    total += rate;
    if (wins(r, Math.min(1, total))) return kind;
  }
  return null;
}

function levelOf(kind: BuildupKind, heat: BuildupHeat, r: number): number {
  if (kind === 'push') return heat === 'kakuhen' || heat === 'premium' ? 4 : 3;
  if (kind !== 'stepup') return 0;
  const table = STEP_TABLE[heat];
  let total = 0;
  for (const level of [4, 3, 2] as const) {
    total += table[level];
    if (table[level] > 0 && wins(r, Math.min(1, total))) return level;
  }
  return 1;
}

/** システムバグの文字（ちらつく警告と、電源が落ちたあとの再起動） */
export const GLITCH_TEXT = 'システムに異常発生…';
export const GLITCH_REBOOT = 'REBOOT…';

function textOf(kind: BuildupKind, heat: BuildupHeat, r: number): string {
  if (kind === 'blackout') return '……';
  if (kind === 'glitch') return GLITCH_TEXT;
  if (kind === 'freeze') return '';
  if (kind === 'push') return 'PUSH!!';
  if (kind === 'comeback') return COMEBACK_TEXT;
  if (kind === 'curtain' || kind === 'battle') return heat === 'goal' ? '30年の集大成が…！' : 'なにかが始まる…！？';
  if (kind === 'stepup') return '';
  const [a, b] = KORE_WEIGHTS[heat];
  if (r < a) return KORE_TEXTS[0];
  if (r < a + b) return KORE_TEXTS[1];
  return KORE_TEXTS[2];
}

/** ロゴ・文字は本当の結果のときだけ。PREMIUM の暗転は、明けると PREMIUM の全画面（ロゴ）なので、ここでは出さない */
function revealOf(kind: BuildupKind, heat: BuildupHeat): BuildupReveal {
  if (kind === 'kore' || kind === 'stepup' || kind === 'freeze' || kind === 'comeback') return null;
  // 対決は勝ったときだけロゴ・文字（負け・引き分けは heat が jackpot・kakuhen でないので下で null になる）
  if (heat === 'goal') return { logo: 'goal' };
  if (heat === 'kakuhen') return KAKUHEN_REVEAL;
  if (heat === 'jackpot') return { logo: 'jackpot' };
  return null;
}

/** 画面全体を覆う溜め（暗転・カーテン・PUSH・フリーズ・逆転復活）か。「これは…？」とステップアップは画面を止めない */
export function isFullScreenBuildup(b: Buildup | null): boolean {
  return b !== null && b.kind !== 'kore' && b.kind !== 'stepup';
}

/** リールが回っている間に出す溜めか（逆転復活は止まったあと） */
export function isLeadBuildup(b: Buildup | null): b is Buildup {
  return b !== null && b.kind !== 'comeback';
}
