/**
 * 同世代ランキング（架空）。
 * 「同世代 100 万人」の総合値が正規分布に従うと仮定し、上側確率から順位を出す。実在の人とは比べない。
 * 同世代の平均・ばらつきは年齢とともに増えるが、このアプリで育てた人が追い越していけるように、
 * 平均の伸びはプレイヤーの標準的な伸びより小さくしてある。
 * 30 歳では、ふつうの人が数万〜十数万位、上位 10% の人が数千位以内、上位 0.1〜0.5% の人が 1 位を争う。
 * タイムスリップした人生は 30 歳の値がぐんと伸びるので、30 歳のばらつきを大きめにしてある
 * （数値は npm run sim で確認して決める。目標は balance.test.ts）。
 * 第 7 週までは 41 億人中だった（アルバムのその頃の記録は 41 億人中のまま出す）。
 */
export const PEER_COUNT = 1_000_000;
/** 画面・シェアでの人数の呼び方 */
export const PEER_LABEL = '100万';
/** 第 7 週までの人数と呼び方（アルバムの古い記録に使う） */
export const OLD_PEER_COUNT = 4_100_000_000;
export const OLD_PEER_LABEL = '41億';
export const PEER_MODEL = {
  /** turn 0 の同世代の平均（新規プレイヤーの初期総合値の平均と同じにして、最初は真ん中くらいから始まる） */
  baseMean: 60,
  /** 1 ターン（2 歳）あたりの平均の伸び */
  meanPerTurn: 80.5,
  baseSd: 40,
  sdPerTurn: 18.5,
} as const;

/**
 * 補誤差関数 erfc(x)（Numerical Recipes の erfcc。どの x でも相対誤差 1.2e-7 以下）。
 * 1 位の近く（上側確率 1e-6〜1e-10 くらい）でも精度が落ちないよう、1 − erf ではなく直接求める
 */
export function erfc(x: number): number {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.5 * z);
  const r =
    t *
    Math.exp(
      -z * z -
        1.26551223 +
        t *
          (1.00002368 +
            t *
              (0.37409196 +
                t *
                  (0.09678418 +
                    t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))),
    );
  return x >= 0 ? r : 2 - r;
}

/** 標準正規分布で z より上になる確率（上側確率） */
export function upperTail(z: number): number {
  return erfc(z / Math.SQRT2) / 2;
}

/** 標準正規分布の累積分布関数 */
export function normalCdf(z: number): number {
  return 1 - upperTail(z);
}

/** その時期（turn）の同世代の総合値の平均と標準偏差 */
export function peerDistribution(turn: number): { mean: number; sd: number } {
  return {
    mean: PEER_MODEL.baseMean + PEER_MODEL.meanPerTurn * turn,
    sd: PEER_MODEL.baseSd + PEER_MODEL.sdPerTurn * turn,
  };
}

/** 総合値 total の人が、turn の時点で同世代 100 万人中何位か（1〜1,000,000） */
export function peerRank(total: number, turn: number): number {
  const { mean, sd } = peerDistribution(turn);
  const above = upperTail((total - mean) / sd);
  return Math.min(PEER_COUNT, Math.max(1, Math.floor(PEER_COUNT * above) + 1));
}
