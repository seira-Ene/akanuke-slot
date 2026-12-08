-- 第4週（ピボット）: 1 回転 = 1 年・4 回転で卒業。リアルアクションの完了／スキップを廃止し、
-- 卒業後は「もう一度入学する」で次の周（cycle）を始められるようにする。
-- 既存の行は cycle 0 になる。以前の遊び方で 4 回以上回していた人は「卒業」扱いになり、入学し直せる。
-- 過去のアクションの記録（action_item_id・action_status・boosted・players.boost）は消さずに残す（第 7 週の成長アルバムで使える）。

alter table public.players add column if not exists cycle integer not null default 0 check (cycle >= 0);
alter table public.spins add column if not exists cycle integer not null default 0 check (cycle >= 0);

-- アクションは記録しなくなったので、これからの行では空にできるようにする
alter table public.spins alter column action_item_id drop not null;
alter table public.spins alter column action_status drop not null;
alter table public.spins alter column action_status drop default;
alter table public.spins alter column boosted set default false;

-- 同じ周の同じ年の二重保存を防ぐ（周が変われば turn 0 から数え直す）
alter table public.spins drop constraint if exists spins_player_id_turn_key;
alter table public.spins drop constraint if exists spins_player_id_cycle_turn_key;
alter table public.spins add constraint spins_player_id_cycle_turn_key unique (player_id, cycle, turn);

-- 前の仕様の関数は使わないので消す
drop function if exists public.record_spin(integer, jsonb, boolean, jsonb, boolean, bigint);
drop function if exists public.resolve_action(integer, text, boolean);

-- スピン（1 年）の保存: players の更新と spins の追加を 1 つのトランザクションで行う。
-- players の周と turn が一致するときだけ成功する（2 つのタブで同時に回したときの食い違いを防ぐ楽観的ロック）。
-- 卒業の判定などのゲームのルールはアプリ側（src/domain）で行い、ここでは保存だけをする。
create or replace function public.record_cycle_spin(
  p_cycle integer,
  p_expected_turn integer,
  p_stats jsonb,
  p_gains jsonb
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.players
     set turn = p_expected_turn + 1, stats = p_stats, updated_at = now()
   where id = auth.uid() and cycle = p_cycle and turn = p_expected_turn;
  if not found then
    raise exception 'turn_conflict: ターンが一致しません（別のタブで回した可能性があります）';
  end if;

  insert into public.spins (player_id, cycle, turn, gains)
  values (auth.uid(), p_cycle, p_expected_turn, p_gains);
end;
$$;

-- もう一度入学する: 次の周の新しいゲームにする（周による楽観的ロック）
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
     set cycle = p_expected_cycle + 1, turn = 0, stats = p_stats, strong = p_strong, weak = p_weak,
         boost = false, updated_at = now()
   where id = auth.uid() and cycle = p_expected_cycle;
  if not found then
    raise exception 'cycle_conflict: 周が一致しません（別のタブで入学し直した可能性があります）';
  end if;
end;
$$;

revoke execute on function public.record_cycle_spin(integer, integer, jsonb, jsonb) from public, anon;
revoke execute on function public.start_new_cycle(integer, jsonb, text, text) from public, anon;
grant execute on function public.record_cycle_spin(integer, integer, jsonb, jsonb) to authenticated;
grant execute on function public.start_new_cycle(integer, jsonb, text, text) to authenticated;
