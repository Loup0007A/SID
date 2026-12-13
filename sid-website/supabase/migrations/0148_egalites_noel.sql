-- =====================================================================
-- 0148 — Égalités dans les mini-jeux de Noël (Lot 123)
--
-- Calendrier de l'avent : à score égal sur une case, même place, et les
-- points des places occupées sont partagés (deux ex æquo aux places 2 et 3 :
-- (80 + 65) / 2 = 72 chacun, arrondi en dessous). Le classement de
-- l'événement met aussi les ex æquo à la même place (mêmes points = même
-- rang, donc même récompense). Avant : le score obtenu le premier passait
-- devant.
--
-- Défis entre agents : à égalité, plus de mises rendues tout de suite. Le
-- lanceur et l'agent rejouent une manche décisive, sur une nouvelle partie
-- (nouvelle graine), sans nouvelle mise ; le meilleur score emporte la manche
-- comme avant. Encore égalité : une autre, jusqu'à `decisives_max` (3 par
-- défaut, 0 = mises rendues tout de suite comme avant). Chacun a le délai des
-- défis pour jouer (48 h) ; une partie commencée compte 0 au bout de 30 min,
-- une partie pas jouée à temps compte 0. Si aucun des deux ne joue vraiment,
-- les mises sont rendues.
--
-- Rejouable.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Calendrier de l'avent : ex æquo
-- ---------------------------------------------------------------------
-- Place et points de chaque membre classé dans chaque case. `ex_aequo` :
-- nombre de joueurs à cette place (1 s'il est seul).
drop function if exists public._avent_places(int);
create function public._avent_places(p_edition int)
returns table (user_id uuid, jour int, place int, pts int, bonus boolean, atteint_at timestamptz, ex_aequo int)
language sql stable security definer set search_path = public
as $$
  with c as (select bareme, participation from public.avent_config where id = 1),
  r as (
    select s.user_id, s.jour, s.bonus, s.atteint_at,
           (rank() over (partition by s.jour order by s.score desc))::int as place,
           (count(*) over (partition by s.jour, s.score))::int as n
    from public.avent_scores s
    join public.profiles p on p.id = s.user_id
    where s.edition = p_edition and s.score > 0 and p.status = 'active' and not public.is_sandbox_account(p.id)
  )
  select r.user_id, r.jour, r.place,
         -- Les ex æquo se partagent les points des places qu'ils occupent.
         (select floor(avg(coalesce(c.bareme[k], c.participation)))::int
          from c, generate_series(r.place, r.place + r.n - 1) k),
         r.bonus, r.atteint_at, r.n
  from r
$$;

-- Inchangée, recréée après _avent_places.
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

-- Classement de l'événement : mêmes points, même rang.
create or replace function public._avent_classement(p_edition int)
returns table (rang int, user_id uuid, points int, cases int, dernier timestamptz)
language sql stable security definer set search_path = public
as $$
  select (rank() over (order by x.points desc))::int, x.user_id, x.points, x.cases, x.dernier
  from public._avent_points(p_edition) x
  where x.points > 0
$$;

-- Scores d'une case (reprise de 0140) : plus le nombre d'ex æquo.
drop function if exists public.avent_case_scores(int, int);
create function public.avent_case_scores(p_jour int, p_limite int default 10)
returns table (rang int, nickname text, score int, points int, moi boolean, ex_aequo int)
language plpgsql stable security definer set search_path = public
as $$
declare
  v_ed int := public._avent_edition();
begin
  if auth.uid() is null then raise exception 'Connexion requise' using errcode = '42501'; end if;
  return query
  select x.place, p.nickname, s.score, x.pts, x.user_id = auth.uid(), x.ex_aequo
  from public._avent_places(v_ed) x
  join public.avent_scores s on s.edition = v_ed and s.user_id = x.user_id and s.jour = x.jour
  join public.profiles p on p.id = x.user_id
  where x.jour = p_jour
    and (x.place <= greatest(1, least(coalesce(p_limite, 10), 200)) or x.user_id = auth.uid())
  order by x.place, lower(p.nickname);
end;
$$;

-- ---------------------------------------------------------------------
-- 2. Défis : manches décisives
-- ---------------------------------------------------------------------
alter table public.defis_config add column if not exists decisives_max int not null default 3;
alter table public.defis_config drop constraint if exists defis_config_decisives_max_check;
alter table public.defis_config add constraint defis_config_decisives_max_check check (decisives_max between 0 and 5);

-- Une manche à égalité attend sa (ses) manche(s) décisive(s).
alter table public.defis_manches drop constraint if exists defis_manches_statut_check;
alter table public.defis_manches add constraint defis_manches_statut_check check (statut in ('en_cours', 'decisive', 'terminee'));

create table if not exists public.defis_decisives (
  id uuid primary key default gen_random_uuid(),
  manche_id uuid not null references public.defis_manches(id) on delete cascade,
  numero int not null check (numero between 1 and 5),
  graine int not null,
  statut text not null default 'en_attente' check (statut in ('en_attente', 'terminee')),
  expire_at timestamptz not null,
  debut_lanceur timestamptz,
  fin_lanceur timestamptz,
  score_lanceur int,
  motif_lanceur text,
  debut_agent timestamptz,
  fin_agent timestamptz,
  score_agent int,
  motif_agent text,
  gagnant uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (manche_id, numero)
);
create index if not exists defis_decisives_attente_idx on public.defis_decisives (expire_at) where statut = 'en_attente';
alter table public.defis_decisives enable row level security;

-- Ouvre la manche décisive n° p_numero d'une manche à égalité.
create or replace function public._defi_decisive_ouvrir(p_manche uuid, p_numero int)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_id uuid;
begin
  insert into public.defis_decisives (manche_id, numero, graine, expire_at)
  values (p_manche, p_numero, floor(random() * 2147483646)::int + 1,
          now() + make_interval(hours => coalesce((select delai_heures from public.defis_config where id = 1), 48)))
  on conflict (manche_id, numero) do nothing
  returning id into v_id;
  if v_id is null then
    select id into v_id from public.defis_decisives where manche_id = p_manche and numero = p_numero;
  end if;
  return v_id;
end;
$$;

-- Règle une manche décisive jouée des deux côtés : un gagnant emporte le pot
-- comme une manche ordinaire ; encore égalité, une autre manche décisive, ou
-- les mises rendues après la dernière.
create or replace function public._defi_decisive_regler(p_id uuid)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  x public.defis_decisives;
  m public.defis_manches;
  d public.defis;
  c public.defis_config;
  v_nom text;
  v_g uuid;
  v_com numeric := 0;
  v_gain numeric := 0;
  v_suite uuid;
  v_personne boolean;
  v_n int;
  v_txt text;
  u uuid;
begin
  select * into x from public.defis_decisives where id = p_id for update;
  if x.id is null or x.statut <> 'en_attente' or x.fin_lanceur is null or x.fin_agent is null then return null; end if;
  select * into m from public.defis_manches where id = x.manche_id for update;
  select * into d from public.defis where id = m.defi_id for update;
  select * into c from public.defis_config where id = 1;
  v_nom := public._defi_nom(d.jeu);
  -- Aucun des deux n'a vraiment joué : on ne rejoue pas, mises rendues.
  v_personne := x.motif_lanceur is not null and x.motif_agent is not null;

  if not v_personne then
    if coalesce(x.score_agent, 0) > coalesce(x.score_lanceur, 0) then v_g := m.user_id;
    elsif coalesce(x.score_agent, 0) < coalesce(x.score_lanceur, 0) then v_g := d.lanceur;
    end if;
  end if;

  update public.defis_decisives set statut = 'terminee', gagnant = v_g where id = x.id;

  if v_g is null and not v_personne and x.numero < coalesce(c.decisives_max, 0) then
    -- Encore égalité : une autre manche décisive.
    v_suite := public._defi_decisive_ouvrir(m.id, x.numero + 1);
    v_txt := 'Encore égalité à « ' || v_nom || ' » (' || to_char(x.score_lanceur, 'FM999G999G999') || ' partout) : manche décisive n° '
      || (x.numero + 1) || ' sur ' || c.decisives_max || '.';
    foreach u in array array[d.lanceur, m.user_id] loop
      insert into public.notifications (user_id, type, title, body, link)
      values (u, 'defi', 'Défi : encore égalité', v_txt, '/dashboard/defis?defi=' || d.id);
    end loop;
    return jsonb_build_object('termine', false, 'egalite', true, 'decisive', v_suite, 'numero', x.numero + 1,
                              'score_lanceur', x.score_lanceur, 'score_agent', x.score_agent);
  end if;

  if v_g is not null then
    if d.mise > 0 then
      v_com := round(d.mise * 2 * coalesce(c.commission, 0), 2);
      v_gain := d.mise * 2 - v_com;
      perform public._defi_payer(v_g, v_gain, 'Défi gagné en manche décisive : ' || v_nom || ' contre '
        || public._defi_nick(case when v_g = d.lanceur then m.user_id else d.lanceur end));
      if v_com > 0 then
        update public.tax_pool set balance = balance + v_com where id = true;
      end if;
    end if;
  elsif d.mise > 0 then
    perform public._defi_payer(d.lanceur, d.mise, 'Défi : égalité après manche décisive, mise rendue (' || v_nom || ')');
    perform public._defi_payer(m.user_id, d.mise, 'Défi : égalité après manche décisive, mise rendue (' || v_nom || ')');
  end if;

  update public.defis_manches set statut = 'terminee', fin = now(), gagnant = v_g,
    gain = case when v_g is not null then v_gain end, commission = v_com
  where id = m.id;

  foreach u in array array[d.lanceur, m.user_id] loop
    insert into public.notifications (user_id, type, title, body, link)
    values (u, 'defi',
      case when v_g = u then 'Défi gagné' when v_g is null then 'Défi : égalité' else 'Défi perdu' end,
      'Manche décisive à « ' || v_nom || ' » : '
        || case when u = d.lanceur
                then to_char(coalesce(x.score_lanceur, 0), 'FM999G999G999') || ' contre ' || to_char(coalesce(x.score_agent, 0), 'FM999G999G999') || ' pour ' || public._defi_nick(m.user_id)
                else to_char(coalesce(x.score_agent, 0), 'FM999G999G999') || ' contre ' || to_char(coalesce(x.score_lanceur, 0), 'FM999G999G999') || ' pour ' || public._defi_nick(d.lanceur) end
        || '.'
        || case when v_g = u and v_gain > 0 then ' +' || public._fmt_z(v_gain) || ' z.'
                when v_g is null and d.mise > 0 then ' Mises rendues.'
                else '' end,
      '/dashboard/defis?defi=' || d.id);
  end loop;

  -- Toutes les places jouées et réglées : le défi est clos.
  select count(*) filter (where statut = 'terminee') into v_n from public.defis_manches where defi_id = d.id;
  if d.statut = 'ouvert' and v_n >= d.places then
    update public.defis set statut = 'clos', clos_at = now() where id = d.id;
  end if;

  return jsonb_build_object('termine', true, 'gagnant', v_g, 'gain', v_gain, 'egalite', v_g is null,
                            'score_lanceur', x.score_lanceur, 'score_agent', x.score_agent, 'lanceur', d.lanceur);
end;
$$;

-- Le lanceur ou l'agent commence sa manche décisive.
create or replace function public.defi_decisive_jouer(p_decisive uuid)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := public._defi_membre();
  x public.defis_decisives;
  m public.defis_manches;
  d public.defis;
  v_lanceur boolean;
begin
  perform public._defis_echeances();
  select * into x from public.defis_decisives where id = p_decisive for update;
  if x.id is null then raise exception 'Manche décisive introuvable.'; end if;
  select * into m from public.defis_manches where id = x.manche_id;
  select * into d from public.defis where id = m.defi_id;
  if v_uid not in (d.lanceur, m.user_id) then raise exception 'Cette manche décisive ne te concerne pas.'; end if;
  if x.statut <> 'en_attente' or x.expire_at <= now() then raise exception 'Cette manche décisive est terminée.'; end if;
  v_lanceur := v_uid = d.lanceur;
  if (case when v_lanceur then x.debut_lanceur else x.debut_agent end) is not null then
    raise exception 'Tu as déjà joué cette manche décisive.';
  end if;
  if v_lanceur then
    update public.defis_decisives set debut_lanceur = now() where id = x.id;
  else
    update public.defis_decisives set debut_agent = now() where id = x.id;
  end if;
  return jsonb_build_object('decisive', x.id, 'jeu', d.jeu, 'graine', x.graine, 'numero', x.numero,
                            'defi', d.id, 'autre', public._defi_nick(case when v_lanceur then m.user_id else d.lanceur end));
end;
$$;

-- Fin (ou abandon, p_motif) d'une manche décisive pour l'un des deux joueurs.
create or replace function public._defi_decisive_finir(p_decisive uuid, p_score int, p_motif text)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := public._defi_membre();
  x public.defis_decisives;
  m public.defis_manches;
  d public.defis;
  v_lanceur boolean;
  v_debut timestamptz;
  v_motif text := p_motif;
  v_s int;
  v_r jsonb;
begin
  select * into x from public.defis_decisives where id = p_decisive for update;
  if x.id is null then raise exception 'Manche décisive introuvable.'; end if;
  select * into m from public.defis_manches where id = x.manche_id;
  select * into d from public.defis where id = m.defi_id;
  if v_uid not in (d.lanceur, m.user_id) then raise exception 'Cette manche décisive ne te concerne pas.'; end if;
  v_lanceur := v_uid = d.lanceur;
  v_debut := case when v_lanceur then x.debut_lanceur else x.debut_agent end;
  if x.statut <> 'en_attente' or v_debut is null or (case when v_lanceur then x.fin_lanceur else x.fin_agent end) is not null then
    raise exception 'Aucune manche décisive en cours.';
  end if;
  if v_motif is null then v_motif := public._defi_controle(d.jeu, v_debut, p_score); end if;
  v_s := case when v_motif is null then greatest(coalesce(p_score, 0), 0) else 0 end;
  if v_lanceur then
    update public.defis_decisives set score_lanceur = v_s, motif_lanceur = v_motif, fin_lanceur = now() where id = x.id;
  else
    update public.defis_decisives set score_agent = v_s, motif_agent = v_motif, fin_agent = now() where id = x.id;
  end if;
  v_r := public._defi_decisive_regler(x.id);
  if v_r is null then
    -- L'autre n'a pas encore joué.
    insert into public.notifications (user_id, type, title, body, link)
    select case when v_lanceur then m.user_id else d.lanceur end, 'defi', 'Défi : à toi de jouer la manche décisive',
      public._defi_nick(v_uid) || ' a joué sa manche décisive à « ' || public._defi_nom(d.jeu) || ' ». À toi, '
        || 'avant le ' || to_char(x.expire_at at time zone 'Europe/Paris', 'DD/MM à HH24:MI') || '.',
      '/dashboard/defis?defi=' || d.id
    where (case when v_lanceur then x.debut_agent else x.debut_lanceur end) is null;
    return jsonb_build_object('termine', false, 'attente', true, 'score', v_s, 'motif', v_motif,
                              'numero', x.numero, 'expire_at', x.expire_at);
  end if;
  return v_r || jsonb_build_object('score', v_s, 'motif', v_motif, 'numero', x.numero, 'attente', false);
end;
$$;

create or replace function public.defi_decisive_terminer(p_decisive uuid, p_score int)
returns jsonb
language plpgsql security definer set search_path = public
as $$
begin
  return public._defi_decisive_finir(p_decisive, p_score, null);
end;
$$;

create or replace function public.defi_decisive_abandonner(p_decisive uuid)
returns jsonb
language plpgsql security definer set search_path = public
as $$
begin
  return public._defi_decisive_finir(p_decisive, 0, 'manche abandonnée');
end;
$$;


-- Défi vu par la page, avec ses manches décisives.
create or replace function public._defi_vue(p_id uuid, p_moi uuid)
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  d public.defis;
begin
  select * into d from public.defis where id = p_id;
  if d.id is null then return null; end if;
  return jsonb_build_object(
    'id', d.id, 'jeu', d.jeu, 'nom', public._defi_nom(d.jeu),
    'lanceur', (select jsonb_build_object('id', p.id, 'nickname', p.nickname, 'avatar_url', p.avatar_url) from public.profiles p where p.id = d.lanceur),
    'adversaire', (select jsonb_build_object('id', p.id, 'nickname', p.nickname, 'avatar_url', p.avatar_url) from public.profiles p where p.id = d.adversaire),
    'mise', d.mise, 'places', d.places, 'message', d.message, 'statut', d.statut,
    'score_lanceur', d.score_lanceur, 'expire_at', d.expire_at, 'created_at', d.created_at, 'clos_at', d.clos_at,
    'prises', (select count(*) from public.defis_manches m where m.defi_id = d.id),
    'manches', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', m.id, 'statut', m.statut, 'score', m.score, 'gagnant', m.gagnant, 'gain', m.gain,
               'motif', case when p_moi in (m.user_id, d.lanceur) then m.motif end,
               'fin', m.fin,
               'decisives', coalesce((
                 select jsonb_agg(jsonb_build_object(
                          'numero', x.numero, 'statut', x.statut, 'gagnant', x.gagnant, 'expire_at', x.expire_at,
                          -- Scores montrés une fois la manche décisive jouée des deux côtés.
                          'score_lanceur', case when x.statut = 'terminee' then x.score_lanceur end,
                          'score_agent', case when x.statut = 'terminee' then x.score_agent end,
                          'lanceur_a_joue', x.fin_lanceur is not null, 'agent_a_joue', x.fin_agent is not null)
                        order by x.numero)
                 from public.defis_decisives x where x.manche_id = m.id), '[]'),
               'agent', (select jsonb_build_object('id', p.id, 'nickname', p.nickname, 'avatar_url', p.avatar_url) from public.profiles p where p.id = m.user_id))
             order by m.created_at)
      from public.defis_manches m where m.defi_id = d.id), '[]'));
end;
$$;

-- Règlement d'une manche (reprise de 0146) : à égalité, manche décisive.
create or replace function public._defi_regler_manche(p_manche uuid, p_score int, p_motif text, p_prevenir boolean)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  m public.defis_manches;
  d public.defis;
  c public.defis_config;
  v_nom text;
  v_agent text;
  v_g uuid;
  v_pot numeric;
  v_com numeric := 0;
  v_gain numeric := 0;
  v_s int := case when p_motif is null then greatest(coalesce(p_score, 0), 0) else 0 end;
  v_n int;
  v_dec uuid;
begin
  select * into m from public.defis_manches where id = p_manche for update;
  if m.id is null or m.statut <> 'en_cours' then return null; end if;
  select * into d from public.defis where id = m.defi_id for update;
  select * into c from public.defis_config where id = 1;
  v_nom := public._defi_nom(d.jeu);
  v_agent := public._defi_nick(m.user_id);

  if v_s > d.score_lanceur then v_g := m.user_id;
  elsif v_s < d.score_lanceur then v_g := d.lanceur;
  end if;

  -- Égalité (Lot 123) : les deux rejouent une manche décisive, sans nouvelle mise.
  -- Les mises restent en jeu ; elles ne sont rendues qu'après la dernière égalité.
  if v_g is null and coalesce(c.decisives_max, 0) > 0 then
    update public.defis_manches set statut = 'decisive', fin = now(), score = v_s, motif = p_motif
    where id = m.id;
    v_dec := public._defi_decisive_ouvrir(m.id, 1);
    insert into public.notifications (user_id, type, title, body, link)
    values (d.lanceur, 'defi', 'Défi : égalité, manche décisive',
      v_agent || ' a fait ' || to_char(v_s, 'FM999G999G999') || ' à « ' || v_nom || ' », comme toi. '
        || 'Vous rejouez une nouvelle partie pour vous départager'
        || case when d.mise > 0 then ', sans nouvelle mise' else '' end || '.',
      '/dashboard/defis?defi=' || d.id);
    if p_prevenir then
      insert into public.notifications (user_id, type, title, body, link)
      values (m.user_id, 'defi', 'Défi : égalité, manche décisive',
        v_nom || ' : ' || to_char(v_s, 'FM999G999G999') || ' partout avec ' || public._defi_nick(d.lanceur)
          || '. Vous rejouez une nouvelle partie pour vous départager.',
        '/dashboard/defis?defi=' || d.id);
    end if;
    return jsonb_build_object('gagnant', null, 'gain', 0, 'egalite', true, 'decisive', v_dec,
                              'score', v_s, 'a_battre', d.score_lanceur, 'motif', p_motif, 'lanceur', d.lanceur);
  end if;

  v_pot := d.mise * 2;
  if v_g is not null and v_pot > 0 then
    v_com := round(v_pot * coalesce(c.commission, 0), 2);
    v_gain := v_pot - v_com;
    perform public._defi_payer(v_g, v_gain, 'Défi gagné : ' || v_nom || ' contre '
      || case when v_g = d.lanceur then v_agent else public._defi_nick(d.lanceur) end);
    if v_com > 0 then
      update public.tax_pool set balance = balance + v_com where id = true;
    end if;
  elsif v_g is null and d.mise > 0 then
    perform public._defi_payer(d.lanceur, d.mise, 'Défi : égalité, mise rendue (' || v_nom || ')');
    perform public._defi_payer(m.user_id, d.mise, 'Défi : égalité, mise rendue (' || v_nom || ')');
  end if;

  update public.defis_manches set statut = 'terminee', fin = now(), score = v_s, motif = p_motif,
    gagnant = v_g, gain = case when v_g is not null then v_gain end, commission = v_com
  where id = m.id;

  -- Le lanceur apprend chaque résultat.
  insert into public.notifications (user_id, type, title, body, link)
  values (d.lanceur, 'defi',
    case when v_g = d.lanceur then 'Défi gagné' when v_g is null then 'Défi : égalité' else 'Défi perdu' end,
    v_agent || ' a relevé ton défi à « ' || v_nom || ' » : ' || to_char(v_s, 'FM999G999G999')
      || ' contre tes ' || to_char(d.score_lanceur, 'FM999G999G999') || '.'
      || case when v_g = d.lanceur and v_gain > 0 then ' +' || public._fmt_z(v_gain) || ' z.'
              when v_g is null and d.mise > 0 then ' Mise rendue.'
              else '' end,
    '/dashboard/defis?defi=' || d.id);
  if p_prevenir then
    insert into public.notifications (user_id, type, title, body, link)
    values (m.user_id, 'defi',
      case when v_g = m.user_id then 'Défi gagné' when v_g is null then 'Défi : égalité' else 'Défi perdu' end,
      v_nom || ' : ' || coalesce(p_motif, 'ta manche') || ', ' || to_char(v_s, 'FM999G999G999')
        || ' contre ' || to_char(d.score_lanceur, 'FM999G999G999') || ' pour ' || public._defi_nick(d.lanceur) || '.',
      '/dashboard/defis?defi=' || d.id);
  end if;

  -- Toutes les places jouées : le défi est clos.
  select count(*) filter (where statut = 'terminee'), count(*) into v_n, v_pot
  from public.defis_manches where defi_id = d.id;
  if d.statut = 'ouvert' and v_n >= d.places then
    update public.defis set statut = 'clos', clos_at = now() where id = d.id;
  end if;

  return jsonb_build_object('gagnant', v_g, 'gain', v_gain, 'egalite', v_g is null,
                            'score', v_s, 'a_battre', d.score_lanceur, 'motif', p_motif, 'lanceur', d.lanceur);
end;
$$;

-- Échéances (reprise de 0146) : plus les manches décisives.
create or replace function public._defis_echeances()
returns int
language plpgsql security definer set search_path = public
as $$
declare
  r record;
  n int := 0;
  v_rendu numeric;
  v_prises int;
begin
  -- Essais pas finis : comptés, inutilisables.
  update public.defis_essais set statut = 'rejetee', motif = 'essai pas terminé', fin = now()
  where statut = 'en_cours' and debut < now() - interval '30 minutes';
  get diagnostics v_prises = row_count;
  n := n + v_prises;
  -- Vieux essais : effacés.
  delete from public.defis_essais where jour_local < public._local_today() - 2;

  -- Manches pas finies : elles comptent 0.
  for r in select id from public.defis_manches
           where statut = 'en_cours' and debut < now() - interval '30 minutes'
           for update skip locked loop
    perform public._defi_regler_manche(r.id, 0, 'manche pas terminée', true);
    n := n + 1;
  end loop;

  -- Manches décisives : partie commencée et pas finie en 30 min, ou pas jouée
  -- avant l'échéance : elle compte 0. Puis règlement de celles jouées des deux côtés.
  update public.defis_decisives set score_lanceur = 0, motif_lanceur = 'manche pas terminée', fin_lanceur = now()
  where statut = 'en_attente' and debut_lanceur is not null and fin_lanceur is null and debut_lanceur < now() - interval '30 minutes';
  update public.defis_decisives set score_agent = 0, motif_agent = 'manche pas terminée', fin_agent = now()
  where statut = 'en_attente' and debut_agent is not null and fin_agent is null and debut_agent < now() - interval '30 minutes';
  update public.defis_decisives set score_lanceur = 0, motif_lanceur = 'manche pas jouée', fin_lanceur = now()
  where statut = 'en_attente' and expire_at <= now() and debut_lanceur is null;
  update public.defis_decisives set score_agent = 0, motif_agent = 'manche pas jouée', fin_agent = now()
  where statut = 'en_attente' and expire_at <= now() and debut_agent is null;
  for r in select id from public.defis_decisives
           where statut = 'en_attente' and fin_lanceur is not null and fin_agent is not null
           for update skip locked loop
    perform public._defi_decisive_regler(r.id);
    n := n + 1;
  end loop;

  -- Défis expirés : places non prises rendues ; effacés si personne ne les a relevés.
  for r in select id, lanceur, jeu, adversaire, mise from public.defis
           where statut = 'ouvert' and expire_at <= now()
           for update skip locked loop
    select count(*) into v_prises from public.defis_manches where defi_id = r.id;
    v_rendu := public._defi_clore(r.id, 'délai passé');
    insert into public.notifications (user_id, type, title, body, link)
    values (r.lanceur, 'defi', case when v_prises = 0 then 'Défi expiré' else 'Défi clos' end,
      public._defi_nom(r.jeu) || coalesce(' contre ' || public._defi_nick(r.adversaire), '') || ' : '
        || case when v_prises = 0 then 'personne ne l''a relevé à temps.'
                else v_prises || ' agent' || case when v_prises > 1 then 's l''ont' else ' l''a' end || ' relevé.' end
        || case when v_rendu > 0 then ' ' || public._fmt_z(v_rendu) || ' z rendus.' else '' end,
      case when v_prises = 0 then '/dashboard/defis' else '/dashboard/defis?defi=' || r.id end);
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- Page des défis (reprise de 0146) : plus les manches décisives.
create or replace function public.defis_etat()
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := public._defi_membre();
  v_sb boolean := public.is_sandbox_account(v_uid);
  v_today date := public._local_today();
  c public.defis_config;
begin
  perform public._defis_echeances();
  select * into c from public.defis_config where id = 1;

  -- Scores retenus pour les records : calendrier (parties comptées), défis
  -- (score du lanceur) et manches, agents actifs et visibles, hors bac à sable.
  create temp table if not exists _df_scores (jeu text, user_id uuid, score int, at timestamptz) on commit drop;
  truncate _df_scores;
  insert into _df_scores
  select a.jeu, a.user_id, a.score, a.ended_at from public.avent_parties a
  where a.statut = 'terminee' and a.score > 0
  union all
  select d.jeu, d.lanceur, d.score_lanceur, d.created_at from public.defis d
  where d.score_lanceur > 0 and not d.bac_a_sable
  union all
  select d.jeu, m.user_id, m.score, m.fin from public.defis_manches m join public.defis d on d.id = m.defi_id
  where m.statut = 'terminee' and m.motif is null and m.score > 0 and not d.bac_a_sable;

  -- Une ligne par manche jouée et par joueur (l'agent qui relève, le lanceur).
  create temp table if not exists _df_issues (user_id uuid, gagne boolean, nul boolean, net numeric, at timestamptz, bac boolean) on commit drop;
  truncate _df_issues;
  insert into _df_issues
  select x.u, m.gagnant = x.u, m.gagnant is null,
         case when m.gagnant = x.u then coalesce(m.gain, 0) - d.mise when m.gagnant is null then 0 else -d.mise end,
         m.fin, d.bac_a_sable
  from public.defis_manches m
  join public.defis d on d.id = m.defi_id
  cross join lateral (values (m.user_id), (d.lanceur)) as x(u)
  where m.statut = 'terminee';

  return jsonb_build_object(
    'config', jsonb_build_object('actif', c.actif, 'mise_max', c.mise_max, 'commission', c.commission,
                                 'delai_heures', c.delai_heures, 'ouverts_max', c.ouverts_max,
                                 'essais_jour', c.essais_jour, 'places_max', c.places_max,
                                 'decisives_max', c.decisives_max),
    'moi', jsonb_build_object(
      'id', v_uid, 'bac_a_sable', v_sb,
      'solde', (select balance from public.wallets where user_id = v_uid),
      'credits', coalesce((select credits from public.defis_credits where user_id = v_uid), 0),
      'palmares', (
        select jsonb_build_object(
          'victoires', count(*) filter (where i.gagne),
          'defaites', count(*) filter (where not i.gagne and not i.nul),
          'nuls', count(*) filter (where i.nul),
          'gains', coalesce(sum(i.net), 0))
        from _df_issues i where i.user_id = v_uid)),

    'jeux', coalesce((
      select jsonb_agg(jsonb_build_object(
               'jeu', j.jeu, 'nom', j.nom, 'consigne', j.consigne,
               'record', (select jsonb_build_object('score', s.score, 'nickname', p.nickname)
                          from _df_scores s join public.profiles p on p.id = s.user_id
                          where s.jeu = j.jeu and p.status = 'active' and not coalesce(p.is_invisible, false)
                            and not public.is_sandbox_account(p.id)
                          order by s.score desc, s.at limit 1),
               'mon_record', (select max(s.score) from _df_scores s where s.jeu = j.jeu and s.user_id = v_uid),
               'restants', public._defi_essais_restants(v_uid, j.jeu))
             order by j.nom)
      from public.avent_jeux j), '[]'),

    -- Mes essais d'aujourd'hui et d'hier (ceux qui comptent peuvent servir).
    'essais', coalesce((
      select jsonb_agg(jsonb_build_object('id', e.id, 'jeu', e.jeu, 'score', e.score, 'statut', e.statut, 'motif', e.motif,
                                          'fin', e.fin, 'jour', e.jour_local, 'credit', e.credit,
                                          'utilisable', e.statut = 'terminee' and e.defi_id is null)
             order by e.debut desc)
      from public.defis_essais e
      where e.user_id = v_uid and e.jour_local >= v_today - 1 and e.statut <> 'en_cours'), '[]'),

    -- De quoi racheter des essais : l'objet en vente le moins cher, ceux déjà en poche.
    'boutique', (
      select jsonb_build_object('id', i.id, 'name', i.name,
               'price', case when i.sale_price is not null and (i.sale_ends_at is null or i.sale_ends_at > now()) then i.sale_price else i.price end,
               'essais', public._shop_effect_power('defi_essais', i.effect_value))
      from public.shop_items i
      where i.is_active and i.effect = 'defi_essais' and i.hidden_at is null and (i.stock is null or i.stock > 0)
      order by case when i.sale_price is not null and (i.sale_ends_at is null or i.sale_ends_at > now()) then i.sale_price else i.price end
      limit 1),
    'en_poche', coalesce((
      select jsonb_agg(jsonb_build_object('power', mc.power, 'quantity', mc.quantity) order by mc.power desc)
      from public.member_consumables mc where mc.user_id = v_uid and mc.effect = 'defi_essais' and mc.quantity > 0), '[]'),

    -- Agents qu'on peut défier (même genre de compte, visibles).
    'agents', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'nickname', p.nickname, 'avatar_url', p.avatar_url) order by lower(p.nickname))
      from public.profiles p
      where p.status = 'active' and p.id <> v_uid
        and public.is_sandbox_account(p.id) = v_sb
        and (v_sb or not coalesce(p.is_invisible, false))), '[]'),

    -- À relever : lancés à moi ou à tous, avec une place libre, pas encore relevés par moi.
    'a_relever', coalesce((
      select jsonb_agg(public._defi_vue(d.id, v_uid) order by (d.adversaire is null), d.expire_at)
      from public.defis d
      where d.statut = 'ouvert' and d.expire_at > now() and d.lanceur <> v_uid
        and d.bac_a_sable = v_sb and (d.adversaire is null or d.adversaire = v_uid)
        and not exists (select 1 from public.defis_manches m where m.defi_id = d.id and m.user_id = v_uid)
        and (select count(*) from public.defis_manches m where m.defi_id = d.id) < d.places), '[]'),

    -- Mes défis ouverts, et mes manches pas finies.
    'mes_defis', coalesce((
      select jsonb_agg(public._defi_vue(d.id, v_uid) order by d.created_at desc)
      from public.defis d where d.lanceur = v_uid and d.statut = 'ouvert'), '[]'),
    -- Mes manches décisives pas encore réglées (à jouer, ou jouées et en attente de l'autre).
    'decisives', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', x.id, 'numero', x.numero, 'expire_at', x.expire_at,
               'lanceur', d.lanceur = v_uid,
               'autre', (select jsonb_build_object('id', p.id, 'nickname', p.nickname, 'avatar_url', p.avatar_url)
                         from public.profiles p where p.id = case when d.lanceur = v_uid then m.user_id else d.lanceur end),
               'score_egal', m.score,
               'debut', case when d.lanceur = v_uid then x.debut_lanceur else x.debut_agent end,
               'mon_score', case when d.lanceur = v_uid then x.score_lanceur else x.score_agent end,
               'j_ai_joue', case when d.lanceur = v_uid then x.fin_lanceur else x.fin_agent end is not null,
               'il_a_joue', case when d.lanceur = v_uid then x.fin_agent else x.fin_lanceur end is not null,
               'defi', public._defi_vue(d.id, v_uid))
             order by x.expire_at)
      from public.defis_decisives x
      join public.defis_manches m on m.id = x.manche_id
      join public.defis d on d.id = m.defi_id
      where x.statut = 'en_attente' and v_uid in (m.user_id, d.lanceur)), '[]'),
    'manches_en_cours', coalesce((
      select jsonb_agg(jsonb_build_object('manche', m.id, 'debut', m.debut, 'defi', public._defi_vue(m.defi_id, v_uid)) order by m.debut)
      from public.defis_manches m where m.user_id = v_uid and m.statut = 'en_cours'), '[]'),

    -- Mes derniers résultats (comme lanceur ou comme adversaire).
    'resultats', coalesce((
      select jsonb_agg(x order by (x->>'fin') desc)
      from (
        select jsonb_build_object(
                 'manche', m.id, 'defi', d.id, 'jeu', d.jeu, 'nom', public._defi_nom(d.jeu), 'mise', d.mise,
                 'lanceur', d.lanceur = v_uid,
                 'autre', (select jsonb_build_object('id', p.id, 'nickname', p.nickname, 'avatar_url', p.avatar_url)
                           from public.profiles p where p.id = case when d.lanceur = v_uid then m.user_id else d.lanceur end),
                 'mon_score', case when d.lanceur = v_uid then d.score_lanceur else m.score end,
                 'son_score', case when d.lanceur = v_uid then m.score else d.score_lanceur end,
                 'gagnant', m.gagnant, 'gain', m.gain,
                 -- Réglée en manche décisive : ses scores (la dernière jouée).
                 'decisive', (select jsonb_build_object('numero', x.numero,
                                       'mon_score', case when d.lanceur = v_uid then x.score_lanceur else x.score_agent end,
                                       'son_score', case when d.lanceur = v_uid then x.score_agent else x.score_lanceur end)
                              from public.defis_decisives x where x.manche_id = m.id and x.statut = 'terminee'
                              order by x.numero desc limit 1),
                 'motif', case when m.user_id = v_uid then m.motif end,
                 'fin', m.fin) as x
        from public.defis_manches m join public.defis d on d.id = m.defi_id
        where m.statut = 'terminee' and (m.user_id = v_uid or d.lanceur = v_uid)
        order by m.fin desc limit 20) s), '[]'),

    -- Derniers duels joués au S.I.D.
    'derniers', coalesce((
      select jsonb_agg(x order by (x->>'fin') desc)
      from (
        select jsonb_build_object(
                 'manche', m.id, 'nom', public._defi_nom(d.jeu), 'mise', d.mise,
                 'lanceur', (select nickname from public.profiles where id = d.lanceur),
                 'agent', (select nickname from public.profiles where id = m.user_id),
                 'score_lanceur', d.score_lanceur, 'score_agent', m.score,
                 'decisive', (select jsonb_build_object('numero', x.numero, 'score_lanceur', x.score_lanceur, 'score_agent', x.score_agent)
                              from public.defis_decisives x where x.manche_id = m.id and x.statut = 'terminee'
                              order by x.numero desc limit 1),
                 'gagnant', case when m.gagnant = d.lanceur then 'lanceur' when m.gagnant = m.user_id then 'agent' end,
                 'fin', m.fin) as x
        from public.defis_manches m join public.defis d on d.id = m.defi_id
        where m.statut = 'terminee' and d.bac_a_sable = v_sb
        order by m.fin desc limit 12) s), '[]'),

    -- Les duellistes : victoires, puis bilan.
    'classement', coalesce((
      select jsonb_agg(x order by (x->>'victoires')::int desc, (x->>'gains')::numeric desc, x->>'nickname')
      from (
        select jsonb_build_object(
                 'id', p.id, 'nickname', p.nickname, 'avatar_url', p.avatar_url,
                 'victoires', count(*) filter (where i.gagne),
                 'defaites', count(*) filter (where not i.gagne and not i.nul),
                 'nuls', count(*) filter (where i.nul),
                 'gains', coalesce(sum(i.net), 0)) as x
        from _df_issues i join public.profiles p on p.id = i.user_id
        where not i.bac and p.status = 'active' and not coalesce(p.is_invisible, false)
        group by p.id, p.nickname, p.avatar_url
        order by count(*) filter (where i.gagne) desc, coalesce(sum(i.net), 0) desc
        limit 10) s), '[]')
  );
end;
$$;

-- Accueil (reprise de 0146) : manches décisives à jouer.
create or replace function public.accueil_a_faire()
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_sb boolean;
  c public.avent_config;
  v_today date := public._local_today();
  v_jour int;
  v_nom text;
  v_out jsonb;
begin
  if v_uid is null then return null; end if;
  v_sb := public.is_sandbox_account(v_uid);
  v_out := jsonb_build_object(
    'defis_pour_moi', (select count(*) from public.defis d
                       where d.statut = 'ouvert' and d.expire_at > now() and d.adversaire = v_uid
                         and not exists (select 1 from public.defis_manches m where m.defi_id = d.id and m.user_id = v_uid)),
    'defis_ouverts', (select count(*) from public.defis d
                      where d.statut = 'ouvert' and d.expire_at > now() and d.adversaire is null
                        and d.lanceur <> v_uid and d.bac_a_sable = v_sb
                        and not exists (select 1 from public.defis_manches m where m.defi_id = d.id and m.user_id = v_uid)
                        and (select count(*) from public.defis_manches m where m.defi_id = d.id) < d.places),
    'decisives', (select count(*) from public.defis_decisives x
                  join public.defis_manches m on m.id = x.manche_id
                  join public.defis d on d.id = m.defi_id
                  where x.statut = 'en_attente'
                    and ((d.lanceur = v_uid and x.debut_lanceur is null) or (m.user_id = v_uid and x.debut_agent is null))));

  -- Calendrier de l'avent : la case du jour, pas encore jouée aujourd'hui.
  select * into c from public.avent_config where id = 1;
  if coalesce(c.actif, false) and now() < c.fin then
    v_jour := (v_today - c.debut) + 1;
    if v_jour between 1 and 24 then
      select j.nom into v_nom from public.avent_cases k join public.avent_jeux j on j.jeu = k.jeu where k.jour = v_jour;
      if v_nom is not null and not exists (
        select 1 from public.avent_parties a
        where a.user_id = v_uid and a.edition = extract(year from c.debut)::int and a.jour = v_jour and a.jour_local = v_today) then
        v_out := v_out || jsonb_build_object('avent', jsonb_build_object('jour', v_jour, 'nom', v_nom));
      end if;
    end if;
  end if;
  return v_out;
end;
$$;

-- Administration (reprise de 0146) : nombre de manches décisives.
create or replace function public.defis_admin()
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  c public.defis_config;
begin
  perform public._avent_admin_garde();
  select * into c from public.defis_config where id = 1;
  return jsonb_build_object(
    'actif', c.actif, 'mise_max', c.mise_max, 'commission', c.commission,
    'delai_heures', c.delai_heures, 'ouverts_max', c.ouverts_max,
    'essais_jour', c.essais_jour, 'places_max', c.places_max, 'decisives_max', c.decisives_max,
    'objet', (select jsonb_build_object('id', i.id, 'name', i.name, 'price', i.price, 'actif', i.is_active)
              from public.shop_items i where i.effect = 'defi_essais' order by i.is_active desc, i.price limit 1),
    'stats', jsonb_build_object(
      'en_attente', (select count(*) from public.defis d where d.statut = 'ouvert' and not d.bac_a_sable),
      'decisives', (select count(*) from public.defis_decisives x where x.statut = 'en_attente'),
      'joues_7j', (select count(*) from public.defis_manches m join public.defis d on d.id = m.defi_id
                   where m.statut = 'terminee' and m.fin > now() - interval '7 days' and not d.bac_a_sable),
      'joues', (select count(*) from public.defis_manches m join public.defis d on d.id = m.defi_id
                where m.statut = 'terminee' and not d.bac_a_sable),
      'mises_7j', coalesce((select sum(d.mise * 2) from public.defis_manches m join public.defis d on d.id = m.defi_id
                            where m.statut = 'terminee' and m.fin > now() - interval '7 days' and not d.bac_a_sable), 0),
      'commission_totale', coalesce((select sum(m.commission) from public.defis_manches m), 0),
      'essais_7j', (select count(*) from public.defis_essais e where e.jour_local > public._local_today() - 7),
      'rejets_7j', (select count(*) from public.defis_essais e
                    where e.jour_local > public._local_today() - 7
                      and e.motif like any (array['score%', 'manche trop%', 'manche de plus%']))
                 + (select count(*) from public.defis_manches m
                    where m.fin > now() - interval '7 days'
                      and m.motif like any (array['score%', 'manche trop%', 'manche de plus%']))));
end;
$$;

create or replace function public.defis_config_set(p jsonb)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := public._avent_admin_garde();
begin
  update public.defis_config set
    actif = coalesce((p->>'actif')::boolean, actif),
    mise_max = coalesce((p->>'mise_max')::numeric, mise_max),
    commission = coalesce((p->>'commission')::numeric, commission),
    delai_heures = coalesce((p->>'delai_heures')::int, delai_heures),
    ouverts_max = coalesce((p->>'ouverts_max')::int, ouverts_max),
    essais_jour = coalesce((p->>'essais_jour')::int, essais_jour),
    places_max = coalesce((p->>'places_max')::int, places_max),
    decisives_max = coalesce((p->>'decisives_max')::int, decisives_max),
    updated_at = now(), updated_by = v_uid
  where id = 1;
  perform public.write_audit('defis_config', null, p, null);
end;
$$;

-- ---------------------------------------------------------------------
-- 3. Droits
-- ---------------------------------------------------------------------
do $$
declare
  f text;
begin
  foreach f in array array[
    'public._avent_places(int)', 'public._avent_points(int)', 'public._avent_classement(int)',
    'public._defi_decisive_ouvrir(uuid, int)', 'public._defi_decisive_regler(uuid)',
    'public._defi_decisive_finir(uuid, int, text)', 'public._defi_vue(uuid, uuid)',
    'public._defi_regler_manche(uuid, int, text, boolean)', 'public._defis_echeances()'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
  foreach f in array array[
    'public.avent_case_scores(int, int)', 'public.defi_decisive_jouer(uuid)', 'public.defi_decisive_terminer(uuid, int)',
    'public.defi_decisive_abandonner(uuid)', 'public.defis_etat()', 'public.accueil_a_faire()',
    'public.defis_admin()', 'public.defis_config_set(jsonb)'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
