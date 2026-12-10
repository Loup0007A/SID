-- =====================================================================
-- 0146 — Défis : essais, plusieurs adversaires, ménage (Lot 111).
-- Rejouable. À lancer après 0145.
--
-- * Le lanceur s'essaie au jeu avant de défier : <essais_jour> essais par
--   jeu et par jour (3 par défaut), puis ses crédits d'essais (objet à effet
--   « defi_essais »). Il défie avec le score d'un de ses essais du jour ou
--   de la veille ; chaque essai a sa graine, que reçoivent ensuite ses
--   adversaires.
-- * Plusieurs agents peuvent relever un même défi (<places>, 1 à 10 par
--   défaut) : chacun mise autant et joue une manche contre le score du
--   lanceur, qui engage une mise par place. Chaque manche est réglée dès
--   qu'elle est jouée (commission sur le pot de la manche) ; les places
--   non prises sont rendues à la clôture.
-- * Un défi retiré, refusé ou expiré sans que personne l'ait relevé est
--   supprimé de la base (mise rendue). Les essais sont effacés après deux
--   jours.
-- * Objet « Essais de défi » (+3) mis en vente par le S.I.D. s'il n'y en a
--   aucun : proposé sur la page quand il ne reste plus d'essais.
-- * Les défis de la 0145 sont repris : manches jouées et en cours gardées,
--   défis annulés, expirés ou refusés effacés.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Réglages
-- ---------------------------------------------------------------------
alter table public.defis_config add column if not exists essais_jour int not null default 3;
alter table public.defis_config add column if not exists places_max int not null default 10;
alter table public.defis_config drop constraint if exists defis_config_essais_jour_check;
alter table public.defis_config add constraint defis_config_essais_jour_check check (essais_jour between 1 and 20);
alter table public.defis_config drop constraint if exists defis_config_places_max_check;
alter table public.defis_config add constraint defis_config_places_max_check check (places_max between 1 and 50);

-- ---------------------------------------------------------------------
-- 2. Tables
-- ---------------------------------------------------------------------
-- Une manche par agent qui relève un défi.
create table if not exists public.defis_manches (
  id uuid primary key default gen_random_uuid(),
  defi_id uuid not null references public.defis(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  statut text not null default 'en_cours' check (statut in ('en_cours', 'terminee')),
  debut timestamptz not null default now(),
  fin timestamptz,
  score int,
  motif text,
  -- null : égalité
  gagnant uuid references public.profiles(id) on delete set null,
  gain numeric(18,2),
  commission numeric(18,2) not null default 0,
  created_at timestamptz not null default now(),
  unique (defi_id, user_id)
);
create index if not exists defis_manches_user_idx on public.defis_manches (user_id, created_at desc);
create index if not exists defis_manches_fin_idx on public.defis_manches (fin desc) where statut = 'terminee';
create index if not exists defis_manches_cours_idx on public.defis_manches (debut) where statut = 'en_cours';

-- Essais du lanceur (effacés après deux jours).
create table if not exists public.defis_essais (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  jeu text not null references public.avent_jeux(jeu) on delete cascade,
  graine int not null,
  jour_local date not null,
  credit boolean not null default false,
  statut text not null default 'en_cours' check (statut in ('en_cours', 'terminee', 'rejetee')),
  debut timestamptz not null default now(),
  fin timestamptz,
  score int,
  motif text,
  defi_id uuid references public.defis(id) on delete set null
);
create index if not exists defis_essais_jour_idx on public.defis_essais (user_id, jeu, jour_local);

-- Essais achetés (objet « Essais de défi »).
create table if not exists public.defis_credits (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  credits int not null default 0 check (credits >= 0),
  updated_at timestamptz not null default now()
);

alter table public.defis_manches enable row level security;
alter table public.defis_essais enable row level security;
alter table public.defis_credits enable row level security;
revoke all on public.defis_manches, public.defis_essais, public.defis_credits from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 3. Défis : places, clôture ; reprise des défis de la 0145
-- ---------------------------------------------------------------------
alter table public.defis add column if not exists places int not null default 1;
alter table public.defis add column if not exists clos_at timestamptz;
-- Statuts de la 0145 → « ouvert » / « clos » (contrainte reposée plus bas).
alter table public.defis drop constraint if exists defis_statut_check;

do $$
declare
  r record;
begin
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'defis' and column_name = 'score_adversaire') then
    return;  -- déjà repris
  end if;
  -- Défis joués : leur manche.
  insert into public.defis_manches (defi_id, user_id, statut, debut, fin, score, motif, gagnant, gain, commission, created_at)
  select d.id, d.adversaire, 'terminee', coalesce(d.debut_adversaire, d.created_at), coalesce(d.fin_adversaire, d.termine_at, now()),
         coalesce(d.score_adversaire, 0), d.motif_adversaire, d.gagnant, d.gain, coalesce(d.commission, 0),
         coalesce(d.debut_adversaire, d.created_at)
  from public.defis d
  where d.statut = 'termine' and d.adversaire is not null
  on conflict (defi_id, user_id) do nothing;
  -- Manche adverse en cours : elle continue (0 si pas finie dans les 30 minutes).
  insert into public.defis_manches (defi_id, user_id, statut, debut, created_at)
  select d.id, d.adversaire, 'en_cours', coalesce(d.debut_adversaire, now()), coalesce(d.debut_adversaire, now())
  from public.defis d
  where d.statut = 'manche2' and d.adversaire is not null
  on conflict (defi_id, user_id) do nothing;
  -- Manche du lanceur en cours (ancienne façon) : mise rendue.
  for r in select * from public.defis where statut = 'manche1' loop
    perform public._defi_payer(r.lanceur, r.mise, 'Défi : mise rendue (' || public._defi_nom(r.jeu) || ', nouvelle version des défis)');
  end loop;
  -- Sans issue : effacés.
  delete from public.defis where statut in ('manche1', 'annule', 'expire', 'refuse');
  update public.defis set statut = 'clos', clos_at = coalesce(termine_at, now()) where statut = 'termine';
  update public.defis set statut = 'ouvert' where statut = 'manche2';
end $$;

drop function if exists public.defi_lancer(text, uuid, numeric, text);
drop function if exists public.defi_score(uuid, int);
drop function if exists public.defi_abandonner(uuid);
drop function if exists public.defi_annuler(uuid);
drop function if exists public._defi_regler(uuid, boolean);
drop function if exists public._defi_json(public.defis, uuid);

drop index if exists public.defis_attente_idx;
alter table public.defis
  drop column if exists score_adversaire,
  drop column if exists motif_lanceur,
  drop column if exists motif_adversaire,
  drop column if exists debut_lanceur,
  drop column if exists fin_lanceur,
  drop column if exists debut_adversaire,
  drop column if exists fin_adversaire,
  drop column if exists gagnant,
  drop column if exists gain,
  drop column if exists commission,
  drop column if exists termine_at;
alter table public.defis alter column statut set default 'ouvert';
alter table public.defis add constraint defis_statut_check check (statut in ('ouvert', 'clos'));
update public.defis set score_lanceur = 0 where score_lanceur is null;
alter table public.defis alter column score_lanceur set not null;
alter table public.defis drop constraint if exists defis_places_check;
alter table public.defis add constraint defis_places_check check (places between 1 and 50 and (adversaire is null or places = 1));
create index if not exists defis_ouverts_idx on public.defis (expire_at) where statut = 'ouvert';

-- ---------------------------------------------------------------------
-- 4. Effet d'objet « defi_essais » et objet en vente
-- ---------------------------------------------------------------------
do $$
declare
  t text;
  v_def text;
  v_list text[];
begin
  foreach t in array array['shop_items', 'member_consumables'] loop
    select pg_get_constraintdef(oid) into v_def from pg_constraint where conname = t || '_effect_check';
    if v_def is null then continue; end if;
    v_list := array(select (regexp_matches(v_def, '''([a-z_]+)''', 'g'))[1]);
    if not 'defi_essais' = any (v_list) then
      v_list := v_list || 'defi_essais'::text;
    end if;
    execute format('alter table public.%I drop constraint %I', t, t || '_effect_check');
    execute format('alter table public.%I add constraint %I check (effect = any (%L::text[]))', t, t || '_effect_check', v_list);
  end loop;
end $$;

-- Repris de 0137, plus defi_essais.
create or replace function public._shop_effect_power(p_effect text, p_value int)
returns int
language sql immutable
as $$
  select case p_effect
    when 'prank_shield' then greatest(1, least(168, coalesce(p_value, 24)))
    when 'fame' then greatest(1, least(1000, coalesce(p_value, 10)))
    when 'avent_essais' then greatest(1, least(50, coalesce(p_value, 3)))
    when 'defi_essais' then greatest(1, least(50, coalesce(p_value, 3)))
    else 0 end;
$$;

-- Repris de 0137, plus defi_essais.
create or replace function public.use_item_effect(p_effect text, p_power int default 0)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_power int := coalesce(p_power, 0);
  v_qty int;
  v_n int;
  v_until timestamptz;
  v_msg text;
  v_res jsonb;
begin
  if v_uid is null then
    raise exception 'Connexion requise.';
  end if;

  if p_effect = 'reset_cooldowns' then
    v_res := public.use_cooldown_reset();
    return v_res || jsonb_build_object(
      'effect', p_effect,
      'message', case when coalesce((v_res->>'cleared')::int, 0) > 0
                      then (v_res->>'cleared') || ' délai(s) effacé(s) dans les simulations.'
                      else 'Aucun délai en cours : les simulations sont déjà libres.' end);
  end if;

  select quantity into v_qty from public.member_consumables
  where user_id = v_uid and effect = p_effect and power = v_power
  for update;
  if coalesce(v_qty, 0) < 1 then
    raise exception 'Tu n''as plus cet objet.';
  end if;

  if p_effect = 'heal_injury' then
    delete from public.simulation_injuries where user_id = v_uid and until > now();
    get diagnostics v_n = row_count;
    if v_n = 0 then
      raise exception 'Tu n''as aucune blessure à soigner : garde ton Soin pour plus tard.';
    end if;
    v_msg := case when v_n > 1 then v_n || ' blessures soignées' else 'Blessure soignée' end
             || ' : tu peux reprendre les simulations.';

  elsif p_effect = 'prank_shield' then
    perform public._troll_shields_purge();
    if exists (select 1 from public.troll_shields where user_id = v_uid and expires_at is null) then
      raise exception 'L''administration te protège déjà des farces, sans limite de durée.';
    end if;
    v_until := greatest(coalesce((select expires_at from public.troll_shields where user_id = v_uid), now()), now())
               + make_interval(hours => greatest(v_power, 1));
    insert into public.troll_shields (user_id, set_by, reason, expires_at, source)
    values (v_uid, v_uid, 'Bouclier anti-farces (objet)', v_until, 'objet')
    on conflict (user_id) do update
      set expires_at = excluded.expires_at, reason = excluded.reason, set_by = excluded.set_by, source = 'objet';
    update public.troll_actions set cancelled_at = now(), cancelled_by = v_uid
    where target_id = v_uid and cancelled_at is null and ends_at > now();
    get diagnostics v_n = row_count;
    v_msg := 'Protégé des farces jusqu''au ' || to_char(v_until at time zone 'Europe/Paris', 'DD/MM à HH24:MI')
             || case when v_n > 0 then ' ; ' || v_n || ' farce(s) en cours arrêtée(s).' else '.' end;

  elsif p_effect = 'fame' then
    perform public._add_reputation(v_uid, greatest(v_power, 1), 'Objet de la boutique', null, null);
    v_msg := '+' || greatest(v_power, 1) || ' renommée.';

  elsif p_effect = 'envers_key' then
    if not exists (select 1 from public.envers_config where id = 1 and is_open) then
      raise exception 'La faille est refermée pour le moment : garde ta clé.';
    end if;
    insert into public.envers_stays (user_id) values (v_uid) on conflict (user_id) do nothing;
    update public.envers_stays set last_found_at = now() where user_id = v_uid;
    v_msg := 'L''Envers de la Cartographie t''est ouvert pendant '
             || round((select access_minutes from public.envers_config where id = 1))::int || ' min.';

  elsif p_effect = 'avent_essais' then
    insert into public.avent_essais_bonus as b (user_id, credits) values (v_uid, greatest(v_power, 1))
    on conflict (user_id) do update set credits = b.credits + excluded.credits, updated_at = now();
    v_msg := '+' || greatest(v_power, 1) || ' essai' || case when greatest(v_power, 1) > 1 then 's' else '' end
             || ' d''entraînement au calendrier de l''avent, valables sur tous les jeux.';

  elsif p_effect = 'defi_essais' then
    insert into public.defis_credits as c (user_id, credits) values (v_uid, greatest(v_power, 1))
    on conflict (user_id) do update set credits = c.credits + excluded.credits, updated_at = now();
    v_msg := '+' || greatest(v_power, 1) || ' essai' || case when greatest(v_power, 1) > 1 then 's' else '' end
             || ' de défi, sur le jeu de ton choix.';

  else
    raise exception 'Effet inconnu.';
  end if;

  update public.member_consumables set quantity = quantity - 1
  where user_id = v_uid and effect = p_effect and power = v_power;

  return jsonb_build_object('effect', p_effect, 'message', v_msg, 'remaining', v_qty - 1);
end;
$$;

-- L'objet, s'il n'y en a encore aucun (prix et quantité modifiables dans la
-- boutique). La garde « effet réservé aux admins » ne voit pas d'admin dans
-- une migration : elle est suspendue le temps de cet ajout.
alter table public.shop_items disable trigger trg_guard_shop_item_effect;
insert into public.shop_items (name, description, price, stock, visibility, is_active, created_by, effect, effect_value, kind)
select 'Essais de défi', 'Trois essais de plus pour préparer un défi, sur le jeu de ton choix, quand les trois du jour sont joués.',
       15000, null, 'members', true, null, 'defi_essais', 3, 'item'
where not exists (select 1 from public.shop_items where effect = 'defi_essais');
alter table public.shop_items enable trigger trg_guard_shop_item_effect;

-- ---------------------------------------------------------------------
-- 5. Aides
-- ---------------------------------------------------------------------
-- Le défi pour l'affichage, avec ses manches. Jamais la graine.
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
               'agent', (select jsonb_build_object('id', p.id, 'nickname', p.nickname, 'avatar_url', p.avatar_url) from public.profiles p where p.id = m.user_id))
             order by m.created_at)
      from public.defis_manches m where m.defi_id = d.id), '[]'));
end;
$$;

-- Clôture d'un défi : places non prises rendues au lanceur. Un défi que
-- personne n'a relevé est effacé. Renvoie le montant rendu.
create or replace function public._defi_clore(p_id uuid, p_raison text)
returns numeric
language plpgsql security definer set search_path = public
as $$
declare
  d public.defis;
  v_prises int;
  v_rendu numeric;
begin
  select * into d from public.defis where id = p_id for update;
  if d.id is null or d.statut <> 'ouvert' then return 0; end if;
  select count(*) into v_prises from public.defis_manches where defi_id = d.id;
  v_rendu := d.mise * greatest(d.places - v_prises, 0);
  perform public._defi_payer(d.lanceur, v_rendu,
    'Défi : mise rendue (' || public._defi_nom(d.jeu) || ', ' || p_raison
      || case when v_prises > 0 then ', ' || (d.places - v_prises) || ' place' || case when d.places - v_prises > 1 then 's' else '' end || ' non prise' || case when d.places - v_prises > 1 then 's' else '' end else '' end
      || ')');
  if v_prises = 0 then
    delete from public.defis where id = d.id;
  else
    update public.defis set statut = 'clos', clos_at = now() where id = d.id;
  end if;
  return v_rendu;
end;
$$;

-- Règlement d'une manche : le score de l'agent contre celui du lanceur.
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

-- Échéances : essais et manches pas finis, défis arrivés à expiration,
-- vieux essais. Appelée par les tâches automatiques et par la page.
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

-- Essais restants pour un jeu aujourd'hui.
create or replace function public._defi_essais_restants(p_uid uuid, p_jeu text)
returns int
language sql stable security definer set search_path = public
as $$
  select greatest(
    coalesce((select essais_jour from public.defis_config where id = 1), 3)
    - (select count(*)::int from public.defis_essais
       where user_id = p_uid and jeu = p_jeu and jour_local = public._local_today() and not credit), 0);
$$;

-- ---------------------------------------------------------------------
-- 6. Essais du lanceur
-- ---------------------------------------------------------------------
create or replace function public.defi_essai_commencer(p_jeu text)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := public._defi_membre();
  v_restants int;
  v_credits int;
  v_credit boolean := false;
  v_id uuid;
  v_graine int := floor(random() * 2147483646)::int + 1;
begin
  perform public._defis_echeances();
  if not coalesce((select actif from public.defis_config where id = 1), false) then
    raise exception 'Les défis sont fermés pour le moment.';
  end if;
  if not exists (select 1 from public.avent_jeux where jeu = p_jeu) then raise exception 'Jeu inconnu.'; end if;
  v_restants := public._defi_essais_restants(v_uid, p_jeu);
  if v_restants = 0 then
    select credits into v_credits from public.defis_credits where user_id = v_uid for update;
    if coalesce(v_credits, 0) < 1 then
      raise exception 'Plus d''essais aujourd''hui pour ce jeu.' using hint = 'acheter';
    end if;
    update public.defis_credits set credits = credits - 1, updated_at = now() where user_id = v_uid;
    v_credit := true;
  end if;
  insert into public.defis_essais (user_id, jeu, graine, jour_local, credit)
  values (v_uid, p_jeu, v_graine, public._local_today(), v_credit)
  returning id into v_id;
  return jsonb_build_object('essai', v_id, 'jeu', p_jeu, 'graine', v_graine,
    'restants', public._defi_essais_restants(v_uid, p_jeu),
    'credits', coalesce((select credits from public.defis_credits where user_id = v_uid), 0));
end;
$$;

create or replace function public.defi_essai_terminer(p_essai uuid, p_score int)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := public._defi_membre();
  e public.defis_essais;
  v_motif text;
begin
  select * into e from public.defis_essais where id = p_essai and user_id = v_uid for update;
  if e.id is null then raise exception 'Essai introuvable.'; end if;
  if e.statut <> 'en_cours' then raise exception 'Cet essai est déjà joué.'; end if;
  v_motif := public._defi_controle(e.jeu, e.debut, p_score);
  update public.defis_essais
  set statut = case when v_motif is null then 'terminee' else 'rejetee' end,
      score = greatest(coalesce(p_score, 0), 0), motif = v_motif, fin = now()
  where id = e.id;
  return jsonb_build_object('essai', e.id, 'ok', v_motif is null, 'motif', v_motif, 'score', greatest(coalesce(p_score, 0), 0),
    'restants', public._defi_essais_restants(v_uid, e.jeu),
    'credits', coalesce((select credits from public.defis_credits where user_id = v_uid), 0));
end;
$$;

create or replace function public.defi_essai_abandonner(p_essai uuid)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := public._defi_membre();
begin
  update public.defis_essais set statut = 'rejetee', motif = 'essai abandonné', fin = now()
  where id = p_essai and user_id = v_uid and statut = 'en_cours';
end;
$$;

-- Achète un objet « Essais de défi » et l'utilise aussitôt.
create or replace function public.defi_essais_acheter(p_item uuid)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := public._defi_membre();
  i public.shop_items;
  v_res jsonb;
begin
  select * into i from public.shop_items where id = p_item and is_active and effect = 'defi_essais';
  if i.id is null then raise exception 'Cet objet n''est plus en vente.'; end if;
  perform public.purchase_item(p_item, 1);
  v_res := public.use_item_effect('defi_essais', public._shop_effect_power('defi_essais', i.effect_value));
  return v_res || jsonb_build_object('credits', coalesce((select credits from public.defis_credits where user_id = v_uid), 0));
end;
$$;

-- ---------------------------------------------------------------------
-- 7. Lancer, relever, jouer, retirer, refuser
-- ---------------------------------------------------------------------
create or replace function public.defi_lancer(p_essai uuid, p_adversaire uuid default null, p_mise numeric default 0,
                                              p_places int default 1, p_message text default null)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := public._defi_membre();
  c public.defis_config;
  e public.defis_essais;
  v_sb boolean := public.is_sandbox_account(v_uid);
  v_mise numeric := round(coalesce(p_mise, 0), 2);
  v_places int := case when p_adversaire is null then coalesce(p_places, 1) else 1 end;
  v_nom text;
  v_adv text;
  v_solde numeric;
  v_n int;
  v_id uuid;
begin
  perform public._defis_echeances();
  select * into c from public.defis_config where id = 1;
  if not coalesce(c.actif, false) then raise exception 'Les défis sont fermés pour le moment.'; end if;

  select * into e from public.defis_essais where id = p_essai and user_id = v_uid for update;
  if e.id is null then raise exception 'Essai introuvable.'; end if;
  if e.statut <> 'terminee' then raise exception 'Cet essai ne compte pas : joue-en un autre.'; end if;
  if e.defi_id is not null then raise exception 'Tu as déjà lancé un défi avec cet essai.'; end if;
  if e.jour_local < public._local_today() - 1 then raise exception 'Cet essai est trop ancien : rejoue.'; end if;
  v_nom := public._defi_nom(e.jeu);

  if p_adversaire is not null then
    if p_adversaire = v_uid then raise exception 'Tu ne peux pas te défier toi-même.'; end if;
    -- Comptes de test entre eux, vrais agents entre eux.
    select nickname into v_adv from public.profiles
    where id = p_adversaire and status = 'active' and public.is_sandbox_account(id) = v_sb;
    if v_adv is null then raise exception 'Agent introuvable.'; end if;
  end if;
  if v_places < 1 or v_places > c.places_max then
    raise exception 'De 1 à % agents peuvent relever un défi.', c.places_max;
  end if;

  if v_mise < 0 then raise exception 'Mise invalide.'; end if;
  if v_mise > 0 and v_sb then raise exception 'Compte en bac à sable : défis sans mise seulement.'; end if;
  if v_mise > c.mise_max then raise exception 'Mise maximale : % z.', public._fmt_z(c.mise_max); end if;

  select count(*) into v_n from public.defis where lanceur = v_uid and statut = 'ouvert';
  if v_n >= c.ouverts_max then
    raise exception 'Tu as déjà % défis ouverts : attends qu''on les relève, ou retires-en un.', v_n;
  end if;

  if v_mise > 0 then
    select balance into v_solde from public.wallets where user_id = v_uid for update;
    if coalesce(v_solde, 0) < v_mise * v_places then
      raise exception 'Solde insuffisant : il faut % z (% par place).', public._fmt_z(v_mise * v_places), public._fmt_z(v_mise);
    end if;
  end if;

  insert into public.defis (jeu, graine, lanceur, adversaire, mise, places, message, statut, score_lanceur, expire_at, bac_a_sable)
  values (e.jeu, e.graine, v_uid, p_adversaire, v_mise, v_places, nullif(left(btrim(coalesce(p_message, '')), 140), ''),
          'ouvert', e.score, now() + make_interval(hours => c.delai_heures), v_sb)
  returning id into v_id;
  update public.defis_essais set defi_id = v_id where id = e.id;
  perform public._defi_payer(v_uid, -(v_mise * v_places), 'Défi : mise (' || v_nom
    || coalesce(' contre ' || v_adv, case when v_places > 1 then ', ' || v_places || ' places' else ', ouvert à tous' end) || ')');

  if p_adversaire is not null then
    insert into public.notifications (user_id, type, title, body, link)
    values (p_adversaire, 'defi', 'Défi reçu',
      public._defi_nick(v_uid) || ' te défie à « ' || v_nom || ' » : ' || to_char(e.score, 'FM999G999G999') || ' à battre'
        || case when v_mise > 0 then ', ' || public._fmt_z(v_mise) || ' z en jeu' else '' end
        || '. Tu as ' || c.delai_heures || ' h.',
      '/dashboard/defis?defi=' || v_id);
  end if;
  return jsonb_build_object('defi', v_id, 'score', e.score, 'expire_at', now() + make_interval(hours => c.delai_heures));
end;
$$;

create or replace function public.defi_relever(p_defi uuid)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := public._defi_membre();
  d public.defis;
  v_solde numeric;
  v_id uuid;
begin
  perform public._defis_echeances();
  if not coalesce((select actif from public.defis_config where id = 1), false) then
    raise exception 'Les défis sont fermés pour le moment.';
  end if;
  select * into d from public.defis where id = p_defi for update;
  if d.id is null or d.bac_a_sable <> public.is_sandbox_account(v_uid) then raise exception 'Ce défi n''existe plus.'; end if;
  if d.lanceur = v_uid then raise exception 'C''est ton propre défi.'; end if;
  if d.adversaire is not null and d.adversaire <> v_uid then raise exception 'Ce défi est lancé à un autre agent.'; end if;
  if d.statut <> 'ouvert' or d.expire_at <= now() then raise exception 'Ce défi est clos.'; end if;
  if exists (select 1 from public.defis_manches where defi_id = d.id and user_id = v_uid) then
    raise exception 'Tu as déjà relevé ce défi.';
  end if;
  if (select count(*) from public.defis_manches where defi_id = d.id) >= d.places then
    raise exception 'Toutes les places de ce défi sont prises.';
  end if;

  if d.mise > 0 then
    select balance into v_solde from public.wallets where user_id = v_uid for update;
    if coalesce(v_solde, 0) < d.mise then raise exception 'Solde insuffisant : il faut miser % z.', public._fmt_z(d.mise); end if;
  end if;

  insert into public.defis_manches (defi_id, user_id) values (d.id, v_uid) returning id into v_id;
  perform public._defi_payer(v_uid, -d.mise, 'Défi : mise (' || public._defi_nom(d.jeu) || ' contre ' || public._defi_nick(d.lanceur) || ')');
  return jsonb_build_object('manche', v_id, 'defi', d.id, 'jeu', d.jeu, 'graine', d.graine, 'a_battre', d.score_lanceur);
end;
$$;

create or replace function public.defi_terminer(p_manche uuid, p_score int)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := public._defi_membre();
  m public.defis_manches;
  v_jeu text;
  v_motif text;
begin
  select * into m from public.defis_manches where id = p_manche and user_id = v_uid;
  if m.id is null then raise exception 'Manche introuvable.'; end if;
  if m.statut <> 'en_cours' then raise exception 'Cette manche est déjà jouée.'; end if;
  select jeu into v_jeu from public.defis where id = m.defi_id;
  v_motif := public._defi_controle(v_jeu, m.debut, p_score);
  return public._defi_regler_manche(m.id, p_score, v_motif, false);
end;
$$;

create or replace function public.defi_manche_abandonner(p_manche uuid)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := public._defi_membre();
begin
  if not exists (select 1 from public.defis_manches where id = p_manche and user_id = v_uid and statut = 'en_cours') then
    raise exception 'Aucune manche en cours.';
  end if;
  return public._defi_regler_manche(p_manche, 0, 'manche abandonnée', false);
end;
$$;

-- Le lanceur retire son défi : effacé si personne ne l'a relevé, sinon clos
-- (les places non prises sont rendues, les manches en cours se terminent).
create or replace function public.defi_retirer(p_defi uuid)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := public._defi_membre();
  d public.defis;
  v_prises int;
  v_rendu numeric;
begin
  select * into d from public.defis where id = p_defi and lanceur = v_uid for update;
  if d.id is null then raise exception 'Défi introuvable.'; end if;
  if d.statut <> 'ouvert' then raise exception 'Ce défi est déjà clos.'; end if;
  select count(*) into v_prises from public.defis_manches where defi_id = d.id;
  v_rendu := public._defi_clore(d.id, 'défi retiré');
  return jsonb_build_object('efface', v_prises = 0, 'rendu', v_rendu);
end;
$$;

create or replace function public.defi_refuser(p_defi uuid)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := public._defi_membre();
  d public.defis;
begin
  select * into d from public.defis where id = p_defi for update;
  if d.id is null or d.adversaire is distinct from v_uid then raise exception 'Défi introuvable.'; end if;
  if d.statut <> 'ouvert' or exists (select 1 from public.defis_manches where defi_id = d.id) then
    raise exception 'Ce défi ne peut plus être refusé.';
  end if;
  perform public._defi_clore(d.id, 'défi refusé');
  insert into public.notifications (user_id, type, title, body, link)
  values (d.lanceur, 'defi', 'Défi refusé',
    public._defi_nick(v_uid) || ' décline ton défi à « ' || public._defi_nom(d.jeu) || ' ».'
      || case when d.mise > 0 then ' Mise rendue.' else '' end,
    '/dashboard/defis');
end;
$$;

-- ---------------------------------------------------------------------
-- 8. Lecture
-- ---------------------------------------------------------------------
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
                                 'essais_jour', c.essais_jour, 'places_max', c.places_max),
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

-- Accueil : ce qui attend le membre côté jeux.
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
                        and (select count(*) from public.defis_manches m where m.defi_id = d.id) < d.places));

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

-- ---------------------------------------------------------------------
-- 9. Administration
-- ---------------------------------------------------------------------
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
    'essais_jour', c.essais_jour, 'places_max', c.places_max,
    'objet', (select jsonb_build_object('id', i.id, 'name', i.name, 'price', i.price, 'actif', i.is_active)
              from public.shop_items i where i.effect = 'defi_essais' order by i.is_active desc, i.price limit 1),
    'stats', jsonb_build_object(
      'en_attente', (select count(*) from public.defis d where d.statut = 'ouvert' and not d.bac_a_sable),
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
    updated_at = now(), updated_by = v_uid
  where id = 1;
  perform public.write_audit('defis_config', null, p, null);
end;
$$;

-- ---------------------------------------------------------------------
-- 10. Gazette (reprise de 0145, défis comptés par manche)
-- ---------------------------------------------------------------------
create or replace function public.gazette(p_jour date default null)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_tz text := public.stats_timezone();
  v_aujourdhui date := (now() at time zone v_tz)::date;
  v_lundi date := public._lundi(least(coalesce(p_jour, v_aujourdhui), v_aujourdhui));
  v_debut timestamptz := (v_lundi::timestamp at time zone v_tz);
  v_fin timestamptz := ((v_lundi + 7)::timestamp at time zone v_tz);
  v_map_all boolean := false;
  v_out jsonb;
begin
  if v_uid is null then raise exception 'Connexion requise.' using errcode = '42501'; end if;

  -- Membres qu'on peut nommer : actifs, pas invisibles.
  if to_regclass('pg_temp._gz_visibles') is null then
    create temp table _gz_visibles (id uuid primary key, nickname text, avatar_url text) on commit drop;
  else
    truncate _gz_visibles;
  end if;
  insert into _gz_visibles
  select p.id, p.nickname, p.avatar_url from public.profiles p
  where p.status = 'active' and not coalesce(p.is_invisible, false);

  v_out := jsonb_build_object(
    'semaine', jsonb_build_object(
      'debut', v_lundi, 'fin', v_lundi + 6,
      'numero', extract(week from v_lundi)::int, 'annee', extract(isoyear from v_lundi)::int,
      'en_cours', v_aujourdhui < v_lundi + 7,
      'precedente', v_lundi - 7,
      'suivante', case when v_lundi + 7 <= v_aujourdhui then v_lundi + 7 end),

    'nouveaux', coalesce((
      select jsonb_agg(jsonb_build_object('id', v.id, 'nickname', v.nickname, 'avatar_url', v.avatar_url) order by p.created_at)
      from public.profiles p join _gz_visibles v on v.id = p.id
      where p.created_at >= v_debut and p.created_at < v_fin), '[]'),

    -- Quêtes réussies : récompense versée cette semaine.
    'quetes', coalesce((
      select jsonb_agg(q order by (q->>'reward')::numeric desc nulls last)
      from (
        select jsonb_build_object(
                 'id', qu.id, 'title', qu.title, 'difficulty', qu.difficulty, 'reward', qu.reward,
                 'heros', coalesce((
                   select jsonb_agg(distinct v.nickname) from public.transactions t join _gz_visibles v on v.id = t.user_id
                   where t.related_quest_id = qu.id and t.amount > 0 and t.created_at >= v_debut and t.created_at < v_fin), '[]')) as q
        from public.quests qu
        where qu.status = 'completed' and qu.visibility in ('public', 'members')
          and exists (select 1 from public.transactions t where t.related_quest_id = qu.id and t.amount > 0
                      and t.created_at >= v_debut and t.created_at < v_fin)
        limit 12) s), '[]'),

    'reputation', coalesce((
      select jsonb_agg(jsonb_build_object('id', id, 'nickname', nickname, 'avatar_url', avatar_url, 'gain', gain) order by gain desc)
      from (
        select v.id, v.nickname, v.avatar_url, sum(r.delta) as gain
        from public.reputation_events r join _gz_visibles v on v.id = r.user_id
        where r.created_at >= v_debut and r.created_at < v_fin
        group by v.id, v.nickname, v.avatar_url
        having sum(r.delta) > 0
        order by gain desc
        limit 3) s), '[]'),

    -- Bourse : variation entre le premier et le dernier cours de la semaine.
    'bourse', coalesce((
      select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'debut', p0, 'fin', p1, 'pct', round((p1 - p0) / p0 * 100, 1)) order by abs(p1 - p0) / p0 desc)
      from (
        select b.id, b.name,
               (select h.price from public.business_share_price_history h where h.business_id = b.id and h.recorded_at < v_fin order by h.recorded_at desc limit 1) as p1,
               coalesce(
                 (select h.price from public.business_share_price_history h where h.business_id = b.id and h.recorded_at < v_debut order by h.recorded_at desc limit 1),
                 (select h.price from public.business_share_price_history h where h.business_id = b.id and h.recorded_at >= v_debut order by h.recorded_at limit 1)) as p0
        from public.businesses b
        where not coalesce(b.is_closed, false)
      ) s
      where p0 > 0 and p1 is not null and p1 <> p0
      ), '[]'),
    -- (le site garde les trois plus fortes hausses et baisses)

    'encheres', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'item', i.name, 'quantity', a.quantity, 'price', a.current_price,
                                          'gagnant', v.nickname) order by a.current_price desc)
      from (select * from public.auctions a where a.status = 'sold' and a.settled_at >= v_debut and a.settled_at < v_fin
            order by a.current_price desc limit 5) a
      join public.shop_items i on i.id = a.item_id
      left join _gz_visibles v on v.id = a.top_bidder), '[]'),

    'mariages', coalesce((
      select jsonb_agg(jsonb_build_object('a', va.nickname, 'b', vb.nickname, 'a_avatar', va.avatar_url, 'b_avatar', vb.avatar_url, 'date', w.married_at) order by w.married_at)
      from public.weddings w
      join _gz_visibles va on va.id = w.partner_a
      join _gz_visibles vb on vb.id = w.partner_b
      where w.married_at >= v_debut and w.married_at < v_fin and w.status = 'married'), '[]'),

    -- Sondages clos : l'option en tête (jamais le détail des votants).
    'sondages', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'question', p.question, 'votants', nb,
                                          'gagnant', top_label, 'voix', top_voix) order by cl)
      from (
        select p.id, p.question, coalesce(p.closed_at, p.closes_at) as cl,
               (select count(distinct pv.user_id) from public.poll_votes pv where pv.poll_id = p.id) as nb,
               (select o.label from public.poll_options o left join public.poll_votes pv on pv.option_id = o.id
                 where o.poll_id = p.id group by o.id, o.label, o.position order by count(pv.user_id) desc, o.position limit 1) as top_label,
               (select count(pv.user_id) from public.poll_options o left join public.poll_votes pv on pv.option_id = o.id
                 where o.poll_id = p.id group by o.id, o.position order by count(pv.user_id) desc, o.position limit 1) as top_voix
        from public.polls p
        where coalesce(p.closed_at, p.closes_at) >= v_debut and coalesce(p.closed_at, p.closes_at) < v_fin
          and coalesce(p.closed_at, p.closes_at) <= now()
          and (p.publish_at is null or p.publish_at <= now())
      ) p), '[]'),

    'annonces', coalesce((
      select jsonb_agg(jsonb_build_object('title', a.title, 'date', a.created_at) order by a.created_at)
      from public.announcements a
      where a.created_at >= v_debut and a.created_at < v_fin), '[]'),

    'chiffres', jsonb_build_object(
      'messages', (select count(*) from public.chat_messages m where m.created_at >= v_debut and m.created_at < v_fin),
      'quetes_creees', (select count(*) from public.quests q where q.created_at >= v_debut and q.created_at < v_fin and q.visibility in ('public', 'members')),
      'encheres', (select count(*) from public.auctions a where a.status = 'sold' and a.settled_at >= v_debut and a.settled_at < v_fin))
  );

  -- Wiki : fiches découvertes cette semaine.
  if to_regclass('public.wiki_entries') is not null then
    v_out := v_out || jsonb_build_object('wiki', coalesce((
      select jsonb_agg(jsonb_build_object('category', e.category, 'number', e.number, 'title', e.title, 'image_url', e.image_url,
                                          'decouvreur', v.nickname) order by e.discovered_at)
      from (select * from public.wiki_entries e where e.discovered and e.discovered_at >= v_debut and e.discovered_at < v_fin
            order by e.discovered_at limit 24) e
      left join _gz_visibles v on v.id = e.discovered_by), '[]'));
  end if;

  -- Cartographie : lieux découverts cette semaine, nommés seulement si le
  -- lecteur les a parcourus (ou brouillard coupé, ou gestion de la carte).
  if to_regclass('public.map_places') is not null then
    v_map_all := coalesce(public.has_permission(v_uid, 'manage_map'), false)
                 or not coalesce((select s.fog_enabled from public.map_settings s where s.id = 1), true);
    v_out := v_out || jsonb_build_object('carto', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', case when connu then m.id end,
               'name', case when connu then m.name end,
               'type', case when connu then m.type end,
               'decouvreur', v.nickname) order by m.discovered_at)
      from (
        select m.*, (v_map_all or exists (select 1 from public.exploration_visits x where x.user_id = v_uid and x.place_id = m.id)) as connu
        from public.map_places m
        where m.is_published and m.discovered_at >= v_debut and m.discovered_at < v_fin
      ) m
      left join _gz_visibles v on v.id = m.discovered_by), '[]'));
  end if;

  -- Lot 110 / 111 : défis de la semaine (les plus grosses mises, puis le meilleur duelliste).
  v_out := v_out || jsonb_build_object(
    'defis', coalesce((
      select jsonb_agg(jsonb_build_object(
               'jeu', public._defi_nom(x.jeu), 'mise', x.mise,
               'gagnant', vg.nickname,
               'perdant', vp.nickname,
               'score_gagnant', case when x.gagnant = x.lanceur then x.score_lanceur else x.score end,
               'score_perdant', case when x.gagnant = x.lanceur then x.score else x.score_lanceur end)
             order by x.mise desc, x.fin)
      from (select m.gagnant, m.score, m.fin, m.user_id, d.lanceur, d.score_lanceur, d.mise, d.jeu
            from public.defis_manches m join public.defis d on d.id = m.defi_id
            where m.statut = 'terminee' and m.gagnant is not null and not d.bac_a_sable
              and m.fin >= v_debut and m.fin < v_fin
            order by d.mise desc, m.fin limit 5) x
      left join _gz_visibles vg on vg.id = x.gagnant
      left join _gz_visibles vp on vp.id = case when x.gagnant = x.lanceur then x.user_id else x.lanceur end), '[]'),
    'duelliste', (
      select jsonb_build_object('nickname', v.nickname, 'avatar_url', v.avatar_url, 'victoires', n)
      from (select m.gagnant, count(*) as n
            from public.defis_manches m join public.defis d on d.id = m.defi_id
            where m.statut = 'terminee' and m.gagnant is not null and not d.bac_a_sable
              and m.fin >= v_debut and m.fin < v_fin
            group by m.gagnant order by count(*) desc, max(m.fin) limit 1) w
      join _gz_visibles v on v.id = w.gagnant));
  v_out := jsonb_set(v_out, '{chiffres,defis}', to_jsonb((
    select count(*) from public.defis_manches m join public.defis d on d.id = m.defi_id
    where m.statut = 'terminee' and not d.bac_a_sable and m.fin >= v_debut and m.fin < v_fin)));

  v_out := jsonb_set(v_out, '{chiffres,decouvertes}', to_jsonb(
    coalesce(jsonb_array_length(v_out->'wiki'), 0) + coalesce(jsonb_array_length(v_out->'carto'), 0)));
  return v_out;
end;
$$;

-- ---------------------------------------------------------------------
-- 11. Droits
-- ---------------------------------------------------------------------
do $$
declare
  f text;
begin
  foreach f in array array[
    'public._defi_vue(uuid, uuid)', 'public._defi_clore(uuid, text)',
    'public._defi_regler_manche(uuid, int, text, boolean)', 'public._defis_echeances()',
    'public._defi_essais_restants(uuid, text)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
  foreach f in array array[
    'public.defi_essai_commencer(text)', 'public.defi_essai_terminer(uuid, int)', 'public.defi_essai_abandonner(uuid)',
    'public.defi_essais_acheter(uuid)', 'public.defi_lancer(uuid, uuid, numeric, int, text)', 'public.defi_relever(uuid)',
    'public.defi_terminer(uuid, int)', 'public.defi_manche_abandonner(uuid)', 'public.defi_retirer(uuid)',
    'public.defi_refuser(uuid)', 'public.defis_etat()', 'public.accueil_a_faire()', 'public.defis_admin()',
    'public.defis_config_set(jsonb)', 'public.use_item_effect(text, int)'
  ] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 12. Devlog
-- ---------------------------------------------------------------------
insert into public.devlog_entries (slug, site, title, body, tag, published_at) values
  ('lot-111-defis-essais', 'central', 'Défis : essais, plusieurs adversaires',
   'Avant de défier, tu t''essaies au jeu : trois essais par jeu et par jour, et tu choisis le score à mettre en jeu. Un défi peut maintenant être relevé par plusieurs agents, chacun avec sa mise. Les jeux se trouvent plus vite (recherche, familles, courte description) et l''objet « Essais de défi » rend des essais quand il n''en reste plus. Un défi retiré ou expiré sans que personne l''ait relevé disparaît.',
   'nouveau', '2026-12-10 19:00+01')
on conflict (slug) do nothing;
