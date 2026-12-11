-- 本番公開後の改善: モンスター娘ルートを 0 歳ではなく、6 歳のデビューで分かれるようにする
-- 前提: 20261230000000_collections.sql まで実行済みであること。
-- 分かれるかどうかの抽選はアプリ（src/domain/heroine.ts の monsterBranchOf）が行う。ここではスピンといっしょにヒロインを保存するだけ。
-- 今の関数（引数 17 個の record_cycle_spin）は残すので、このマイグレーションを実行してから新しい版のアプリが公開されるまでの間も、
-- 公開中のアプリで遊べる（引数の名前で呼び分けられる）。

-- スピンの保存（ヒロインつき）。6 歳のデビューの回にモンスター娘ルートへ分かれたら、p_heroine が 'monster' になる。
-- ヒロインの値は players.heroine の制約（8 人）で確かめる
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
  p_time_slip text,
  p_heroine text
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.players
     set turn = p_expected_turn + 1, age = p_age, stats = p_stats, chance = p_chance, mission = p_mission,
         kakuhen = p_kakuhen, awakening = p_awakening, heroine = p_heroine, updated_at = now()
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
  integer, boolean, integer, text, text
) from public, anon;
grant execute on function public.record_cycle_spin(
  integer, integer, integer, jsonb, jsonb, integer, jsonb, integer, text, integer, integer, boolean, boolean,
  integer, boolean, integer, text, text
) to authenticated;

-- 前のマイグレーションで残しておいた版（引数 13 個。確変・PREMIUM つき）は、もう使っていないので消す
drop function if exists public.record_cycle_spin(
  integer, integer, integer, jsonb, jsonb, integer, jsonb, integer, text, integer, integer, boolean, boolean
);

-- RLS：players / spins の今のポリシー（自分の行だけ）の範囲内なので、ポリシーの追加はなし

-- API（PostgREST）に新しい関数をすぐ見つけてもらう
notify pgrst, 'reload schema';
