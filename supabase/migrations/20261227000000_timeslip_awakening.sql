-- 第8週の仕上げ: 30 歳のタイムスリップ抽選と、覚醒ゾーン（AWAKENING ZONE）
-- 前提: 20261226000000_peer_million.sql まで実行済みであること。
-- タイムスリップ・覚醒ゾーンの抽選、戻る年齢の計算はアプリ（src/domain/timeslip.ts・awakening.ts）が行う。ここでは保存だけをする。
-- 足す列はすべて既定値つきで、今の関数（引数 13 個の record_cycle_spin・引数 9 個の start_new_cycle）も使えるので、
-- このマイグレーションを実行してから新しい版のアプリが公開されるまでの間も、公開中のアプリで遊べる。

-- players：覚醒ゾーンの残りの回数（次の回から数える。なければ null）と、この人生でしたタイムスリップ（1 人生に 1 回まで）
alter table public.players add column if not exists awakening integer check (awakening between 1 and 3);
alter table public.players add column if not exists time_slip text check (time_slip in ('gold', 'rainbow'));

-- spins：道のり（0：0 歳からの 1 回目／1：タイムスリップで戻ったあと）・覚醒ゾーンの回か・30 歳の抽選の結果
-- （列名の lap は「何周目の道のり」。loop は PL/pgSQL の予約語なので使わない）
alter table public.spins add column if not exists lap integer not null default 0 check (lap in (0, 1));
alter table public.spins add column if not exists awakening boolean not null default false;
alter table public.spins add column if not exists time_slip text check (time_slip in ('red', 'gold', 'rainbow'));

-- タイムスリップすると同じ周・同じ turn をもう一度回すので、一意を「周・道のり・turn」にする
alter table public.spins drop constraint if exists spins_player_id_cycle_turn_key;
alter table public.spins drop constraint if exists spins_player_id_cycle_lap_turn_key;
alter table public.spins add constraint spins_player_id_cycle_lap_turn_key unique (player_id, cycle, lap, turn);

-- lives：タイムスリップした人生なら、その種類（アルバムの札）
alter table public.lives add column if not exists time_slip text check (time_slip in ('gold', 'rainbow'));

-- スピンの保存（覚醒ゾーン・道のり・タイムスリップ抽選の結果つき）。
-- 前の版（引数 13 個）は残す（公開の切り替えの間だけ。次のマイグレーションで消す）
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
  p_bonus integer,
  p_kakuhen integer,
  p_spin_kakuhen boolean,
  p_premium boolean,
  p_awakening integer,
  p_spin_awakening boolean,
  p_lap integer,
  p_time_slip text
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.players
     set turn = p_expected_turn + 1, age = p_age, stats = p_stats, chance = p_chance, mission = p_mission,
         kakuhen = p_kakuhen, awakening = p_awakening, updated_at = now()
   where id = auth.uid() and cycle = p_cycle and turn = p_expected_turn;
  if not found then
    raise exception 'turn_conflict: ターンが一致しません（別のタブで回した可能性があります）';
  end if;

  insert into public.spins (player_id, cycle, lap, turn, age, gains, chance, mission_result, bonus, kakuhen, premium,
                            awakening, time_slip)
  values (auth.uid(), p_cycle, p_lap, p_expected_turn, p_age, p_gains, p_spin_chance, p_mission_result, p_bonus,
          p_spin_kakuhen, p_premium, p_spin_awakening, p_time_slip);
end;
$$;

revoke execute on function public.record_cycle_spin(
  integer, integer, integer, jsonb, jsonb, integer, jsonb, integer, text, integer, integer, boolean, boolean,
  integer, boolean, integer, text
) from public, anon;
grant execute on function public.record_cycle_spin(
  integer, integer, integer, jsonb, jsonb, integer, jsonb, integer, text, integer, integer, boolean, boolean,
  integer, boolean, integer, text
) to authenticated;

-- タイムスリップ：30 歳（p_expected_turn）で、まだタイムスリップしていない人生だけ、戻った年齢にする（ステータスはそのまま）。
-- 戻る turn・年齢はアプリが計算して渡す。前兆・ミッション・確変・覚醒ゾーンはなしから始める
create or replace function public.apply_time_slip(
  p_cycle integer,
  p_expected_turn integer,
  p_turn integer,
  p_age integer,
  p_time_slip text
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.players
     set turn = p_turn, age = p_age, time_slip = p_time_slip, chance = null, mission = null, kakuhen = null,
         awakening = null, updated_at = now()
   where id = auth.uid() and cycle = p_cycle and turn = p_expected_turn and time_slip is null;
  if not found then
    raise exception 'slip_conflict: タイムスリップできる状態ではありません（別のタブで回した可能性があります）';
  end if;
end;
$$;

revoke execute on function public.apply_time_slip(integer, integer, integer, integer, text) from public, anon;
grant execute on function public.apply_time_slip(integer, integer, integer, integer, text) to authenticated;

-- もう一度人生を始める：終えた人生のタイムスリップも lives に写し、次の人生はタイムスリップ・覚醒ゾーンなしから
create or replace function public.start_new_cycle(
  p_expected_cycle integer,
  p_stats jsonb,
  p_strong text,
  p_weak text,
  p_title text,
  p_stars integer,
  p_total integer,
  p_peer_rank bigint,
  p_heroine text
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  insert into public.lives (player_id, cycle, stats, strong, weak, title, stars, star_scale, total, peer_rank, heroine,
                            time_slip)
  select p.id, p.cycle, p.stats, p.strong, p.weak, p_title, p_stars, 10, p_total, p_peer_rank, p.heroine, p.time_slip
    from public.players p
   where p.id = auth.uid() and p.cycle = p_expected_cycle;
  if not found then
    raise exception 'cycle_conflict: 周が一致しません（別のタブで人生を始め直した可能性があります）';
  end if;

  update public.players
     set cycle = p_expected_cycle + 1, turn = 0, age = 0, stats = p_stats, strong = p_strong, weak = p_weak,
         heroine = p_heroine, boost = false, chance = null, mission = null, kakuhen = null, awakening = null,
         time_slip = null, updated_at = now()
   where id = auth.uid() and cycle = p_expected_cycle;
  if not found then
    raise exception 'cycle_conflict: 周が一致しません（別のタブで人生を始め直した可能性があります）';
  end if;
end;
$$;

-- 前のマイグレーションで残しておいた版は、もう使っていないので消す
-- （前兆・ミッションつきのスピンの保存 引数 10 個／★10 段階より前の始め直し 引数 8 つ）
drop function if exists public.record_cycle_spin(integer, integer, integer, jsonb, jsonb, integer, jsonb, integer, text, integer);
drop function if exists public.start_new_cycle(integer, jsonb, text, text, text, integer, integer, bigint);

-- RLS：新しい列と関数は players / spins / lives の今のポリシー（自分の行だけ）の範囲内なので、ポリシーの追加はなし

-- API（PostgREST）に新しい列と関数をすぐ見つけてもらう
notify pgrst, 'reload schema';
