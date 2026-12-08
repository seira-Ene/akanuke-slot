-- 第7週 ステップ4: 成長アルバム（終えた人生の記録）
-- 前提: 20261223000000_chance_and_mission.sql（前兆・ミッションつきの record_cycle_spin・start_new_cycle）を実行済みであること。
-- 称号・★・総合値・順位の計算はアプリ（src/domain/result.ts）が行い、ここでは保存だけをする（ゲームのルールを SQL に書かない）。
-- 各年齢の軌跡は、今もある spins（その周の 15 回のスピン）から、アプリが 30 歳の値から逆にたどって作る。

-- lives：終えた人生（1 周 1 行）。ステータス・得意・苦手は、始め直す直前の players の行から写す
create table if not exists public.lives (
  player_id uuid not null default auth.uid() references public.players (id) on delete cascade,
  cycle integer not null check (cycle >= 0),
  stats jsonb not null,
  strong text not null references public.categories (id),
  weak text not null references public.categories (id),
  title text not null check (char_length(title) between 1 and 40),
  stars integer not null check (stars between 1 and 5),
  total integer not null check (total >= 0),
  -- 同世代 41 億人中の順位（integer の上限 約 21 億を超えるので bigint）
  peer_rank bigint not null check (peer_rank between 1 and 4100000000),
  finished_at timestamptz not null default now(),
  primary key (player_id, cycle)
);

-- RLS：自分の行だけ読める・入れられる。update・delete のポリシーは作らない（アルバムは書きかえない）
alter table public.lives enable row level security;
drop policy if exists "lives: read own" on public.lives;
create policy "lives: read own" on public.lives
  for select to authenticated using (player_id = auth.uid());
drop policy if exists "lives: insert own" on public.lives;
create policy "lives: insert own" on public.lives
  for insert to authenticated with check (player_id = auth.uid());

revoke all on public.lives from anon;
grant select, insert on public.lives to authenticated;

-- もう一度人生を始める（アルバムつき）：終えた人生を lives に残してから、新しい周にする（1 つのトランザクション）。
-- 前の版（引数 4 つ）は残す：このマイグレーションを実行してから新しい版のアプリが公開されるまでの間も、
-- 公開中のアプリで始め直せるように（引数の名前で呼び分けられる）。次のマイグレーションで消す。
create or replace function public.start_new_cycle(
  p_expected_cycle integer,
  p_stats jsonb,
  p_strong text,
  p_weak text,
  p_title text,
  p_stars integer,
  p_total integer,
  p_peer_rank bigint
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  insert into public.lives (player_id, cycle, stats, strong, weak, title, stars, total, peer_rank)
  select p.id, p.cycle, p.stats, p.strong, p.weak, p_title, p_stars, p_total, p_peer_rank
    from public.players p
   where p.id = auth.uid() and p.cycle = p_expected_cycle;
  if not found then
    raise exception 'cycle_conflict: 周が一致しません（別のタブで人生を始め直した可能性があります）';
  end if;

  update public.players
     set cycle = p_expected_cycle + 1, turn = 0, age = 0, stats = p_stats, strong = p_strong, weak = p_weak,
         boost = false, chance = null, mission = null, updated_at = now()
   where id = auth.uid() and cycle = p_expected_cycle;
  if not found then
    raise exception 'cycle_conflict: 周が一致しません（別のタブで人生を始め直した可能性があります）';
  end if;
end;
$$;

revoke execute on function public.start_new_cycle(integer, jsonb, text, text, text, integer, integer, bigint) from public, anon;
grant execute on function public.start_new_cycle(integer, jsonb, text, text, text, integer, integer, bigint) to authenticated;

-- 前のマイグレーションで残しておいた、前兆・ミッションなしのスピンの保存（引数 5 つ）は、もう使っていないので消す
drop function if exists public.record_cycle_spin(integer, integer, integer, jsonb, jsonb);

-- API（PostgREST）に新しい表と関数をすぐ見つけてもらう
notify pgrst, 'reload schema';
