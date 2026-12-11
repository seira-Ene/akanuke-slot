import type { InstallPlatform } from './install';

/**
 * アクセスログ。開いたときに 1 行（同じ人が 30 分以内に開き直したら数えない。サーバーで決める）。
 * 残すのは、端末の種類・アプリとして開いたか・どこから来たか（ドメインだけ）。IP アドレスや端末の名乗りの全文は残さない。
 * 管理画面の「📊 アクセス」で、直近 7・30・90 日を日本時間の日ごとに集計して見る
 */
export type AccessDevice = 'mobile' | 'desktop';

export interface Visit {
  readonly device: AccessDevice;
  /** ホーム画面・デスクトップに追加したアプリとして開いた */
  readonly standalone: boolean;
  /** どこから来たか（ドメインだけ。直接・ブックマーク・同じサイトの中は null） */
  readonly referrer: string | null;
}

export const ACCESS_PERIODS = [7, 30, 90] as const;
export type AccessPeriod = (typeof ACCESS_PERIODS)[number];

export interface AccessDay {
  /** 日本時間の日付（YYYY-MM-DD） */
  readonly date: string;
  readonly visits: number;
  readonly visitors: number;
  readonly newPlayers: number;
  readonly spins: number;
  readonly lives: number;
}

export interface AccessStats {
  readonly days: readonly AccessDay[];
  /** 期間の訪問した人の数（重ならない） */
  readonly visitors: number;
  readonly devices: { readonly mobile: number; readonly desktop: number; readonly app: number };
  readonly referrers: readonly { readonly host: string | null; readonly visits: number }[];
}

export function deviceOf(platform: InstallPlatform): AccessDevice {
  return platform === 'desktop' ? 'desktop' : 'mobile';
}

/** どこから来たかのドメイン（読めない・同じサイトの中は null。www. は外す） */
export function referrerHostOf(referrer: string, ownHost: string): string | null {
  if (referrer.trim() === '') return null;
  try {
    const host = new URL(referrer).hostname.toLowerCase().replace(/^www\./, '');
    if (host === '' || host === ownHost.toLowerCase().replace(/^www\./, '')) return null;
    return /^[a-z0-9.-]{1,100}$/.test(host) ? host : null;
  } catch {
    return null;
  }
}

/** 期間の合計（訪問した人の数は日ごとを足すと重なるので、サーバーが数えた visitors を使う） */
export function totalsOf(stats: AccessStats): { visits: number; visitors: number; newPlayers: number; spins: number; lives: number } {
  const sum = (k: 'visits' | 'newPlayers' | 'spins' | 'lives') => stats.days.reduce((n, d) => n + d[k], 0);
  return { visits: sum('visits'), visitors: stats.visitors, newPlayers: sum('newPlayers'), spins: sum('spins'), lives: sum('lives') };
}

const REFERRER_NAMES: Readonly<Record<string, string>> = {
  'x.com': 'X（Twitter）',
  'twitter.com': 'X（Twitter）',
  't.co': 'X（Twitter）',
  'google.com': 'Google',
  'instagram.com': 'Instagram',
  'l.instagram.com': 'Instagram',
  'line.me': 'LINE',
};

/** どこから来たかの表示 */
export function referrerLabel(host: string | null): string {
  if (host === null) return '直接（ブックマーク・アプリなど）';
  return REFERRER_NAMES[host] ?? host;
}

/** 日付の表示（YYYY-MM-DD → M/D） */
export function formatAccessDay(date: string): string {
  const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(date);
  return m ? `${Number(m[1])}/${Number(m[2])}` : date;
}
