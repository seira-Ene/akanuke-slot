import {
  DEFAULT_HEROINE,
  heroineEmojiOf,
  isHeroineId,
  isMonster,
  MONSTER_CUTIN_EMOJI,
  MONSTER_RESULT_EMOJI,
  type HeroineId,
} from './heroine';
import { ageOf, lifeStageOf, type LifeStageName } from './life';
import { BEST_ART_STARS } from './result';

/**
 * 女の子のイラスト（立ち絵・カットイン・30 歳の最高ランク）と、演出のロゴ。
 * src/assets/art/<ヒロインID>/ に決まった名前のファイルを置くと、その人生のヒロインの絵として表示され、
 * なければ絵文字で表示する（フォールバック）。ロゴは src/assets/art/ の直下（全員共通）。
 * どの画像があるか（ライブラリ）は画面の外から渡す。ここはファイル名と使い分けの決まりだけ（純粋関数）。
 */

/** 年代ごとの立ち絵（縦長 2:3・背景は透過） */
export const CHARA_KEYS = [
  'chara-1-baby',
  'chara-2-elementary',
  'chara-3-junior',
  'chara-4-high',
  'chara-5-college',
  'chara-6-adult',
] as const;

/**
 * 演出用の胸から上の絵（正方形・背景あり）。年代ごとの 5 枚（乳幼児と小学生は 1 枚目）と、PREMIUM・確変の特別な 1 枚。
 * なければ全身の立ち絵を肩から上に切り抜いて出す
 */
export const BUST_KEYS = [
  'bust-1-child',
  'bust-2-junior',
  'bust-3-high',
  'bust-4-college',
  'bust-5-adult',
  'bust-6-special',
] as const;
export type BustKey = (typeof BUST_KEYS)[number];

/** 画像のファイル名（拡張子なし）。必須 8 枚・任意（cutin-premium・cutin-goal はなければ cutin-jackpot、胸から上の絵はなければ立ち絵の切り抜き） */
export const ART_KEYS = [...CHARA_KEYS, 'cutin-jackpot', 'result-best', 'cutin-premium', 'cutin-goal', ...BUST_KEYS] as const;
export type ArtKey = (typeof ART_KEYS)[number];

/** 使える画像の拡張子（同じ名前で両方あれば .webp を使う） */
export const ART_EXTENSIONS = ['webp', 'png'] as const;

/** ヒロイン 1 人ぶんの、キー → 画像の URL（ある画像だけ） */
export type ArtCatalog = Readonly<Partial<Record<ArtKey, string>>>;

/**
 * 演出のロゴ（全員共通。なければ今までの文字）。大当たりのカットイン・PREMIUM の全画面・30 歳ゴールのカットイン、
 * 確変突入（とカーテンの SUPER KAKUHEN）・確変の継続・覚醒ゾーン突入・タイムスリップ・特別ミッション達成
 */
export const LOGO_KEYS = [
  'logo-jackpot',
  'logo-premium',
  'logo-goal',
  'logo-kakuhen',
  'logo-continue',
  'logo-awakening',
  'logo-timeslip',
  'logo-mission',
] as const;
export type LogoKey = (typeof LOGO_KEYS)[number];

/** 置かれている画像のすべて（ヒロインごとのカタログと、ロゴ） */
export interface ArtLibrary {
  readonly heroines: Readonly<Partial<Record<HeroineId, ArtCatalog>>>;
  readonly logos: Readonly<Partial<Record<LogoKey, string>>>;
}

export const NO_ART: ArtLibrary = { heroines: {}, logos: {} };

/** そのヒロインのカタログ（画像がなければ空） */
export function catalogOf(library: ArtLibrary, heroine: HeroineId): ArtCatalog {
  return library.heroines[heroine] ?? {};
}

/** ロゴの URL（なければ null。画面は今までの文字を出す） */
export function logoOf(library: ArtLibrary, kind: CutInArtKind): string | null {
  return library.logos[`logo-${kind}`] ?? null;
}

/** ロゴの URL（名前で。なければ null） */
export function logoUrlOf(library: ArtLibrary, key: LogoKey): string | null {
  return library.logos[key] ?? null;
}

const CHARA_OF_LIFE: Readonly<Record<LifeStageName, (typeof CHARA_KEYS)[number]>> = {
  乳幼児: 'chara-1-baby',
  小学生: 'chara-2-elementary',
  中学生: 'chara-3-junior',
  高校生: 'chara-4-high',
  大学生: 'chara-5-college',
  社会人: 'chara-6-adult',
};

/** 年代 → 胸から上の絵（乳幼児と小学生は同じ 1 枚目） */
const BUST_OF_LIFE: Readonly<Record<LifeStageName, BustKey>> = {
  乳幼児: 'bust-1-child',
  小学生: 'bust-1-child',
  中学生: 'bust-2-junior',
  高校生: 'bust-3-high',
  大学生: 'bust-4-college',
  社会人: 'bust-5-adult',
};

/** 年代の範囲（立ち絵の alt に使う）。年齢は 2 歳ずつ進むので、仕様の表（3-2）の書き方に合わせて表にする */
const AGE_RANGE: Readonly<Record<LifeStageName, string>> = {
  乳幼児: '0〜5歳',
  小学生: '6〜11歳',
  中学生: '12〜15歳',
  高校生: '16〜17歳',
  大学生: '18〜21歳',
  社会人: '22〜30歳',
};

/** 表示する絵（画像があれば URL、なければ絵文字）と、読み上げ用の説明 */
export interface Art {
  /** 使う画像のキー（画像がなければ null） */
  readonly key: ArtKey | null;
  readonly url: string | null;
  /** 画像がない・読み込めないときに出す絵文字 */
  readonly emoji: string;
  readonly alt: string;
}

/**
 * 演出で全身の立ち絵を「肩から上」だけ見せるとき、絵の上から何割を見せるか。
 * 小さい子ほど頭が大きいので多めに見せる
 */
const BUST_SHOW: Readonly<Record<(typeof CHARA_KEYS)[number], number>> = {
  'chara-1-baby': 0.4,
  'chara-2-elementary': 0.34,
  'chara-3-junior': 0.32,
  'chara-4-high': 0.3,
  'chara-5-college': 0.3,
  'chara-6-adult': 0.3,
};

const isCharaKey = (key: ArtKey): key is (typeof CHARA_KEYS)[number] => CHARA_KEYS.some((k) => k === key);

/** 胸から上の絵か（演出の枠にそのまま入れる。切り抜きはしない） */
export function isBustArt(art: Art): boolean {
  return art.url !== null && art.key !== null && BUST_KEYS.some((k) => k === art.key);
}

/** 全身の立ち絵なら、肩から上に切り抜くときに見せる割合（0〜1）。カットインのカードなど立ち絵でない絵・絵文字は null */
export function bustShowOf(art: Art): number | null {
  if (art.url === null || art.key === null || !isCharaKey(art.key)) return null;
  return BUST_SHOW[art.key];
}

/** 候補のキーを順に見て、最初にある画像を使う。どれもなければ絵文字 */
export function pickArt(catalog: ArtCatalog, keys: readonly ArtKey[], emoji: string, alt: string): Art {
  for (const key of keys) {
    const url = catalog[key];
    if (url !== undefined) return { key, url, emoji, alt };
  }
  return { key: null, url: null, emoji, alt };
}

/**
 * その回数（turn）の年代の立ち絵（例：6 歳 → chara-2-elementary、なければ 🎒）。
 * モンスター娘は画像がないとき、年代で進化する絵文字（👾 → 😈 → 🦇 → 🦄 → 🧚‍♀️ → 🧛‍♀️）
 */
export function charaArt(catalog: ArtCatalog, turn: number, heroine: HeroineId = DEFAULT_HEROINE): Art {
  const stage = lifeStageOf(ageOf(turn));
  return pickArt(catalog, [CHARA_OF_LIFE[stage.name]], heroineEmojiOf(heroine, turn), `${AGE_RANGE[stage.name]}のわたし`);
}

/**
 * 演出に出す胸から上の絵（その回数の年代の絵。special なら PREMIUM・確変の特別な絵を先に探す）。
 * なければ全身の立ち絵（演出の枠で肩から上に切り抜く）→ 絵文字
 */
export function bustArt(catalog: ArtCatalog, turn: number, heroine: HeroineId = DEFAULT_HEROINE, special = false): Art {
  const stage = lifeStageOf(ageOf(turn));
  const era: ArtKey[] = [BUST_OF_LIFE[stage.name], CHARA_OF_LIFE[stage.name]];
  const keys: ArtKey[] = special ? ['bust-6-special', ...era] : era;
  return pickArt(catalog, keys, heroineEmojiOf(heroine, turn), `${AGE_RANGE[stage.name]}のわたし`);
}

/** 着せ替えの一覧・解放のお祝いに出す姿の年齢（28 歳の turn） */
const PORTRAIT_TURN = 14;

/**
 * 着せ替えの一覧・解放のお祝いに出す、その子の大人の姿（胸から上 → 立ち絵 → 絵文字）。
 * まだ絵のないシークレットキャラ（aurora）は、年代の絵文字の代わりに 🌟
 */
export function portraitArt(library: ArtLibrary, heroine: HeroineId): Art {
  const art = bustArt(catalogOf(library, heroine), PORTRAIT_TURN, heroine);
  return heroine === 'aurora' ? { ...art, emoji: '🌟' } : art;
}

/** PREMIUM・確変の全画面に添える特別な絵（なければ null：絵なしで今までどおり文字とロゴだけ） */
export function specialBustArt(catalog: ArtCatalog, turn: number, heroine: HeroineId = DEFAULT_HEROINE): Art | null {
  const url = catalog['bust-6-special'];
  if (url === undefined) return null;
  return { key: 'bust-6-special', url, emoji: heroineEmojiOf(heroine, turn), alt: 'とっておきのわたし' };
}

/** カットインのカード（大人の姿）を使い始める年齢。それより前の大当たり・PREMIUM は、その年代の立ち絵を大きく出す */
export const CUTIN_CARD_AGE = 18;

/** カットイン・発展ビューに使う画像の種類 */
export type CutInArtKind = 'jackpot' | 'premium' | 'goal';

/**
 * カットインの画像（PREMIUM・ゴールは専用の画像がなければ大当たりの画像）。なければ絵文字。
 * turn はカットインを出すときの回数（スピンのあと）。17 歳までの大当たり・PREMIUM は、その年代の立ち絵（年齢に合わせる）
 */
export function cutInArt(catalog: ArtCatalog, kind: CutInArtKind, turn: number, heroine: HeroineId = DEFAULT_HEROINE): Art {
  // 17 歳までは、その年代の胸から上の絵（PREMIUM は特別な絵）。なければ立ち絵の切り抜き
  if (kind !== 'goal' && ageOf(turn) < CUTIN_CARD_AGE) return bustArt(catalog, turn, heroine, kind === 'premium');
  const keys: readonly ArtKey[] =
    kind === 'premium' ? ['cutin-premium', 'cutin-jackpot'] : kind === 'goal' ? ['cutin-goal', 'cutin-jackpot'] : ['cutin-jackpot'];
  const emoji = isMonster(heroine) ? MONSTER_CUTIN_EMOJI : '👩';
  return pickArt(catalog, keys, emoji, kind === 'goal' ? '30歳のゴールを迎えたわたし' : '決めポーズのわたし');
}

/**
 * 30 歳のリザルトの画像（★8 以上は最高ランクのイラスト、なければ社会人の立ち絵）。なければ 👩。
 * scale は★の段階（第 7 週までの 5 段階の記録では★5 が最高ランク）
 */
export function resultArt(catalog: ArtCatalog, stars: number, scale = 10, heroine: HeroineId = DEFAULT_HEROINE): Art {
  const best = scale === 5 ? stars >= 5 : stars >= BEST_ART_STARS;
  const keys: readonly ArtKey[] = best ? ['result-best', 'chara-6-adult'] : ['chara-6-adult'];
  const emoji = isMonster(heroine) ? MONSTER_RESULT_EMOJI : '👩';
  return pickArt(catalog, keys, emoji, best ? '最高ランクを達成した30歳のわたし' : '30歳のわたし');
}

/**
 * 先に読み込んでおく画像（その人生のヒロインの絵とロゴ）。演出が出た瞬間に絵が出るよう、すきま時間に読んでおく。
 * 並びは出るのが急な順：ロゴ → 胸から上の絵・カットイン・最高ランク → 立ち絵（年齢の帯の横は先に出ている）
 */
export function preloadUrlsOf(library: ArtLibrary, heroine: HeroineId): string[] {
  const catalog = catalogOf(library, heroine);
  const order: readonly ArtKey[] = [...BUST_KEYS, 'cutin-jackpot', 'cutin-premium', 'cutin-goal', 'result-best', ...CHARA_KEYS];
  const urls = [
    ...LOGO_KEYS.map((k) => library.logos[k]),
    ...order.map((k) => catalog[k]),
  ].filter((u): u is string => u !== undefined);
  return [...new Set(urls)];
}

const isArtKey = (name: string): name is ArtKey => ART_KEYS.some((k) => k === name);
const isLogoKey = (name: string): name is LogoKey => LOGO_KEYS.some((k) => k === name);

/**
 * フォルダのファイル（パス → URL）からライブラリを作る。
 * パスは …/art/<ヒロインID>/<キー>.webp（絵）か …/art/<ロゴ>.webp（ロゴ）。同じ名前で .webp と .png があれば .webp を使う。
 * 決まりにないファイル（つづりの間違い・知らないフォルダなど）は unknown に入れて知らせる（テストで見つける）
 */
export function catalogFromFiles(files: Readonly<Record<string, string>>): { library: ArtLibrary; unknown: string[] } {
  const heroines: Partial<Record<HeroineId, Partial<Record<ArtKey, string>>>> = {};
  const logos: Partial<Record<LogoKey, string>> = {};
  const chosen = new Map<string, string>();
  const unknown: string[] = [];
  // 同じ置き場所に .webp と .png があれば .webp を使う
  const better = (slot: string, ext: string) => {
    const before = chosen.get(slot);
    if (before !== undefined && (before === 'webp' || ext !== 'webp')) return false;
    chosen.set(slot, ext);
    return true;
  };
  for (const [path, url] of Object.entries(files)) {
    const rel = path.includes('/art/') ? path.slice(path.lastIndexOf('/art/') + '/art/'.length) : path;
    const parts = rel.split('/');
    const file = parts.at(-1) ?? rel;
    const dot = file.lastIndexOf('.');
    const name = dot < 0 ? file : file.slice(0, dot);
    const ext = dot < 0 ? '' : file.slice(dot + 1).toLowerCase();
    const known = ART_EXTENSIONS.some((e) => e === ext);
    const folder = parts.length === 2 ? parts[0] : undefined;
    if (known && parts.length === 1 && isLogoKey(name)) {
      if (better(name, ext)) logos[name] = url;
    } else if (known && folder !== undefined && isHeroineId(folder) && isArtKey(name)) {
      if (better(`${folder}/${name}`, ext)) heroines[folder] = { ...heroines[folder], [name]: url };
    } else {
      unknown.push(rel);
    }
  }
  return { library: { heroines, logos }, unknown: unknown.sort() };
}
