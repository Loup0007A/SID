-- =====================================================================
-- 0143 — Tâches automatiques : plus d'embouteillage dans la base.
-- run_scheduled_jobs tourne chaque minute (pg_cron) et à chaque visite
-- (maybe_run_jobs, toutes les 3 minutes par membre connecté). Quand un
-- passage était lent, les suivants attendaient derrière lui, chacun en
-- gardant une connexion, jusqu'à saturer l'API (erreurs 504 partout).
-- Désormais : une seule exécution à la fois (verrou consultatif essayé,
-- jamais attendu), et une attente de verrou de plus de quelques secondes
-- annule le passage au lieu de bloquer. Même chose pour le scan des
-- alertes. Rejouable. Aucune donnée modifiée.
-- =====================================================================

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

create or replace function public.maybe_run_jobs()
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_key text;
begin
  if auth.uid() is null then return null; end if;
  -- Un passage est déjà en cours : rien à faire, on ne l'attend pas.
  if not pg_try_advisory_xact_lock(hashtext('sid_run_scheduled_jobs')) then return null; end if;
  perform set_config('lock_timeout', '2s', true);
  insert into public.app_config (key, value) values ('jobs_last_run', now()::text)
  on conflict (key) do update set value = excluded.value
  where public.app_config.value is null or public.app_config.value::timestamptz < now() - interval '50 seconds'
  returning key into v_key;
  if v_key is null then return null; end if;
  return public.run_scheduled_jobs();
end;
$$;

create or replace function public.maybe_scan_activity_alerts()
returns int
language plpgsql
security definer set search_path = public
as $$
declare
  v_last timestamptz;
  v_ret date;
begin
  if auth.uid() is null then
    return 0;
  end if;
  -- Lot 106 : un seul scan à la fois, sans attente.
  if not pg_try_advisory_xact_lock(hashtext('sid_scan_alertes')) then
    return 0;
  end if;
  perform set_config('lock_timeout', '2s', true);
  select value::timestamptz into v_last from public.app_config where key = 'alerts_last_scan';
  if v_last is not null and v_last > now() - interval '3 minutes' then
    return 0;
  end if;
  insert into public.app_config (key, value) values ('alerts_last_scan', now()::text)
  on conflict (key) do update set value = excluded.value;

  select value::date into v_ret from public.app_config where key = 'retention_last_run';
  if v_ret is null or v_ret < current_date then
    insert into public.app_config (key, value) values ('retention_last_run', current_date::text)
    on conflict (key) do update set value = excluded.value;
    perform public.apply_data_retention();
  end if;

  return public.scan_activity_alerts();
end;
$$;
