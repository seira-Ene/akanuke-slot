/**
 * 同世代ランキング（架空）。
 * 「同世代 10,000 人」の総合値が正規分布に従うと仮定し、上側確率から順位を出す。実在のユーザーとは比べない。
 * 同世代の平均・ばらつきは 1 年ごとに増えるが、このアプリで育てた人が追い越していけるように、
 * 平均の伸びはプレイヤーの標準的な伸びより小さくしてある（数値は npm run sim で確認して決める）。
 */
export const PEER_COUNT = 10_000;
export const PEER_MODEL = {
  /** turn 0 の同世代の平均（新規プレイヤーの初期総合値の平均と同じにして、最初は真ん中くらいから始まる） */
  baseMean: 60,
  /** 1 ターン（1 年）あたりの平均の伸び */
  meanPerTurn: 384,
  baseSd: 20,
  sdPerTurn: 59,
} as const;

/** 標準正規分布の累積分布関数（Abramowitz & Stegun 7.1.26、誤差 1.5e-7 以下） */
export function normalCdf(z: number): number {
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const poly = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  const erf = 1 - poly * Math.exp(-x * x);
  return z >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
}

/** その時期（turn）の同世代の総合値の平均と標準偏差 */
export function peerDistribution(turn: number): { mean: number; sd: number } {
  return {
    mean: PEER_MODEL.baseMean + PEER_MODEL.meanPerTurn * turn,
    sd: PEER_MODEL.baseSd + PEER_MODEL.sdPerTurn * turn,
  };
}

/** 総合値 total の人が、turn の時点で同世代 10,000 人中何位か（1〜10,000） */
export function peerRank(total: number, turn: number): number {
  const { mean, sd } = peerDistribution(turn);
  const above = 1 - normalCdf((total - mean) / sd);
  return Math.min(PEER_COUNT, Math.max(1, Math.floor(PEER_COUNT * above) + 1));
}
