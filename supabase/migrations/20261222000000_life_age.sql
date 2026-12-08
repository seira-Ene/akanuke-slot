-- 第4週（2 回目のピボット）: 0 歳から 30 歳までの人生（1 回のスピンで 2 歳、15 回で 30 歳ゴール）。
-- 前提: 20261221000000_four_year_cycle.sql（cycle 列・record_cycle_spin・start_new_cycle）を実行済みであること。
-- 年齢はアプリ（src/domain/life.ts）が turn から計算して保存する。ここでは保存だけをする（ゲームのルールを SQL に書かない）。

-- 年齢の列。既存の行は「turn × 2 歳（最大 30 歳）」で一度だけ埋める（前の版で遊んでいた人は、その年齢から続きを遊べる。
-- 第 2・3 週のルールで 15 回以上回していた人は 30 歳 = ゴールになり、「もう一度人生を始める」から遊べる）
alter table public.players add column if not exists age integer check (age >= 0);
update public.players set age = least(turn, 15) * 2 where age is null;
alter table public.players alter column age set default 0;
alter table public.players alter column age set not null;

-- spins.age：そのスピンのあとの年齢（2〜30）
alter table public.spins add column if not exists age integer check (age >= 0);
update public.spins set age = least(turn + 1, 15) * 2 where age is null;
alter table public.spins alter column age set not null;

-- スピンの保存（年齢つき）。前の版（年齢なし）の関数は消す
drop function if exists public.record_cycle_spin(integer, integer, jsonb, jsonb);

create or replace function public.record_cycle_spin(
  p_cycle integer,
  p_expected_turn integer,
  p_age integer,
  p_stats jsonb,
  p_gains jsonb
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.players
     set turn = p_expected_turn + 1, age = p_age, stats = p_stats, updated_at = now()
   where id = auth.uid() and cycle = p_cycle and turn = p_expected_turn;
  if not found then
    raise exception 'turn_conflict: ターンが一致しません（別のタブで回した可能性があります）';
  end if;

  insert into public.spins (player_id, cycle, turn, age, gains)
  values (auth.uid(), p_cycle, p_expected_turn, p_age, p_gains);
end;
$$;

-- もう一度人生を始める: 次の周の 0 歳にする（周による楽観的ロック）
create or replace function public.start_new_cycle(
  p_expected_cycle integer,
  p_stats jsonb,
  p_strong text,
  p_weak text
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.players
     set cycle = p_expected_cycle + 1, turn = 0, age = 0, stats = p_stats, strong = p_strong, weak = p_weak,
         boost = false, updated_at = now()
   where id = auth.uid() and cycle = p_expected_cycle;
  if not found then
    raise exception 'cycle_conflict: 周が一致しません（別のタブで人生を始め直した可能性があります）';
  end if;
end;
$$;

revoke execute on function public.record_cycle_spin(integer, integer, integer, jsonb, jsonb) from public, anon;
revoke execute on function public.start_new_cycle(integer, jsonb, text, text) from public, anon;
grant execute on function public.record_cycle_spin(integer, integer, integer, jsonb, jsonb) to authenticated;
grant execute on function public.start_new_cycle(integer, jsonb, text, text) to authenticated;
