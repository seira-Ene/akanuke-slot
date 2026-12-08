import { ageOf, lifeStageOf, type LifeStageName } from './life';
import { BEST_ART_STARS } from './result';

/**
 * 利用者が描いた女の子のイラスト（立ち絵・カットイン・30 歳の最高ランク）。
 * src/assets/art/ に決まった名前のファイルを置くと表示され、なければ絵文字で表示する（フォールバック）。
 * どのキーに画像があるか（カタログ）は画面の外から渡す。ここはファイル名と使い分けの決まりだけ（純粋関数）。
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

/** 画像のファイル名（拡張子なし）。必須 8 枚・任意 2 枚（cutin-premium・cutin-goal はなければ cutin-jackpot） */
export const ART_KEYS = [...CHARA_KEYS, 'cutin-jackpot', 'result-best', 'cutin-premium', 'cutin-goal'] as const;
export type ArtKey = (typeof ART_KEYS)[number];

/** 使える画像の拡張子（同じ名前で両方あれば .webp を使う） */
export const ART_EXTENSIONS = ['webp', 'png'] as const;

/** キー → 画像の URL（ある画像だけ） */
export type ArtCatalog = Readonly<Partial<Record<ArtKey, string>>>;

export const NO_ART: ArtCatalog = {};

const CHARA_OF_LIFE: Readonly<Record<LifeStageName, (typeof CHARA_KEYS)[number]>> = {
  乳幼児: 'chara-1-baby',
  小学生: 'chara-2-elementary',
  中学生: 'chara-3-junior',
  高校生: 'chara-4-high',
  大学生: 'chara-5-college',
  社会人: 'chara-6-adult',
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

/** 候補のキーを順に見て、最初にある画像を使う。どれもなければ絵文字 */
export function pickArt(catalog: ArtCatalog, keys: readonly ArtKey[], emoji: string, alt: string): Art {
  for (const key of keys) {
    const url = catalog[key];
    if (url !== undefined) return { key, url, emoji, alt };
  }
  return { key: null, url: null, emoji, alt };
}

/** その回数（turn）の年代の立ち絵（例：6 歳 → chara-2-elementary、なければ 🎒） */
export function charaArt(catalog: ArtCatalog, turn: number): Art {
  const stage = lifeStageOf(ageOf(turn));
  return pickArt(catalog, [CHARA_OF_LIFE[stage.name]], stage.emoji, `${AGE_RANGE[stage.name]}のわたし`);
}

/** カットイン・発展ビューに使う画像の種類 */
export type CutInArtKind = 'jackpot' | 'premium' | 'goal';

/** カットインの画像（PREMIUM・ゴールは専用の画像がなければ大当たりの画像）。なければ絵文字 */
export function cutInArt(catalog: ArtCatalog, kind: CutInArtKind): Art {
  const keys: readonly ArtKey[] =
    kind === 'premium' ? ['cutin-premium', 'cutin-jackpot'] : kind === 'goal' ? ['cutin-goal', 'cutin-jackpot'] : ['cutin-jackpot'];
  return pickArt(catalog, keys, '👩', kind === 'goal' ? '30歳のゴールを迎えたわたし' : '決めポーズのわたし');
}

/**
 * 30 歳のリザルトの画像（★7 以上は最高ランクのイラスト、なければ社会人の立ち絵）。なければ 👩。
 * scale は★の段階（第 7 週までの 5 段階の記録では★5 が最高ランク）
 */
export function resultArt(catalog: ArtCatalog, stars: number, scale = 10): Art {
  const best = scale === 5 ? stars >= 5 : stars >= BEST_ART_STARS;
  const keys: readonly ArtKey[] = best ? ['result-best', 'chara-6-adult'] : ['chara-6-adult'];
  return pickArt(catalog, keys, '👩', best ? '最高ランクを達成した30歳のわたし' : '30歳のわたし');
}

const isArtKey = (name: string): name is ArtKey => ART_KEYS.some((k) => k === name);

/**
 * フォルダのファイル（パス → URL）からカタログを作る。
 * 表にない名前のファイル（つづりの間違いなど）は unknown に入れて知らせる（テストで見つける）
 */
export function catalogFromFiles(files: Readonly<Record<string, string>>): { catalog: ArtCatalog; unknown: string[] } {
  const catalog: Partial<Record<ArtKey, string>> = {};
  const chosenExt: Partial<Record<ArtKey, string>> = {};
  const unknown: string[] = [];
  for (const [path, url] of Object.entries(files)) {
    const file = path.split('/').at(-1) ?? path;
    const dot = file.lastIndexOf('.');
    const name = dot < 0 ? file : file.slice(0, dot);
    const ext = dot < 0 ? '' : file.slice(dot + 1).toLowerCase();
    const known = ART_EXTENSIONS.some((e) => e === ext);
    if (!isArtKey(name) || !known) {
      unknown.push(file);
      continue;
    }
    // .webp を優先する
    if (catalog[name] === undefined || (chosenExt[name] !== 'webp' && ext === 'webp')) {
      catalog[name] = url;
      chosenExt[name] = ext;
    }
  }
  return { catalog, unknown: unknown.sort() };
}
