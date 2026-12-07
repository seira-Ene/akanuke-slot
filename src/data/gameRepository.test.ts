import { describe, expect, it } from 'vitest';
import { applySpin, newGame, resolveAction } from '../domain/game';
import { mapStatIds } from '../domain/types';
import { memoryStorage, seededRng } from '../test/helpers';
import { createLocalGameRepository, LOCAL_GAME_KEY } from './gameRepository';

const action = { itemId: 1, statId: 'skincare', title: '洗顔', status: 'pending' } as const;
const gains = mapStatIds(() => ({ delta: 2, rarity: 'normal' as const }));

describe('createLocalGameRepository', () => {
  it('何も保存されていなければ null', async () => {
    expect(await createLocalGameRepository(memoryStorage()).load()).toBeNull();
  });

  it('作成 → スピン → 完了 を保存し、作り直したリポジトリでも同じ状態に戻る', async () => {
    const storage = memoryStorage();
    const repo = createLocalGameRepository(storage);
    const s0 = newGame(seededRng(1));
    await repo.create(s0);
    const s1 = applySpin(s0, gains, action);
    await repo.saveSpin(s1);
    const s2 = resolveAction(s1, 'done');
    await repo.resolveAction(s2);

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
    const s1 = applySpin(s0, gains, action);
    await repo.saveSpin(s1);
    await expect(repo.saveSpin(s1)).rejects.toThrow('ターン');
  });

  it('対応待ちでないアクションは保存しない', async () => {
    const repo = createLocalGameRepository(memoryStorage());
    const s0 = newGame(seededRng(1));
    await repo.create(s0);
    const s1 = applySpin(s0, gains, action);
    await repo.saveSpin(s1);
    const s2 = resolveAction(s1, 'done');
    await repo.resolveAction(s2);
    await expect(repo.resolveAction(s2)).rejects.toThrow('対応待ち');
  });

  it('壊れたデータは「まだ遊んでいない」扱い', async () => {
    const storage = memoryStorage({ [LOCAL_GAME_KEY]: '{"turn":"broken"' });
    expect(await createLocalGameRepository(storage).load()).toBeNull();
  });
});
