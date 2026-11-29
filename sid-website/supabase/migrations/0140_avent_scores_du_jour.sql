-- =====================================================================
-- 0140 — Calendrier de l'avent : scores de tous les joueurs d'une case
-- (classement du jour sur la page du calendrier). avent_case_scores prend
-- une limite (10 par défaut, 200 au plus). Rejouable.
-- =====================================================================
drop function if exists public.avent_case_scores(int);
drop function if exists public.avent_case_scores(int, int);
create function public.avent_case_scores(p_jour int, p_limite int default 10)
returns table (rang int, nickname text, score int, points int, moi boolean)
language plpgsql stable security definer set search_path = public
as $$
declare
  v_ed int := public._avent_edition();
begin
  if auth.uid() is null then raise exception 'Connexion requise' using errcode = '42501'; end if;
  return query
  select x.place, p.nickname, s.score, x.pts, x.user_id = auth.uid()
  from public._avent_places(v_ed) x
  join public.avent_scores s on s.edition = v_ed and s.user_id = x.user_id and s.jour = x.jour
  join public.profiles p on p.id = x.user_id
  where x.jour = p_jour
    and (x.place <= greatest(1, least(coalesce(p_limite, 10), 200)) or x.user_id = auth.uid())
  order by x.place;
end;
$$;
revoke all on function public.avent_case_scores(int, int) from public, anon;
grant execute on function public.avent_case_scores(int, int) to authenticated;
