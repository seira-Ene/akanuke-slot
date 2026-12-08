-- 第 8 週 ステップ 4：同世代の順位を「41 億人中」から「100 万人中」に
-- 第 7 週に終えた人生（★5 段階・star_scale = 5）は 41 億人中の順位のまま残し、
-- 第 8 週からの人生（★10 段階・star_scale = 10）は 1〜100 万位にする。
-- 順位の計算はアプリ（src/domain/ranking.ts）が行い、ここでは範囲だけを確かめる。

-- 列の制約（lives_peer_rank_check：1〜41 億）を、star_scale ごとの範囲に置き換える
alter table public.lives drop constraint if exists lives_peer_rank_check;
alter table public.lives add constraint lives_peer_rank_check check (
  (star_scale = 5 and peer_rank between 1 and 4100000000)
  or (star_scale = 10 and peer_rank between 1 and 1000000)
);

-- API（PostgREST）にすぐ反映する
notify pgrst, 'reload schema';
