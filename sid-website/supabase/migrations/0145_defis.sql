-- =====================================================================
-- 0145 — Défis entre agents (Lot 110). Rejouable. À lancer après 0144.
--
-- * Un agent en défie un autre, ou tout le S.I.D., sur un des mini-jeux du
--   calendrier de l'avent, avec une mise facultative en zénis.
-- * Les deux joueurs reçoivent la même graine : même partie, mêmes
--   obstacles.
-- * Le lanceur joue sa manche tout de suite ; son score est affiché à
--   l'adversaire, qui a <delai_heures> (48 h par défaut) pour relever le
--   défi en misant autant, puis joue une seule manche.
-- * Le meilleur score emporte les deux mises, moins une commission (5 %
--   par défaut) versée à la caisse commune. Égalité : chacun reprend sa
--   mise. Défi refusé, annulé, ou personne à l'échéance : la mise revient
--   au lanceur.
-- * Manche du lanceur abandonnée (ou pas finie au bout de 30 minutes) ou
--   score rejeté : défi annulé, mise rendue. Manche de l'adversaire
--   abandonnée, pas finie ou rejetée : elle compte 0.
-- * Contrôle des scores : celui du calendrier (avent_jeux : durée minimale,
--   score maximal, score par seconde).
-- * Comptes en bac à sable : défis sans mise, entre comptes de test
--   seulement, hors palmarès, records et Gazette.
-- * Réglages (Administration → Économie → Défis) : défis ouverts ou non,
--   mise maximale, commission, délai, défis en attente par agent.
-- * Accueil : accueil_a_faire() (défis à relever, case du jour de l'avent).
-- * Gazette : « Défis de la semaine ».
-- * Notifications « defi » (réglables dans Réglages → Notifications).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------
create table if not exists public.defis_config (
  id int primary key default 1 check (id = 1),
  actif boolean not null default true,
  mise_max numeric(18,2) not null default 1000000 check (mise_max >= 0),
  commission numeric not null default 0.05 check (commission >= 0 and commission <= 0.25),
  delai_heures int not null default 48 check (delai_heures between 1 and 336),
  ouverts_max int not null default 5 check (ouverts_max between 1 and 50),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id) on delete set null
);
insert into public.defis_config (id) values (1) on conflict (id) do nothing;

create table if not exists public.defis (
  id uuid primary key default gen_random_uuid(),
  jeu text not null references public.avent_jeux(jeu),
  graine int not null,
  lanceur uuid not null references public.profiles(id) on delete cascade,
  adversaire uuid references public.profiles(id) on delete cascade,
  mise numeric(18,2) not null default 0 check (mise >= 0),
  message text check (char_length(message) <= 140),
  statut text not null default 'manche1'
    check (statut in ('manche1', 'ouvert', 'manche2', 'termine', 'annule', 'expire', 'refuse')),
  score_lanceur int,
  score_adversaire int,
  motif_lanceur text,
  motif_adversaire text,
  debut_lanceur timestamptz not null default now(),
  fin_lanceur timestamptz,
  debut_adversaire timestamptz,
  fin_adversaire timestamptz,
  expire_at timestamptz,
  gagnant uuid references public.profiles(id) on delete set null,
  gain numeric(18,2),
  commission numeric(18,2),
  bac_a_sable boolean not null default false,
  created_at timestamptz not null default now(),
  termine_at timestamptz,
  check (adversaire is null or adversaire <> lanceur)
);
create index if not exists defis_attente_idx on public.defis (statut, expire_at) where statut in ('manche1', 'ouvert', 'manche2');
create index if not exists defis_lanceur_idx on public.defis (lanceur, created_at desc);
create index if not exists defis_adversaire_idx on public.defis (adversaire, created_at desc);
-- (0146 retire la colonne termine_at : l'index n'est créé que si elle existe,
-- pour que la 0145 se relance après la 0146.)
do $$ begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'defis' and column_name = 'termine_at') then
    create index if not exists defis_termines_idx on public.defis (termine_at desc) where statut = 'termine';
  end if;
end $$;

alter table public.defis_config enable row level security;
alter table public.defis enable row level security;
-- Pas de politique : tout passe par les fonctions ci-dessous.
revoke all on public.defis_config, public.defis from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 2. Notifications « defi »
-- ---------------------------------------------------------------------
do $$
declare
  v_def text;
  v_list text[];
begin
  select pg_get_constraintdef(oid) into v_def from pg_constraint where conname = 'notifications_type_check';
  if v_def is null then return; end if;
  v_list := string_to_array((regexp_match(v_def, '\{([^}]*)\}'))[1], ',');
  if not 'defi' = any (v_list) then
    v_list := v_list || 'defi'::text;
    alter table public.notifications drop constraint notifications_type_check;
    execute format('alter table public.notifications add constraint notifications_type_check check (type = any (%L::text[]))', v_list);
  end if;
end $$;

-- Repris de 0134, plus « defi ».
create or replace function public._notif_mutable(p_type text)
returns boolean
language sql immutable
as $$
  select p_type = any (array[
    'chat_message', 'money_received', 'salary_paid', 'auction', 'market', 'gift', 'wishlist',
    'business', 'quest_gacha', 'title', 'troll', 'poll', 'wedding',
    'travel_arrived', 'exploration', 'incursion', 'wiki', 'propriete', 'rappel', 'quest_new', 'avent', 'defi'
  ]);
$$;

-- Repris de 0093 : un gain de défi a déjà sa notification « defi ».
create or replace function public.notify_money_received()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_line text;
begin
  if new.amount <= 0 then return new; end if;
  if new.reason like 'Retrait%' or new.reason like 'Dépôt en banque%' or new.reason like 'Faillite%' then return new; end if;
  if new.reason like 'Enchère %' or new.reason like 'Vente aux enchères%' then return new; end if;
  if new.reason like 'Réforme monétaire%' then return new; end if;
  -- Le gain s'affiche déjà sur la roue.
  if new.reason like 'Roue du jour%' then return new; end if;
  -- Lot 110 : le résultat d'un défi a sa propre notification.
  if new.reason like 'Défi%' then return new; end if;

  v_line := '+' || public._fmt_z(new.amount) || ' z — ' || coalesce(new.reason, 'Crédit');
  if new.reason like 'Salaire%' then
    insert into public.notifications (user_id, type, title, body) values (new.user_id, 'salary_paid', 'Salaire versé', v_line);
  elsif new.amount >= public.get_config_numeric('notif_group_threshold', 500) then
    insert into public.notifications (user_id, type, title, body) values (new.user_id, 'money_received', 'Argent reçu', v_line);
  else
    perform public._notify_grouped(new.user_id, 'money_received', 'petites-rentrees', 'Argent reçu', v_line, new.amount, 'rentrées', null);
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- 3. Aides
-- ---------------------------------------------------------------------
-- Mouvement d'argent d'un défi (positif : crédit, négatif : débit). Rien
-- si le compte n'existe plus.
create or replace function public._defi_payer(p_user uuid, p_montant numeric, p_motif text)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if p_user is null or coalesce(p_montant, 0) = 0 then return; end if;
  update public.wallets set balance = balance + p_montant where user_id = p_user;
  if found then
    insert into public.transactions (user_id, amount, reason) values (p_user, p_montant, p_motif);
  end if;
end;
$$;

-- Contrôle d'une manche (mêmes règles que avent_terminer). Null si le score
-- est accepté, sinon la raison du refus.
create or replace function public._defi_controle(p_jeu text, p_debut timestamptz, p_score int)
returns text
language plpgsql stable security definer set search_path = public
as $$
declare
  j public.avent_jeux;
  v_s numeric := extract(epoch from now() - p_debut);
begin
  select * into j from public.avent_jeux where jeu = p_jeu;
  if p_score is null or p_score < 0 then return 'score invalide'; end if;
  if v_s > 1800 then return 'manche de plus de 30 minutes'; end if;
  if j.jeu is null then return 'jeu retiré'; end if;
  if v_s < j.min_secondes and p_score > 0 then return 'manche trop courte (' || round(v_s) || ' s)'; end if;
  if p_score > j.score_max then return 'score au-dessus du maximum du jeu'; end if;
  if p_score > j.score_par_seconde * v_s + 50 then return 'score trop rapide pour la durée'; end if;
  return null;
end;
$$;

create or replace function public._defi_nick(p_user uuid)
returns text
language sql stable security definer set search_path = public
as $$ select coalesce((select nickname from public.profiles where id = p_user), 'un agent') $$;

create or replace function public._defi_nom(p_jeu text)
returns text
language sql stable security definer set search_path = public
as $$ select coalesce((select nom from public.avent_jeux where jeu = p_jeu), p_jeu) $$;

-- Le défi, pour l'affichage. Jamais la graine. (plpgsql : son corps n'est pas
-- vérifié à la création, la 0145 se relance donc après la 0146.)
create or replace function public._defi_json(d public.defis, p_moi uuid)
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
begin
  return jsonb_build_object(
    'id', d.id, 'jeu', d.jeu, 'nom', public._defi_nom(d.jeu),
    'lanceur', (select jsonb_build_object('id', p.id, 'nickname', p.nickname, 'avatar_url', p.avatar_url) from public.profiles p where p.id = d.lanceur),
    'adversaire', (select jsonb_build_object('id', p.id, 'nickname', p.nickname, 'avatar_url', p.avatar_url) from public.profiles p where p.id = d.adversaire),
    'mise', d.mise, 'message', d.message, 'statut', d.statut,
    'score_lanceur', d.score_lanceur, 'score_adversaire', d.score_adversaire,
    'motif', case when p_moi = d.lanceur then d.motif_lanceur when p_moi = d.adversaire then d.motif_adversaire end,
    'gagnant', d.gagnant, 'gain', d.gain,
    'expire_at', d.expire_at, 'created_at', d.created_at, 'termine_at', d.termine_at);
end;
$$;

-- Règlement d'un défi dont les deux manches sont jouées. p_prevenir :
-- l'adversaire est prévenu aussi (manche réglée sans lui : abandon, délai).
create or replace function public._defi_regler(p_id uuid, p_prevenir boolean default false)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  d public.defis;
  c public.defis_config;
  v_nom text;
  v_g uuid;
  v_p uuid;
  v_pot numeric;
  v_com numeric := 0;
  v_gain numeric := 0;
  v_l text;
  v_a text;
  v_sl text;
  v_sa text;
  v_lien text;
begin
  select * into d from public.defis where id = p_id for update;
  if d.id is null or d.statut <> 'manche2' then return null; end if;
  select * into c from public.defis_config where id = 1;
  v_nom := public._defi_nom(d.jeu);
  v_l := public._defi_nick(d.lanceur);
  v_a := public._defi_nick(d.adversaire);
  v_sl := to_char(coalesce(d.score_lanceur, 0), 'FM999G999G999');
  v_sa := to_char(coalesce(d.score_adversaire, 0), 'FM999G999G999');
  v_lien := '/dashboard/defis?defi=' || d.id;

  if coalesce(d.score_adversaire, 0) > coalesce(d.score_lanceur, 0) then
    v_g := d.adversaire; v_p := d.lanceur;
  elsif coalesce(d.score_lanceur, 0) > coalesce(d.score_adversaire, 0) then
    v_g := d.lanceur; v_p := d.adversaire;
  end if;

  v_pot := d.mise * 2;
  if v_g is not null then
    if v_pot > 0 then
      v_com := round(v_pot * coalesce(c.commission, 0), 2);
      v_gain := v_pot - v_com;
      perform public._defi_payer(v_g, v_gain, 'Défi gagné : ' || v_nom || ' contre '
        || case when v_g = d.lanceur then v_a else v_l end);
      if v_com > 0 then
        update public.tax_pool set balance = balance + v_com where id = true;
      end if;
    end if;
  elsif d.mise > 0 then
    perform public._defi_payer(d.lanceur, d.mise, 'Défi : égalité, mise rendue (' || v_nom || ')');
    perform public._defi_payer(d.adversaire, d.mise, 'Défi : égalité, mise rendue (' || v_nom || ')');
  end if;

  update public.defis set
    statut = 'termine', termine_at = now(), gagnant = v_g,
    gain = case when v_g is not null then v_gain end, commission = v_com
  where id = d.id;

  -- Le lanceur attend le résultat ; l'adversaire le voit à l'écran, sauf
  -- si la manche a été réglée sans lui.
  insert into public.notifications (user_id, type, title, body, link)
  values (d.lanceur, 'defi',
    case when v_g = d.lanceur then 'Défi gagné' when v_g is null then 'Défi : égalité' else 'Défi perdu' end,
    v_nom || ' : ' || v_a || ' a fait ' || v_sa || ', toi ' || v_sl || '.'
      || case when v_g = d.lanceur and v_gain > 0 then ' +' || public._fmt_z(v_gain) || ' z.'
              when v_g is null and d.mise > 0 then ' Mise rendue.'
              else '' end,
    v_lien);
  if p_prevenir and d.adversaire is not null then
    insert into public.notifications (user_id, type, title, body, link)
    values (d.adversaire, 'defi',
      case when v_g = d.adversaire then 'Défi gagné' when v_g is null then 'Défi : égalité' else 'Défi perdu' end,
      v_nom || ' : ' || coalesce(d.motif_adversaire, 'ta manche') || ' — ' || v_sa || ' contre ' || v_sl || ' pour ' || v_l || '.',
      v_lien);
  end if;

  return jsonb_build_object('gagnant', v_g, 'gain', v_gain, 'egalite', v_g is null,
                            'score_lanceur', d.score_lanceur, 'score_adversaire', d.score_adversaire);
end;
$$;

-- Échéances : manches pas finies au bout de 30 minutes, défis ouverts
-- arrivés à expiration. Appelée par les tâches automatiques et à chaque
-- ouverture de la page.
create or replace function public._defis_echeances()
returns int
language plpgsql security definer set search_path = public
as $$
declare
  d public.defis;
  n int := 0;
begin
  -- Manche du lanceur abandonnée : défi annulé, mise rendue.
  for d in select * from public.defis
           where statut = 'manche1' and debut_lanceur < now() - interval '30 minutes'
           for update skip locked loop
    update public.defis set statut = 'annule', motif_lanceur = coalesce(motif_lanceur, 'manche pas terminée'), termine_at = now()
    where id = d.id;
    perform public._defi_payer(d.lanceur, d.mise, 'Défi : mise rendue (' || public._defi_nom(d.jeu) || ', manche pas terminée)');
    n := n + 1;
  end loop;

  -- Manche de l'adversaire pas finie : elle compte 0.
  for d in select * from public.defis
           where statut = 'manche2' and debut_adversaire < now() - interval '30 minutes'
           for update skip locked loop
    update public.defis set score_adversaire = 0, motif_adversaire = 'manche pas terminée', fin_adversaire = now()
    where id = d.id;
    perform public._defi_regler(d.id, true);
    n := n + 1;
  end loop;

  -- Personne n'a relevé le défi à temps : mise rendue au lanceur.
  for d in select * from public.defis
           where statut = 'ouvert' and expire_at <= now()
           for update skip locked loop
    update public.defis set statut = 'expire', termine_at = now() where id = d.id;
    perform public._defi_payer(d.lanceur, d.mise, 'Défi : mise rendue (' || public._defi_nom(d.jeu) || ', personne ne l''a relevé)');
    insert into public.notifications (user_id, type, title, body, link)
    values (d.lanceur, 'defi', 'Défi expiré',
      public._defi_nom(d.jeu) || coalesce(' contre ' || public._defi_nick(d.adversaire), '') || ' : personne ne l''a relevé à temps.'
        || case when d.mise > 0 then ' Mise rendue.' else '' end,
      '/dashboard/defis');
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- ---------------------------------------------------------------------
-- 4. Jouer
-- ---------------------------------------------------------------------
create or replace function public._defi_membre()
returns uuid
language plpgsql stable security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Connexion requise' using errcode = '42501'; end if;
  if not exists (select 1 from public.profiles where id = v_uid and status = 'active') then
    raise exception 'Réservé aux membres.' using errcode = '42501';
  end if;
  return v_uid;
end;
$$;

create or replace function public.defi_lancer(p_jeu text, p_adversaire uuid default null, p_mise numeric default 0, p_message text default null)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := public._defi_membre();
  c public.defis_config;
  v_sb boolean := public.is_sandbox_account(v_uid);
  v_mise numeric := round(coalesce(p_mise, 0), 2);
  v_nom text;
  v_adv text;
  v_solde numeric;
  v_n int;
  v_id uuid;
  v_graine int := floor(random() * 2147483646)::int + 1;
begin
  perform public._defis_echeances();
  select * into c from public.defis_config where id = 1;
  if not coalesce(c.actif, false) then raise exception 'Les défis sont fermés pour le moment.'; end if;
  select nom into v_nom from public.avent_jeux where jeu = p_jeu;
  if v_nom is null then raise exception 'Jeu inconnu.'; end if;

  if p_adversaire is not null then
    if p_adversaire = v_uid then raise exception 'Tu ne peux pas te défier toi-même.'; end if;
    -- Comptes de test entre eux, vrais agents entre eux.
    select nickname into v_adv from public.profiles
    where id = p_adversaire and status = 'active' and public.is_sandbox_account(id) = v_sb;
    if v_adv is null then raise exception 'Agent introuvable.'; end if;
  end if;

  if v_mise < 0 then raise exception 'Mise invalide.'; end if;
  if v_mise > 0 and v_sb then raise exception 'Compte en bac à sable : défis sans mise seulement.'; end if;
  if v_mise > c.mise_max then raise exception 'Mise maximale : % z.', public._fmt_z(c.mise_max); end if;

  select count(*) into v_n from public.defis where lanceur = v_uid and statut in ('manche1', 'ouvert');
  if v_n >= c.ouverts_max then
    raise exception 'Tu as déjà % défis en attente : attends qu''on les relève, ou annule-en un.', v_n;
  end if;

  if v_mise > 0 then
    select balance into v_solde from public.wallets where user_id = v_uid for update;
    if coalesce(v_solde, 0) < v_mise then raise exception 'Solde insuffisant pour cette mise.'; end if;
  end if;

  insert into public.defis (jeu, graine, lanceur, adversaire, mise, message, bac_a_sable)
  values (p_jeu, v_graine, v_uid, p_adversaire, v_mise, nullif(left(btrim(coalesce(p_message, '')), 140), ''), v_sb)
  returning id into v_id;
  perform public._defi_payer(v_uid, -v_mise, 'Défi : mise (' || v_nom || coalesce(' contre ' || v_adv, ', ouvert à tous') || ')');

  return jsonb_build_object('defi', v_id, 'jeu', p_jeu, 'graine', v_graine);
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
begin
  perform public._defis_echeances();
  if not coalesce((select actif from public.defis_config where id = 1), false) then
    raise exception 'Les défis sont fermés pour le moment.';
  end if;
  select * into d from public.defis where id = p_defi for update;
  if d.id is null or d.bac_a_sable <> public.is_sandbox_account(v_uid) then raise exception 'Défi introuvable.'; end if;
  if d.lanceur = v_uid then raise exception 'C''est ton propre défi.'; end if;
  if d.adversaire is not null and d.adversaire <> v_uid then raise exception 'Ce défi est lancé à un autre agent.'; end if;
  if d.statut = 'manche2' then raise exception 'Quelqu''un vient de relever ce défi.'; end if;
  if d.statut <> 'ouvert' or d.expire_at <= now() then raise exception 'Ce défi n''est plus ouvert.'; end if;

  if d.mise > 0 then
    select balance into v_solde from public.wallets where user_id = v_uid for update;
    if coalesce(v_solde, 0) < d.mise then raise exception 'Solde insuffisant : il faut miser % z.', public._fmt_z(d.mise); end if;
  end if;

  update public.defis set adversaire = v_uid, statut = 'manche2', debut_adversaire = now() where id = d.id;
  perform public._defi_payer(v_uid, -d.mise, 'Défi : mise (' || public._defi_nom(d.jeu) || ' contre ' || public._defi_nick(d.lanceur) || ')');

  return jsonb_build_object('defi', d.id, 'jeu', d.jeu, 'graine', d.graine, 'a_battre', d.score_lanceur);
end;
$$;

create or replace function public.defi_score(p_defi uuid, p_score int)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := public._defi_membre();
  d public.defis;
  c public.defis_config;
  v_motif text;
  v_score int;
  v_nom text;
  v_expire timestamptz;
begin
  select * into d from public.defis where id = p_defi for update;
  if d.id is null then raise exception 'Défi introuvable.'; end if;
  v_nom := public._defi_nom(d.jeu);

  if d.lanceur = v_uid and d.statut = 'manche1' then
    v_motif := public._defi_controle(d.jeu, d.debut_lanceur, p_score);
    if v_motif is not null then
      -- Manche non comptée : rien n'est engagé, le défi s'arrête là.
      update public.defis set statut = 'annule', score_lanceur = p_score, motif_lanceur = v_motif,
        fin_lanceur = now(), termine_at = now()
      where id = d.id;
      perform public._defi_payer(v_uid, d.mise, 'Défi : mise rendue (' || v_nom || ', manche non comptée)');
      return jsonb_build_object('ok', false, 'motif', v_motif, 'statut', 'annule');
    end if;
    select * into c from public.defis_config where id = 1;
    v_expire := now() + make_interval(hours => c.delai_heures);
    update public.defis set score_lanceur = p_score, fin_lanceur = now(), statut = 'ouvert', expire_at = v_expire
    where id = d.id;
    if d.adversaire is not null then
      insert into public.notifications (user_id, type, title, body, link)
      values (d.adversaire, 'defi', 'Défi reçu',
        public._defi_nick(v_uid) || ' te défie à « ' || v_nom || ' » : '
          || to_char(p_score, 'FM999G999G999') || ' à battre'
          || case when d.mise > 0 then ', ' || public._fmt_z(d.mise) || ' z en jeu' else '' end
          || '. Tu as ' || c.delai_heures || ' h.',
        '/dashboard/defis?defi=' || d.id);
    end if;
    return jsonb_build_object('ok', true, 'score', p_score, 'statut', 'ouvert', 'expire_at', v_expire);
  end if;

  if d.adversaire = v_uid and d.statut = 'manche2' then
    v_motif := public._defi_controle(d.jeu, d.debut_adversaire, p_score);
    v_score := case when v_motif is null then p_score else 0 end;
    update public.defis set score_adversaire = v_score, motif_adversaire = v_motif, fin_adversaire = now()
    where id = d.id;
    return public._defi_regler(d.id, false)
      || jsonb_build_object('ok', v_motif is null, 'motif', v_motif, 'score', v_score, 'statut', 'termine');
  end if;

  raise exception 'Cette manche est déjà jouée.';
end;
$$;

-- Abandon pendant la partie : manche du lanceur → défi annulé, mise rendue ;
-- manche de l'adversaire → 0.
create or replace function public.defi_abandonner(p_defi uuid)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := public._defi_membre();
  d public.defis;
begin
  select * into d from public.defis where id = p_defi for update;
  if d.id is null then raise exception 'Défi introuvable.'; end if;
  if d.lanceur = v_uid and d.statut = 'manche1' then
    update public.defis set statut = 'annule', motif_lanceur = 'manche abandonnée', fin_lanceur = now(), termine_at = now()
    where id = d.id;
    perform public._defi_payer(v_uid, d.mise, 'Défi : mise rendue (' || public._defi_nom(d.jeu) || ', manche abandonnée)');
    return jsonb_build_object('statut', 'annule');
  end if;
  if d.adversaire = v_uid and d.statut = 'manche2' then
    update public.defis set score_adversaire = 0, motif_adversaire = 'manche abandonnée', fin_adversaire = now()
    where id = d.id;
    return public._defi_regler(d.id, false) || jsonb_build_object('statut', 'termine', 'score', 0);
  end if;
  raise exception 'Aucune manche en cours sur ce défi.';
end;
$$;

-- Le lanceur retire un défi que personne n'a encore relevé.
create or replace function public.defi_annuler(p_defi uuid)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := public._defi_membre();
  d public.defis;
begin
  select * into d from public.defis where id = p_defi for update;
  if d.id is null or d.lanceur <> v_uid then raise exception 'Défi introuvable.'; end if;
  if d.statut <> 'ouvert' then raise exception 'Ce défi ne peut plus être annulé.'; end if;
  update public.defis set statut = 'annule', termine_at = now() where id = d.id;
  perform public._defi_payer(v_uid, d.mise, 'Défi : mise rendue (' || public._defi_nom(d.jeu) || ', défi annulé)');
end;
$$;

-- L'agent défié décline.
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
  if d.statut <> 'ouvert' then raise exception 'Ce défi n''est plus ouvert.'; end if;
  update public.defis set statut = 'refuse', termine_at = now() where id = d.id;
  perform public._defi_payer(d.lanceur, d.mise, 'Défi : mise rendue (' || public._defi_nom(d.jeu) || ', défi refusé)');
  insert into public.notifications (user_id, type, title, body, link)
  values (d.lanceur, 'defi', 'Défi refusé',
    public._defi_nick(v_uid) || ' décline ton défi à « ' || public._defi_nom(d.jeu) || ' ».'
      || case when d.mise > 0 then ' Mise rendue.' else '' end,
    '/dashboard/defis');
end;
$$;

-- ---------------------------------------------------------------------
-- 5. Lecture
-- ---------------------------------------------------------------------
create or replace function public.defis_etat()
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := public._defi_membre();
  v_sb boolean := public.is_sandbox_account(v_uid);
  c public.defis_config;
begin
  perform public._defis_echeances();
  select * into c from public.defis_config where id = 1;

  -- Scores retenus pour les records : calendrier (parties comptées) et
  -- défis, agents actifs et visibles, hors bac à sable.
  create temp table if not exists _df_scores (jeu text, user_id uuid, score int, at timestamptz) on commit drop;
  truncate _df_scores;
  insert into _df_scores
  select a.jeu, a.user_id, a.score, a.ended_at from public.avent_parties a
  where a.statut = 'terminee' and a.score > 0
  union all
  select d.jeu, d.lanceur, d.score_lanceur, d.fin_lanceur from public.defis d
  where d.statut in ('ouvert', 'manche2', 'termine') and d.motif_lanceur is null and d.score_lanceur > 0 and not d.bac_a_sable
  union all
  select d.jeu, d.adversaire, d.score_adversaire, d.fin_adversaire from public.defis d
  where d.statut = 'termine' and d.motif_adversaire is null and d.score_adversaire > 0 and not d.bac_a_sable;

  return jsonb_build_object(
    'config', jsonb_build_object('actif', c.actif, 'mise_max', c.mise_max, 'commission', c.commission,
                                 'delai_heures', c.delai_heures, 'ouverts_max', c.ouverts_max),
    'moi', jsonb_build_object(
      'id', v_uid, 'bac_a_sable', v_sb,
      'solde', (select balance from public.wallets where user_id = v_uid),
      'palmares', (
        select jsonb_build_object(
          'victoires', count(*) filter (where d.gagnant = v_uid),
          'defaites', count(*) filter (where d.gagnant is not null and d.gagnant <> v_uid),
          'nuls', count(*) filter (where d.gagnant is null),
          'gains', coalesce(sum(case when d.gagnant = v_uid then coalesce(d.gain, 0) - d.mise
                                     when d.gagnant is null then 0 else -d.mise end), 0))
        from public.defis d
        where d.statut = 'termine' and (d.lanceur = v_uid or d.adversaire = v_uid))),

    'jeux', coalesce((
      select jsonb_agg(jsonb_build_object(
               'jeu', j.jeu, 'nom', j.nom, 'consigne', j.consigne,
               'record', (select jsonb_build_object('score', s.score, 'nickname', p.nickname)
                          from _df_scores s join public.profiles p on p.id = s.user_id
                          where s.jeu = j.jeu and p.status = 'active' and not coalesce(p.is_invisible, false)
                            and not public.is_sandbox_account(p.id)
                          order by s.score desc, s.at limit 1),
               'mon_record', (select max(s.score) from _df_scores s where s.jeu = j.jeu and s.user_id = v_uid))
             order by j.nom)
      from public.avent_jeux j), '[]'),

    -- Agents qu'on peut défier (même genre de compte, visibles).
    'agents', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'nickname', p.nickname, 'avatar_url', p.avatar_url) order by lower(p.nickname))
      from public.profiles p
      where p.status = 'active' and p.id <> v_uid
        and public.is_sandbox_account(p.id) = v_sb
        and (v_sb or not coalesce(p.is_invisible, false))), '[]'),

    -- À relever : lancés à moi ou à tous.
    'a_relever', coalesce((
      select jsonb_agg(public._defi_json(d, v_uid) order by (d.adversaire is null), d.expire_at)
      from public.defis d
      where d.statut = 'ouvert' and d.expire_at > now() and d.lanceur <> v_uid
        and d.bac_a_sable = v_sb and (d.adversaire is null or d.adversaire = v_uid)), '[]'),

    -- Mes défis en attente (lancés par moi, ou manche en cours).
    'en_cours', coalesce((
      select jsonb_agg(public._defi_json(d, v_uid) order by d.created_at desc)
      from public.defis d
      where (d.lanceur = v_uid and d.statut in ('manche1', 'ouvert', 'manche2'))
         or (d.adversaire = v_uid and d.statut = 'manche2')), '[]'),

    -- Mes derniers résultats (un défi annulé n'a pas d'issue : il n'y figure pas).
    'mes_resultats', coalesce((
      select jsonb_agg(public._defi_json(d, v_uid) order by d.termine_at desc)
      from (select * from public.defis d
            where (d.lanceur = v_uid or d.adversaire = v_uid)
              and d.statut in ('termine', 'expire', 'refuse')
            order by d.termine_at desc limit 15) d), '[]'),

    -- Derniers duels joués au S.I.D.
    'derniers', coalesce((
      select jsonb_agg(public._defi_json(d, v_uid) order by d.termine_at desc)
      from (select * from public.defis d
            where d.statut = 'termine' and d.bac_a_sable = v_sb
            order by d.termine_at desc limit 15) d), '[]'),

    -- Les duellistes : victoires, puis gains.
    'classement', coalesce((
      select jsonb_agg(x order by (x->>'victoires')::int desc, (x->>'gains')::numeric desc, x->>'nickname')
      from (
        select jsonb_build_object(
                 'id', p.id, 'nickname', p.nickname, 'avatar_url', p.avatar_url,
                 'victoires', count(*) filter (where d.gagnant = p.id),
                 'defaites', count(*) filter (where d.gagnant is not null and d.gagnant <> p.id),
                 'nuls', count(*) filter (where d.gagnant is null),
                 'gains', coalesce(sum(case when d.gagnant = p.id then coalesce(d.gain, 0) - d.mise
                                            when d.gagnant is null then 0 else -d.mise end), 0)) as x
        from public.defis d
        join public.profiles p on p.id in (d.lanceur, d.adversaire)
        where d.statut = 'termine' and not d.bac_a_sable
          and p.status = 'active' and not coalesce(p.is_invisible, false)
        group by p.id, p.nickname, p.avatar_url
        order by count(*) filter (where d.gagnant = p.id) desc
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
                       where d.statut = 'ouvert' and d.expire_at > now() and d.adversaire = v_uid),
    'defis_ouverts', (select count(*) from public.defis d
                      where d.statut = 'ouvert' and d.expire_at > now() and d.adversaire is null
                        and d.lanceur <> v_uid and d.bac_a_sable = v_sb));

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
-- 6. Administration (admins « Économie »)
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
    'stats', (
      select jsonb_build_object(
        'en_attente', count(*) filter (where d.statut in ('manche1', 'ouvert', 'manche2')),
        'joues_7j', count(*) filter (where d.statut = 'termine' and d.termine_at > now() - interval '7 days'),
        'joues', count(*) filter (where d.statut = 'termine'),
        'mises_7j', coalesce(sum(d.mise * 2) filter (where d.statut = 'termine' and d.termine_at > now() - interval '7 days'), 0),
        'commission_totale', coalesce(sum(d.commission) filter (where d.statut = 'termine'), 0),
        'rejets_7j', count(*) filter (where d.created_at > now() - interval '7 days'
                                          and (d.motif_lanceur like any (array['score%', 'manche trop%', 'manche de plus%'])
                                               or d.motif_adversaire like any (array['score%', 'manche trop%', 'manche de plus%']))))
      from public.defis d where not d.bac_a_sable));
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
    updated_at = now(), updated_by = v_uid
  where id = 1;
  perform public.write_audit('defis_config', null, p, null);
end;
$$;

-- ---------------------------------------------------------------------
-- 7. Tâches automatiques (repris de 0143, plus les échéances des défis)
-- ---------------------------------------------------------------------
create or replace function public.run_scheduled_jobs()
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v jsonb := '{}'::jsonb;
  v_last timestamptz;
  v_n int;
begin
  -- Lot 106 : une seule exécution à la fois. Si une autre tourne déjà (tâche
  -- planifiée de la minute ou visite), on repart tout de suite au lieu
  -- d'attendre derrière elle en gardant une connexion.
  if not pg_try_advisory_xact_lock(hashtext('sid_run_scheduled_jobs')) then
    return jsonb_build_object('occupe', true);
  end if;
  -- Une attente de verrou de plus de 5 s annule le passage (repris plus tard).
  perform set_config('lock_timeout', '5s', true);
  v := v || jsonb_build_object('sondages', public.polls_publish_due());
  v := v || jsonb_build_object('rappels', public.auctions_remind_due());
  v := v || jsonb_build_object('encheres', public.auctions_settle_due());
  v := v || jsonb_build_object('bourse', public.process_market());

  -- Lot 98 : rappels personnels et nouvelles connexions.
  begin
    v := v || jsonb_build_object('rappels_perso', public.rappels_envoyer_dus());
    v := v || jsonb_build_object('connexions', public._appareils_scanner(null));
  exception when others then
    v := v || jsonb_build_object('lot98_erreur', sqlerrm);
  end;

  -- Lot 101 : versements de la banque isolée (après les 48 h).
  begin
    v := v || jsonb_build_object('banque_isolee', public.banque_isolee_verser_dus());
  exception when others then
    v := v || jsonb_build_object('banque_isolee_erreur', sqlerrm);
  end;

  -- Lot 102 : quêtes programmées (notifications à la publication) et
  -- trajets programmés de la Cartographie (migration Carto 0123, si lancée).
  begin
    v := v || jsonb_build_object('quetes_publiees', public.quests_publish_due());
    if to_regprocedure('public.trajets_programmes_lancer(uuid)') is not null then
      execute 'select public.trajets_programmes_lancer(null)' into v_n;
      v := v || jsonb_build_object('trajets_programmes', v_n);
    end if;
  exception when others then
    v := v || jsonb_build_object('lot102_erreur', sqlerrm);
  end;

  -- Lot 103 : calendrier de l'avent (case du jour, clôture).
  begin
    v := v || jsonb_build_object('avent', public.avent_annonces());
  exception when others then
    v := v || jsonb_build_object('avent_erreur', sqlerrm);
  end;

  -- Lot 110 : défis (manches abandonnées, défis expirés).
  begin
    v := v || jsonb_build_object('defis', public._defis_echeances());
  exception when others then
    v := v || jsonb_build_object('defis_erreur', sqlerrm);
  end;

  select value::timestamptz into v_last from public.app_config where key = 'notif_cleanup_last';
  if v_last is null or v_last < now() - interval '1 hour' then
    perform public._cfg_set_ts('notif_cleanup_last');
    v := v || jsonb_build_object('nettoyage', public.notifications_cleanup());
  end if;

  select value::timestamptz into v_last from public.app_config where key = 'bankruptcy_last_check';
  if v_last is null or v_last < now() - interval '1 hour' then
    perform public._cfg_set_ts('bankruptcy_last_check');
    v := v || jsonb_build_object('faillites', public.businesses_check_bankruptcy());
  end if;

  select value::timestamptz into v_last from public.app_config where key = 'taxes_last_check';
  if v_last is null or v_last < now() - interval '15 minutes' then
    perform public._cfg_set_ts('taxes_last_check');
    perform public.process_weekly_taxes();
    v := v || jsonb_build_object('impots', public.taxes_process_due());
  end if;

  select value::timestamptz into v_last from public.app_config where key = 'economy_last_daily';
  if v_last is null or (v_last at time zone public.stats_timezone())::date < (now() at time zone public.stats_timezone())::date then
    perform public._cfg_set_ts('economy_last_daily');
    v := v || jsonb_build_object('population', public._population_catch_up());
    v := v || jsonb_build_object('economie', public.economy_update(false));
  end if;

  select value::timestamptz into v_last from public.app_config where key = 'inactivity_last_run';
  if v_last is null or (v_last at time zone public.stats_timezone())::date < public._local_today() then
    perform public._cfg_set_ts('inactivity_last_run');
    v := v || jsonb_build_object('absences', public.process_inactivity());
  end if;
  return v;
end;
$$;

-- ---------------------------------------------------------------------
-- 8. Gazette (reprise de 0123, plus « Défis de la semaine »)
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

  -- Lot 110 : défis de la semaine (les plus grosses mises, puis le meilleur duelliste).
  v_out := v_out || jsonb_build_object(
    'defis', coalesce((
      select jsonb_agg(jsonb_build_object(
               'jeu', public._defi_nom(d.jeu), 'mise', d.mise,
               'gagnant', vg.nickname,
               'perdant', vp.nickname,
               'score_gagnant', case when d.gagnant = d.lanceur then d.score_lanceur else d.score_adversaire end,
               'score_perdant', case when d.gagnant = d.lanceur then d.score_adversaire else d.score_lanceur end)
             order by d.mise desc, d.termine_at)
      from (select * from public.defis d
            where d.statut = 'termine' and d.gagnant is not null and not d.bac_a_sable
              and d.termine_at >= v_debut and d.termine_at < v_fin
            order by d.mise desc, d.termine_at limit 5) d
      left join _gz_visibles vg on vg.id = d.gagnant
      left join _gz_visibles vp on vp.id = case when d.gagnant = d.lanceur then d.adversaire else d.lanceur end), '[]'),
    'duelliste', (
      select jsonb_build_object('nickname', v.nickname, 'avatar_url', v.avatar_url, 'victoires', n)
      from (select d.gagnant, count(*) as n from public.defis d
            where d.statut = 'termine' and d.gagnant is not null and not d.bac_a_sable
              and d.termine_at >= v_debut and d.termine_at < v_fin
            group by d.gagnant order by count(*) desc, max(d.termine_at) limit 1) w
      join _gz_visibles v on v.id = w.gagnant));
  v_out := jsonb_set(v_out, '{chiffres,defis}', to_jsonb((
    select count(*) from public.defis d
    where d.statut = 'termine' and not d.bac_a_sable and d.termine_at >= v_debut and d.termine_at < v_fin)));

  v_out := jsonb_set(v_out, '{chiffres,decouvertes}', to_jsonb(
    coalesce(jsonb_array_length(v_out->'wiki'), 0) + coalesce(jsonb_array_length(v_out->'carto'), 0)));
  return v_out;
end;
$$;

-- ---------------------------------------------------------------------
-- 9. Droits
-- ---------------------------------------------------------------------
revoke all on function public._defi_payer(uuid, numeric, text) from public, anon, authenticated;
revoke all on function public._defi_controle(text, timestamptz, int) from public, anon, authenticated;
revoke all on function public._defi_nick(uuid) from public, anon, authenticated;
revoke all on function public._defi_nom(text) from public, anon, authenticated;
revoke all on function public._defi_json(public.defis, uuid) from public, anon, authenticated;
revoke all on function public._defi_regler(uuid, boolean) from public, anon, authenticated;
revoke all on function public._defis_echeances() from public, anon, authenticated;
revoke all on function public._defi_membre() from public, anon, authenticated;
revoke all on function public.defi_lancer(text, uuid, numeric, text) from public, anon;
revoke all on function public.defi_relever(uuid) from public, anon;
revoke all on function public.defi_score(uuid, int) from public, anon;
revoke all on function public.defi_abandonner(uuid) from public, anon;
revoke all on function public.defi_annuler(uuid) from public, anon;
revoke all on function public.defi_refuser(uuid) from public, anon;
revoke all on function public.defis_etat() from public, anon;
revoke all on function public.accueil_a_faire() from public, anon;
revoke all on function public.defis_admin() from public, anon;
revoke all on function public.defis_config_set(jsonb) from public, anon;
grant execute on function public.defi_lancer(text, uuid, numeric, text) to authenticated;
grant execute on function public.defi_relever(uuid) to authenticated;
grant execute on function public.defi_score(uuid, int) to authenticated;
grant execute on function public.defi_abandonner(uuid) to authenticated;
grant execute on function public.defi_annuler(uuid) to authenticated;
grant execute on function public.defi_refuser(uuid) to authenticated;
grant execute on function public.defis_etat() to authenticated;
grant execute on function public.accueil_a_faire() to authenticated;
grant execute on function public.defis_admin() to authenticated;
grant execute on function public.defis_config_set(jsonb) to authenticated;

-- ---------------------------------------------------------------------
-- 10. Devlog
-- ---------------------------------------------------------------------
insert into public.devlog_entries (slug, site, title, body, tag, published_at) values
  ('lot-110-defis', 'central', 'Défis entre agents',
   'Nouvelle page Défis : choisis un mini-jeu du calendrier, un adversaire (ou tout le S.I.D.) et une mise. Tu joues ta manche, ton score est affiché ; l''autre a 48 h pour relever le défi sur la même partie. Le meilleur score emporte les mises. Palmarès, records de chaque jeu et classement des duellistes, défis de la semaine dans la Gazette. L''accueil signale aussi les défis à relever et la case du jour du calendrier pas encore jouée.',
   'nouveau', '2026-12-10 15:00+01')
on conflict (slug) do nothing;
