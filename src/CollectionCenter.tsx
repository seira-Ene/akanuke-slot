import { useEffect, useMemo, useRef, useState } from 'react';
import type { CollectionRepository } from './data/collectionRepository';
import { mergeEffects, type EffectId } from './domain/effectBook';
import type { CharacterId } from './domain/heroine';
import { newUnlocksOf, selectCharacter, withUnlocked, type Collection } from './domain/unlock';

/** その場で分かる解放の事実（保存しているシェア・演出図鑑は Collection の側） */
export interface LiveFacts {
  /** 30 歳で終えた人生の数 */
  readonly goals: number;
  /** アプリとして開いている */
  readonly app: boolean;
  /** 送ったお問い合わせの数 */
  readonly inquiries: number;
}

/** 知らせる出来事（書いていないものはそのまま） */
export interface CollectionReport {
  /** 30 歳で人生を終えた（1 つ増える） */
  readonly finishedLife?: boolean;
  readonly inquiries?: number;
  /** シェアのボタンを押した */
  readonly shared?: boolean;
  /** 出会った演出 */
  readonly effects?: readonly EffectId[];
}

const NO_FACTS: LiveFacts = { goals: 0, app: false, inquiries: 0 };

/**
 * 👗 キャラ・テーマカラーの解放と 🎬 演出図鑑の状態。
 * 出来事を知らせる（report）たびに解放を判定し、新しく解放したキャラはお祝いの順番待ち（celebration）に並べる。
 * 見た目だけのデータなので、画面はすぐ進めて、保存は順番に後ろで行う（失敗したらコンソールだけ。次の保存で丸ごと書き直す）。
 * 読み込みに失敗したときは、保存してあるものを上書きして消さないよう、その間は保存しない（init の repo が null）
 */
export function useCollection(onCelebrate?: () => void) {
  const [collection, setCollection] = useState<Collection | null>(null);
  const [queue, setQueue] = useState<readonly CharacterId[]>([]);
  const [liveFacts, setLiveFacts] = useState<LiveFacts>(NO_FACTS);
  const celebrate = useRef(onCelebrate);
  useEffect(() => {
    celebrate.current = onCelebrate;
  });
  const latest = useRef<Collection | null>(null);
  const facts = useRef<LiveFacts>(NO_FACTS);
  const store = useRef<CollectionRepository | null>(null);
  const saving = useRef<Promise<void>>(Promise.resolve());

  const actions = useMemo(() => {
    function commit(next: Collection) {
      latest.current = next;
      setCollection(next);
      const repo = store.current;
      if (repo === null) return;
      saving.current = saving.current
        .then(() => repo.save(next))
        .catch((e: unknown) => console.warn('キャラの解放・演出図鑑を保存できませんでした', e));
    }

    /** 出来事を知らせる（事実をまとめ直して、解放を判定する） */
    function report(r: CollectionReport) {
      const c = latest.current;
      if (c === null) return;
      const f = facts.current;
      const nextFacts: LiveFacts = {
        goals: f.goals + (r.finishedLife === true ? 1 : 0),
        app: f.app,
        inquiries: r.inquiries ?? f.inquiries,
      };
      if (nextFacts.goals !== f.goals || nextFacts.inquiries !== f.inquiries) {
        facts.current = nextFacts;
        setLiveFacts(nextFacts);
      }
      let next = c;
      if (r.shared === true && !next.shared) next = { ...next, shared: true };
      if (r.effects !== undefined) {
        const merged = mergeEffects(next.seenEffects, r.effects);
        if (merged.length !== next.seenEffects.length) next = { ...next, seenEffects: merged };
      }
      const fresh = newUnlocksOf(next.unlocked, { ...nextFacts, shared: next.shared, seenEffects: next.seenEffects.length });
      if (fresh.length > 0) {
        next = withUnlocked(next, fresh);
        setQueue((q) => [...q, ...fresh]);
        celebrate.current?.();
      }
      if (next !== c) commit(next);
    }

    /**
     * 読み込んだ状態で始める（repo が null なら保存しない：演出ギャラリー・読み込みに失敗したとき）。
     * すでに満たしている条件（30 歳を遊び切った・アプリとして開いた など）は、ここで解放する
     */
    function init(c: Collection, repo: CollectionRepository | null, live: LiveFacts, effects: readonly EffectId[]) {
      store.current = repo;
      latest.current = c;
      facts.current = live;
      setLiveFacts(live);
      setCollection(c);
      report({ effects });
    }

    /** 着せ替え（テーマカラーはすぐ、キャラは次の人生から） */
    function select(id: CharacterId) {
      const c = latest.current;
      if (c === null || c.selected === id) return;
      commit(selectCharacter(c, id));
    }

    /** いまのお祝いを閉じて、次へ */
    function dismiss() {
      setQueue((q) => q.slice(1));
    }

    return { report, init, select, dismiss };
  }, []);

  return {
    ...actions,
    collection,
    /** いまのお祝い（順番待ちの先頭） */
    celebration: queue[0] ?? null,
    /** まだ出していないお祝いの数（いまのものを含む） */
    pending: queue.length,
    /** いまの事実（キャラの一覧の進み具合に出す） */
    facts: liveFacts,
  };
}
