-- =====================================================================
-- 0139 — Calendrier de l'avent : points par place (Lot 103)
--
-- Chaque case devient un petit classement : les places rapportent des
-- points fixes selon un barème réglable (par défaut 100 au 1er, 80 au 2e,
-- 65 au 3e… 5 au 20e), puis des points de participation (2) pour les
-- places suivantes. Ex aequo départagés par l'heure du score. Un score nul
-- ne rapporte rien. Le bonus du jour (case jouée le jour de son ouverture)
-- s'ajoute, ramené à 10 s'il était resté à la valeur d'origine (100).
-- Le classement de l'événement est la somme de ces petits classements ;
-- les récompenses restent distribuées à la clôture.
-- Rejouable.
-- =====================================================================

alter table public.avent_config add column if not exists bareme int[] not null
  default '{100,80,65,55,48,42,37,33,30,27,24,21,18,16,14,12,10,8,6,5}';
alter table public.avent_config add column if not exists participation int not null default 2;
alter table public.avent_config drop constraint if exists avent_config_participation_check;
alter table public.avent_config add constraint avent_config_participation_check check (participation between 0 and 1000);

do $$
begin
  if not exists (select 1 from public.app_config where key = 'avent_0139_bonus') then
    update public.avent_config set bonus_jour = 10 where id = 1 and bonus_jour = 100;
    insert into public.app_config (key, value) values ('avent_0139_bonus', 'fait');
  end if;
end $$;

-- Place et points de chaque membre classé dans chaque case.
create or replace function public._avent_places(p_edition int)
returns table (user_id uuid, jour int, place int, pts int, bonus boolean, atteint_at timestamptz)
language sql stable security definer set search_path = public
as $$
  with c as (select bareme, participation from public.avent_config where id = 1),
  r as (
    select s.user_id, s.jour, s.bonus, s.atteint_at,
           (row_number() over (partition by s.jour order by s.score desc, s.atteint_at, s.user_id))::int as place
    from public.avent_scores s
    join public.profiles p on p.id = s.user_id
    where s.edition = p_edition and s.score > 0 and p.status = 'active' and not public.is_sandbox_account(p.id)
  )
  select r.user_id, r.jour, r.place,
         coalesce((select bareme[r.place] from c), (select participation from c))::int,
         r.bonus, r.atteint_at
  from r
$$;

create or replace function public._avent_points(p_edition int)
returns table (user_id uuid, points int, cases int, dernier timestamptz)
language sql stable security definer set search_path = public
as $$
  select x.user_id,
         sum(x.pts + case when x.bonus then (select bonus_jour from public.avent_config where id = 1) else 0 end)::int,
         count(*)::int,
         max(x.atteint_at)
  from public._avent_places(p_edition) x
  group by x.user_id
$$;

create or replace function public.avent_etat()
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  c public.avent_config;
  v_ed int;
  v_today date := public._local_today();
  v_cases jsonb;
  v_moi record;
begin
  if v_uid is null then raise exception 'Connexion requise' using errcode = '42501'; end if;
  select * into c from public.avent_config where id = 1;
  v_ed := extract(year from c.debut)::int;

  select coalesce(jsonb_agg(jsonb_build_object(
      'jour', k.jour,
      'jeu', k.jeu,
      'nom', j.nom,
      'consigne', j.consigne,
      'ouvre_le', c.debut + (k.jour - 1),
      'ouverte', c.actif and k.jeu is not null and c.debut + (k.jour - 1) <= v_today and now() < c.fin,
      'mon_score', s.score,
      'bonus', coalesce(s.bonus, false),
      'meilleur', m.top,
      'ma_place', pl.place,
      'mes_points', case when s.score is null then null
                         else (coalesce(pl.pts, 0) + case when s.bonus then c.bonus_jour else 0 end)::int end,
      'essais_restants', greatest(0, c.essais_par_jour - coalesce(e.n, 0))
    ) order by k.jour), '[]'::jsonb)
  into v_cases
  from public.avent_cases k
  left join public.avent_jeux j on j.jeu = k.jeu
  left join public.avent_scores s on s.edition = v_ed and s.user_id = v_uid and s.jour = k.jour
  left join lateral (
    select max(sc.score) as top from public.avent_scores sc
    join public.profiles p on p.id = sc.user_id
    where sc.edition = v_ed and sc.jour = k.jour and p.status = 'active' and not public.is_sandbox_account(p.id)
  ) m on true
  left join lateral (
    select x.place, x.pts from public._avent_places(v_ed) x where x.jour = k.jour and x.user_id = v_uid
  ) pl on true
  left join lateral (
    select count(*)::int as n from public.avent_parties ap
    where ap.user_id = v_uid and ap.edition = v_ed and ap.jour = k.jour and ap.jour_local = v_today
  ) e on true;

  select * into v_moi from public._avent_classement(v_ed) x where x.user_id = v_uid;

  return jsonb_build_object(
    'edition', v_ed,
    'actif', c.actif,
    'debut', c.debut,
    'fin', c.fin,
    'clos', now() >= c.fin,
    'aujourdhui', v_today,
    'essais_par_jour', c.essais_par_jour,
    'bonus_jour', c.bonus_jour,
    'bareme', to_jsonb(c.bareme),
    'participation', c.participation,
    'distribue', c.distribue_at is not null,
    'cases', v_cases,
    'mon_rang', v_moi.rang,
    'mes_points', coalesce(v_moi.points, 0),
    'classes', (select count(*) from public._avent_classement(v_ed)),
    'bac_a_sable', public.is_sandbox_account(v_uid),
    'recompenses', coalesce((select jsonb_agg(public._avent_recompense_json(r) order by r.rang_min) from public.avent_recompenses r), '[]'::jsonb),
    'mon_gain', (select to_jsonb(g) - 'user_id' from public.avent_gains g where g.edition = v_ed and g.user_id = v_uid)
  );
end;
$$;

drop function if exists public.avent_case_scores(int);
create function public.avent_case_scores(p_jour int)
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
  order by x.place
  limit 10;
end;
$$;

create or replace function public.avent_config_set(p jsonb)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := public._avent_admin_garde();
  c public.avent_config;
  v_debut date;
  v_fin timestamptz;
  v_bareme int[];
  i int;
begin
  if p ? 'bareme' then
    select array_agg(x::int order by o) into v_bareme from jsonb_array_elements_text(p->'bareme') with ordinality as t(x, o);
    if v_bareme is null or array_length(v_bareme, 1) < 1 or array_length(v_bareme, 1) > 50 then
      raise exception 'Barème : de 1 à 50 places.';
    end if;
    for i in 1 .. array_length(v_bareme, 1) loop
      if v_bareme[i] < 0 or v_bareme[i] > 10000 then raise exception 'Barème : chaque place vaut de 0 à 10 000 points.'; end if;
      if i > 1 and v_bareme[i] > v_bareme[i - 1] then raise exception 'Barème : une place ne peut pas valoir plus que la précédente.'; end if;
    end loop;
  end if;
  select * into c from public.avent_config where id = 1 for update;
  v_debut := coalesce((p->>'debut')::date, c.debut);
  v_fin := coalesce((p->>'fin')::timestamptz, c.fin);
  if v_fin <= (v_debut::timestamp at time zone 'Europe/Paris') then
    raise exception 'La clôture doit tomber après l''ouverture de la case 1.';
  end if;
  update public.avent_config set
    actif = coalesce((p->>'actif')::boolean, actif),
    debut = v_debut,
    fin = v_fin,
    essais_par_jour = coalesce((p->>'essais_par_jour')::int, essais_par_jour),
    bonus_jour = coalesce((p->>'bonus_jour')::int, bonus_jour),
    entrainements_gratuits = coalesce((p->>'entrainements_gratuits')::int, entrainements_gratuits),
    bareme = coalesce(v_bareme, bareme),
    participation = coalesce((p->>'participation')::int, participation),
    -- Nouvelle édition (autre année) : annonces et distribution repartent de zéro.
    derniere_annonce = case when extract(year from v_debut) <> extract(year from c.debut) then null else derniere_annonce end,
    fin_annoncee = case when v_fin <> c.fin or extract(year from v_debut) <> extract(year from c.debut) then false else fin_annoncee end,
    distribue_at = case when extract(year from v_debut) <> extract(year from c.debut) then null else distribue_at end,
    distribue_par = case when extract(year from v_debut) <> extract(year from c.debut) then null else distribue_par end,
    updated_at = now()
  where id = 1;
  perform public.write_audit('avent_config', null, p, null);
end;
$$;

do $$
declare
  f text;
begin
  foreach f in array array['public._avent_places(int)', 'public._avent_points(int)'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
  foreach f in array array['public.avent_etat()', 'public.avent_case_scores(int)', 'public.avent_config_set(jsonb)'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
