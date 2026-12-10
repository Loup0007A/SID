-- =====================================================================
-- 0147 — Récap de l'année (Lot 112). Rejouable. À lancer après 0146.
--
-- recap_annee(p_annee) : le dossier de l'année du membre connecté, tiré de
-- ce que le site garde déjà (sessions, missions, transactions, renommée,
-- titres, messages, carte, wiki, recrutement, roue, calendrier, défis,
-- simulations, farces, mariages, sondages). Comparaisons anonymes : la
-- place du membre parmi les agents actifs (« dans les 10 % »), jamais
-- les chiffres des autres. Un profil d'agent est tiré de la catégorie où
-- il se classe le mieux.
-- recap_dispo() : années qui ont des données, pour le sélecteur.
-- =====================================================================

-- Place dans le haut du classement, en % (1 = le meilleur), parmi les
-- agents actifs hors bac à sable. Null si la valeur est nulle.
create or replace function public._recap_top(p_mien numeric, p_au_dessus bigint, p_total bigint)
returns int
language sql immutable
as $$
  select case when coalesce(p_mien, 0) <= 0 or coalesce(p_total, 0) = 0 then null
              else greatest(1, ceil(100.0 * (p_au_dessus + 1) / p_total))::int end;
$$;

create or replace function public.recap_annee(p_annee int default null)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_tz text := public.stats_timezone();
  v_now_local timestamp := now() at time zone public.stats_timezone();
  v_annee int := coalesce(p_annee, extract(year from now() at time zone public.stats_timezone())::int);
  v_debut timestamptz;
  v_fin timestamptz;
  v_n bigint;
  v_out jsonb := '{}';
  v_x jsonb;
  v_val numeric;
  v_tops jsonb := '{}';
  v_cle text;
  v_best int;
  v_nuit numeric;
  v_matin numeric;
  v_tot numeric;
  r record;
begin
  if v_uid is null then raise exception 'Connexion requise' using errcode = '42501'; end if;
  if not exists (select 1 from public.profiles where id = v_uid and status = 'active') then
    raise exception 'Réservé aux membres.' using errcode = '42501';
  end if;
  if v_annee < 2025 or v_annee > extract(year from v_now_local)::int then
    raise exception 'Pas de dossier pour cette année.';
  end if;
  v_debut := make_timestamptz(v_annee, 1, 1, 0, 0, 0, v_tz);
  v_fin := least(make_timestamptz(v_annee + 1, 1, 1, 0, 0, 0, v_tz), now());

  -- Agents comparés : actifs, hors bac à sable.
  create temp table if not exists _rc_agents (id uuid primary key) on commit drop;
  truncate _rc_agents;
  insert into _rc_agents select p.id from public.profiles p
  where p.status = 'active' and not public.is_sandbox_account(p.id);
  select count(*) into v_n from _rc_agents;

  -- Valeur de chaque agent pour une catégorie, remplie au fil des blocs.
  create temp table if not exists _rc_val (cat text, user_id uuid, val numeric) on commit drop;
  truncate _rc_val;

  v_out := jsonb_build_object(
    'annee', v_annee,
    'jusqu_au', (least(v_fin, now()) at time zone v_tz)::date,
    'complete', now() >= make_timestamptz(v_annee + 1, 1, 1, 0, 0, 0, v_tz),
    'agents', v_n,
    'agent', (select jsonb_build_object('nickname', p.nickname, 'avatar_url', p.avatar_url,
                                        'depuis', (p.created_at at time zone v_tz)::date,
                                        'titre', (select t.name from public.titles t where t.id = p.equipped_title))
              from public.profiles p where p.id = v_uid));

  -- --- Présence -------------------------------------------------------
  insert into _rc_val select 'heures', s.user_id, sum(s.active_seconds)
  from public.site_sessions s join _rc_agents a on a.id = s.user_id
  where s.started_at >= v_debut and s.started_at < v_fin group by s.user_id;

  select coalesce(sum(active_seconds), 0) into v_tot
  from public.site_sessions where user_id = v_uid and started_at >= v_debut and started_at < v_fin;
  select coalesce(sum(active_seconds) filter (where extract(hour from started_at at time zone v_tz) >= 22
                                                or extract(hour from started_at at time zone v_tz) < 6), 0) / greatest(v_tot, 1),
         coalesce(sum(active_seconds) filter (where extract(hour from started_at at time zone v_tz) between 6 and 9), 0) / greatest(v_tot, 1)
  into v_nuit, v_matin
  from public.site_sessions where user_id = v_uid and started_at >= v_debut and started_at < v_fin;

  v_out := v_out || jsonb_build_object('presence', jsonb_build_object(
    'heures', round(v_tot / 3600.0, 1),
    'jours', (select count(distinct (started_at at time zone v_tz)::date) from public.site_sessions
              where user_id = v_uid and started_at >= v_debut and started_at < v_fin),
    'sessions', (select count(*) from public.site_sessions where user_id = v_uid and started_at >= v_debut and started_at < v_fin),
    'record', (select jsonb_build_object('jour', j, 'minutes', round(s / 60.0))
               from (select (started_at at time zone v_tz)::date j, sum(active_seconds) s from public.site_sessions
                     where user_id = v_uid and started_at >= v_debut and started_at < v_fin
                     group by 1 order by 2 desc limit 1) x),
    'heures_jour', (select jsonb_agg(coalesce(m, 0) order by h) from generate_series(0, 23) h
                    left join (select extract(hour from started_at at time zone v_tz)::int hh, round(sum(active_seconds) / 60.0) m
                               from public.site_sessions where user_id = v_uid and started_at >= v_debut and started_at < v_fin
                               group by 1) x on x.hh = h),
    'mois', (select jsonb_agg(coalesce(m, 0) order by mo) from generate_series(1, 12) mo
             left join (select extract(month from started_at at time zone v_tz)::int mm, round(sum(active_seconds) / 60.0) m
                        from public.site_sessions where user_id = v_uid and started_at >= v_debut and started_at < v_fin
                        group by 1) x on x.mm = mo),
    'appareil', (select device from public.site_sessions where user_id = v_uid and started_at >= v_debut and started_at < v_fin
                 and device is not null group by device order by sum(active_seconds) desc limit 1),
    'nuit', round(v_nuit, 2), 'matin', round(v_matin, 2)));

  -- --- Missions -------------------------------------------------------
  insert into _rc_val select 'missions', qp.user_id, count(*)
  from public.quest_participants qp join _rc_agents a on a.id = qp.user_id
  where qp.status = 'validated' and coalesce(qp.report_at, qp.joined_at) >= v_debut and coalesce(qp.report_at, qp.joined_at) < v_fin
  group by qp.user_id;

  v_out := v_out || jsonb_build_object('missions', (
    select jsonb_build_object(
      'accomplies', count(*),
      'rapports', count(qp.report_at),
      'rang_max', (array['E', 'D', 'C', 'B', 'A', 'S'])[max(array_position(array['E', 'D', 'C', 'B', 'A', 'S'], q.difficulty))],
      'prime_max', coalesce(max(q.reward), 0),
      'meilleure', (select jsonb_build_object('titre', q2.title, 'rang', q2.difficulty, 'prime', q2.reward)
                    from public.quest_participants p2 join public.quests q2 on q2.id = p2.quest_id
                    where p2.user_id = v_uid and p2.status = 'validated'
                      and coalesce(p2.report_at, p2.joined_at) >= v_debut and coalesce(p2.report_at, p2.joined_at) < v_fin
                    order by array_position(array['E', 'D', 'C', 'B', 'A', 'S'], q2.difficulty) desc, q2.reward desc nulls last limit 1),
      'echouees', (select count(*) from public.quest_participants p3
                   where p3.user_id = v_uid and p3.status = 'rejected'
                     and p3.joined_at >= v_debut and p3.joined_at < v_fin))
    from public.quest_participants qp join public.quests q on q.id = qp.quest_id
    where qp.user_id = v_uid and qp.status = 'validated'
      and coalesce(qp.report_at, qp.joined_at) >= v_debut and coalesce(qp.report_at, qp.joined_at) < v_fin));

  -- --- Argent ---------------------------------------------------------
  -- Hors mouvements internes (banque, réforme).
  create temp table if not exists _rc_tx (user_id uuid, amount numeric, at timestamptz) on commit drop;
  truncate _rc_tx;
  insert into _rc_tx
  select t.user_id, t.amount, t.created_at from public.transactions t join _rc_agents a on a.id = t.user_id
  where t.created_at >= v_debut and t.created_at < v_fin
    and coalesce(t.reason, '') not like all (array['Dépôt en banque%', 'Retrait%', 'Banque isolée%', 'Réforme monétaire%', 'Virement vers%', 'Virement depuis ta%']);
  insert into _rc_val select 'gains', user_id, sum(amount) from _rc_tx where amount > 0 group by user_id;

  v_out := v_out || jsonb_build_object('argent', jsonb_build_object(
    'gagne', coalesce((select sum(amount) from _rc_tx where user_id = v_uid and amount > 0), 0),
    'depense', coalesce((select -sum(amount) from _rc_tx where user_id = v_uid and amount < 0), 0),
    'mois', (select jsonb_agg(coalesce(s, 0) order by mo) from generate_series(1, 12) mo
             left join (select extract(month from at at time zone v_tz)::int mm, round(sum(amount)) s
                        from _rc_tx where user_id = v_uid group by 1) x on x.mm = mo),
    'achats', (select count(*) from public.purchases where user_id = v_uid and status <> 'cancelled'
               and created_at >= v_debut and created_at < v_fin),
    'achat_max', (select jsonb_build_object('nom', i.name, 'prix', p.total_price)
                  from public.purchases p join public.shop_items i on i.id = p.item_id
                  where p.user_id = v_uid and p.status <> 'cancelled' and p.created_at >= v_debut and p.created_at < v_fin
                  order by p.total_price desc limit 1),
    'encheres', (select count(*) from public.auctions where top_bidder = v_uid and status = 'sold'
                 and settled_at >= v_debut and settled_at < v_fin),
    'bourse', (select count(*) from public.market_trades where (buyer_user = v_uid or seller_user = v_uid)
               and at >= v_debut and at < v_fin),
    'solde', (select balance from public.wallets where user_id = v_uid)));

  -- --- Renommée et titres ---------------------------------------------
  v_out := v_out || jsonb_build_object('renommee', jsonb_build_object(
    'gain', coalesce((select sum(delta) from public.reputation_events where user_id = v_uid
                      and created_at >= v_debut and created_at < v_fin), 0),
    'total', (select reputation from public.profiles where id = v_uid),
    'titres', coalesce((select jsonb_agg(jsonb_build_object('nom', t.name, 'pouvoir', t.power, 'le', (ut.obtained_at at time zone v_tz)::date)
                                         order by ut.obtained_at)
                        from public.user_titles ut join public.titles t on t.id = ut.title_id
                        where ut.user_id = v_uid and ut.obtained_at >= v_debut and ut.obtained_at < v_fin), '[]')));

  -- --- Messagerie -----------------------------------------------------
  insert into _rc_val select 'messages', m.sender_id, count(*)
  from public.chat_messages m join _rc_agents a on a.id = m.sender_id
  where m.created_at >= v_debut and m.created_at < v_fin and not coalesce(m.is_deleted, false)
  group by m.sender_id;

  v_out := v_out || jsonb_build_object('messages', (
    select jsonb_build_object(
      'envoyes', count(*),
      'mois', (select jsonb_agg(coalesce(c, 0) order by mo) from generate_series(1, 12) mo
               left join (select extract(month from created_at at time zone v_tz)::int mm, count(*) c
                          from public.chat_messages where sender_id = v_uid and created_at >= v_debut and created_at < v_fin
                            and not coalesce(is_deleted, false) group by 1) x on x.mm = mo),
      'jour_semaine', (select extract(isodow from created_at at time zone v_tz)::int from public.chat_messages
                       where sender_id = v_uid and created_at >= v_debut and created_at < v_fin and not coalesce(is_deleted, false)
                       group by 1 order by count(*) desc limit 1),
      'genres', jsonb_build_object(
        'say', count(*) filter (where kind = 'say'), 'action', count(*) filter (where kind = 'action'),
        'hrp', count(*) filter (where kind = 'hrp'), 'narration', count(*) filter (where kind = 'narration'),
        'roll', count(*) filter (where kind = 'roll')),
      'canal', (select case when c.type = 'group' then c.name end from public.chat_messages m2
                join public.chat_channels c on c.id = m2.channel_id
                where m2.sender_id = v_uid and m2.created_at >= v_debut and m2.created_at < v_fin and not coalesce(m2.is_deleted, false)
                group by c.id, c.type, c.name order by count(*) desc limit 1),
      'prive', (select c.type = 'dm' from public.chat_messages m2
                join public.chat_channels c on c.id = m2.channel_id
                where m2.sender_id = v_uid and m2.created_at >= v_debut and m2.created_at < v_fin and not coalesce(m2.is_deleted, false)
                group by c.id, c.type order by count(*) desc limit 1))
    from public.chat_messages
    where sender_id = v_uid and created_at >= v_debut and created_at < v_fin and not coalesce(is_deleted, false)));

  -- --- Terrain : carte et wiki ----------------------------------------
  v_x := jsonb_build_object('lieux', 0, 'routes', 0, 'decouvertes', 0, 'wiki', 0, 'propositions', 0);
  if to_regclass('public.exploration_visits') is not null then
    insert into _rc_val select 'terrain', v.user_id, count(*)
    from public.exploration_visits v join _rc_agents a on a.id = v.user_id
    where v.first_at >= v_debut and v.first_at < v_fin group by v.user_id;
    v_x := v_x || jsonb_build_object(
      'lieux', (select count(*) from public.exploration_visits where user_id = v_uid and first_at >= v_debut and first_at < v_fin),
      'routes', (select count(*) from public.exploration_routes where user_id = v_uid and first_at >= v_debut and first_at < v_fin),
      'decouvertes', (select count(*) from public.map_places where discovered_by = v_uid and discovered_at >= v_debut and discovered_at < v_fin));
  end if;
  if to_regclass('public.wiki_entries') is not null then
    v_x := v_x || jsonb_build_object(
      'wiki', (select count(*) from public.wiki_entries where discovered_by = v_uid and discovered_at >= v_debut and discovered_at < v_fin),
      'propositions', (select count(*) from public.wiki_proposals where author_id = v_uid and status = 'accepted'
                       and reviewed_at >= v_debut and reviewed_at < v_fin));
  end if;
  v_out := v_out || jsonb_build_object('terrain', v_x);

  -- --- Recrutement ----------------------------------------------------
  insert into _rc_val select 'recrutement', d.user_id, count(*)
  from public.quest_gacha_draws d join _rc_agents a on a.id = d.user_id
  where d.created_at >= v_debut and d.created_at < v_fin group by d.user_id;
  v_out := v_out || jsonb_build_object('recrutement', jsonb_build_object(
    'tirages', (select count(*) from public.quest_gacha_draws where user_id = v_uid and created_at >= v_debut and created_at < v_fin),
    'meilleur', (select jsonb_build_object('rang', c.rank, 'nom', c.name)
                 from public.quest_gacha_draws d join public.quest_cards c on c.id = d.card_id
                 where d.user_id = v_uid and d.created_at >= v_debut and d.created_at < v_fin
                 order by array_position(array['E', 'D', 'C', 'B', 'A', 'S', 'Divin'], c.rank) desc nulls last, d.created_at limit 1),
    'dex', (select count(*) from public.dex_entries where user_id = v_uid and first_at >= v_debut and first_at < v_fin),
    'divins', (select count(*) from public.dex_entries where user_id = v_uid and rank = 'Divin' and first_at >= v_debut and first_at < v_fin)));

  -- --- Salle de jeux --------------------------------------------------
  insert into _rc_val
  select 'jeux', u, count(*) from (
    select w.user_id u from public.wheel_spins w where w.created_at >= v_debut and w.created_at < v_fin
    union all
    select p.user_id from public.avent_parties p where p.started_at >= v_debut and p.started_at < v_fin
    union all
    select m.user_id from public.defis_manches m where m.statut = 'terminee' and m.fin >= v_debut and m.fin < v_fin
    union all
    select d.lanceur from public.defis_manches m join public.defis d on d.id = m.defi_id
    where m.statut = 'terminee' and m.fin >= v_debut and m.fin < v_fin
    union all
    select s.user_id from public.simulation_runs s where s.status in ('success', 'failure') and s.started_at >= v_debut and s.started_at < v_fin
  ) x join _rc_agents a on a.id = x.u group by u;

  v_x := jsonb_build_object(
    'roue', (select jsonb_build_object('tours', count(*), 'gains', coalesce(sum(amount) filter (where kind = 'zenis'), 0),
                                       'serie_max', coalesce(max(streak), 0),
                                       'lot_max', (select label from public.wheel_spins w2 where w2.user_id = v_uid
                                                   and w2.created_at >= v_debut and w2.created_at < v_fin
                                                   order by w2.amount desc nulls last limit 1))
             from public.wheel_spins where user_id = v_uid and created_at >= v_debut and created_at < v_fin),
    'defis', (select jsonb_build_object(
                'victoires', count(*) filter (where m.gagnant = v_uid),
                'defaites', count(*) filter (where m.gagnant is not null and m.gagnant <> v_uid),
                'nuls', count(*) filter (where m.gagnant is null))
              from public.defis_manches m join public.defis d on d.id = m.defi_id
              where m.statut = 'terminee' and m.fin >= v_debut and m.fin < v_fin
                and (m.user_id = v_uid or d.lanceur = v_uid)),
    'simulations', (select jsonb_build_object('parties', count(*), 'reussies', count(*) filter (where status = 'success'),
                                              'points', coalesce(sum(points_awarded), 0),
                                              'favorite', (select kind from public.simulation_runs s2 where s2.user_id = v_uid
                                                           and s2.started_at >= v_debut and s2.started_at < v_fin
                                                           group by kind order by count(*) desc limit 1))
                    from public.simulation_runs where user_id = v_uid and status in ('success', 'failure')
                      and started_at >= v_debut and started_at < v_fin),
    'raids', (select count(*) from public.boss_raid_members where user_id = v_uid and joined_at >= v_debut and joined_at < v_fin));
  begin
    v_x := v_x || jsonb_build_object('avent', (select jsonb_build_object('rang', x.rang, 'points', x.points, 'cases', x.cases,
                                                                         'joueurs', (select count(*) from public._avent_classement(v_annee)))
                                               from public._avent_classement(v_annee) x where x.user_id = v_uid));
  exception when others then
    v_x := v_x || jsonb_build_object('avent', null);
  end;
  v_out := v_out || jsonb_build_object('jeux', v_x);

  -- --- Farces et vie sociale ------------------------------------------
  v_out := v_out || jsonb_build_object(
    'farces', jsonb_build_object(
      'faites', (select count(*) from public.troll_actions where actor_id = v_uid and created_at >= v_debut and created_at < v_fin),
      'subies', (select count(*) from public.troll_actions where target_id = v_uid and created_at >= v_debut and created_at < v_fin),
      'favorite', (select power from public.troll_actions where actor_id = v_uid and created_at >= v_debut and created_at < v_fin
                   group by power order by count(*) desc limit 1)),
    'social', jsonb_build_object(
      'mariage', (select jsonb_build_object('avec', p.nickname, 'le', (w.married_at at time zone v_tz)::date)
                  from public.weddings w join public.profiles p on p.id = case when w.partner_a = v_uid then w.partner_b else w.partner_a end
                  where v_uid in (w.partner_a, w.partner_b) and w.married_at >= v_debut and w.married_at < v_fin
                  order by w.married_at desc limit 1),
      'sondages', (select count(*) from public.poll_votes where user_id = v_uid and created_at >= v_debut and created_at < v_fin)));

  -- --- Économie (pour le profil) --------------------------------------
  insert into _rc_val
  select 'economie', u, count(*) from (
    select p.user_id u from public.purchases p where p.status <> 'cancelled' and p.created_at >= v_debut and p.created_at < v_fin
    union all select t.buyer_user from public.market_trades t where t.buyer_user is not null and t.at >= v_debut and t.at < v_fin
    union all select t.seller_user from public.market_trades t where t.seller_user is not null and t.at >= v_debut and t.at < v_fin
    union all select a.top_bidder from public.auctions a where a.status = 'sold' and a.settled_at >= v_debut and a.settled_at < v_fin
  ) x join _rc_agents a on a.id = x.u group by u;

  -- --- Places dans le haut du classement ------------------------------
  for r in select distinct cat from _rc_val loop
    select public._recap_top(
             (select val from _rc_val where cat = r.cat and user_id = v_uid),
             (select count(*) from _rc_val where cat = r.cat and val > coalesce((select val from _rc_val where cat = r.cat and user_id = v_uid), 0)),
             v_n)
    into v_best;
    v_tops := v_tops || jsonb_build_object(r.cat, v_best);
  end loop;
  v_out := v_out || jsonb_build_object('tops', v_tops);

  -- --- Profil d'agent : la catégorie où il se classe le mieux ---------
  select c into v_cle from (values ('missions', 1), ('terrain', 2), ('jeux', 3), ('recrutement', 4), ('economie', 5), ('messages', 6)) k(c, o)
  where (v_tops->>c) is not null
  order by (v_tops->>c)::int, o limit 1;
  v_out := v_out || jsonb_build_object('profil', jsonb_build_object(
    'cle', coalesce(v_cle, 'dormant'),
    'trait', case when v_tot >= 3600 and v_nuit >= 0.35 then 'nuit' when v_tot >= 3600 and v_matin >= 0.35 then 'matin' end));

  return v_out;
end;
$$;

-- Années qui ont un dossier (de la première activité du membre à cette année).
create or replace function public.recap_dispo()
returns jsonb
language sql stable security definer set search_path = public
as $$
  select coalesce(jsonb_agg(a order by a desc), '[]')
  from generate_series(
         greatest(2025, extract(year from (select created_at from public.profiles where id = auth.uid()) at time zone public.stats_timezone())::int),
         extract(year from now() at time zone public.stats_timezone())::int) a
  where auth.uid() is not null;
$$;

revoke all on function public._recap_top(numeric, bigint, bigint) from public, anon, authenticated;
revoke all on function public.recap_annee(int) from public, anon;
revoke all on function public.recap_dispo() from public, anon;
grant execute on function public.recap_annee(int) to authenticated;
grant execute on function public.recap_dispo() to authenticated;

insert into public.devlog_entries (slug, site, title, body, tag, published_at) values
  ('lot-112-recap', 'central', 'Ton année au S.I.D.',
   'Le récap de l''année arrive : ton dossier 2026 en planches à faire défiler. Heures passées sur le Dossier Central, missions, zénis, renommée et titres, messages, carte, recrutement, roue, calendrier, défis, farces… et ton profil d''agent, avec une fiche à télécharger.',
   'nouveau', '2026-12-10 20:00+01')
on conflict (slug) do nothing;
