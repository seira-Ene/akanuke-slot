import { useState } from 'react';
import { portraitArt, type ArtLibrary } from '../domain/art';
import type { CharacterId } from '../domain/heroine';
import { CHARACTERS, othersUnlocked, progressOf, SECRET_CHARACTER, type Collection, type UnlockFacts } from '../domain/unlock';
import { ArtImage } from './ArtImage';

interface Props {
  collection: Collection;
  facts: UnlockFacts;
  art: ArtLibrary;
  /** いまの人生がまだ 0 歳（着せ替えるとすぐ変わる） */
  changesNow: boolean;
  onSelect: (id: CharacterId) => void;
}

/**
 * 👗 キャラ（アルバムのタブ）：7 人のキャラとテーマカラー。解放した子は押すと着せ替え、
 * 未解放の子は「？？？ 🔒」で、押すと解放の条件と進み具合が出る。7 人目はシークレットの特別な枠
 */
export function CharacterBook({ collection, facts, art, changesNow, onSelect }: Props) {
  const [opened, setOpened] = useState<CharacterId | null>(null);
  const others = othersUnlocked(collection.unlocked);
  return (
    <section aria-label="キャラとテーマカラー">
      <p className="text-xs text-ink-soft">
        解放 {collection.unlocked.length}/{CHARACTERS.length}。
        {changesNow ? 'テーマカラーとキャラは、押すとすぐ変わります。' : 'テーマカラーはすぐ、キャラは次の人生から変わります。'}
      </p>
      <ul className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
        {CHARACTERS.map((c) => {
          const unlocked = collection.unlocked.includes(c.id);
          const selected = collection.selected === c.id;
          const secret = c.id === SECRET_CHARACTER;
          const progress = progressOf(c.condition, facts, others);
          const frame = secret
            ? 'bg-[linear-gradient(135deg,#f9a8d4,#fde68a,#a7f3d0,#a5f3fc,#c4b5fd)] p-[2px]'
            : selected
              ? 'bg-pink-400 p-[2px]'
              : 'bg-white/10 p-px';
          return (
            <li key={c.id} data-testid={`character-${c.id}`} data-unlocked={unlocked ? 'true' : 'false'} className={`rounded-2xl ${frame}`}>
              <div className="flex h-full flex-col items-center gap-1.5 rounded-[15px] bg-night-900 p-2.5 text-center">
                {unlocked ? (
                  <>
                    <div className="relative h-24 w-24 overflow-hidden rounded-xl bg-night-800">
                      <ArtImage
                        art={portraitArt(art, c.id)}
                        imageClassName="h-full w-full object-cover object-top"
                        emojiClassName="flex h-full w-full items-center justify-center text-5xl"
                        decorative
                      />
                    </div>
                    <p className="text-[10px] font-bold text-ink-soft">{c.persona}</p>
                    <p className="text-sm leading-tight font-extrabold">{c.theme}</p>
                    <Swatch colors={c.swatch} />
                    {selected ? (
                      <span className="mt-auto rounded-full bg-pink-400/20 px-2.5 py-1 text-[11px] font-extrabold text-pink-200 ring-1 ring-pink-300/50">
                        👗 着せ替え中
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onSelect(c.id)}
                        aria-label={`${c.theme}に着せ替える`}
                        className="mt-auto rounded-full bg-pink-500 px-3 py-1 text-[11px] font-extrabold text-white shadow-sm"
                      >
                        着せ替える
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      aria-expanded={opened === c.id}
                      aria-label={secret ? '？？？（シークレット）の解放の条件' : `？？？（${progress.label}）の解放の条件`}
                      onClick={() => setOpened(opened === c.id ? null : c.id)}
                      className="flex h-24 w-24 flex-col items-center justify-center rounded-xl bg-night-800 text-ink-soft ring-1 ring-white/10"
                    >
                      <span aria-hidden="true" className="text-3xl">
                        🔒
                      </span>
                      <span className="mt-1 text-sm font-extrabold">？？？</span>
                    </button>
                    <p className="text-[10px] font-bold text-ink-soft">{secret ? 'シークレット' : '未解放'}</p>
                    <ProgressBar done={progress.done} total={progress.total} label={progress.label} />
                    {opened === c.id && (
                      <p role="note" className="rounded-lg bg-night-800 px-2 py-1.5 text-[11px] leading-snug text-ink">
                        {c.hint}
                      </p>
                    )}
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Swatch({ colors }: { colors: readonly [string, string, string] }) {
  return (
    <span aria-hidden="true" className="flex gap-1">
      {colors.map((c) => (
        <span key={c} className="h-3 w-3 rounded-full ring-1 ring-white/30" style={{ background: c }} />
      ))}
    </span>
  );
}

function ProgressBar({ done, total, label }: { done: number; total: number; label: string }) {
  return (
    <div className="w-full">
      <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full bg-pink-400" style={{ width: `${Math.round((done / total) * 100)}%` }} />
      </div>
      <p className="mt-0.5 text-[10px] font-bold text-ink-soft tabular-nums">{label}</p>
    </div>
  );
}
