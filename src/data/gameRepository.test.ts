import { describe, expect, it } from 'vitest';
import { applySpin, newGame, restart } from '../domain/game';
import { GOAL_TURN } from '../domain/life';
import { mapStatIds, type GameState } from '../domain/types';
import { memoryStorage, seededRng } from '../test/helpers';
import { createLocalGameRepository, LOCAL_GAME_KEY } from './gameRepository';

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
    await repo.startNewCycle(again);
    expect(await repo.load()).toEqual(again);
    await expect(repo.startNewCycle(again)).rejects.toThrow('周');

    // 前の周のスピンは、新しい周には保存できない
    await expect(repo.saveSpin(toGoal({ ...s0 }))).rejects.toThrow('ターン');
  });

  it('壊れたデータは「まだ遊んでいない」扱い', async () => {
    const storage = memoryStorage({ [LOCAL_GAME_KEY]: '{"turn":"broken"' });
    expect(await createLocalGameRepository(storage).load()).toBeNull();
  });
});
