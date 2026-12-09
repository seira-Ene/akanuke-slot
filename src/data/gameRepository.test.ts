import { describe, expect, it } from 'vitest';
import { lifeRecordOf, type LifeRecord } from '../domain/album';
import { applySpin, newGame, restart } from '../domain/game';
import { GOAL_TURN } from '../domain/life';
import { resultOf } from '../domain/result';
import { applyTimeSlip } from '../domain/timeslip';
import { mapStatIds, type GameState } from '../domain/types';
import { memoryStorage, seededRng } from '../test/helpers';
import {
  createLocalGameRepository,
  lifeRowToRecord,
  LOCAL_GAME_KEY,
  livesKeyOf,
  spinsKeyOf,
  spinRowToRecord,
  startNewCycleArgs,
} from './gameRepository';
import { parseLifeRecord } from './parseLife';
import { SAMPLE_CATEGORIES } from './sampleData';

const gains = mapStatIds(() => ({ delta: 15, rarity: 'normal' as const }));

function toGoal(s: GameState): GameState {
  let next = s;
  for (let i = 0; i < GOAL_TURN; i++) next = applySpin(next, gains);
  return next;
}

describe('createLocalGameRepository', () => {
  it('何も保存されていなければ null', async () => {
    expect(await createLocalGameRepository(memoryStorage()).load()).toBeNull();
  });

  it('作成 → スピン を保存し、作り直したリポジトリでも同じ状態に戻る', async () => {
    const storage = memoryStorage();
    const repo = createLocalGameRepository(storage);
    const s0 = newGame(seededRng(1));
    await repo.create(s0);
    const s1 = applySpin(s0, gains);
    await repo.saveSpin(s1);
    const s2 = applySpin(s1, gains);
    await repo.saveSpin(s2);

    expect(await createLocalGameRepository(storage).load()).toEqual(s2);
  });

  it('create は既にあれば上書きしない', async () => {
    const storage = memoryStorage();
    const repo = createLocalGameRepository(storage);
    const first = newGame(seededRng(1));
    await repo.create(first);
    await repo.create(newGame(seededRng(2)));
    expect(await repo.load()).toEqual(first);
  });

  it('ターンが合わないスピンは保存しない（別タブとの食い違い）', async () => {
    const repo = createLocalGameRepository(memoryStorage());
    const s0 = newGame(seededRng(1));
    await repo.create(s0);
    const s1 = applySpin(s0, gains);
    await repo.saveSpin(s1);
    await expect(repo.saveSpin(s1)).rejects.toThrow('ターン');
  });

  it('30 歳のゴール後に人生を始め直すと次の周になり、同じ始め直しは二重に保存しない', async () => {
    const storage = memoryStorage();
    const repo = createLocalGameRepository(storage);
    const s0 = newGame(seededRng(1));
    await repo.create(s0);
    let s = s0;
    for (let i = 0; i < GOAL_TURN; i++) {
      s = applySpin(s, gains);
      await repo.saveSpin(s);
    }
    const again = restart(s, seededRng(2));
    const life = lifeRecordOf(s, resultOf(s, SAMPLE_CATEGORIES), null);
    await repo.startNewCycle(again, life);
    expect(await repo.load()).toEqual(again);
    await expect(repo.startNewCycle(again, life)).rejects.toThrow('周');

    // 前の周のスピンは、新しい周には保存できない
    await expect(repo.saveSpin(toGoal({ ...s0 }))).rejects.toThrow('ターン');
  });

  it('30 歳で金のタイムスリップ：戻った 24 歳の状態を保存し、2 周目のスピンは同じ turn でも別に残る。1 人生に 1 回だけ', async () => {
    const storage = memoryStorage();
    const repo = createLocalGameRepository(storage);
    const s0 = newGame(seededRng(1));
    await repo.create(s0);
    let s = s0;
    for (let i = 0; i < GOAL_TURN; i++) {
      s = applySpin(s, gains);
      // 30 歳に届いた回の抽選は金
      if (i === GOAL_TURN - 1 && s.lastSpin) s = { ...s, lastSpin: { ...s.lastSpin, timeSlip: 'gold' } };
      await repo.saveSpin(s);
    }
    // タイムスリップの前は人生を始め直せない状態のまま（タイムスリップでない状態は保存しない）
    await expect(repo.saveTimeSlip(s)).rejects.toThrow('タイムスリップ');
    const slipped = applyTimeSlip(s);
    await repo.saveTimeSlip(slipped);
    expect(await createLocalGameRepository(storage).load()).toEqual(slipped);
    await expect(repo.saveTimeSlip(slipped)).rejects.toThrow('タイムスリップ');

    let t = slipped;
    for (let i = 0; i < 3; i++) {
      t = applySpin(t, gains);
      await repo.saveSpin(t);
    }
    expect(t.turn).toBe(GOAL_TURN);
    const spins = await repo.loadSpins(0);
    expect(spins).toHaveLength(GOAL_TURN + 3);
    expect(spins.map((r) => `${r.loop}-${r.turn}`).slice(-4)).toEqual(['0-14', '1-12', '1-13', '1-14']);
    expect(spins[GOAL_TURN - 1]?.timeSlip).toBe('gold');
  });

  it('壊れたデータは「まだ遊んでいない」扱い', async () => {
    const storage = memoryStorage({ [LOCAL_GAME_KEY]: '{"turn":"broken"' });
    expect(await createLocalGameRepository(storage).load()).toBeNull();
  });
});

/** 0 歳から 30 歳まで回して保存する */
async function playToGoal(repo: ReturnType<typeof createLocalGameRepository>, seed: number, cycle = 0): Promise<GameState> {
  let s = newGame(seededRng(seed), cycle);
  if (cycle === 0) await repo.create(s);
  for (let i = 0; i < GOAL_TURN; i++) {
    s = applySpin(
      s,
      mapStatIds(() => ({ delta: 10 + i, rarity: 'normal' as const })),
    );
    await repo.saveSpin(s);
  }
  return s;
}

describe('アルバム（端末内）', () => {
  const at = new Date('2026-12-24T10:00:00.000Z');

  it('人生を始め直すと、終えた人生がアルバムに残り（日時つき）、その周の 15 回のスピンの記録も読める', async () => {
    const storage = memoryStorage();
    const repo = createLocalGameRepository(storage, LOCAL_GAME_KEY, () => at);
    expect(await repo.loadAlbum()).toEqual([]);
    const goal = await playToGoal(repo, 1);
    const life = lifeRecordOf(goal, resultOf(goal, SAMPLE_CATEGORIES), null);
    await repo.startNewCycle(restart(goal, seededRng(2)), life);

    expect(await repo.loadAlbum()).toEqual([{ ...life, finishedAt: at.toISOString() }]);
    const spins = await repo.loadSpins(0);
    expect(spins.map((s) => s.turn)).toEqual(Array.from({ length: GOAL_TURN }, (_, i) => i));
    expect(spins[3]?.gains.skincare.delta).toBe(13);
    expect(await repo.loadSpins(1)).toEqual([]);
    // 作り直したリポジトリでも読める
    expect(await createLocalGameRepository(storage).loadAlbum()).toHaveLength(1);
  });

  it('2 周ぶん残すと、新しい周が先に並ぶ。周ごとにスピンの記録が分かれる', async () => {
    const repo = createLocalGameRepository(memoryStorage(), LOCAL_GAME_KEY, () => at);
    const first = await playToGoal(repo, 1);
    let next = restart(first, seededRng(2));
    await repo.startNewCycle(next, lifeRecordOf(first, resultOf(first, SAMPLE_CATEGORIES), null));
    let second = next;
    for (let i = 0; i < GOAL_TURN; i++) {
      second = applySpin(
        second,
        mapStatIds(() => ({ delta: 30, rarity: 'gold' as const })),
      );
      await repo.saveSpin(second);
    }
    next = restart(second, seededRng(3));
    await repo.startNewCycle(next, lifeRecordOf(second, resultOf(second, SAMPLE_CATEGORIES), null));

    expect((await repo.loadAlbum()).map((l) => l.cycle)).toEqual([1, 0]);
    expect((await repo.loadSpins(1)).every((s) => s.gains.hair.rarity === 'gold')).toBe(true);
    expect((await repo.loadSpins(0)).every((s) => s.gains.hair.rarity === 'normal')).toBe(true);
  });

  it('始め直す前の周でない人生は残さない（状態も進めない）', async () => {
    const repo = createLocalGameRepository(memoryStorage());
    const goal = await playToGoal(repo, 1);
    const life = lifeRecordOf(goal, resultOf(goal, SAMPLE_CATEGORIES), null);
    await expect(repo.startNewCycle(restart(goal, seededRng(2)), { ...life, cycle: 5 })).rejects.toThrow('一致しません');
    expect(await repo.load()).toEqual(goal);
    expect(await repo.loadAlbum()).toEqual([]);
  });

  it('壊れたアルバム・スピンの記録は読まない（壊れた要素だけ飛ばす）', async () => {
    const storage = memoryStorage({ [livesKeyOf(LOCAL_GAME_KEY)]: '[{"cycle":"x"}', [spinsKeyOf(LOCAL_GAME_KEY)]: '[1,{"cycle":0}]' });
    const repo = createLocalGameRepository(storage);
    expect(await repo.loadAlbum()).toEqual([]);
    expect(await repo.loadSpins(0)).toEqual([]);
  });
});

describe('アルバム（Supabase に渡す引数と行の変換）', () => {
  const goalOf = (): GameState => {
    let s = newGame(seededRng(1));
    for (let i = 0; i < GOAL_TURN; i++) s = applySpin(s, gains);
    return s;
  };

  it('start_new_cycle には、新しい周の値と、アプリが計算した称号・★・総合値・順位を渡す', () => {
    const goal = goalOf();
    const life = lifeRecordOf(goal, resultOf(goal, SAMPLE_CATEGORIES), null);
    const next = restart(goal, seededRng(2));
    expect(startNewCycleArgs(next, life)).toEqual({
      p_expected_cycle: 0,
      p_stats: next.stats,
      p_strong: next.strong,
      p_weak: next.weak,
      p_title: life.title,
      p_stars: life.stars,
      p_total: life.total,
      p_peer_rank: life.peerRank,
      // 次の人生のヒロイン（終えた人生のヒロインは DB が players から lives に写す）
      p_heroine: next.heroine,
    });
    expect(life.starScale).toBe(10);
    expect(() => startNewCycleArgs(next, { ...life, cycle: 3 })).toThrow('一致しません');
  });

  it('lives の行（snake_case・bigint は文字列のこともある）を検証して記録にする（第 7 週の人生は ★5 段階・41 億人中）', () => {
    const row = {
      cycle: 2,
      stats: { skincare: 500, hair: 300, makeup: 280, fashion: 260, body: 240, lifestyle: 250 },
      strong: 'skincare',
      weak: 'body',
      title: 'みんなの憧れお姉さん',
      stars: 3,
      star_scale: 5,
      total: 1830,
      peer_rank: '3123456789',
      finished_at: '2026-12-24T10:00:00+00:00',
    };
    const life: LifeRecord = parseLifeRecord(lifeRowToRecord(row));
    expect(life.peerRank).toBe(3_123_456_789);
    expect(life.starScale).toBe(5);
    expect(life.finishedAt).toBe('2026-12-24T10:00:00+00:00');
    expect(() => parseLifeRecord(lifeRowToRecord({ ...row, peer_rank: '5000000000' }))).toThrow('peerRank');
    expect(() => parseLifeRecord(lifeRowToRecord({ ...row, stars: 6 }))).toThrow('stars');
    expect(() => parseLifeRecord(lifeRowToRecord({ ...row, finished_at: 'きのう' }))).toThrow('日時');
    // ヒロインの列がない・null の記録は今の女の子（brown）
    expect(life.heroine).toBe('brown');
  });

  it('lives の行のヒロインを読む（7 つの ID のどれか）', () => {
    const row = {
      cycle: 4,
      stats: { skincare: 520, hair: 400, makeup: 380, fashion: 360, body: 320, lifestyle: 300 },
      strong: 'skincare',
      weak: 'body',
      title: '伝説の美モンスター女神',
      stars: 10,
      star_scale: 10,
      total: 2600,
      peer_rank: 1,
      finished_at: null,
      heroine: 'monster',
    };
    expect(parseLifeRecord(lifeRowToRecord(row)).heroine).toBe('monster');
    expect(parseLifeRecord(lifeRowToRecord({ ...row, heroine: 'pink' })).heroine).toBe('pink');
    expect(() => parseLifeRecord(lifeRowToRecord({ ...row, heroine: 'purple' }))).toThrow('ヒロイン');
  });

  it('★10 段階の人生は ★1〜10・順位は 100 万位まで。段階は 5 か 10 だけ', () => {
    const row = {
      cycle: 3,
      stats: { skincare: 520, hair: 400, makeup: 380, fashion: 360, body: 320, lifestyle: 300 },
      strong: 'skincare',
      weak: 'body',
      title: '頂点に立つ伝説の垢抜け女神',
      stars: 10,
      star_scale: 10,
      total: 2280,
      peer_rank: '1',
      finished_at: null,
    };
    const life = parseLifeRecord(lifeRowToRecord(row));
    expect(life.stars).toBe(10);
    expect(life.starScale).toBe(10);
    expect(parseLifeRecord(lifeRowToRecord({ ...row, peer_rank: '1000000' })).peerRank).toBe(1_000_000);
    expect(() => parseLifeRecord(lifeRowToRecord({ ...row, peer_rank: '1000001' }))).toThrow('peerRank');
    expect(() => parseLifeRecord(lifeRowToRecord({ ...row, stars: 11 }))).toThrow('stars');
    expect(() => parseLifeRecord(lifeRowToRecord({ ...row, star_scale: 7 }))).toThrow('starScale');
    // 段階のない記録（第 7 週に端末内に残したもの）は 5 段階として読む
    expect(parseLifeRecord(lifeRowToRecord({ ...row, star_scale: undefined, stars: 4, peer_rank: 2_000_000 })).starScale).toBe(5);
  });

  it('spins の行も同じ形で読める（ミッションの結果は snake_case）', () => {
    expect(spinRowToRecord({ turn: 4, gains: {}, chance: 2, bonus: 15, mission_result: 'success' })).toEqual({
      turn: 4,
      gains: {},
      chance: 2,
      bonus: 15,
      missionResult: 'success',
    });
  });
});
