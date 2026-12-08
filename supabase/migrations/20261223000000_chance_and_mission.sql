-- 第6週 ステップ2: 前兆・チャンスゾーンと特別ミッション
-- 前提: 20261222000000_life_age.sql（age 列・年齢つきの record_cycle_spin）を実行済みであること。
-- 前兆の抽選・ミッションの判定・ボーナスの計算はアプリ（src/domain/chance.ts・mission.ts）が行う。
-- ここでは保存だけをする（ゲームのルールを SQL に書かない）。

-- players：今の前兆（次の 1 回がチャンスゾーン。1 白・2 青・3 緑・4 赤）と、進行中のミッション
alter table public.players add column if not exists chance integer check (chance between 1 and 4);
alter table public.players add column if not exists mission jsonb;

-- spins：そのスピンがチャンスゾーンだったか、ミッションの結果、達成で全ステータスに足した値
alter table public.spins add column if not exists chance integer check (chance between 1 and 4);
alter table public.spins add column if not exists mission_result text check (mission_result in ('success', 'failure'));
alter table public.spins add column if not exists bonus integer not null default 0 check (bonus >= 0);

-- スピンの保存（前兆・ミッションつき）。
-- 前の版（引数 5 つ）は残す：このマイグレーションを実行してから新しい版のアプリが公開されるまでの間も、
-- 公開中のアプリで回せるように（引数の名前で呼び分けられる）。次のマイグレーションで消す。
create or replace function public.record_cycle_spin(
  p_cycle integer,
  p_expected_turn integer,
  p_age integer,
  p_stats jsonb,
  p_gains jsonb,
  p_chance integer,
  p_mission jsonb,
  p_spin_chance integer,
  p_mission_result text,
  p_bonus integer
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.players
     set turn = p_expected_turn + 1, age = p_age, stats = p_stats, chance = p_chance, mission = p_mission,
         updated_at = now()
   where id = auth.uid() and cycle = p_cycle and turn = p_expected_turn;
  if not found then
    raise exception 'turn_conflict: ターンが一致しません（別のタブで回した可能性があります）';
  end if;

  insert into public.spins (player_id, cycle, turn, age, gains, chance, mission_result, bonus)
  values (auth.uid(), p_cycle, p_expected_turn, p_age, p_gains, p_spin_chance, p_mission_result, p_bonus);
end;
$$;

-- もう一度人生を始める: 前兆とミッションも空にする（引数は前の版と同じなので置き換える）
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
         boost = false, chance = null, mission = null, updated_at = now()
   where id = auth.uid() and cycle = p_expected_cycle;
  if not found then
    raise exception 'cycle_conflict: 周が一致しません（別のタブで人生を始め直した可能性があります）';
  end if;
end;
$$;

revoke execute on function public.record_cycle_spin(integer, integer, integer, jsonb, jsonb, integer, jsonb, integer, text, integer)
  from public, anon;
grant execute on function public.record_cycle_spin(integer, integer, integer, jsonb, jsonb, integer, jsonb, integer, text, integer)
  to authenticated;

-- RLS：新しい列は players / spins の既存のポリシー（自分の行だけ select / insert / update）の範囲内なので、追加のポリシーは不要

-- API（PostgREST）に新しい関数をすぐ見つけてもらう
notify pgrst, 'reload schema';
