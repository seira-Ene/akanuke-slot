-- 第8週の仕上げ: キャラ・テーマカラーの解放（👗 着せ替え）と 🎬 演出図鑑
-- 前提: 20261229000000_access_logs.sql まで実行済みであること。
-- 1 人 1 行：解放したキャラ・選んでいるキャラ・演出図鑑で見た演出・シェアしたことがあるか。
-- 解放の判定（どの条件で解放するか）はアプリが行い、ここは保存だけ。
-- シークレットキャラ aurora をヒロインに足す（players.heroine・lives.heroine の制約）。
-- 公開中のアプリはこの表を使わず、制約は広げるだけなので、このマイグレーションを実行してから新しい版が公開されるまでの間も、そのまま遊べる。

create table if not exists public.collections (
  player_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  unlocked text[] not null default array['brown']::text[]
    check (unlocked <@ array['brown', 'violet', 'green', 'silver', 'pink', 'blonde', 'aurora']::text[] and cardinality(unlocked) between 1 and 7),
  selected text not null default 'brown'
    check (selected in ('brown', 'violet', 'green', 'silver', 'pink', 'blonde', 'aurora')),
  seen_effects text[] not null default array[]::text[]
    check (cardinality(seen_effects) <= 64 and array_to_string(seen_effects, ',') ~ '^[a-z,-]*$'),
  shared boolean not null default false,
  updated_at timestamptz not null default now()
);

-- 自分の行だけ読める・作れる・書き換えられる（消すポリシーは作らない）
alter table public.collections enable row level security;
drop policy if exists "collections: select own" on public.collections;
create policy "collections: select own" on public.collections
  for select to authenticated using (player_id = (select auth.uid()));
drop policy if exists "collections: insert own" on public.collections;
create policy "collections: insert own" on public.collections
  for insert to authenticated with check (player_id = (select auth.uid()));
drop policy if exists "collections: update own" on public.collections;
create policy "collections: update own" on public.collections
  for update to authenticated using (player_id = (select auth.uid())) with check (player_id = (select auth.uid()));
revoke all on public.collections from anon;
grant select, insert, update on public.collections to authenticated;

-- シークレットキャラ aurora をヒロインに足す（heroine の古い制約は名前によらず外してから、8 人の制約を付け直す）
do $$
declare
  r record;
begin
  for r in
    select c.conrelid::regclass as tbl, c.conname
      from pg_constraint c
     where c.contype = 'c'
       and c.conrelid in ('public.players'::regclass, 'public.lives'::regclass)
       and pg_get_constraintdef(c.oid) like '%heroine%'
  loop
    execute format('alter table %s drop constraint %I', r.tbl, r.conname);
  end loop;
end;
$$;
alter table public.players add constraint players_heroine_check
  check (heroine in ('green', 'pink', 'violet', 'silver', 'blonde', 'brown', 'aurora', 'monster'));
alter table public.lives add constraint lives_heroine_check
  check (heroine in ('green', 'pink', 'violet', 'silver', 'blonde', 'brown', 'aurora', 'monster'));

-- API（PostgREST）に新しい表をすぐ見つけてもらう
notify pgrst, 'reload schema';
