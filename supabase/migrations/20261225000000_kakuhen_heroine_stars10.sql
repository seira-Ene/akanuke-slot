-- 第8週: ★10 段階・確変モード・ヒロインとモンスター娘ルート（変更計画書 docs/plans/week08-thrill-heroines.md の 6 章）
-- 前提: 20261224000000_lives.sql（lives・アルバムつきの start_new_cycle）を実行済みであること。
-- 確変の突入・継続の抽選、★・称号の計算、ヒロインの抽選はアプリ（src/domain/）が行う。ここでは保存だけをする。
-- 足す列はすべて既定値つきで、今の関数も残すので、公開中の第 7 週の版のアプリもそのまま動く。

-- players：確変の残りの回数（次の回から数える。確変でなければ null）と、この人生のヒロイン（今の人生は brown）
alter table public.players add column if not exists kakuhen integer check (kakuhen between 1 and 15);
alter table public.players add column if not exists heroine text not null default 'brown'
  check (heroine in ('green', 'pink', 'violet', 'silver', 'blonde', 'brown', 'monster'));

-- spins：確変中に回した回か・PREMIUM（確変突入確定）の回か
alter table public.spins add column if not exists kakuhen boolean not null default false;
alter table public.spins add column if not exists premium boolean not null default false;

-- lives：★の段階（第 7 週に終えた人生は 5 段階、これからは 10 段階）と、その人生のヒロイン
alter table public.lives add column if not exists star_scale integer not null default 5 check (star_scale in (5, 10));
alter table public.lives add column if not exists heroine text not null default 'brown'
  check (heroine in ('green', 'pink', 'violet', 'silver', 'blonde', 'brown', 'monster'));
-- ★の制約を「1〜5」から「1〜star_scale」にする（列の制約の名前は lives_stars_check）
alter table public.lives drop constraint if exists lives_stars_check;
alter table public.lives add constraint lives_stars_check check (stars between 1 and star_scale);

-- スピンの保存（確変・PREMIUM つき）。
-- 前の版（引数 10 個）は残す：このマイグレーションを実行してから新しい版のアプリが公開されるまでの間も、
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
  p_bonus integer,
  p_kakuhen integer,
  p_spin_kakuhen boolean,
  p_premium boolean
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.players
     set turn = p_expected_turn + 1, age = p_age, stats = p_stats, chance = p_chance, mission = p_mission,
         kakuhen = p_kakuhen, updated_at = now()
   where id = auth.uid() and cycle = p_cycle and turn = p_expected_turn;
  if not found then
    raise exception 'turn_conflict: ターンが一致しません（別のタブで回した可能性があります）';
  end if;

  insert into public.spins (player_id, cycle, turn, age, gains, chance, mission_result, bonus, kakuhen, premium)
  values (auth.uid(), p_cycle, p_expected_turn, p_age, p_gains, p_spin_chance, p_mission_result, p_bonus,
          p_spin_kakuhen, p_premium);
end;
$$;

revoke execute on function public.record_cycle_spin(
  integer, integer, integer, jsonb, jsonb, integer, jsonb, integer, text, integer, integer, boolean, boolean
) from public, anon;
grant execute on function public.record_cycle_spin(
  integer, integer, integer, jsonb, jsonb, integer, jsonb, integer, text, integer, integer, boolean, boolean
) to authenticated;

-- もう一度人生を始める（★10 段階・ヒロインつき）：終えた人生を lives に残してから、次のヒロインで新しい周にする。
-- 前の版（引数 8 つ）は、公開の切り替えの間だけ残す。次のマイグレーションで消す。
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
  insert into public.lives (player_id, cycle, stats, strong, weak, title, stars, star_scale, total, peer_rank, heroine)
  select p.id, p.cycle, p.stats, p.strong, p.weak, p_title, p_stars, 10, p_total, p_peer_rank, p.heroine
    from public.players p
   where p.id = auth.uid() and p.cycle = p_expected_cycle;
  if not found then
    raise exception 'cycle_conflict: 周が一致しません（別のタブで人生を始め直した可能性があります）';
  end if;

  update public.players
     set cycle = p_expected_cycle + 1, turn = 0, age = 0, stats = p_stats, strong = p_strong, weak = p_weak,
         heroine = p_heroine, boost = false, chance = null, mission = null, kakuhen = null, updated_at = now()
   where id = auth.uid() and cycle = p_expected_cycle;
  if not found then
    raise exception 'cycle_conflict: 周が一致しません（別のタブで人生を始め直した可能性があります）';
  end if;
end;
$$;

revoke execute on function public.start_new_cycle(integer, jsonb, text, text, text, integer, integer, bigint, text)
  from public, anon;
grant execute on function public.start_new_cycle(integer, jsonb, text, text, text, integer, integer, bigint, text)
  to authenticated;

-- 第 7 週で残しておいた、アルバムなしの始め直し（引数 4 つ）は、もう使っていないので消す
drop function if exists public.start_new_cycle(integer, jsonb, text, text);

-- RLS：新しい列は players / spins / lives の今のポリシー（自分の行だけ）の範囲内なので、ポリシーの追加はなし

-- API（PostgREST）に新しい列と関数をすぐ見つけてもらう
notify pgrst, 'reload schema';
